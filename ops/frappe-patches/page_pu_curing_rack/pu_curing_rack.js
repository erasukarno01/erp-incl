frappe.pages["pu-curing-rack"].on_page_load = function (wrapper) {
  const I18N = {
    en: {
      page_title: "PU Curing Rack",
      scan_jig_cam: "Scan Jig QR (Camera)",
      manual_jig: "Manual Jig Input",
      customize: "Customize",
      customize_title: "Customize Rack Grid & Layers",
      wo_cache_lbl: "Active Work Order (Cache):",
      wo_not_selected: "Not selected",
      wo_hint: "Scan Work Order QR once — saved automatically in this device's cache.",
      scan_wo_cam: "Scan WO QR (Camera)",
      scan_change_wo_cam: "Change WO (Camera)",
      pick_wo: "Select / Input WO",
      change_manual: "Change Manual",
      clear: "Clear",
      item: "Item",
      qty_per_jig_lbl: "Qty/Jig",
      unit: "units",
      next_in: "Next IN (FIFO)",
      next_out: "Next OUT (FIFO)",
      active_jigs: "Active Jigs",
      ready_out: "Ready OUT",
      empty: "Empty",
      idle: "IDLE",
      next_in_badge: "NEXT IN",
      layer: "LAYER",
      rack3d_title: "3D PU Rack View",
      rack3d_hint: "Drag to rotate • Click box to scan",
      legend_empty: "Empty",
      legend_curing: "Curing",
      legend_ready: "Ready",
      front: "Front",
      back: "Back",
      row_prefix: "Row",
      view_depan: "Front",
      view_belakang: "Back",
      view_kiri: "Left",
      view_kanan: "Right",
      view_atas: "Top",
      view_bawah: "Bottom",
      logs_title: "PU Curing Rack Activity Log",
      refresh: "Refresh",
      no_logs: "No PU Curing rack transactions yet.",
      col_id: "ID",
      col_action: "Action",
      col_jig: "Jig",
      col_slot: "Slot",
      col_wo: "Work Order",
      col_item: "Item",
      col_qty: "Qty",
      col_in: "Time IN",
      col_out: "Time OUT",
      col_op: "Operator",
      rem_prefix: "Left",
      ready_prefix: "READY",
      pick_wo_title: "Select / Input Active Work Order (Cached)",
      open_wo: "Open Work Orders",
      or_scan_wo: "Or Scan / Enter Work Order QR",
      save_cache: "Save to Cache",
      enter_wo_msg: "Please select or enter a Work Order.",
      wo_saved: "Active Work Order saved: {0}",
      need_wo_first: "Please scan or select a Work Order first (stored in cache).",
      modal_out_title: "Process OUT — PU Curing Rack",
      modal_scan_title: "Process IN / OUT — Curing Jig",
      jig_code_lbl: "Jig QR Code (e.g. JIG-01)",
      qty_ccu_lbl: "CCU Units per Jig",
      force_reason_lbl: "Force Out Reason (Admin Only, min 5 chars)",
      btn_out: "Process OUT",
      btn_scan: "Process Scan",
      scan_ok: "{0} succeeded: {1} ({2}) • {3} pcs",
      admin_only_cfg: "Customize Grid & Layer is restricted to Admin (System Manager).",
      f_layers: "Total Layers (1-50)",
      f_rows: "Rows per Layer (1-24, e.g. 2 = A/B)",
      f_cols: "Columns per Layer (1-12)",
      f_max_jigs: "Max Active Jigs",
      f_std_hours: "Standard Curing (Hours)",
      f_qty_jig: "Units per Jig",
      save_cfg: "Save Settings",
      cfg_saved: "Rack grid & layer settings updated.",
      cam_wo_title: "Scan Work Order QR (Camera)",
      cam_jig_title: "Scan Jig QR (Camera)",
      cam_opening: "Opening camera...",
      cam_point_wo: "Point camera at Work Order QR...",
      cam_point_jig: "Point camera at Jig QR (JIG-01..N)...",
      cam_unavail: "Camera unavailable:",
      cam_load_err: "Failed to load camera scanner:",
      customize_subtitle: "Configure physical rack dimensions, FIFO capacity, and curing duration.",
      back_to_rack: "Back to Rack",
      sec_dimensions: "Rack Dimensions",
      sec_curing: "Capacity & Curing Standard",
      live_preview: "Live Rack Preview",
      total_slots: "Total Jig Slots",
      total_ccu_cap: "Max CCU Capacity",
      per_layer: "Jigs / Layer",
      layer_preview_lbl: "Sample Layer 1 Grid",
      reset_btn: "Reset",
      sec_disabled: "Maintenance: Disable Layers & Jigs",
      disabled_layers_lbl: "Disable Entire Layers (click to toggle)",
      disabled_jigs_lbl: "Disable Individual Jigs (Damaged / Maintenance)",
      disabled_badge: "DISABLED",
      maint_lbl: "MAINT / OFF",
      jig_disabled_msg: "Jig {0} ({1}) is disabled (Damaged / Maintenance).",
      corr_section: "Admin Correction / Force Close",
      corr_start_lbl: "Correct IN Time (YYYY-MM-DD HH:MM:SS)",
      corr_wo_lbl: "Correct Work Order",
      corr_qty_lbl: "Correct Qty",
      corr_reason_lbl: "Correction / Void Reason (min 5 chars)",
      btn_save_corr: "Save Correction",
      btn_void_in: "Force Close / Void IN",
      corr_ok: "Correction saved for {0}.",
      void_ok: "Jig {0} voided / force closed.",
      target_slot_lbl: "Target Slot",
      expected_jig_lbl: "Expected Jig",
      scan_to_verify_hint: "Scan the physical Jig QR or type it manually to confirm it matches this slot.",
      jig_mismatch_title: "Jig & Slot Mismatch",
      jig_mismatch_msg: "Slot {0} expects <b>{1}</b>, but scanned/entered <b>{2}</b>. Please verify the physical Jig!",
      scan_btn_inline: "Scan Jig QR (Camera)",
    },
    id: {
      page_title: "PU Curing Rack",
      scan_jig_cam: "Scan QR Jig (Kamera)",
      manual_jig: "Input Manual Jig",
      customize: "Customize",
      customize_title: "Customize Grid & Total Layer Rak PU",
      wo_cache_lbl: "Work Order Aktif (Cache):",
      wo_not_selected: "Belum dipilih",
      wo_hint: "Scan QR Work Order 1 kali saja — tersimpan otomatis di cache perangkat ini.",
      scan_wo_cam: "Scan QR WO (Kamera)",
      scan_change_wo_cam: "Scan Ganti WO (Kamera)",
      pick_wo: "Pilih / Input WO",
      change_manual: "Ganti Manual",
      clear: "Clear",
      item: "Item",
      qty_per_jig_lbl: "Qty/Jig",
      unit: "unit",
      next_in: "Next IN (FIFO)",
      next_out: "Next OUT (FIFO)",
      active_jigs: "Jig Aktif di Rak",
      ready_out: "Siap OUT",
      empty: "Kosong",
      idle: "IDLE",
      next_in_badge: "NEXT IN",
      layer: "LAYER",
      rack3d_title: "Visualisasi Rak PU 3D",
      rack3d_hint: "Drag untuk putar • Klik kotak untuk scan",
      legend_empty: "Kosong",
      legend_curing: "Curing",
      legend_ready: "Ready",
      front: "Depan",
      back: "Belakang",
      row_prefix: "Baris",
      view_depan: "Depan",
      view_belakang: "Belakang",
      view_kiri: "Kiri",
      view_kanan: "Kanan",
      view_atas: "Atas",
      view_bawah: "Bawah",
      logs_title: "Riwayat Aktivitas Rak PU Curing",
      refresh: "Refresh",
      no_logs: "Belum ada transaksi rak PU Curing.",
      col_id: "ID",
      col_action: "Aksi",
      col_jig: "Jig",
      col_slot: "Slot",
      col_wo: "Work Order",
      col_item: "Item",
      col_qty: "Qty",
      col_in: "Masuk",
      col_out: "Keluar",
      col_op: "Operator",
      rem_prefix: "Sisa",
      ready_prefix: "READY",
      pick_wo_title: "Pilih / Input Work Order Aktif (Cache)",
      open_wo: "Work Order Terbuka",
      or_scan_wo: "Atau Scan / Ketik QR Work Order",
      save_cache: "Simpan ke Cache",
      enter_wo_msg: "Pilih atau ketik Work Order.",
      wo_saved: "Work Order aktif disimpan: {0}",
      need_wo_first: "Silakan Scan / Pilih Work Order terlebih dahulu (disimpan di cache).",
      modal_out_title: "Proses OUT Rak PU Curing",
      modal_scan_title: "Proses IN / OUT Jig Curing",
      jig_code_lbl: "Kode QR Jig (e.g. JIG-01)",
      qty_ccu_lbl: "Qty Unit CCU per Jig",
      force_reason_lbl: "Alasan Force Out (Admin Only, min 5 char)",
      btn_out: "Proses OUT",
      btn_scan: "Proses Scan",
      scan_ok: "{0} berhasil: {1} ({2}) • {3} pcs",
      admin_only_cfg: "Pengaturan Customize hanya untuk Admin (System Manager).",
      f_layers: "Total Layer (1-50)",
      f_rows: "Baris per Layer (1-24, e.g. 2 = A/B)",
      f_cols: "Kolom per Layer (1-12)",
      f_max_jigs: "Max Jigs Aktif",
      f_std_hours: "Standar Curing (Jam)",
      f_qty_jig: "Qty Unit per Jig",
      save_cfg: "Simpan Pengaturan",
      cfg_saved: "Pengaturan Grid & Layer berhasil diperbarui.",
      cam_wo_title: "Scan QR Work Order (Kamera)",
      cam_jig_title: "Scan QR Jig Curing (Kamera)",
      cam_opening: "Membuka kamera...",
      cam_point_wo: "Arahkan kamera ke QR Work Order...",
      cam_point_jig: "Arahkan kamera ke QR Jig (JIG-01..N)...",
      cam_unavail: "Kamera tidak tersedia:",
      cam_load_err: "Gagal memuat scanner kamera:",
      customize_subtitle: "Atur dimensi fisik rak, kapasitas FIFO, dan standar durasi curing.",
      back_to_rack: "Kembali ke Rak",
      sec_dimensions: "Dimensi Rak",
      sec_curing: "Kapasitas & Standar Curing",
      live_preview: "Pratinjau Rak Langsung",
      total_slots: "Total Slot Jig",
      total_ccu_cap: "Kapasitas Maks CCU",
      per_layer: "Jig / Layer",
      layer_preview_lbl: "Contoh Grid Layer 1",
      reset_btn: "Reset",
      sec_disabled: "Maintenance: Nonaktifkan Layer & Jig",
      disabled_layers_lbl: "Nonaktifkan Seluruh Layer (klik untuk toggle)",
      disabled_jigs_lbl: "Nonaktifkan Jig Tertentu (Rusak / Maintenance)",
      disabled_badge: "NONAKTIF",
      maint_lbl: "RUSAK / OFF",
      jig_disabled_msg: "Jig {0} ({1}) sedang dinonaktifkan (Rusak / Maintenance).",
      corr_section: "Koreksi Admin / Force Close",
      corr_start_lbl: "Koreksi Jam Masuk (YYYY-MM-DD HH:MM:SS)",
      corr_wo_lbl: "Koreksi Work Order",
      corr_qty_lbl: "Koreksi Qty",
      corr_reason_lbl: "Alasan Koreksi / Pembatalan (min 5 char)",
      btn_save_corr: "Simpan Koreksi",
      btn_void_in: "Force Close / Batal IN",
      corr_ok: "Koreksi berhasil disimpan untuk {0}.",
      void_ok: "Jig {0} dibatalkan / Force Close.",
      target_slot_lbl: "Target Slot",
      expected_jig_lbl: "Jig yang Diharapkan",
      scan_to_verify_hint: "Scan QR pada Jig fisik atau ketik manual untuk memastikan Jig dan Slot sesuai.",
      jig_mismatch_title: "Jig & Slot Tidak Sesuai",
      jig_mismatch_msg: "Slot {0} mengharapkan <b>{1}</b>, tetapi terbaca <b>{2}</b>. Periksa kembali Jig fisik!",
      scan_btn_inline: "Scan QR Jig (Kamera)",
    },
  };

  function getLang() {
    const lbl = ($("#st-lang-label").text() || "").trim().toLowerCase();
    if (lbl.startsWith("id")) return "id";
    if (lbl.startsWith("en")) return "en";
    const boot = ((window.frappe && frappe.boot && frappe.boot.lang) || "en").toLowerCase();
    return boot.startsWith("id") ? "id" : "en";
  }

  function t(key, args) {
    const lang = getLang();
    let str = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    if (Array.isArray(args)) {
      args.forEach((v, i) => { str = str.replace("{" + i + "}", v); });
    }
    return str;
  }

  const page = frappe.ui.make_app_page({
    parent: wrapper,
    title: t("page_title"),
    single_column: true,
  });

  const WO_CACHE_KEY = "cl_pu_rack_active_wo_v1";

  $(wrapper).find(".page-head").remove();
  document.title = t("page_title");

  let state = null;
  let activeTab = window.location.hash === "#customize" ? "customize" : "rack";

  function getRackSidebarItem() {
    const $items = $(".body-sidebar-top > .sidebar-items .standard-sidebar-item").not("#cl-btn-customize");
    let $match = $items.filter((_, el) => {
      const href = $(el).find("a.item-anchor").attr("href") || "";
      return href.includes("pu-curing-rack");
    });
    if (!$match.length) {
      $match = $items.filter((_, el) => $(el).text().trim().toLowerCase().includes("curing"));
    }
    return $match.first();
  }

  function updateSidebarActiveState() {
    const $cust = $("#cl-btn-customize");
    const $rack = getRackSidebarItem();
    if (activeTab === "customize") {
      $rack.removeClass("active-sidebar");
      $cust.addClass("active-sidebar");
    } else {
      $cust.removeClass("active-sidebar");
      $rack.addClass("active-sidebar");
    }
  }

  function setActiveTab(tab) {
    if (tab === "customize" && (!state || !state.is_admin)) {
      activeTab = "rack";
      if (state) frappe.msgprint(t("admin_only_cfg"));
    } else {
      activeTab = tab === "customize" ? "customize" : "rack";
    }
    try {
      const base = window.location.pathname + window.location.search;
      window.history.replaceState(null, "", activeTab === "customize" ? `${base}#customize` : base);
    } catch (e) {}
    if (activeTab === "customize") {
      $("#cl-view-rack").hide();
      $("#cl-view-customize").show();
      renderCustomizePage();
    } else {
      $("#cl-view-customize").hide();
      $("#cl-view-rack").show();
    }
    updateSidebarActiveState();
  }

  function ensureSidebarCustomizeBtn() {
    const $top = $(".body-sidebar-container .body-sidebar .body-sidebar-top");
    if (!$top.length) return;
    const $container = $top.children(".sidebar-items").length ? $top.children(".sidebar-items").first() : $top;
    let $item = $("#cl-nav-customize-wrap");
    const gearSvg = (frappe.utils && frappe.utils.icon)
      ? frappe.utils.icon("setting-gear", "md")
      : '<svg class="icon icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
    if (!$item.length) {
      $item = $(`
        <div class="sidebar-item-container" id="cl-nav-customize-wrap" item-name="cl-customize" item-public="1">
          <div class="standard-sidebar-item" id="cl-btn-customize">
            <a href="#customize" class="item-anchor" title="${t("customize_title")}">
              <span class="sidebar-item-icon">${gearSvg}</span>
              <span class="sidebar-item-label">${t("customize")}</span>
            </a>
          </div>
        </div>
      `).appendTo($container);
      $item.find("a.item-anchor").on("click", (e) => {
        e.preventDefault();
        setActiveTab("customize");
      });
    } else {
      if ($item.parent()[0] !== $container[0]) {
        $item.appendTo($container);
      }
      $item.find(".sidebar-item-label").text(t("customize"));
    }

    const $rackItem = getRackSidebarItem();
    if ($rackItem.length && !$rackItem.data("clRackBound")) {
      $rackItem.data("clRackBound", true);
      $rackItem.find("a.item-anchor").on("click", (e) => {
        const curRoute = (frappe.get_route_str && frappe.get_route_str()) || window.location.pathname;
        if (String(curRoute).includes("pu-curing-rack")) {
          e.preventDefault();
          setActiveTab("rack");
        }
      });
    }

    const route = (frappe.get_route_str && frappe.get_route_str()) || window.location.pathname;
    const isRackPage = String(route).includes("pu-curing-rack");
    const canCust = !!(state && state.is_admin);
    $item.toggle(isRackPage && canCust);
    if (isRackPage) updateSidebarActiveState();
  }

  ensureSidebarCustomizeBtn();
  if (frappe.router && frappe.router.on) {
    frappe.router.on("change", () => setTimeout(ensureSidebarCustomizeBtn, 80));
  }

  const style = `
    <style>
      #page-pu-curing-rack > .page-head {
        display: none !important;
      }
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

      .cl-cust-wrap { max-width: 960px; margin: 4px auto 24px; }
      .cl-cust-hdr {
        display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
        background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
        border: 1px solid var(--border-color); border-radius: 14px; padding: 14px 18px; margin-bottom: 14px;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
      }
      .cl-cust-hdr-left { display: flex; align-items: center; gap: 12px; }
      .cl-cust-icon {
        width: 40px; height: 40px; border-radius: 10px; background: #fef3c7; color: #b45309;
        display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        border: 1px solid #fde68a;
      }
      .cl-cust-title { font-size: 16px; font-weight: 800; color: var(--text-main); margin: 0; }
      .cl-cust-sub { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
      .cl-cust-grid { display: grid; grid-template-columns: 1.35fr 0.95fr; gap: 16px; align-items: start; }
      @media (max-width: 900px) { .cl-cust-grid { grid-template-columns: 1fr; } }
      .cl-cust-card {
        background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 14px;
        padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
      }
      .cl-cust-sec-title {
        font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;
        color: #1e293b; margin: 0 0 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0;
      }
      .cl-cust-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      @media (max-width: 640px) { .cl-cust-fields { grid-template-columns: 1fr; } }
      .cl-cust-field label {
        display: block; font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 5px;
      }
      .cl-cust-field input {
        width: 100%; height: 38px; padding: 6px 10px; border: 1.5px solid #cbd5e1; border-radius: 9px;
        font-size: 14px; font-weight: 700; color: #0f172a; background: #f8fafc; transition: border-color .15s, box-shadow .15s, background .15s;
      }
      .cl-cust-field input:focus {
        outline: none; border-color: #d59a28; background: #fff; box-shadow: 0 0 0 3px rgba(213, 154, 40, 0.18);
      }
      .cl-cust-field input:disabled { opacity: 0.65; cursor: not-allowed; }
      .cl-cust-preview {
        background: linear-gradient(155deg, #0f172a 0%, #1e293b 100%); color: #f8fafc;
        border-radius: 14px; padding: 16px 18px; border: 1px solid #334155;
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.14);
      }
      .cl-cust-preview-title {
        font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
        color: #fbbf24; margin-bottom: 12px;
      }
      .cl-cust-kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
      .cl-cust-kpi { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 9px 11px; }
      .cl-cust-kpi-lbl { font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; }
      .cl-cust-kpi-val { font-size: 18px; font-weight: 800; color: #ffffff; margin-top: 2px; }
      .cl-cust-mini-lbl { font-size: 10.5px; color: #cbd5e1; font-weight: 700; margin-bottom: 8px; }
      .cl-cust-mini-grid { display: grid; gap: 4px; background: rgba(15,23,42,0.55); padding: 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.08); }
      .cl-cust-mini-cell {
        background: rgba(251, 191, 36, 0.15); border: 1px solid rgba(251, 191, 36, 0.45);
        color: #fde68a; border-radius: 5px; font-size: 9.5px; font-weight: 700; text-align: center; padding: 4px 2px;
      }
      .cl-cust-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
      .rack-slot.state-disabled { background: #f1f5f9; border: 1.5px dashed #94a3b8; opacity: 0.72; }
      .rack-slot.state-disabled .rack-slot-title { color: #64748b; text-decoration: line-through; }
      .rack-slot.state-disabled .rack-slot-timer { color: #dc2626; font-weight: 800; }
      .rack-3d-box.disabled .rack-3d-f { background: rgba(148, 163, 184, 0.35); border-color: #64748b; color: #475569; border-style: dashed; }
      .cl-chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
      .cl-cust-chip {
        padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; cursor: pointer;
        border: 1.5px solid #cbd5e1; background: #f8fafc; color: #334155; transition: all .15s;
      }
      .cl-cust-chip.off { background: #fee2e2; border-color: #ef4444; color: #b91c1c; text-decoration: line-through; }
      .cl-jig-toggle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)); gap: 5px; max-height: 210px; overflow-y: auto; padding: 2px; }
      .cl-cust-jig-chip {
        padding: 5px 4px; border-radius: 7px; font-size: 10.5px; font-weight: 700; text-align: center; cursor: pointer;
        border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; user-select: none;
      }
      .cl-cust-jig-chip.off { background: #fee2e2; border-color: #ef4444; color: #b91c1c; text-decoration: line-through; }
      .cl-cust-jig-chip.layer-off { background: #e2e8f0; border-color: #94a3b8; color: #64748b; opacity: 0.7; }
      .cl-cust-mini-cell.off { background: rgba(239, 68, 68, 0.22); border-color: rgba(239, 68, 68, 0.65); color: #fecaca; text-decoration: line-through; }
      .cl-pu-modal .modal-dialog { max-width: 490px; }
      .cl-pu-modal .modal-content { border-radius: 16px; border: 1px solid #cbd5e1; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22); overflow: hidden; }
      .cl-pu-modal .modal-header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; padding: 14px 18px; border-bottom: 1px solid #334155; }
      .cl-pu-modal .modal-title { color: #f8fafc !important; font-weight: 800; font-size: 14.5px; }
      .cl-pu-modal .modal-header .btn-modal-close { color: #cbd5e1; }
      .cl-pu-modal .modal-body { padding: 16px 18px; background: #ffffff; }
      .cl-pu-modal .form-control, .cl-pu-modal select.form-control { border-radius: 9px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 600; }
      .cl-pu-modal .form-control:focus { border-color: #d59a28; background: #ffffff; box-shadow: 0 0 0 3px rgba(213, 154, 40, 0.18); }
      .cl-pu-modal .modal-footer { padding: 12px 18px; background: #f8fafc; border-top: 1px solid #e2e8f0; }
      .cl-modal-slot-card {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 10px 14px; margin-bottom: 10px;
      }
      .cl-modal-slot-card.out { background: #ecfdf5; border-color: #6ee7b7; }
      .cl-modal-slot-card.in { background: #eff6ff; border-color: #93c5fd; }
      .cl-modal-slot-lbl { font-size: 10.5px; font-weight: 700; color: #64748b; text-transform: uppercase; }
      .cl-modal-slot-val { font-size: 15px; font-weight: 800; color: #0f172a; }
    </style>
  `;

  const $container = $(`${style}<div class="cl-keep-wrap">
    <div id="cl-view-rack">
      <div id="cl-wo-banner"></div>
    <div class="rack-stats-grid" id="cl-rack-stats"></div>
    <div class="rack-dash-split">
      <div class="rack-dash-left" id="cl-rack-layers"></div>
      <div class="rack-dash-right">
        <div class="rack-3d-card">
          <div class="rack-3d-hdr">
            <span id="cl-r3d-title">${t("rack3d_title")}</span>
            <span id="cl-r3d-hint" style="font-size:10.5px;color:#64748b;">${t("rack3d_hint")}</span>
          </div>
          <div class="rack-3d-stage" id="rack3d-stage">
            <div class="rack-3d-world" id="rack3d-world"></div>
            <div class="rack3d-viewcube" id="rack3d-viewcube">
              <div class="rack3d-vc-cube" id="rack3d-vc-cube">
                <div class="rack3d-vc-face vc-belakang" data-view="belakang">${t("view_belakang")}</div>
                <div class="rack3d-vc-face vc-depan" data-view="depan">${t("view_depan")}</div>
                <div class="rack3d-vc-face vc-kanan" data-view="kanan">${t("view_kanan")}</div>
                <div class="rack3d-vc-face vc-kiri" data-view="kiri">${t("view_kiri")}</div>
                <div class="rack3d-vc-face vc-atas" data-view="atas">${t("view_atas")}</div>
                <div class="rack3d-vc-face vc-bawah" data-view="bawah">${t("view_bawah")}</div>
              </div>
            </div>
            <div class="rack-3d-controls">
              <button type="button" id="r3d-iso">ISO</button>
              <button type="button" id="r3d-reset">Reset</button>
              <button type="button" id="r3d-zin">+</button>
              <button type="button" id="r3d-zout">-</button>
              <button type="button" id="r3d-auto">Auto</button>
            </div>
            <div class="rack-3d-legend" id="cl-r3d-legend"></div>
          </div>
        </div>
      </div>
    </div>
    <div class="cl-log-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h5 id="cl-logs-title" style="margin:0;font-weight:700;">${t("logs_title")}</h5>
        <button class="btn btn-xs btn-default" id="cl-btn-refresh">${t("refresh")}</button>
      </div>
      <div id="cl-rack-logs"></div>
    </div>
    </div>
    <div id="cl-view-customize" style="display:none;"></div>
  </div>`).appendTo(page.main);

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
            <b>${t("wo_cache_lbl")}</b> <span class="text-danger">${t("wo_not_selected")}</span>
            <div class="text-muted" style="font-size:11px;">${t("wo_hint")}</div>
          </div>
          <div class="cl-wo-actions">
            <button class="btn btn-sm btn-primary" id="cl-btn-scan-wo-cam">${t("scan_wo_cam")}</button>
            <button class="btn btn-sm btn-default" id="cl-btn-pick-wo">${t("pick_wo")}</button>
          </div>
        </div>
      `);
    } else {
      $("#cl-wo-banner").html(`
        <div class="cl-wo-banner">
          <div>
            <b>${t("wo_cache_lbl")}</b> <span style="font-weight:800;color:#1d4ed8;">${frappe.utils.escape_html(wo.name)}</span>
            &nbsp;&bull;&nbsp; <b>${t("item")}:</b> ${frappe.utils.escape_html(wo.production_item || "-")}
            &nbsp;&bull;&nbsp; <b>${t("qty_per_jig_lbl")}:</b> ${qtyPerJig} ${t("unit")}
          </div>
          <div class="cl-wo-actions">
            <button class="btn btn-sm btn-primary" id="cl-btn-scan-wo-cam">${t("scan_change_wo_cam")}</button>
            <button class="btn btn-sm btn-default" id="cl-btn-pick-wo">${t("change_manual")}</button>
            <button class="btn btn-sm btn-default" id="cl-btn-clear-wo">${t("clear")}</button>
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
      return { ready: true, text: `${t("ready_prefix")} (${overH}h ${overM}m)` };
    }
    const rem = reqSec - diffSec;
    return { ready: false, text: `${t("rem_prefix")} ${Math.floor(rem / 3600)}h ${Math.floor((rem % 3600) / 60)}m` };
  }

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
    for (const [n, fw, fh, tStr] of faces) {
      const f = document.createElement("div");
      f.className = "rack-3d-f rack-3d-" + n;
      f.style.cssText = `width:${fw}px;height:${fh}px;left:${-fw / 2}px;top:${-fh / 2}px;transform:${tStr}`;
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
          const isDis = ((state.disabled_layers || []).includes(layerNum) || (state.disabled_jigs || []).includes(jig));
          if (info) {
            const rem = fmtRemain(info.start_time, state.standard_hours);
            boxCls += rem.ready ? "ready" : "process";
            if (jig === state.next_out_jig) boxCls += " next-to-pick";
          } else if (isDis) {
            boxCls += "disabled";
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
              if (isDis && !info) {
                frappe.msgprint(t("jig_disabled_msg", [jig, slotKey]));
                return;
              }
              open_manual_modal(jig, !!info, info || null);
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
      const lbl = letter === "A" ? t("front") : (letter === "B" ? t("back") : `${t("row_prefix")} ${letter}`);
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
    $(wrapper).find(".page-head").remove();
    document.title = t("page_title");
    ensureSidebarCustomizeBtn();
    renderWoBanner();
    $("#cl-r3d-hint").text(t("rack3d_hint"));
    $("#cl-logs-title").text(t("logs_title"));
    $("#cl-btn-refresh").text(t("refresh"));
    $(".vc-belakang").text(t("view_belakang"));
    $(".vc-depan").text(t("view_depan"));
    $(".vc-kanan").text(t("view_kanan"));
    $(".vc-kiri").text(t("view_kiri"));
    $(".vc-atas").text(t("view_atas"));
    $(".vc-bawah").text(t("view_bawah"));

    if (!state) return;
    $("#cl-r3d-legend").html(`
      <span><i class="dot" style="background:#cbd5e1"></i>${t("legend_empty")}</span>
      <span><i class="dot" style="background:#f59e0b"></i>${t("legend_curing")} &lt;${state.standard_hours}h</span>
      <span><i class="dot" style="background:#059669"></i>${t("legend_ready")} &ge;${state.standard_hours}h</span>
    `);

    const activeEntries = Object.values(state.active_slots || {});
    const readyCount = activeEntries.filter((s) => fmtRemain(s.start_time, state.standard_hours).ready).length;

    $("#cl-rack-stats").html(`
      <div class="rack-stat-card"><div class="stat-label">${t("next_in")}</div><div class="stat-value in">${state.next_in_jig}</div></div>
      <div class="rack-stat-card"><div class="stat-label">${t("next_out")}</div><div class="stat-value out">${state.next_out_jig}</div></div>
      <div class="rack-stat-card"><div class="stat-label">${t("active_jigs")}</div><div class="stat-value">${activeEntries.length} / ${state.usable_jigs || state.max_jigs}</div></div>
      <div class="rack-stat-card"><div class="stat-label">${t("ready_out")} (&ge; ${state.standard_hours}h)</div><div class="stat-value out">${readyCount}</div></div>
    `);

    const layers = state.layers || 7, rows = state.rows || ["A", "B"], cols = state.cols || 3, perLayer = rows.length * cols;
    const maxJigs = state.max_jigs || (layers * perLayer);
    $("#cl-r3d-title").html(`${t("rack3d_title")} (${layers}L &times; ${perLayer} Jig)`);

    let layersHtml = "";
    const disLayers = state.disabled_layers || [];
    const disJigs = state.disabled_jigs || [];
    for (let l = 1; l <= layers; l++) {
      const layerOff = disLayers.includes(l);
      let slotsHtml = "";
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        for (let c = 1; c <= cols; c++) {
          const g = (l - 1) * perLayer + rIdx * cols + c;
          if (g > maxJigs) continue;
          const jig = "JIG-" + String(g).padStart(2, "0");
          const slotKey = `L${l}-${rows[rIdx]}${c}`;
          const info = (state.active_slots || {})[slotKey];
          const isDis = layerOff || disJigs.includes(jig);

          let cls = "rack-slot ";
          let jigText = `<span style="color:#94a3b8;font-weight:500;">${t("empty")}</span>`;
          let timerText = `<span>${t("idle")}</span>`;

          if (info) {
            const rem = fmtRemain(info.start_time, state.standard_hours);
            cls += rem.ready ? "state-ready" : "state-process";
            if (jig === state.next_out_jig) cls += " next-to-pick";
            jigText = `${frappe.utils.escape_html(info.work_order || info.item_code || "")} &bull; ${info.qty} pcs`;
            timerText = `<span>${rem.text}</span>`;
          } else if (isDis) {
            cls += "state-disabled";
            jigText = `<span style="color:#94a3b8;font-weight:600;">${t("disabled_badge")}</span>`;
            timerText = `<span>${t("maint_lbl")}</span>`;
          } else {
            cls += "state-empty";
            if (jig === state.next_in_jig) {
              cls += " next-to-put";
              timerText = `<span style="color:#0284c7;">${t("next_in_badge")}</span>`;
            }
          }
          slotsHtml += `
            <div class="${cls}" data-jig="${jig}" data-slot="${slotKey}" data-disabled="${isDis ? 1 : 0}">
              <div class="rack-slot-top"><span class="rack-slot-title">${jig}</span><span class="rack-slot-tag">${slotKey}</span></div>
              <div class="rack-slot-jig">${jigText}</div>
              <div class="rack-slot-timer">${timerText}</div>
            </div>
          `;
        }
      }
      layersHtml += `
        <div class="rack-layer-card">
          <div class="rack-layer-hdr">
            <span>${t("layer")} ${l}${layerOff ? ` <span class="badge badge-danger" style="font-size:9.5px;margin-left:6px;">${t("disabled_badge")}</span>` : ""}</span>
            <span>${rows.join(" / ")} &times; ${cols}</span>
          </div>
          <div class="rack-layer-grid" style="grid-template-columns:repeat(${cols}, 1fr);">${slotsHtml}</div>
        </div>
      `;
    }
    $("#cl-rack-layers").html(layersHtml);
    $(".rack-slot").on("click", function () {
      const slot = $(this).data("slot");
      const jig = $(this).data("jig");
      const info = (state.active_slots || {})[slot] || null;
      if ($(this).data("disabled") == 1 && !info) {
        frappe.msgprint(t("jig_disabled_msg", [jig, slot]));
        return;
      }
      open_manual_modal(jig, !!info, info);
    });

    r3dBuild();
    if (activeTab === "customize") {
      if (!state || !state.is_admin) {
        setActiveTab("rack");
      } else {
        $("#cl-view-rack").hide();
        $("#cl-view-customize").show();
        renderCustomizePage();
      }
    } else {
      $("#cl-view-customize").hide();
      $("#cl-view-rack").show();
    }
    updateSidebarActiveState();

    const logs = state.recent_logs || [];
    if (!logs.length) {
      $("#cl-rack-logs").html(`<div class="text-muted">${t("no_logs")}</div>`);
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
          <thead><tr><th>${t("col_id")}</th><th>${t("col_action")}</th><th>${t("col_jig")}</th><th>${t("col_slot")}</th><th>${t("col_wo")}</th><th>${t("col_item")}</th><th class="text-right">${t("col_qty")}</th><th>${t("col_in")}</th><th>${t("col_out")}</th><th>${t("col_op")}</th></tr></thead>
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
            message: t("scan_ok", [r.message.action, r.message.jig, r.message.slot, r.message.qty]),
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
      title: t("pick_wo_title"),
      fields: [
        { fieldname: "wo_select", fieldtype: "Select", label: t("open_wo"), options: ["", ...woOptions] },
        { fieldname: "wo_text", fieldtype: "Data", label: t("or_scan_wo") },
      ],
      primary_action_label: t("save_cache"),
      primary_action(vals) {
        const input = (vals.wo_text || vals.wo_select || "").trim();
        if (!input) { frappe.msgprint(t("enter_wo_msg")); return; }
        frappe.call({
          method: "incl_custom.manufacturing_controls.resolve_work_order_qr",
          args: { wo_input: input },
          callback(r) {
            if (r.message) {
              setCachedWo(r.message);
              frappe.show_alert({ message: t("wo_saved", [r.message.name]), indicator: "blue" });
              d.hide();
            }
          },
        });
      },
    });
    d.$wrapper.addClass("cl-pu-modal");
    d.show();
  }

  function normalizeJigInput(raw) {
    const tStr = String(raw || "").trim().toUpperCase();
    if (!tStr) return "";
    const m = tStr.match(/^JIG-0*(\d+)$/);
    if (m) return "JIG-" + String(parseInt(m[1], 10)).padStart(2, "0");
    return tStr;
  }

  function open_manual_modal(defaultJig, isOut, slotInfo) {
    const cachedWo = getCachedWo();
    if (!isOut && !cachedWo) {
      frappe.msgprint(t("need_wo_first"));
      open_wo_picker();
      return;
    }
    const expectedJig = normalizeJigInput(defaultJig || (isOut ? state.next_out_jig : state.next_in_jig));
    const targetSlot = (slotInfo && slotInfo.slot) || (expectedJig ? $(`.rack-slot[data-jig='${expectedJig}']`).data("slot") : "") || "-";
    const defQty = state ? (state.default_qty_per_jig || 42) : 42;
    const isAdmin = !!(state && state.is_admin);
    const woOptions = (state && state.open_work_orders ? state.open_work_orders : []).map((w) => w.name);

    const slotMetaHtml = isOut && slotInfo
      ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;"><b>WO:</b> ${frappe.utils.escape_html(slotInfo.work_order || "-")} &bull; <b>Qty:</b> ${slotInfo.qty || defQty} ${t("unit")}</div>`
      : (cachedWo ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;"><b>WO:</b> ${frappe.utils.escape_html(cachedWo.name)} &bull; <b>${defQty} ${t("unit")}</b></div>` : "");

    const slotCardHtml = `
      <div class="cl-modal-slot-card ${isOut ? "out" : "in"}">
        <div>
          <div class="cl-modal-slot-lbl">${t("target_slot_lbl")}</div>
          <div class="cl-modal-slot-val">${frappe.utils.escape_html(targetSlot)}</div>
          ${slotMetaHtml}
        </div>
        <div style="text-align:right;">
          <div class="cl-modal-slot-lbl">${t("expected_jig_lbl")}</div>
          <div class="cl-modal-slot-val" style="color:${isOut ? "#059669" : "#0284c7"};">${frappe.utils.escape_html(expectedJig)}</div>
        </div>
      </div>
      <div style="font-size:11.5px;color:#64748b;margin-bottom:8px;">${t("scan_to_verify_hint")}</div>
    `;

    const fields = [
      { fieldname: "slot_card_html", fieldtype: "HTML", options: slotCardHtml },
      { fieldname: "jig_id", fieldtype: "Data", label: t("jig_code_lbl"), reqd: 1, default: "" },
      {
        fieldname: "scan_cam_btn_html",
        fieldtype: "HTML",
        options: `<div style="margin:-4px 0 10px;"><button type="button" class="btn btn-xs btn-default" id="cl-modal-scan-jig-cam" style="border-radius:7px;font-weight:700;">&#128247; ${t("scan_btn_inline")}</button></div>`,
      },
      { fieldname: "override_reason", fieldtype: "Small Text", label: t("force_reason_lbl"), hidden: isAdmin ? 0 : 1 },
    ];
    if (isOut && isAdmin && slotInfo) {
      fields.push(
        { fieldname: "corr_sec", fieldtype: "Section Break", label: t("corr_section") },
        { fieldname: "corr_start_time", fieldtype: "Data", label: t("corr_start_lbl"), default: String(slotInfo.start_time || "").slice(0, 19) },
        { fieldname: "corr_wo", fieldtype: "Select", label: t("corr_wo_lbl"), options: [slotInfo.work_order || "", ...woOptions.filter((w) => w !== slotInfo.work_order)], default: slotInfo.work_order || "" },
        { fieldname: "corr_qty", fieldtype: "Int", label: t("corr_qty_lbl"), default: slotInfo.qty || defQty },
        { fieldname: "corr_reason", fieldtype: "Small Text", label: t("corr_reason_lbl") },
        {
          fieldname: "corr_actions_html",
          fieldtype: "HTML",
          options: `
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px;">
              <button type="button" class="btn btn-sm btn-warning" id="cl-btn-save-corr">${t("btn_save_corr")}</button>
              <button type="button" class="btn btn-sm btn-danger" id="cl-btn-void-in">${t("btn_void_in")}</button>
            </div>
          `,
        }
      );
    }
    const d = new frappe.ui.Dialog({
      title: isOut ? t("modal_out_title") : t("modal_scan_title"),
      fields,
      primary_action_label: isOut ? t("btn_out") : t("btn_scan"),
      primary_action(vals) {
        const entered = normalizeJigInput(vals.jig_id);
        if (expectedJig && entered !== expectedJig) {
          frappe.msgprint({
            title: t("jig_mismatch_title"),
            indicator: "red",
            message: t("jig_mismatch_msg", [targetSlot, expectedJig, entered || "-"]),
          });
          return;
        }
        submit_jig_scan(entered, defQty, vals.override_reason, () => d.hide());
      },
    });
    d.$wrapper.addClass("cl-pu-modal");
    d.show();
    setTimeout(() => {
      if (d.fields_dict.jig_id && d.fields_dict.jig_id.$input) {
        d.fields_dict.jig_id.$input.focus();
      }
    }, 150);
    d.$wrapper.find("#cl-modal-scan-jig-cam").on("click", () => {
      open_camera_scanner("JIG", (scanned) => {
        const norm = normalizeJigInput(scanned);
        d.set_value("jig_id", norm);
        if (expectedJig && norm !== expectedJig) {
          frappe.msgprint({
            title: t("jig_mismatch_title"),
            indicator: "red",
            message: t("jig_mismatch_msg", [targetSlot, expectedJig, norm || "-"]),
          });
        }
      });
    });
    if (isOut && isAdmin && slotInfo) {
      d.$wrapper.find("#cl-btn-save-corr").on("click", () => {
        const vals = d.get_values(true);
        const targetJig = normalizeJigInput(vals.jig_id) || expectedJig;
        frappe.call({
          method: "incl_custom.manufacturing_controls.correct_pu_rack_entry",
          args: {
            jig_id: targetJig,
            start_time: vals.corr_start_time,
            work_order: vals.corr_wo,
            qty: vals.corr_qty,
            reason: vals.corr_reason || "",
          },
          freeze: true,
          callback(r) {
            if (r.message && r.message.state) {
              state = r.message.state;
              render();
              frappe.show_alert({ message: t("corr_ok", [targetJig]), indicator: "blue" });
              d.hide();
            }
          },
        });
      });
      d.$wrapper.find("#cl-btn-void-in").on("click", () => {
        const vals = d.get_values(true);
        const targetJig = normalizeJigInput(vals.jig_id) || expectedJig;
        frappe.call({
          method: "incl_custom.manufacturing_controls.void_pu_rack_entry",
          args: {
            jig_id: targetJig,
            reason: vals.corr_reason || "",
          },
          freeze: true,
          callback(r) {
            if (r.message && r.message.state) {
              state = r.message.state;
              render();
              frappe.show_alert({ message: t("void_ok", [targetJig]), indicator: "orange" });
              d.hide();
            }
          },
        });
      });
    }
  }

  function renderCustomizePage() {
    const $el = $("#cl-view-customize");
    if (!$el.length) return;
    if (!state) {
      $el.html(`<div class="cl-cust-wrap"><div class="cl-cust-card text-muted">Loading...</div></div>`);
      return;
    }
    const isAdmin = !!state.is_admin;
    const dis = isAdmin ? "" : "disabled";
    const initL = state.layers || 7;
    const initR = state.rows_n || 2;
    const initC = state.cols || 3;
    const initMax = state.max_jigs || (initL * initR * initC);
    const initH = state.standard_hours || 12;
    const initQ = state.default_qty_per_jig || 42;
    let draftDisLayers = new Set(state.disabled_layers || []);
    let draftDisJigs = new Set(state.disabled_jigs || []);
    const gearSvg = (frappe.utils && frappe.utils.icon) ? frappe.utils.icon("setting-gear", "md") : "";

    $el.html(`
      <div class="cl-cust-wrap">
        <div class="cl-cust-hdr">
          <div class="cl-cust-hdr-left">
            <div class="cl-cust-icon">${gearSvg}</div>
            <div>
              <h4 class="cl-cust-title">${t("customize_title")}</h4>
              <div class="cl-cust-sub">${t("customize_subtitle")}</div>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-default" id="cl-cust-back">&larr; ${t("back_to_rack")}</button>
        </div>

        ${isAdmin ? "" : `<div class="alert alert-warning" style="border-radius:10px;font-weight:600;margin-bottom:14px;">${t("admin_only_cfg")}</div>`}

        <div class="cl-cust-grid">
          <div>
            <div class="cl-cust-card">
              <div class="cl-cust-sec-title">${t("sec_dimensions")}</div>
              <div class="cl-cust-fields">
                <div class="cl-cust-field">
                  <label for="cl-cfg-layers">${t("f_layers")}</label>
                  <input type="number" id="cl-cfg-layers" min="1" max="50" value="${initL}" ${dis} />
                </div>
                <div class="cl-cust-field">
                  <label for="cl-cfg-rows">${t("f_rows")}</label>
                  <input type="number" id="cl-cfg-rows" min="1" max="24" value="${initR}" ${dis} />
                </div>
                <div class="cl-cust-field">
                  <label for="cl-cfg-cols">${t("f_cols")}</label>
                  <input type="number" id="cl-cfg-cols" min="1" max="12" value="${initC}" ${dis} />
                </div>
              </div>
            </div>

            <div class="cl-cust-card">
              <div class="cl-cust-sec-title">${t("sec_curing")}</div>
              <div class="cl-cust-fields">
                <div class="cl-cust-field">
                  <label for="cl-cfg-max">${t("f_max_jigs")}</label>
                  <input type="number" id="cl-cfg-max" min="1" max="5000" value="${initMax}" ${dis} />
                </div>
                <div class="cl-cust-field">
                  <label for="cl-cfg-hours">${t("f_std_hours")}</label>
                  <input type="number" id="cl-cfg-hours" min="0.5" step="0.5" value="${initH}" ${dis} />
                </div>
                <div class="cl-cust-field">
                  <label for="cl-cfg-qty">${t("f_qty_jig")}</label>
                  <input type="number" id="cl-cfg-qty" min="1" max="1000" value="${initQ}" ${dis} />
                </div>
              </div>
            </div>

            <div class="cl-cust-card">
              <div class="cl-cust-sec-title">${t("sec_disabled")}</div>
              <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;">${t("disabled_layers_lbl")}</div>
              <div class="cl-chip-row" id="cl-cfg-dis-layers"></div>
              <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;">${t("disabled_jigs_lbl")}</div>
              <div class="cl-jig-toggle-grid" id="cl-cfg-dis-jigs"></div>
            </div>

            <div class="cl-cust-actions">
              <button type="button" class="btn btn-default" id="cl-cust-reset" ${dis}>${t("reset_btn")}</button>
              <button type="button" class="btn btn-primary" id="cl-cust-save" ${dis}>${t("save_cfg")}</button>
            </div>
          </div>

          <div class="cl-cust-preview">
            <div class="cl-cust-preview-title">${t("live_preview")}</div>
            <div class="cl-cust-kpis">
              <div class="cl-cust-kpi">
                <div class="cl-cust-kpi-lbl">${t("per_layer")}</div>
                <div class="cl-cust-kpi-val" id="cl-pv-perlayer">-</div>
              </div>
              <div class="cl-cust-kpi">
                <div class="cl-cust-kpi-lbl">${t("total_slots")}</div>
                <div class="cl-cust-kpi-val" id="cl-pv-slots">-</div>
              </div>
              <div class="cl-cust-kpi">
                <div class="cl-cust-kpi-lbl">${t("total_ccu_cap")}</div>
                <div class="cl-cust-kpi-val" id="cl-pv-ccu">-</div>
              </div>
              <div class="cl-cust-kpi">
                <div class="cl-cust-kpi-lbl">${t("f_std_hours")}</div>
                <div class="cl-cust-kpi-val" id="cl-pv-hours">-</div>
              </div>
            </div>
            <div class="cl-cust-mini-lbl" id="cl-pv-grid-lbl">${t("layer_preview_lbl")}</div>
            <div class="cl-cust-mini-grid" id="cl-pv-mini-grid"></div>
          </div>
        </div>
      </div>
    `);

    const renderDisSelectors = (l, r, c, maxJ) => {
      let lHtml = "";
      for (let li = 1; li <= l; li++) {
        const off = draftDisLayers.has(li);
        lHtml += `<button type="button" class="cl-cust-chip ${off ? "off" : ""}" data-layer="${li}" ${dis}>${t("layer")} ${li}</button>`;
      }
      $("#cl-cfg-dis-layers").html(lHtml);
      $("#cl-cfg-dis-layers .cl-cust-chip").on("click", function () {
        if (!isAdmin) return;
        const li = parseInt($(this).data("layer"), 10);
        if (draftDisLayers.has(li)) draftDisLayers.delete(li);
        else draftDisLayers.add(li);
        updatePreview(false);
      });

      const perL = r * c;
      let jHtml = "";
      for (let j = 1; j <= maxJ; j++) {
        const jId = "JIG-" + String(j).padStart(2, "0");
        const lyr = Math.floor((j - 1) / perL) + 1;
        const lyrOff = draftDisLayers.has(lyr);
        const jigOff = draftDisJigs.has(jId);
        const cls = jigOff ? "off" : (lyrOff ? "layer-off" : "");
        jHtml += `<div class="cl-cust-jig-chip ${cls}" data-jig="${jId}">${jId}</div>`;
      }
      $("#cl-cfg-dis-jigs").html(jHtml);
      $("#cl-cfg-dis-jigs .cl-cust-jig-chip").on("click", function () {
        if (!isAdmin) return;
        const jId = $(this).data("jig");
        if (draftDisJigs.has(jId)) draftDisJigs.delete(jId);
        else draftDisJigs.add(jId);
        updatePreview(false);
      });
    };

    const updatePreview = (recalcMax) => {
      const l = Math.max(1, parseInt($("#cl-cfg-layers").val() || 1, 10));
      const r = Math.max(1, parseInt($("#cl-cfg-rows").val() || 1, 10));
      const c = Math.max(1, parseInt($("#cl-cfg-cols").val() || 1, 10));
      if (recalcMax) $("#cl-cfg-max").val(l * r * c);
      const maxJ = Math.max(1, parseInt($("#cl-cfg-max").val() || (l * r * c), 10));
      const hrs = parseFloat($("#cl-cfg-hours").val() || 12);
      const qty = Math.max(1, parseInt($("#cl-cfg-qty").val() || 42, 10));
      const perL = r * c;

      let usable = 0;
      for (let j = 1; j <= maxJ; j++) {
        const jId = "JIG-" + String(j).padStart(2, "0");
        const lyr = Math.floor((j - 1) / perL) + 1;
        if (!draftDisLayers.has(lyr) && !draftDisJigs.has(jId)) usable++;
      }

      $("#cl-pv-perlayer").text(`${perL} (${r} × ${c})`);
      $("#cl-pv-slots").text(`${usable} / ${maxJ}`);
      $("#cl-pv-ccu").text(`${(usable * qty).toLocaleString()} ${t("unit")}`);
      $("#cl-pv-hours").text(`${hrs}h`);

      const previewCols = Math.min(c, 8);
      const previewRows = Math.min(r, 4);
      let cells = "";
      for (let ri = 0; ri < previewRows; ri++) {
        const rowChar = String.fromCharCode(65 + ri);
        for (let ci = 1; ci <= previewCols; ci++) {
          const jNum = ri * c + ci;
          const jId = "JIG-" + String(jNum).padStart(2, "0");
          const isOff = draftDisLayers.has(1) || draftDisJigs.has(jId);
          cells += `<div class="cl-cust-mini-cell ${isOff ? "off" : ""}">L1-${rowChar}${ci}</div>`;
        }
      }
      $("#cl-pv-mini-grid")
        .css("grid-template-columns", `repeat(${previewCols}, minmax(0, 1fr))`)
        .html(cells);
      renderDisSelectors(l, r, c, maxJ);
    };

    updatePreview(false);
    $("#cl-cfg-layers, #cl-cfg-rows, #cl-cfg-cols").on("input change", () => updatePreview(true));
    $("#cl-cfg-max, #cl-cfg-hours, #cl-cfg-qty").on("input change", () => updatePreview(false));

    $("#cl-cust-back").on("click", () => setActiveTab("rack"));
    $("#cl-cust-reset").on("click", () => renderCustomizePage());
    $("#cl-cust-save").on("click", () => {
      if (!isAdmin) return;
      const vals = {
        layers: parseInt($("#cl-cfg-layers").val() || 7, 10),
        rows: parseInt($("#cl-cfg-rows").val() || 2, 10),
        cols: parseInt($("#cl-cfg-cols").val() || 3, 10),
        max_jigs: parseInt($("#cl-cfg-max").val() || 42, 10),
        standard_hours: parseFloat($("#cl-cfg-hours").val() || 12),
        qty_per_jig: parseInt($("#cl-cfg-qty").val() || 42, 10),
        disabled_layers: JSON.stringify(Array.from(draftDisLayers).sort((a, b) => a - b)),
        disabled_jigs: JSON.stringify(Array.from(draftDisJigs).sort()),
      };
      frappe.call({
        method: "incl_custom.manufacturing_controls.update_pu_rack_settings",
        args: vals,
        freeze: true,
        callback(r) {
          if (r.message) {
            state = r.message;
            frappe.show_alert({ message: t("cfg_saved"), indicator: "green" });
            setActiveTab("rack");
            render();
          }
        },
      });
    });
  }

  function stop_camera() {
    if (activeQrScanner) {
      try { activeQrScanner.stop().then(() => activeQrScanner.clear()).catch(() => {}); } catch (e) {}
      activeQrScanner = null;
    }
  }

  function open_camera_scanner(mode, onDecoded) {
    const d = new frappe.ui.Dialog({
      title: mode === "WO" ? t("cam_wo_title") : t("cam_jig_title"),
      fields: [{ fieldname: "cam_html", fieldtype: "HTML", options: `<div id="cl-qr-reader"></div><div id="cl-qr-status" class="text-center text-muted" style="margin-top:8px;font-size:12px;">${t("cam_opening")}</div>` }],
      onhide() { stop_camera(); },
    });
    d.$wrapper.addClass("cl-pu-modal");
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
            if (onDecoded) {
              d.hide();
              onDecoded(txt);
            } else if (mode === "WO") {
              frappe.call({
                method: "incl_custom.manufacturing_controls.resolve_work_order_qr",
                args: { wo_input: txt },
                callback(r) {
                  if (r.message) {
                    setCachedWo(r.message);
                    frappe.show_alert({ message: t("wo_saved", [r.message.name]), indicator: "blue" });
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
          $("#cl-qr-status").text(mode === "WO" ? t("cam_point_wo") : t("cam_point_jig"));
        }).catch((err) => {
          $("#cl-qr-status").html(`<span class="text-danger">${t("cam_unavail")} ${frappe.utils.escape_html(String(err))}</span>`);
        });
      } catch (e) {
        $("#cl-qr-status").html(`<span class="text-danger">${t("cam_load_err")} ${frappe.utils.escape_html(String(e))}</span>`);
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

  // Watch #st-lang-label changes so UI obeys #st-lang-wrapper immediately
  const langEl = document.getElementById("st-lang-label");
  if (langEl && window.MutationObserver) {
    new MutationObserver(() => render()).observe(langEl, { childList: true, characterData: true, subtree: true });
  }

  init3dInteractions();
  $("#cl-btn-refresh").on("click", () => load_state());
  load_state();
  setInterval(() => {
    if ($container.is(":visible")) render();
  }, 15000);
};
