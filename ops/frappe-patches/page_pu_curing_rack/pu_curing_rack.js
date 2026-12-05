frappe.pages["pu-curing-rack"].on_page_load = function (wrapper) {
  const page = frappe.ui.make_app_page({
    parent: wrapper,
    title: "Kontrol Curing PU",
    single_column: true,
  });

  const WO_CACHE_KEY = "cl_pu_rack_active_wo_v1";

  page.set_primary_action(__("Scan QR Jig (Kamera)"), () => open_camera_scanner("JIG"));
  page.set_secondary_action(__("Input Manual Jig"), () => open_manual_modal());

  function ensureSidebarCustomizeBtn() {
    const $top = $(".body-sidebar-container .body-sidebar .body-sidebar-top");
    if (!$top.length) return;
    let $item = $("#cl-nav-customize-wrap");
    if (!$item.length) {
      $item = $(`
        <div class="sidebar-item-container" id="cl-nav-customize-wrap" style="margin-top:4px;">
          <div class="standard-sidebar-item" id="cl-btn-customize" style="cursor:pointer;">
            <a class="item-anchor" title="Customize Grid &amp; Layer">
              <span class="sidebar-item-icon"><i class="fa fa-sliders"></i></span>
              <span class="sidebar-item-label">Customize</span>
            </a>
          </div>
        </div>
      `).appendTo($top);
      $item.find("#cl-btn-customize").on("click", (e) => {
        e.preventDefault();
        open_settings_modal();
      });
    }
    const route = (frappe.get_route_str && frappe.get_route_str()) || window.location.pathname;
    $item.toggle(String(route).includes("pu-curing-rack"));
  }

  ensureSidebarCustomizeBtn();
  if (frappe.router && frappe.router.on) {
    frappe.router.on("change", () => setTimeout(ensureSidebarCustomizeBtn, 80));
  }

  const style = `
    <style>
      body[data-route*="pu-curing-rack"] .container,
      body[data-route*="pu-curing-rack"] .page-container .container,
      body[data-route*="pu-curing-rack"] .layout-main-section-wrapper {
        max-width: 100% !important;
        width: 100% !important;
      }
      .cl-keep-wrap {
        --bg: #f1f5f9;
        --bg-card: #ffffff;
        --border-color: #cbd5e1;
        --text-main: #0f172a;
        --text-muted: #64748b;
        --accent-blue: #2563eb;
        --steel: #64748b;
        padding: 10px 4px;
        color: var(--text-main);
      }
      .cl-wo-banner {
        background: #eff6ff;
        border: 1.5px solid #93c5fd;
        border-radius: 12px;
        padding: 10px 14px;
        margin-bottom: 12px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .cl-wo-banner.empty { background: #fef2f2; border-color: #fca5a5; }
      .cl-wo-actions { display: flex; gap: 6px; flex-wrap: wrap; }

      .rack-dash-split { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: 14px; align-items: start; }
      .rack-dash-left { min-width: 0; }
      .rack-dash-right { position: sticky; top: 12px; min-width: 0; }
      @media (max-width: 1100px) {
        .rack-dash-split { grid-template-columns: 1fr; }
        .rack-dash-right { position: static; }
      }

      .rack-stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
      @media (max-width: 640px) { .rack-stats-grid { grid-template-columns: repeat(2, 1fr); } }
      .rack-stat-card {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: 10px;
        padding: 10px 12px;
        box-shadow: 0 2px 8px rgba(15,23,42,0.04);
      }
      .rack-stat-card .stat-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); letter-spacing: .3px; }
      .rack-stat-card .stat-value { font-size: 20px; font-weight: 800; margin-top: 2px; }
      .rack-stat-card .stat-value.in { color: #0284c7; }
      .rack-stat-card .stat-value.out { color: #059669; }

      .rack-layer-card {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: 12px;
        padding: 10px 12px;
        margin-bottom: 10px;
      }
      .rack-layer-hdr { font-size: 12px; font-weight: 800; margin-bottom: 8px; color: #334155; display: flex; justify-content: space-between; }
      .rack-layer-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }

      .rack-slot {
        border-radius: 12px;
        padding: 10px 10px 8px;
        min-height: 92px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 4px;
        cursor: pointer;
        border: 1px solid #e2e8f0;
        transition: all .2s ease;
        background: #ffffff;
        box-shadow: 0 2px 8px rgba(15,23,42,0.04);
      }
      .rack-slot:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
      .rack-slot.state-empty { background: #fffbeb; border-color: #fde68a; }
      .rack-slot.state-empty .rack-slot-title { color: #d97706; }
      .rack-slot.state-process { background: #fff7ed; border-color: #fed7aa; }
      .rack-slot.state-process .rack-slot-title { color: #ea580c; }
      .rack-slot.state-ready { background: #ecfdf5; border-color: #a7f3d0; }
      .rack-slot.state-ready .rack-slot-title { color: #059669; }
      .rack-slot.next-to-put { border: 2px solid #0ea5e9 !important; box-shadow: 0 0 0 2px rgba(14,165,233,.2); }
      .rack-slot.next-to-pick { border: 2px solid #059669 !important; box-shadow: inset 0 0 0 2px rgba(5,150,105,.3), 0 0 12px rgba(5,150,105,.2) !important; }
      .rack-slot-top { display: flex; justify-content: space-between; align-items: center; gap: 4px; }
      .rack-slot-title { font-weight: 800; font-size: 11.5px; }
      .rack-slot-tag { font-size: 10px; color: var(--text-muted); font-weight: 700; background: #f1f5f9; padding: 1px 6px; border-radius: 6px; }
      .rack-slot-jig { font-size: 11px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-main); }
      .rack-slot-timer { font-size: 10.5px; font-weight: 800; display: flex; justify-content: space-between; align-items: center; }

      /* ── RACK 3D STAGE (Ported from C:\\app-erp\\keeping) ── */
      .rack-3d-card {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 4px 16px rgba(15,23,42,0.06);
      }
      .rack-3d-hdr {
        padding: 10px 12px;
        border-bottom: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: 800;
        font-size: 12.5px;
      }
      .rack-3d-stage {
        width: 100%;
        height: 490px;
        position: relative;
        perspective: 1600px;
        touch-action: none;
        cursor: grab;
        overflow: hidden;
        background: linear-gradient(180deg, #f1f5f9 0%, #ffffff 100%);
      }
      .rack-3d-stage:active { cursor: grabbing; }
      .rack-3d-world { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform-style: preserve-3d; }
      .rack-3d-b3 { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-style: preserve-3d; }
      .rack-3d-f { position: absolute; backface-visibility: hidden; box-sizing: border-box; }
      .rack-3d-post .rack-3d-f, .rack-3d-plate .rack-3d-f { background: #64748b; border: 1px solid rgba(0,0,0,.25); }
      .rack-3d-plate .rack-3d-f { opacity: .92; }
      .rack-3d-box { cursor: pointer; }
      .rack-3d-box .rack-3d-f {
        background: #94a3b8;
        border: 1px solid rgba(0,0,0,.25);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        font: 700 10px system-ui, sans-serif;
        transition: filter .2s;
      }
      .rack-3d-box .rack-3d-ft, .rack-3d-box .rack-3d-fk { filter: brightness(1.12); }
      .rack-3d-box .rack-3d-fl, .rack-3d-box .rack-3d-fr { filter: brightness(.82); }
      .rack-3d-box .rack-3d-fb, .rack-3d-box .rack-3d-fd { filter: brightness(.68); }
      .rack-3d-box.empty .rack-3d-f { background: #cbd5e1; border-color: #94a3b8; color: #475569; }
      .rack-3d-box.process .rack-3d-f { background: #f59e0b; border-color: #d97706; color: #fff; }
      .rack-3d-box.ready .rack-3d-f { background: #059669; border-color: #047857; color: #fff; }
      .rack-3d-box.next-to-put .rack-3d-f { border: 2px solid #0ea5e9 !important; box-shadow: 0 0 12px #0ea5e9; }
      .rack-3d-box.next-to-pick .rack-3d-f { border: 2px solid #059669 !important; box-shadow: 0 0 14px #059669; }
      .rack-3d-rowtag .rack-3d-f {
        background: #0b0f19; border: 2px solid #22d3ee; color: #fff;
        display: flex; align-items: center; justify-content: center;
        font: 800 11px system-ui, sans-serif;
      }
      .rack-3d-controls { position: absolute; bottom: 10px; left: 10px; display: flex; gap: 5px; z-index: 10; flex-wrap: wrap; }
      .rack-3d-controls button {
        background: rgba(255,255,255,0.95); border: 1px solid var(--border-color); border-radius: 6px;
        padding: 4px 8px; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      .rack-3d-controls button:hover, .rack-3d-controls button.on { background: var(--accent-blue); color: #fff; border-color: var(--accent-blue); }
      .rack-3d-legend {
        position: absolute; bottom: 10px; right: 10px; display: flex; gap: 8px; font-size: 10px;
        background: rgba(255,255,255,0.92); padding: 5px 8px; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      }
      .rack-3d-legend span { display: flex; align-items: center; gap: 4px; font-weight: 600; }
      .rack-3d-legend .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }

      .rack3d-viewcube { position: absolute; top: 10px; right: 10px; width: 74px; height: 74px; perspective: 460px; z-index: 10; }
      .rack3d-vc-cube { position: absolute; inset: 12px; transform-style: preserve-3d; transition: transform .3s ease; }
      .rack3d-vc-face {
        position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px;
        display: flex; align-items: center; justify-content: center; font: 700 9px system-ui, sans-serif;
        color: #0f172a; background: rgba(255,255,255,.92); border: 1px solid var(--border-color);
        border-radius: 4px; backface-visibility: hidden; cursor: pointer; user-select: none;
      }
      .rack3d-vc-face:hover { background: var(--accent-blue); color: #fff; }
      .rack3d-vc-face.vc-belakang { transform: translateZ(24px); }
      .rack3d-vc-face.vc-depan { transform: rotateY(180deg) translateZ(24px); }
      .rack3d-vc-face.vc-kanan { transform: rotateY(-90deg) translateZ(24px); }
      .rack3d-vc-face.vc-kiri { transform: rotateY(90deg) translateZ(24px); }
      .rack3d-vc-face.vc-atas { transform: rotateX(90deg) translateZ(24px); }
      .rack3d-vc-face.vc-bawah { transform: rotateX(-90deg) translateZ(24px); }

      .cl-log-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 12px; margin-top: 14px; overflow-x: auto; }
      #cl-qr-reader { width: 100%; max-width: 420px; margin: 0 auto; border-radius: 8px; overflow: hidden; }
    </style>
  `;

  const $container = $(`${style}<div class="cl-keep-wrap">
    <div id="cl-wo-banner"></div>
    <div class="rack-stats-grid" id="cl-rack-stats"></div>
    <div class="rack-dash-split">
      <div class="rack-dash-left" id="cl-rack-layers"></div>
      <div class="rack-dash-right">
        <div class="rack-3d-card">
          <div class="rack-3d-hdr">
            <span id="cl-r3d-title">Visualisasi Rak PU 3D</span>
            <span style="font-size:10.5px;color:#64748b;">Drag untuk putar • Klik kotak untuk scan</span>
          </div>
          <div class="rack-3d-stage" id="rack3d-stage">
            <div class="rack-3d-world" id="rack3d-world"></div>
            <div class="rack3d-viewcube" id="rack3d-viewcube">
              <div class="rack3d-vc-cube" id="rack3d-vc-cube">
                <div class="rack3d-vc-face vc-belakang" data-view="belakang">Belakang</div>
                <div class="rack3d-vc-face vc-depan" data-view="depan">Depan</div>
                <div class="rack3d-vc-face vc-kanan" data-view="kanan">Kanan</div>
                <div class="rack3d-vc-face vc-kiri" data-view="kiri">Kiri</div>
                <div class="rack3d-vc-face vc-atas" data-view="atas">Atas</div>
                <div class="rack3d-vc-face vc-bawah" data-view="bawah">Bawah</div>
              </div>
            </div>
            <div class="rack-3d-controls">
              <button type="button" id="r3d-iso">ISO</button>
              <button type="button" id="r3d-reset">Reset</button>
              <button type="button" id="r3d-zin">+</button>
              <button type="button" id="r3d-zout">-</button>
              <button type="button" id="r3d-auto">Auto</button>
            </div>
            <div class="rack-3d-legend">
              <span><i class="dot" style="background:#cbd5e1"></i>Kosong</span>
              <span><i class="dot" style="background:#f59e0b"></i>Curing &lt;12j</span>
              <span><i class="dot" style="background:#059669"></i>Ready &ge;12j</span>
            </div>
          </div>
        </div>
      </div>
    </div>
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
  const r3d = { rx: -22, ry: -145, zoom: 1.0, auto: false, centerY: 0, boxes: [], raf: null };

  function getCachedWo() {
    try { return JSON.parse(localStorage.getItem(WO_CACHE_KEY) || "null"); } catch (e) { return null; }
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
    const qtyPerJig = state ? (state.default_qty_per_jig || 42) : 42;
    if (!wo) {
      $("#cl-wo-banner").html(`
        <div class="cl-wo-banner empty">
          <div>
            <b>Work Order Aktif (Cache):</b> <span class="text-danger">Belum dipilih</span>
            <div class="text-muted" style="font-size:11px;">Scan QR Work Order 1 kali saja — tersimpan otomatis di cache perangkat ini.</div>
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
          <div>
            <b>Work Order Aktif (Cache):</b> <span style="font-weight:800;color:#1d4ed8;">${frappe.utils.escape_html(wo.name)}</span>
            &nbsp;&bull;&nbsp; <b>Item:</b> ${frappe.utils.escape_html(wo.production_item || "-")}
            &nbsp;&bull;&nbsp; <b>Qty/Jig:</b> ${qtyPerJig} unit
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
    return { ready: false, text: `Sisa ${Math.floor(rem / 3600)}j ${Math.floor((rem % 3600) / 60)}m` };
  }

  /* ── 3D RACK RENDERER (Ported from 07-rack3d.js) ── */
  function r3dMk(w, h, d, x, y, z, cls, label) {
    const world = document.getElementById("rack3d-world");
    if (!world) return null;
    const el = document.createElement("div");
    el.className = "rack-3d-b3 " + cls;
    el.style.transform = `translate3d(${x}px,${y + r3d.centerY}px,${z}px)`;
    const faces = [
      ["fk", w, h, `translateZ(${d / 2}px)`],
      ["fb", w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
      ["fl", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`],
      ["fr", d, h, `rotateY(90deg) translateZ(${w / 2}px)`],
      ["ft", w, d, `rotateX(90deg) translateZ(${h / 2}px)`],
      ["fd", w, d, `rotateX(-90deg) translateZ(${h / 2}px)`],
    ];
    for (const [n, fw, fh, t] of faces) {
      const f = document.createElement("div");
      f.className = "rack-3d-f rack-3d-" + n;
      f.style.cssText = `width:${fw}px;height:${fh}px;left:${-fw / 2}px;top:${-fh / 2}px;transform:${t}`;
      if (label && (n === "fk" || n === "fb")) f.textContent = label;
      el.appendChild(f);
    }
    world.appendChild(el);
    return el;
  }

  function r3dDraw() {
    const stage = document.getElementById("rack3d-stage");
    const world = document.getElementById("rack3d-world");
    if (stage && world) {
      const refW = r3d.refW || 380, refH = r3d.refH || 520;
      const scale = Math.min((stage.clientWidth || 380) / refW, (stage.clientHeight || 490) / refH);
      world.style.transform = `scale(${scale * r3d.zoom}) rotateX(${r3d.rx}deg) rotateY(${r3d.ry}deg)`;
    }
    const cube = document.getElementById("rack3d-vc-cube");
    if (cube) cube.style.transform = `rotateX(${r3d.rx}deg) rotateY(${r3d.ry}deg)`;
  }

  function r3dBuild() {
    const world = document.getElementById("rack3d-world");
    if (!world || !state) return;
    world.innerHTML = "";
    const L = state.layers || 7, rows = state.rows || ["A", "B"], cols = state.cols || 3;
    const R = rows.length, C = cols, perLayer = R * C;
    const maxJigs = state.max_jigs || (L * perLayer);
    const W = 52, H = 36, D = 52, G = 10, PITCH = 64;
    const rackW = C * W + (C + 1) * G, rackD = R * D + (R + 1) * G;
    r3d.centerY = (L * PITCH) / 2;
    r3d.refW = Math.max(360, Math.hypot(rackW, rackD) * 1.25);
    r3d.refH = Math.max(420, (L * PITCH + 20) * 1.12);

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      r3dMk(6, L * PITCH + 6, 6, (sx * rackW) / 2, (6 - L * PITCH) / 2, (sz * rackD) / 2, "rack-3d-post");
    }
    for (let l = 0; l <= L; l++) {
      r3dMk(rackW, 5, rackD, 0, -l * PITCH + 2.5, 0, "rack-3d-plate");
    }

    r3d.boxes = [];
    for (let l = 0; l < L; l++) {
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const layerNum = L - l;
          const rowLetter = rows[r];
          const slotCol = c + 1;
          const g = (layerNum - 1) * perLayer + r * C + slotCol;
          if (g > maxJigs) continue;
          const jig = "JIG-" + String(g).padStart(2, "0");
          const slotKey = `L${layerNum}-${rowLetter}${slotCol}`;
          const info = (state.active_slots || {})[slotKey];

          let boxCls = "rack-3d-box ";
          if (info) {
            const rem = fmtRemain(info.start_time, state.standard_hours);
            boxCls += rem.ready ? "ready" : "process";
            if (jig === state.next_out_jig) boxCls += " next-to-pick";
          } else {
            boxCls += "empty";
            if (jig === state.next_in_jig) boxCls += " next-to-put";
          }

          const x = rackW / 2 - G - W / 2 - c * (W + G);
          const z = -rackD / 2 + G + D / 2 + r * (D + G);
          const y = -l * PITCH - H / 2;
          const el = r3dMk(W, H, D, x, y, z, boxCls, String(g).padStart(2, "0"));
          if (el) {
            el.addEventListener("click", (ev) => {
              ev.stopPropagation();
              open_manual_modal(jig, !!info);
            });
            r3d.boxes.push(el);
          }
        }
      }
    }
    const midY = -((L - 1) * PITCH) / 2 - H / 2;
    const tagX = -(rackW / 2 + 52);
    rows.forEach((letter, idx) => {
      const z = -rackD / 2 + G + D / 2 + idx * (D + G);
      const lbl = letter === "A" ? "Depan" : (letter === "B" ? "Belakang" : `Baris ${letter}`);
      r3dMk(86, 22, 8, tagX, midY, z, "rack-3d-rowtag", lbl);
    });
    r3dDraw();
  }

  function init3dInteractions() {
    const stage = document.getElementById("rack3d-stage");
    if (!stage || stage.dataset.bound) return;
    stage.dataset.bound = "1";
    let drag = null;
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".rack3d-viewcube") || e.target.closest(".rack-3d-controls")) return;
      drag = { x: e.clientX, y: e.clientY, rx: r3d.rx, ry: r3d.ry };
    });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      r3d.rx = Math.max(-85, Math.min(25, drag.rx - (e.clientY - drag.y) * 0.4));
      r3d.ry = drag.ry + (e.clientX - drag.x) * 0.45;
      r3dDraw();
    });
    window.addEventListener("pointerup", () => { drag = null; });
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      r3d.zoom = Math.max(0.6, Math.min(2.0, r3d.zoom * (e.deltaY < 0 ? 1.08 : 0.92)));
      r3dDraw();
    }, { passive: false });

    const views = { depan: [-20, -180], belakang: [-20, 0], kiri: [-20, -90], kanan: [-20, 90], atas: [-85, -180], bawah: [5, -180] };
    document.querySelectorAll(".rack3d-vc-face").forEach((el) => {
      el.addEventListener("click", () => {
        const v = views[el.dataset.view];
        if (v) { r3d.rx = v[0]; r3d.ry = v[1]; r3dDraw(); }
      });
    });
    $("#r3d-iso").on("click", () => { r3d.rx = -25; r3d.ry = -135; r3dDraw(); });
    $("#r3d-reset").on("click", () => { r3d.rx = -22; r3d.ry = -145; r3d.zoom = 1.0; r3dDraw(); });
    $("#r3d-zin").on("click", () => { r3d.zoom = Math.min(2.0, r3d.zoom * 1.15); r3dDraw(); });
    $("#r3d-zout").on("click", () => { r3d.zoom = Math.max(0.6, r3d.zoom * 0.85); r3dDraw(); });
    $("#r3d-auto").on("click", function () {
      r3d.auto = !r3d.auto;
      $(this).toggleClass("on", r3d.auto);
      if (r3d.auto) {
        const tick = () => {
          if (!r3d.auto) return;
          r3d.ry += 0.35;
          r3dDraw();
          r3d.raf = requestAnimationFrame(tick);
        };
        r3d.raf = requestAnimationFrame(tick);
      } else if (r3d.raf) {
        cancelAnimationFrame(r3d.raf);
      }
    });
  }

  function render() {
    renderWoBanner();
    if (!state) return;
    const activeEntries = Object.values(state.active_slots || {});
    const readyCount = activeEntries.filter((s) => fmtRemain(s.start_time, state.standard_hours).ready).length;

    $("#cl-rack-stats").html(`
      <div class="rack-stat-card"><div class="stat-label">Next IN (FIFO)</div><div class="stat-value in">${state.next_in_jig}</div></div>
      <div class="rack-stat-card"><div class="stat-label">Next OUT (FIFO)</div><div class="stat-value out">${state.next_out_jig}</div></div>
      <div class="rack-stat-card"><div class="stat-label">Jig Aktif di Rak</div><div class="stat-value">${activeEntries.length} / ${state.max_jigs}</div></div>
      <div class="rack-stat-card"><div class="stat-label">Siap OUT (&ge; ${state.standard_hours}j)</div><div class="stat-value out">${readyCount}</div></div>
    `);

    const layers = state.layers || 7, rows = state.rows || ["A", "B"], cols = state.cols || 3, perLayer = rows.length * cols;
    const maxJigs = state.max_jigs || (layers * perLayer);
    $("#cl-r3d-title").html(`Visualisasi Rak PU 3D (${layers} Layer &times; ${perLayer} Jig)`);
    $("#cl-side-cfg-summary").html(
      `Layer: <b>${layers}</b><br>Grid: <b>${rows.length} Baris &times; ${cols} Kolom</b><br>Max Jigs: <b>${maxJigs}</b><br>Curing: <b>${state.standard_hours} Jam</b><br>Qty/Jig: <b>${state.default_qty_per_jig || 42} Unit</b>`
    );

    let layersHtml = "";
    for (let l = 1; l <= layers; l++) {
      let slotsHtml = "";
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        for (let c = 1; c <= cols; c++) {
          const g = (l - 1) * perLayer + rIdx * cols + c;
          if (g > maxJigs) continue;
          const jig = "JIG-" + String(g).padStart(2, "0");
          const slotKey = `L${l}-${rows[rIdx]}${c}`;
          const info = (state.active_slots || {})[slotKey];

          let cls = "rack-slot ";
          let jigText = '<span style="color:#94a3b8;font-weight:500;">Kosong</span>';
          let timerText = "<span>IDLE</span>";

          if (info) {
            const rem = fmtRemain(info.start_time, state.standard_hours);
            cls += rem.ready ? "state-ready" : "state-process";
            if (jig === state.next_out_jig) cls += " next-to-pick";
            jigText = `${frappe.utils.escape_html(info.work_order || info.item_code || "")} &bull; ${info.qty} pcs`;
            timerText = `<span>${rem.text}</span>`;
          } else {
            cls += "state-empty";
            if (jig === state.next_in_jig) {
              cls += " next-to-put";
              timerText = '<span style="color:#0284c7;">NEXT IN</span>';
            }
          }
          slotsHtml += `
            <div class="${cls}" data-jig="${jig}" data-slot="${slotKey}">
              <div class="rack-slot-top"><span class="rack-slot-title">${jig}</span><span class="rack-slot-tag">${slotKey}</span></div>
              <div class="rack-slot-jig">${jigText}</div>
              <div class="rack-slot-timer">${timerText}</div>
            </div>
          `;
        }
      }
      layersHtml += `
        <div class="rack-layer-card">
          <div class="rack-layer-hdr"><span>LAYER ${l}</span><span>${rows.join(" / ")} &times; ${cols}</span></div>
          <div class="rack-layer-grid" style="grid-template-columns:repeat(${cols}, 1fr);">${slotsHtml}</div>
        </div>
      `;
    }
    $("#cl-rack-layers").html(layersHtml);
    $(".rack-slot").on("click", function () {
      const slot = $(this).data("slot");
      open_manual_modal($(this).data("jig"), !!(state.active_slots || {})[slot]);
    });

    r3dBuild();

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
    const defQty = state ? (state.default_qty_per_jig || 42) : 42;
    frappe.call({
      method: "incl_custom.manufacturing_controls.scan_pu_rack",
      args: {
        jig_id,
        work_order: cachedWo ? cachedWo.name : "",
        qty: qty || defQty,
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
        if (!input) { frappe.msgprint(__("Pilih atau ketik Work Order.")); return; }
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
    const defQty = state ? (state.default_qty_per_jig || 42) : 42;
    const d = new frappe.ui.Dialog({
      title: isOut ? __("Proses OUT Rak PU Curing") : __("Proses IN / OUT Jig Curing"),
      fields: [
        { fieldname: "jig_id", fieldtype: "Data", label: __("Kode QR Jig (e.g. JIG-01)"), reqd: 1, default: jigVal },
        { fieldname: "qty", fieldtype: "Int", label: __("Qty Unit CCU per Jig"), default: defQty, hidden: isOut ? 1 : 0 },
        { fieldname: "override_reason", fieldtype: "Small Text", label: __("Alasan Force Out (Admin Only, min 5 char)"), hidden: state && state.is_admin ? 0 : 1 },
      ],
      primary_action_label: isOut ? __("Proses OUT") : __("Proses Scan"),
      primary_action(vals) {
        submit_jig_scan(vals.jig_id, vals.qty, vals.override_reason, () => d.hide());
      },
    });
    d.show();
  }

  function open_settings_modal() {
    if (!state) return;
    if (!state.is_admin) {
      frappe.msgprint(__("Pengaturan Customize Grid & Layer hanya untuk Admin (System Manager)."));
      return;
    }
    const d = new frappe.ui.Dialog({
      title: __("Customize Grid & Total Layer Rak PU"),
      fields: [
        { fieldname: "layers", fieldtype: "Int", label: __("Total Layer (1-50)"), reqd: 1, default: state.layers || 7 },
        { fieldname: "rows", fieldtype: "Int", label: __("Baris per Layer (1-24, e.g. 2 = A/B)"), reqd: 1, default: state.rows_n || 2 },
        { fieldname: "cols", fieldtype: "Int", label: __("Kolom per Layer (1-12)"), reqd: 1, default: state.cols || 3 },
        { fieldname: "max_jigs", fieldtype: "Int", label: __("Max Jigs Aktif"), reqd: 1, default: state.max_jigs || 42 },
        { fieldname: "standard_hours", fieldtype: "Float", label: __("Standar Curing (Jam)"), reqd: 1, default: state.standard_hours || 12 },
        { fieldname: "qty_per_jig", fieldtype: "Int", label: __("Qty Unit per Jig"), reqd: 1, default: state.default_qty_per_jig || 42 },
      ],
      primary_action_label: __("Simpan Pengaturan"),
      primary_action(vals) {
        frappe.call({
          method: "incl_custom.manufacturing_controls.update_pu_rack_settings",
          args: vals,
          freeze: true,
          callback(r) {
            if (r.message) {
              state = r.message;
              render();
              frappe.show_alert({ message: __("Pengaturan Grid & Layer berhasil diperbarui."), indicator: "green" });
              d.hide();
            }
          },
        });
      },
    });
    const recalcMax = () => {
      const l = parseInt(d.get_value("layers") || 1, 10);
      const r = parseInt(d.get_value("rows") || 1, 10);
      const c = parseInt(d.get_value("cols") || 1, 10);
      if (l > 0 && r > 0 && c > 0) d.set_value("max_jigs", l * r * c);
    };
    ["layers", "rows", "cols"].forEach((f) => {
      if (d.fields_dict[f] && d.fields_dict[f].$input) {
        d.fields_dict[f].$input.on("change", recalcMax);
      }
    });
    d.show();
  }

  function stop_camera() {
    if (activeQrScanner) {
      try { activeQrScanner.stop().then(() => activeQrScanner.clear()).catch(() => {}); } catch (e) {}
      activeQrScanner = null;
    }
  }

  function open_camera_scanner(mode) {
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
              submit_jig_scan(txt, state ? (state.default_qty_per_jig || 42) : 42, "", () => d.hide());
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

  init3dInteractions();
  $("#cl-btn-refresh").on("click", () => load_state());
  load_state();
  setInterval(() => {
    if ($container.is(":visible")) render();
  }, 15000);
};
