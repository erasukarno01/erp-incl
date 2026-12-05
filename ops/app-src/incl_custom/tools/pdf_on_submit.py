"""PDF on Submit: buat & lampirkan PDF otomatis saat dokumen disubmit.

Topik: "PDF on Submit" (dipilih dibanding LumenPDF Studio).

Desain:
- Konfigurasi ada di Single DocType "INCL PDF On Submit" -> child "INCL PDF Rule".
  Rule = (target_doctype, print_format, attach_to_document, email_recipients, enabled).
  Jadi menambah doctype/rules baru tidak perlu deploy ulang.
- Hook `on_submit` untuk "*" hanya membaca rule (cache); tanpa rule untuk doctype
  itu, hook selesai tanpa beban berarti.
- Pembuatan PDF itu **berat** -> dikerjakan di background (`frappe.enqueue`,
  enqueue_after_commit) supaya submit tidak melambat dan kegagalan PDF tidak
  menggagalkan submit.
- Kegagalan dicatat ke Error Log, tidak pernah membatalkan dokumen.

CATATAN PENTING soal generator PDF di lingkungan ini:
- `Print Settings.pdf_generator` = wkhtmltopdf, dan Frappe menuliskan URL absolut
  site (default `http://127.0.0.1:8090`) ke HTML print. Port itu dipetakan di
  HOST, jadi **tidak terjangkau dari dalam container** -> wkhtmltopdf gagal
  "network error: ConnectionRefusedError".
- Chromium (generator "chrome") juga tidak bisa dipakai: pustaka
  `libatk-bridge-2.0.so.0` tidak ada di image ini.
- Solusi: render PDF ourselves -> rewrite URL host ke URL internal yang terjangkau
  (`http://frontend:8080`, nginx internal) + `<base href>` agar URL relatif
  (/assets/...) ikut resolve. Diverifikasi: wkhtmltopdf exit 0, PDF terbentuk.
- Untuk print format bertipe *builder* (print_designer / Print Format Editor),
  renderer-nya WeasyPrint (Python, tanpa jaringan) -> memakai API Frappe.
"""

from __future__ import annotations

import base64
import os
import re
import subprocess
import tempfile

import frappe

SETTINGS_DOCTYPE = "INCL PDF On Submit"
RULE_DOCTYPE = "INCL PDF Rule"
CACHE_KEY = "incl:pdf_on_submit:rules"

# URL di dalam compose network yang terjangkau dari container backend.
INTERNAL_SITE_URL = os.environ.get("INCL_INTERNAL_SITE_URL", "http://frontend:8080")


def get_settings():
	if not frappe.db.exists("DocType", SETTINGS_DOCTYPE):
		return None
	try:
		return frappe.get_single(SETTINGS_DOCTYPE)
	except frappe.DoesNotExistError:
		return None


def get_rules(doctype=None):
	"""Rule aktif, opsional difilter per doctype. Hasil di-cache singkat."""
	cache = frappe.cache()
	all_rules = cache.get_value(CACHE_KEY)
	if all_rules is None:
		all_rules = []
		settings = get_settings()
		if settings:
			for row in settings.get("rules") or []:
				if not row.get("target_doctype") or not row.get("enabled"):
					continue
				all_rules.append(
					{
						"doctype": row.get("target_doctype"),
						"print_format": row.get("print_format") or None,
						"attach_to_document": int(row.get("attach_to_document") or 0),
						"email_recipients": row.get("email_recipients") or "",
					}
				)
		cache.set_value(CACHE_KEY, all_rules, expires_in_sec=30)
	if doctype:
		return [rule for rule in all_rules if rule.get("doctype") == doctype]
	return all_rules


def clear_cache():
	frappe.cache().delete_value(CACHE_KEY)


def on_submit(doc, method=None):
	"""Hook doc_events on_submit untuk semua doctype."""
	rules = get_rules(doc.doctype)
	if not rules:
		return
	for rule in rules:
		frappe.enqueue(
			"incl_custom.tools.pdf_on_submit.generate_and_attach",
			queue="short",
			timeout=300,
			doctype=doc.doctype,
			name=doc.name,
			print_format=rule.get("print_format"),
			attach=bool(rule.get("attach_to_document")),
			email_recipients=rule.get("email_recipients") or "",
		)


def rewrite_for_pdf(html):
	"""Arahkan URL print ke host internal yang terjangkau dari container."""
	internal = INTERNAL_SITE_URL
	# host absolut (mis. http://127.0.0.1:8090 atau domain publik) -> host internal
	html = re.sub(r'https?://[^"\'\s<>/]+(?=/)', internal, html)
	# URL relatif (/assets/...) perlu base href
	if "<head>" in html:
		html = html.replace("<head>", f'<head><base href="{internal}/">', 1)
	else:
		html = f'<base href="{internal}/">' + html
	return html


def _is_builder_format(print_format):
	"""Format bertipe builder (print_designer) dirender WeasyPrint, bukan wkhtmltopdf."""
	try:
		from frappe.printing.doctype.print_format.classic_converter import uses_beta_renderer

		pf_doc = frappe.get_doc("Print Format", print_format) if print_format else None
		return bool(pf_doc) and bool(uses_beta_renderer(pf_doc))
	except Exception:  # noqa: BLE001
		return False


