frappe.pages["pu-curing-rack"].on_page_load = function (wrapper) {
  const page = frappe.ui.make_app_page({
    parent: wrapper,
    title: "PU Curing Rack (12-Hour Gate)",
    single_column: true,
  });

  page.set_primary_action(__("Scan IN / OUT Jig"), () => open_scan_modal());
  page.set_secondary_action(__("Refresh"), () => load_state());

  const style = `
    <style>
      .cl-rack-wrap { padding: 12px 4px; }
      .cl-rack-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 10px;
        margin-bottom: 16px;
      }
      .cl-stat-card {
        background: var(--card-bg, #fff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 10px;
        padding: 12px 14px;
      }
      .cl-stat-lbl { font-size: 11px; text-transform: uppercase; color: var(--text-muted, #64748b); font-weight: 600; letter-spacing: .4px; }
      .cl-stat-val { font-size: 20px; font-weight: 800; margin-top: 4px; color: var(--text-color, #0f172a); }
      .cl-stat-val.in { color: #0284c7; }
      .cl-stat-val.out { color: #059669; }
      .cl-rack-layers {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 20px;
      }
      .cl-layer-card {
        background: var(--card-bg, #fff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 10px;
        padding: 10px 12px;
      }
      .cl-layer-hdr {
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 8px;
        color: var(--text-muted, #475569);
        display: flex;
        justify-content: space-between;
      }
      .cl-layer-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .cl-slot {
        border: 1.5px solid #cbd5e1;
        border-radius: 8px;
        padding: 8px 10px;
        cursor: pointer;
        transition: transform .12s, box-shadow .12s;
        background: #f8fafc;
        min-height: 74px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .cl-slot:hover { transform: translateY(-1px); box-shadow: 0 3px 10px rgba(0,0,0,.08); }
      .cl-slot.curing { background: #fffbeb; border-color: #f59e0b; }
      .cl-slot.ready { background: #ecfdf5; border-color: #10b981; }
      .cl-slot.next-in { box-shadow: 0 0 0 2px rgba(2, 132, 199, .35); border-color: #0284c7; }
      .cl-slot.next-out { box-shadow: 0 0 0 2px rgba(5, 150, 105, .4); }
      .cl-slot-top { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 12px; }
      .cl-slot-code { font-size: 10px; color: #64748b; font-weight: 600; }
      .cl-slot-mid { font-size: 11px; font-weight: 600; margin: 3px 0; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .cl-slot-btm { font-size: 10.5px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
      .cl-badge { padding: 1px 6px; border-radius: 999px; font-size: 9.5px; font-weight: 700; }
      .cl-badge-empty { background: #e2e8f0; color: #475569; }
      .cl-badge-curing { background: #fef3c7; color: #b45309; }
      .cl-badge-ready { background: #d1fae5; color: #047857; }
      .cl-log-card {
        background: var(--card-bg, #fff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 10px;
        padding: 12px;
      }
    </style>
  `;

  const $container = $(`${style}<div class="cl-rack-wrap">
    <div class="cl-rack-stats" id="cl-rack-stats"></div>
    <div class="cl-rack-layers" id="cl-rack-layers"></div>
    <div class="cl-log-card">
      <h5 style="margin-bottom:10px;font-weight:700;">Riwayat Aktivitas Rak PU Curing (Stock Entry)</h5>
      <div id="cl-rack-logs"></div>
    </div>
  </div>`).appendTo(page.main);

  let state = null;
  let timerHandle = null;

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
            mid = `${frappe.utils.escape_html(info.item_code || "")} &bull; ${info.qty} pcs`;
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
      open_scan_modal(j, !!info);
    });

    const logs = state.recent_logs || [];
    if (!logs.length) {
      $("#cl-rack-logs").html('<div class="text-muted">Belum ada transaksi masuk/keluar WIP Curing PU.</div>');
    } else {
      const trs = logs.map((l) => `
        <tr>
          <td><a href="/app/stock-entry/${encodeURIComponent(l.name)}">${l.name}</a></td>
          <td><span class="badge ${l.action === "IN" ? "badge-info" : "badge-success"}">${l.action}</span></td>
          <td><b>${frappe.utils.escape_html(l.custom_curing_jig || "-")}</b></td>
          <td>${frappe.utils.escape_html(l.custom_curing_slot || "-")}</td>
          <td>${frappe.utils.escape_html(l.work_order || "-")}</td>
          <td class="text-right">${l.qty || 0}</td>
          <td>${l.posting_date} ${String(l.posting_time || "").slice(0, 8)}</td>
        </tr>
      `).join("");
      $("#cl-rack-logs").html(`
        <table class="table table-bordered table-sm" style="margin:0;font-size:12px;">
          <thead><tr><th>Stock Entry</th><th>Aksi</th><th>Jig</th><th>Slot</th><th>Work Order</th><th class="text-right">Qty</th><th>Waktu</th></tr></thead>
          <tbody>${trs}</tbody>
        </table>
      `);
    }
  }

  function open_scan_modal(defaultJig, isOut) {
    const jigVal = defaultJig || (isOut ? state.next_out_jig : state.next_in_jig);
    const woOptions = (state.open_work_orders || []).map((w) => w.name);

    const d = new frappe.ui.Dialog({
      title: isOut ? __("Scan OUT Rak PU Curing") : __("Scan IN / OUT Rak PU Curing"),
      fields: [
        {
          fieldname: "jig_id",
          fieldtype: "Data",
          label: __("Jig Code (e.g. JIG-01)"),
          reqd: 1,
          default: jigVal,
        },
        {
          fieldname: "work_order",
          fieldtype: "Select",
          label: __("Work Order (Wajib untuk IN)"),
          options: ["", ...woOptions],
          hidden: isOut ? 1 : 0,
        },
        {
          fieldname: "serial_nos",
          fieldtype: "Small Text",
          label: __("Serial No / QR 24-Hex (pisahkan baris baru / koma, untuk IN)"),
          hidden: isOut ? 1 : 0,
        },
        {
          fieldname: "override_reason",
          fieldtype: "Small Text",
          label: __("Force Out Reason (Admin Only, min 5 karakter)"),
          hidden: state.is_admin ? 0 : 1,
        },
      ],
      primary_action_label: isOut ? __("Proses OUT") : __("Proses Scan"),
      primary_action(vals) {
        frappe.call({
          method: "incl_custom.manufacturing_controls.scan_pu_rack",
          args: vals,
          freeze: true,
          callback(r) {
            if (r.message && r.message.ok) {
              frappe.show_alert({
                message: __("{0} berhasil: {1} ({2}) via {3}", [r.message.action, r.message.jig, r.message.slot, r.message.stock_entry]),
                indicator: "green",
              });
              state = r.message.state;
              render();
              d.hide();
            }
          },
        });
      },
    });
    d.show();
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

  load_state();
  timerHandle = setInterval(() => {
    if ($container.is(":visible")) render();
  }, 15000);
};
