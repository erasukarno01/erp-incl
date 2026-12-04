frappe.pages["pu-curing-rack"].on_page_load = function (wrapper) {
  const page = frappe.ui.make_app_page({
    parent: wrapper,
    title: "PU Curing Rack (1 Jig = 42 Unit CCU • Gate 12 Jam)",
    single_column: true,
  });

  const WO_CACHE_KEY = "cl_pu_rack_active_wo_v1";

  page.set_primary_action(__("Scan QR Jig (Kamera)"), () => open_camera_scanner("JIG"));
  page.set_secondary_action(__("Input Manual Jig"), () => open_manual_modal());

  const style = `
    <style>
      .cl-rack-wrap { padding: 10px 4px; }
      .cl-wo-banner {
        background: #eff6ff;
        border: 1.5px solid #93c5fd;
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 12px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .cl-wo-banner.empty { background: #fef2f2; border-color: #fca5a5; }
      .cl-wo-info { font-size: 13px; color: #0f172a; }
      .cl-wo-actions { display: flex; gap: 6px; flex-wrap: wrap; }
      .cl-rack-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
        margin-bottom: 14px;
      }
      .cl-stat-card {
        background: var(--card-bg, #fff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 10px;
        padding: 10px 12px;
      }
      .cl-stat-lbl { font-size: 10.5px; text-transform: uppercase; color: var(--text-muted, #64748b); font-weight: 700; letter-spacing: .4px; }
      .cl-stat-val { font-size: 19px; font-weight: 800; margin-top: 3px; color: var(--text-color, #0f172a); }
      .cl-stat-val.in { color: #0284c7; }
      .cl-stat-val.out { color: #059669; }
      .cl-rack-layers { display: flex; flex-direction: column; gap: 10px; margin-bottom: 18px; }
      .cl-layer-card {
        background: var(--card-bg, #fff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 10px;
        padding: 10px 12px;
      }
      .cl-layer-hdr { font-size: 12px; font-weight: 700; margin-bottom: 8px; color: #475569; display: flex; justify-content: space-between; }
      .cl-layer-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .cl-slot {
        border: 1.5px solid #cbd5e1;
        border-radius: 8px;
        padding: 8px 10px;
        cursor: pointer;
        transition: transform .12s, box-shadow .12s;
        background: #f8fafc;
        min-height: 76px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .cl-slot:hover { transform: translateY(-1px); box-shadow: 0 3px 10px rgba(0,0,0,.08); }
      .cl-slot.curing { background: #fffbeb; border-color: #f59e0b; }
      .cl-slot.ready { background: #ecfdf5; border-color: #10b981; }
      .cl-slot.next-in { box-shadow: 0 0 0 2px rgba(2, 132, 199, .35); border-color: #0284c7; }
      .cl-slot.next-out { box-shadow: 0 0 0 2px rgba(5, 150, 105, .45); }
      .cl-slot-top { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 12px; }
      .cl-slot-code { font-size: 10px; color: #64748b; font-weight: 600; }
      .cl-slot-mid { font-size: 11px; font-weight: 600; margin: 3px 0; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .cl-slot-btm { font-size: 10px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
      .cl-badge { padding: 1px 6px; border-radius: 999px; font-size: 9.5px; font-weight: 700; }
      .cl-badge-empty { background: #e2e8f0; color: #475569; }
      .cl-badge-curing { background: #fef3c7; color: #b45309; }
      .cl-badge-ready { background: #d1fae5; color: #047857; }
      .cl-log-card { background: var(--card-bg, #fff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 10px; padding: 12px; overflow-x: auto; }
      #cl-qr-reader { width: 100%; max-width: 420px; margin: 0 auto; border-radius: 8px; overflow: hidden; }
    </style>
  `;

  const $container = $(`${style}<div class="cl-rack-wrap">
    <div id="cl-wo-banner"></div>
    <div class="cl-rack-stats" id="cl-rack-stats"></div>
    <div class="cl-rack-layers" id="cl-rack-layers"></div>
    <div class="cl-log-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h5 style="margin:0;font-weight:700;">Riwayat Aktivitas Rak PU Curing</h5>
        <button class="btn btn-xs btn-default" id="cl-btn-refresh">Refresh</button>
      </div>
      <div id="cl-rack-logs"></div>
    </div>
  </div>`).appendTo(page.main);

  let state = null;
  let activeQrScanner = null;

  function getCachedWo() {
    try {
      const raw = localStorage.getItem(WO_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setCachedWo(woObj) {
    try {
      if (woObj) localStorage.setItem(WO_CACHE_KEY, JSON.stringify(woObj));
      else localStorage.removeItem(WO_CACHE_KEY);
    } catch (e) {}
    renderWoBanner();
  }

  function renderWoBanner() {
    const wo = getCachedWo();
    if (!wo) {
      $("#cl-wo-banner").html(`
        <div class="cl-wo-banner empty">
          <div class="cl-wo-info">
            <b>Work Order Aktif (Cache):</b> <span class="text-danger">Belum dipilih</span>
            <div class="text-muted" style="font-size:11px;">Scan QR Work Order 1 kali saja — tersimpan otomatis di perangkat ini.</div>
          </div>
          <div class="cl-wo-actions">
            <button class="btn btn-sm btn-primary" id="cl-btn-scan-wo-cam">Scan QR WO (Kamera)</button>
            <button class="btn btn-sm btn-default" id="cl-btn-pick-wo">Pilih / Input WO</button>
          </div>
        </div>
      `);
    } else {
      $("#cl-wo-banner").html(`
        <div class="cl-wo-banner">
          <div class="cl-wo-info">
            <b>Work Order Aktif (Cache):</b> <span style="font-weight:800;color:#1d4ed8;">${frappe.utils.escape_html(wo.name)}</span>
            &nbsp;&bull;&nbsp; <b>Item:</b> ${frappe.utils.escape_html(wo.production_item || "-")}
            &nbsp;&bull;&nbsp; <b>Qty/Jig:</b> 42 unit
          </div>
          <div class="cl-wo-actions">
            <button class="btn btn-sm btn-primary" id="cl-btn-scan-wo-cam">Scan Ganti WO (Kamera)</button>
            <button class="btn btn-sm btn-default" id="cl-btn-pick-wo">Ganti Manual</button>
            <button class="btn btn-sm btn-default" id="cl-btn-clear-wo">Clear</button>
          </div>
        </div>
      `);
    }
    $("#cl-btn-scan-wo-cam").on("click", () => open_camera_scanner("WO"));
    $("#cl-btn-pick-wo").on("click", () => open_wo_picker());
    $("#cl-btn-clear-wo").on("click", () => setCachedWo(null));
  }

  function fmtRemain(startStr, stdHours) {
    const st = new Date(startStr.replace(" ", "T"));
    const now = new Date();
    const diffSec = Math.floor((now - st) / 1000);
    const reqSec = Math.round((stdHours || 12) * 3600);
    if (diffSec >= reqSec) {
      const overH = Math.floor(diffSec / 3600);
      const overM = Math.floor((diffSec % 3600) / 60);
      return { ready: true, text: `READY (${overH}j ${overM}m)` };
    }
    const rem = reqSec - diffSec;
    const rh = Math.floor(rem / 3600);
    const rm = Math.floor((rem % 3600) / 60);
    return { ready: false, text: `Sisa ${rh}j ${rm}m` };
  }

  function render() {
    renderWoBanner();
    if (!state) return;
    const activeEntries = Object.values(state.active_slots || {});
    const readyCount = activeEntries.filter((s) => fmtRemain(s.start_time, state.standard_hours).ready).length;

    $("#cl-rack-stats").html(`
      <div class="cl-stat-card"><div class="cl-stat-lbl">Next IN (FIFO)</div><div class="cl-stat-val in">${state.next_in_jig}</div></div>
      <div class="cl-stat-card"><div class="cl-stat-lbl">Next OUT (FIFO)</div><div class="cl-stat-val out">${state.next_out_jig}</div></div>
      <div class="cl-stat-card"><div class="cl-stat-lbl">Jig Aktif di Rak</div><div class="cl-stat-val">${activeEntries.length} / ${state.max_jigs}</div></div>
      <div class="cl-stat-card"><div class="cl-stat-lbl">Siap OUT (&ge; ${state.standard_hours}j)</div><div class="cl-stat-val out">${readyCount}</div></div>
    `);

    const layers = state.layers || 7;
    const rows = state.rows || ["A", "B"];
    const cols = state.cols || 3;
    const perLayer = rows.length * cols;

    let layersHtml = "";
    for (let l = layers; l >= 1; l--) {
      let slotsHtml = "";
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        for (let c = 1; c <= cols; c++) {
          const g = (l - 1) * perLayer + rIdx * cols + c;
          const jig = "JIG-" + String(g).padStart(2, "0");
          const slotKey = `L${l}-${rows[rIdx]}${c}`;
          const info = (state.active_slots || {})[slotKey];

          let cls = "cl-slot";
          let mid = '<span style="color:#94a3b8;font-weight:400;">Kosong</span>';
          let btm = '<span class="cl-badge cl-badge-empty">IDLE</span>';

          if (info) {
            const rem = fmtRemain(info.start_time, state.standard_hours);
            cls += rem.ready ? " ready" : " curing";
            if (jig === state.next_out_jig) cls += " next-out";
            mid = `${frappe.utils.escape_html(info.work_order || info.item_code || "")} &bull; ${info.qty} pcs`;
            btm = `<span class="cl-badge ${rem.ready ? "cl-badge-ready" : "cl-badge-curing"}">${rem.text}</span>`;
          } else if (jig === state.next_in_jig) {
            cls += " next-in";
            btm = `<span class="cl-badge" style="background:#e0f2fe;color:#0369a1;">NEXT IN</span>`;
          }

          slotsHtml += `
            <div class="${cls}" data-jig="${jig}" data-slot="${slotKey}">
              <div class="cl-slot-top"><span>${jig}</span><span class="cl-slot-code">${slotKey}</span></div>
              <div class="cl-slot-mid">${mid}</div>
              <div class="cl-slot-btm">${btm}</div>
            </div>
          `;
        }
      }
      layersHtml += `
        <div class="cl-layer-card">
          <div class="cl-layer-hdr"><span>LAYER ${l}</span><span>${rows.join(" / ")} &times; ${cols}</span></div>
          <div class="cl-layer-grid">${slotsHtml}</div>
        </div>
      `;
    }
    $("#cl-rack-layers").html(layersHtml);

    $(".cl-slot").on("click", function () {
      const j = $(this).data("jig");
      const slot = $(this).data("slot");
      const info = (state.active_slots || {})[slot];
      open_manual_modal(j, !!info);
    });

    const logs = state.recent_logs || [];
    if (!logs.length) {
      $("#cl-rack-logs").html('<div class="text-muted">Belum ada transaksi rak PU Curing.</div>');
    } else {
      const trs = logs.map((l) => `
        <tr>
          <td><b>${frappe.utils.escape_html(l.name)}</b></td>
          <td><span class="badge ${l.action === "IN" ? "badge-info" : (l.action === "FORCE_OUT" ? "badge-warning" : "badge-success")}">${l.action}</span></td>
          <td><b>${frappe.utils.escape_html(l.custom_curing_jig || "-")}</b></td>
          <td>${frappe.utils.escape_html(l.custom_curing_slot || "-")}</td>
          <td>${frappe.utils.escape_html(l.work_order || "-")}</td>
          <td>${frappe.utils.escape_html(l.item_code || "-")}</td>
          <td class="text-right">${l.qty || 0}</td>
          <td>${String(l.start_time || "").slice(0, 16)}</td>
          <td>${l.end_time ? String(l.end_time).slice(0, 16) : "-"}</td>
          <td>${frappe.utils.escape_html(l.operator || "-")}</td>
        </tr>
      `).join("");
      $("#cl-rack-logs").html(`
        <table class="table table-bordered table-sm" style="margin:0;font-size:11.5px;">
          <thead><tr><th>ID</th><th>Aksi</th><th>Jig</th><th>Slot</th><th>Work Order</th><th>Item</th><th class="text-right">Qty</th><th>Masuk</th><th>Keluar</th><th>Operator</th></tr></thead>
          <tbody>${trs}</tbody>
        </table>
      `);
    }
  }

  function submit_jig_scan(jig_id, qty, override_reason, onSuccess) {
    const cachedWo = getCachedWo();
    frappe.call({
      method: "incl_custom.manufacturing_controls.scan_pu_rack",
      args: {
        jig_id,
        work_order: cachedWo ? cachedWo.name : "",
        qty: qty || 42,
        override_reason: override_reason || "",
      },
      freeze: true,
      callback(r) {
        if (r.message && r.message.ok) {
          frappe.show_alert({
            message: __("{0} berhasil: {1} ({2}) • {3} pcs", [r.message.action, r.message.jig, r.message.slot, r.message.qty]),
            indicator: "green",
          });
          state = r.message.state;
          render();
          if (onSuccess) onSuccess();
        }
      },
    });
  }

  function open_wo_picker() {
    const woOptions = (state && state.open_work_orders ? state.open_work_orders : []).map((w) => w.name);
    const d = new frappe.ui.Dialog({
      title: __("Pilih / Input Work Order Aktif (Simpan di Cache)"),
      fields: [
        { fieldname: "wo_select", fieldtype: "Select", label: __("Work Order Terbuka"), options: ["", ...woOptions] },
        { fieldname: "wo_text", fieldtype: "Data", label: __("Atau Scan / Ketik QR Work Order") },
      ],
      primary_action_label: __("Simpan ke Cache"),
      primary_action(vals) {
        const input = (vals.wo_text || vals.wo_select || "").trim();
        if (!input) {
          frappe.msgprint(__("Pilih atau ketik Work Order."));
          return;
        }
        frappe.call({
          method: "incl_custom.manufacturing_controls.resolve_work_order_qr",
          args: { wo_input: input },
          callback(r) {
            if (r.message) {
              setCachedWo(r.message);
              frappe.show_alert({ message: __("Work Order aktif disimpan: {0}", [r.message.name]), indicator: "blue" });
              d.hide();
            }
          },
        });
      },
    });
    d.show();
  }

  function open_manual_modal(defaultJig, isOut) {
    const cachedWo = getCachedWo();
    if (!isOut && !cachedWo) {
      frappe.msgprint(__("Silakan Scan / Pilih Work Order terlebih dahulu (disimpan di cache)."));
      open_wo_picker();
      return;
    }
    const jigVal = defaultJig || (isOut ? state.next_out_jig : state.next_in_jig);
    const d = new frappe.ui.Dialog({
      title: isOut ? __("Proses OUT Rak PU Curing") : __("Proses IN / OUT Jig Curing"),
      fields: [
        { fieldname: "jig_id", fieldtype: "Data", label: __("Kode QR Jig (e.g. JIG-01)"), reqd: 1, default: jigVal },
        { fieldname: "qty", fieldtype: "Int", label: __("Qty Unit CCU per Jig"), default: 42, hidden: isOut ? 1 : 0 },
        { fieldname: "override_reason", fieldtype: "Small Text", label: __("Alasan Force Out (Admin Only, min 5 char)"), hidden: state && state.is_admin ? 0 : 1 },
      ],
      primary_action_label: isOut ? __("Proses OUT") : __("Proses Scan"),
      primary_action(vals) {
        submit_jig_scan(vals.jig_id, vals.qty, vals.override_reason, () => d.hide());
      },
    });
    d.show();
  }

  function stop_camera() {
    if (activeQrScanner) {
      try {
        activeQrScanner.stop().then(() => activeQrScanner.clear()).catch(() => {});
      } catch (e) {}
      activeQrScanner = null;
    }
  }

  function open_camera_scanner(mode) {
    if (mode === "JIG" && !getCachedWo()) {
      // Allow OUT even without cached WO, but warn user if scanning IN
      frappe.show_alert({ message: __("Tips: Scan Work Order dulu jika ingin proses IN"), indicator: "orange" });
    }
    const d = new frappe.ui.Dialog({
      title: mode === "WO" ? __("Scan QR Work Order (Kamera)") : __("Scan QR Jig Curing (Kamera)"),
      fields: [{ fieldname: "cam_html", fieldtype: "HTML", options: '<div id="cl-qr-reader"></div><div id="cl-qr-status" class="text-center text-muted" style="margin-top:8px;font-size:12px;">Membuka kamera...</div>' }],
      onhide() { stop_camera(); },
    });
    d.show();

    frappe.require("/assets/incl_custom/js/html5-qrcode.min.js", () => {
      try {
        const html5Qr = new Html5Qrcode("cl-qr-reader");
        activeQrScanner = html5Qr;
        html5Qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            stop_camera();
            const txt = String(decodedText || "").trim();
            if (mode === "WO") {
              frappe.call({
                method: "incl_custom.manufacturing_controls.resolve_work_order_qr",
                args: { wo_input: txt },
                callback(r) {
                  if (r.message) {
                    setCachedWo(r.message);
                    frappe.show_alert({ message: __("Work Order aktif: {0}", [r.message.name]), indicator: "blue" });
                    d.hide();
                  }
                },
              });
            } else {
              submit_jig_scan(txt, 42, "", () => d.hide());
            }
          },
          () => {}
        ).then(() => {
          $("#cl-qr-status").text(mode === "WO" ? "Arahkan kamera ke QR Work Order..." : "Arahkan kamera ke QR Jig (JIG-01..42)...");
        }).catch((err) => {
          $("#cl-qr-status").html(`<span class="text-danger">Kamera tidak tersedia: ${frappe.utils.escape_html(String(err))}</span>`);
        });
      } catch (e) {
        $("#cl-qr-status").html(`<span class="text-danger">Gagal memuat scanner kamera: ${frappe.utils.escape_html(String(e))}</span>`);
      }
    });
  }

  function load_state() {
    frappe.call({
      method: "incl_custom.manufacturing_controls.get_pu_rack_state",
      callback(r) {
        if (r.message) {
          state = r.message;
          render();
        }
      },
    });
  }

  $("#cl-btn-refresh").on("click", () => load_state());
  load_state();
  setInterval(() => {
    if ($container.is(":visible")) render();
  }, 15000);
};