def _render_with_weasyprint(doctype, name, print_format):
	pdf = frappe.get_print(
		doctype,
		name,
		print_format=print_format,
		as_pdf=True,
		no_letterhead=0,
		pdf_generator="WeasyPrint",
	)
	return pdf if isinstance(pdf, bytes) else b"".join(pdf)


def _render_with_wkhtmltopdf(html):
	"""wkhtmltopdf langsung: PDF kit bawaan Frappe menulis URL site yang tak terjangkau."""
	html = rewrite_for_pdf(html)
	with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as handle:
		handle.write(html)
		html_path = handle.name
	pdf_path = f"{html_path}.pdf"
	try:
		result = subprocess.run(
			[
				"wkhtmltopdf",
				"--enable-local-file-access",
				"--quiet",
				html_path,
				pdf_path,
			],
			capture_output=True,
			text=True,
			timeout=180,
		)
		if result.returncode != 0 or not os.path.exists(pdf_path):
			raise IOError(
				f"wkhtmltopdf gagal (exit {result.returncode}): {(result.stderr or '')[-400:]}"
			)
		with open(pdf_path, "rb") as handle:
			return handle.read()
	finally:
		for path in (html_path, pdf_path):
			try:
				os.unlink(path)
			except OSError:
				pass


def build_pdf(doctype, name, print_format=None):
	"""Render print format jadi bytes PDF."""
	if _is_builder_format(print_format):
		return _render_with_weasyprint(doctype, name, print_format)

	html = frappe.get_print(doctype, name, print_format=print_format, no_letterhead=0)
	if not html:
		raise frappe.ValidationError(f"Tidak bisa membuat HTML print untuk {doctype} {name}")
	return _render_with_wkhtmltopdf(html)


def attach_to_document(doctype, name, pdf_bytes, filename=None):
	"""Simpan PDF sebagai File privat yang menempel ke dokumen.

	`content` harus bytes mentah: DocType File mem-parsing PDF (cek JS inside)
	dan base64 string tidak bisa diparsing.
	"""
	filename = filename or f"{name}.pdf"
	file = frappe.get_doc(
		{
			"doctype": "File",
			"file_name": filename,
			"attached_to_doctype": doctype,
			"attached_to_name": name,
			"is_private": 1,
			"content": pdf_bytes,
		}
	)
	file.save(ignore_permissions=True)
	return file


def send_pdf_email(doctype, name, pdf_bytes, recipients, subject=None):
	recipients = [r.strip() for r in (recipients or "").split(",") if r.strip()]
	if not recipients:
		return False
	frappe.sendmail(
		recipients=recipients,
		subject=subject or f"{doctype} {name}",
		message=f"PDF untuk {doctype} {name} terlampir.",
		attachments=[{"fname": f"{name}.pdf", "fcontent": pdf_bytes}],
		reference_doctype=doctype,
		reference_name=name,
	)
	return True


def _document_missing(doctype, name):
	"""True bila dokumen sumber sudah tidak ada saat job latar berjalan.

	Penyebab Error Log "DoesNotExistError: BOM ... not found" (Fix #30): dokumen
	disubmit, lalu dihapus/diganti nama/di-cancel sebelum antrean PDF selesai.
	Itu kondisi normal, bukan kegagalan sistem - jadi cukup dilewati tanpa
	mencemari Error Log dan tanpa membebani kolam worker `short`.
	"""
	try:
		return not frappe.db.exists(doctype, name)
	except Exception:  # noqa: BLE001 - kalau cek pun gagal, biarkan jalur normal
		return False


def generate_and_attach(doctype, name, print_format=None, attach=True, email_recipients=""):
	"""Worker: buat PDF, lampirkan ke dokumen, dan/atau kirim via email."""
	if _document_missing(doctype, name):
		print(f"pdf_on_submit: {doctype} {name} sudah tidak ada, dilewati")
		return {"ok": False, "skipped": True, "reason": "document_missing"}
	try:
		pdf_bytes = build_pdf(doctype, name, print_format=print_format)
		file_name = None
		if attach:
			file = attach_to_document(doctype, name, pdf_bytes)
			file_name = file.file_url or file.name
		sent = False
		if email_recipients:
			sent = send_pdf_email(doctype, name, pdf_bytes, email_recipients)
		frappe.db.commit()
		return {"ok": True, "file": file_name, "emailed": sent, "bytes": len(pdf_bytes)}
	except frappe.DoesNotExistError:
		# Dokumen hilang di tengah proses (race). Bukan kegagalan sistem.
		frappe.db.rollback()
		print(f"pdf_on_submit: {doctype} {name} hilang saat render, dilewati")
		return {"ok": False, "skipped": True, "reason": "document_missing"}
	except Exception:
		frappe.log_error(
			title="INCL PDF on Submit gagal",
			message=frappe.get_traceback(),
		)
		frappe.db.commit()
		return {"ok": False, "error": frappe.get_traceback()}
