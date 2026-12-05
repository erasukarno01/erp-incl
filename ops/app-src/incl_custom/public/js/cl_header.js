/* cl-header-v1 — Redesign toolbar atas desk CHAO LONG.
   Memindahkan elemen asli (bukan mengganti) agar semua handler Frappe tetap aktif. */
(function () {
  "use strict";

  var LOGO = "/assets/incl_custom/images/logo.svg";

  function byId(id) { return document.getElementById(id); }
  function query(sel) { return document.querySelector(sel); }

  function pad(n) { return String(n).padStart(2, "0"); }

  function goHome(event) {
    if (event) event.stopPropagation();
    if (window.frappe && typeof frappe.set_route === "function") frappe.set_route("smart-home");
  }

  function applyTweaks() {
    /* Hapus shortcut Home lama — fungsinya dipindah ke brand */
    var qnav = byId("st-tb-quicknav");
    if (qnav && qnav.children.length) {
      var first = qnav.children[0];
      if ((first.getAttribute("title") || "").toLowerCase().indexOf("home") >= 0) first.remove();
    }

    /* Brand wrapper jadi pengganti tombol Home */
    var wrap = query("#st-top-toolbar .st-tb-left > div");
    if (wrap && wrap.getAttribute("data-cl-home") !== "1") {
      wrap.setAttribute("data-cl-home", "1");
      wrap.setAttribute("role", "link");
      wrap.setAttribute("tabindex", "0");
      wrap.setAttribute("title", "Home");
      wrap.addEventListener("click", goHome);
      wrap.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); goHome(event); }
      });
    }
  }

  function clockNode() {
    var node = byId("cl-tb-clock") || byId("st-tb-clock");
    if (!node) {
      node = document.createElement("span");
      node.id = "cl-tb-clock";
    }
    node.id = "cl-tb-clock"; /* hentikan ticker lama yang mencari #st-tb-clock */
    node.className = "cl-hd-clock";
    if (!node.querySelector(".cl-hd-time")) {
      node.innerHTML = '<span class="cl-hd-time"></span><span class="cl-hd-date"></span>';
    }
    return node;
  }

  function tick() {
    var node = clockNode();
    var d = new Date();
    var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var t = node.querySelector(".cl-hd-time");
    var dt = node.querySelector(".cl-hd-date");
    var time = pad(d.getHours()) + ":" + pad(d.getMinutes());
    var date = days[d.getDay()] + ", " + pad(d.getDate()) + " " + months[d.getMonth()] + " " + d.getFullYear();
    if (t && t.textContent !== time) t.textContent = time;
    if (dt && dt.textContent !== date) dt.textContent = date;
  }

  function buildBrand(left) {
    var brand = query("#st-top-toolbar .cl-tb-brand");
    if (!brand) {
      brand = document.createElement("div");
      brand.className = "cl-tb-brand";
    }
    brand.className = "cl-hd-brand";
    brand.innerHTML =
      '<img class="cl-hd-logo" src="' + LOGO + '" alt="CHAO LONG">' +
      '<span class="cl-hd-title"><strong>CHAO LONG</strong><small>India Pvt Ltd</small></span>';

    var holder = document.createElement("div");
    holder.className = "cl-hd-brand-wrap";
    holder.appendChild(brand);

    var sep = document.createElement("span");
    sep.className = "cl-hd-divider";
    holder.appendChild(sep);

    left.replaceChildren(holder);
  }

  function buildRight(right) {
    var items = [
      clockNode(),
      byId("st-notif-bell"),
      byId("st-dark-toggle"),
      byId("st-tb-quicknav"),
      byId("st-lang-wrapper"),
      byId("st-options-btn"),
      byId("st-user-btn")
    ].filter(Boolean);

    items.forEach(function (el) {
      if (el.id === "st-notif-bell" || el.id === "st-dark-toggle") el.classList.add("cl-hd-icon");
      else if (el.id === "st-user-btn") el.classList.add("cl-hd-user");
      else if (el.id === "st-options-btn") el.classList.add("cl-hd-icon", "cl-hd-options");
      else if (el.id === "st-lang-wrapper") el.classList.add("cl-hd-lang");
      else if (el.id === "st-tb-quicknav") el.classList.add("cl-hd-quicknav");
    });

    right.replaceChildren.apply(right, items);
  }

  function setup() {
    var toolbar = byId("st-top-toolbar");
    if (!toolbar) return;
    if (toolbar.getAttribute("data-cl-header") === "v4") { applyTweaks(); tick(); return; }

    var left = query("#st-top-toolbar .st-tb-left");
    var right = query("#st-top-toolbar .st-tb-right");
    if (!left || !right) return;

    /* Simpan node search SEBELUM right disusun ulang (replaceChildren
       akan melepaskan node yang tidak dimasukkan kembali). */
    var search = byId("st-tb-search");

    buildBrand(left);
    buildRight(right);

    /* Zona tengah: search benar-benar di tengah toolbar */
    if (search) {
      search.classList.add("cl-hd-search");
      var center = query("#st-top-toolbar .cl-hd-center");
      if (!center) {
        center = document.createElement("div");
        center.className = "cl-hd-center";
        toolbar.insertBefore(center, right);
      }
      center.replaceChildren(search);
    }

    applyTweaks();
    toolbar.setAttribute("data-cl-header", "v4");
    tick();
  }

  function watch() {
    setup();
    if (byId("st-top-toolbar")) return;
    var target = document.getElementById("body") || document.body;
    if (!target || !window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (byId("st-top-toolbar")) { mo.disconnect(); setup(); }
    });
    mo.observe(target, { childList: true, subtree: true });
  }

  $(function () {
    watch();
    setInterval(tick, 1000);
    if (window.frappe && frappe.router && frappe.router.on) {
      frappe.router.on("change", function () { setTimeout(setup, 150); });
    }
  });
}());
