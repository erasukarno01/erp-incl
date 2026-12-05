/* cl-sidebar-header-v1 — sidebar header: logo + dua baris label, klik untuk toggle */
(function () {
  "use strict";

  var LOGO = "/assets/incl_custom/images/logo.svg";
  var HEADER_ID = "st-company-header";

  function sidebarIsExpanded() {
    var byDom = !!document.querySelector(".body-sidebar-container.expanded");
    var byState = !!(window.frappe && frappe.app && frappe.app.sidebar && frappe.app.sidebar.sidebar_expanded);
    return byDom || byState;
  }

  function toggleSidebar(event) {
    if (event) event.stopPropagation();
    var sidebar = window.frappe && frappe.app && frappe.app.sidebar;
    if (!sidebar || typeof sidebar.open !== "function" || typeof sidebar.close !== "function") return;

    var domExpanded = !!document.querySelector(".body-sidebar-container.expanded");
    var appExpanded = !!sidebar.sidebar_expanded;

    /* Solvronix menyinkron localStorage ke class DOM, tapi kadang state Frappe
       masih false saat DOM sudah expanded (header jadi opacity:0). Klik pertama
       menyamakan keduanya sebelum toggle normal dijalankan. */
    if (domExpanded !== appExpanded) {
      if (domExpanded) sidebar.open();
      else sidebar.close();
      return;
    }

    if (appExpanded) sidebar.close();
    else sidebar.open();
  }

  function decorate(header) {
    if (!header || header.getAttribute("data-cl-sidebar-header") === "1") return;
    header.setAttribute("data-cl-sidebar-header", "1");
    header.innerHTML =
      '<img class="cl-side-logo" src="' + LOGO + '" alt="CHAO LONG">' +
      '<span class="cl-side-brand">' +
        "<strong>CHAO LONG</strong>" +
        "<small>India Pvt Ltd</small>" +
      "</span>";
    header.setAttribute("role", "button");
    header.setAttribute("tabindex", "0");
    header.title = "Klik untuk memperbesar / mengecilkan sidebar";
    header.addEventListener("click", toggleSidebar);
    header.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleSidebar(event);
      }
    });
  }

  function scan() {
    decorate(document.getElementById(HEADER_ID));
  }

  $(document).ready(function () { setTimeout(scan, 700); });
  $(document).on("page-change", function () { setTimeout(scan, 700); });
  setInterval(scan, 2000);
}());
