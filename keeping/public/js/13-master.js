
function formatQrQty(qty) {
  if (qty == null || qty === '') return '0001';
  const clean = String(qty).replace(/[^0-9]/g, '');
  if (!clean) return '0001';
  return clean.padStart(4, '0');
}

function cleanQrPartNo(p) {
  const s = String(p || '').trim();
  if (s.endsWith('-00-80')) return s.slice(0, -6);
  if (s.length > 10 && /-[0-9A-Za-z]{2}-[0-9A-Za-z]{2}$/.test(s)) return s.slice(0, -6);
  return s;
}
function openProductModal(prod = null) {
  if (prod) {
    document.getElementById('modal-product-title').innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Ubah Produk';
    document.getElementById('prod-id').value = prod.id;
    document.getElementById('prod-model').value = prod.model;
    document.getElementById('prod-name').value = prod.part_name;
    document.getElementById('prod-number').value = prod.part_number;
    document.getElementById('prod-qty-box').value = prod.qty_per_box;
    document.getElementById('prod-min-stock').value = prod.min_stock || 100;
    document.getElementById('prod-max-stock').value = prod.max_stock || 5000;
    document.getElementById('prod-active').value = prod.is_active !== undefined ? prod.is_active : 1;
    document.getElementById('prod-color').value = /^#[0-9a-fA-F]{6}$/.test(prod.color || '') ? prod.color : '#4facfe';
    document.getElementById('prod-color-hex').value = document.getElementById('prod-color').value;
    document.getElementById('btn-save-product').textContent = 'Perbarui Produk';
  } else {
    document.getElementById('modal-product-title').innerHTML = '<i class="fa-solid fa-plus-circle"></i> Tambah Produk Baru';
    document.getElementById('prod-id').value = '';
    document.getElementById('form-product').reset();
    document.getElementById('prod-min-stock').value = 100;
    document.getElementById('prod-max-stock').value = 5000;
    document.getElementById('prod-active').value = 1;
    document.getElementById('prod-color').value = '#4facfe';
    document.getElementById('prod-color-hex').value = '#4facfe';
    document.getElementById('btn-save-product').textContent = 'Simpan Produk';
  }
  document.getElementById('modal-product').style.display = 'flex';
}

function closeProductModal() {
  document.getElementById('modal-product').style.display = 'none';
}

async function submitProduct(e) {
  e.preventDefault();
  const id = document.getElementById('prod-id').value;
  const body = {
    model: document.getElementById('prod-model').value,
    part_name: document.getElementById('prod-name').value,
    part_number: document.getElementById('prod-number').value,
    qty_per_box: parseInt(document.getElementById('prod-qty-box').value),
    min_stock: parseInt(document.getElementById('prod-min-stock').value),
    max_stock: parseInt(document.getElementById('prod-max-stock').value),
    is_active: parseInt(document.getElementById('prod-active').value),
    color: document.getElementById('prod-color-hex').value
  };
  const url = id ? `/api/products/${id}` : '/api/products';
  const method = id ? 'PUT' : 'POST';
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    closeProductModal();
    showNotifModal({ title: id ? 'PRODUK DIPERBARUI' : 'PRODUK DITAMBAHKAN', message: data.message || 'Data produk berhasil disimpan.', type: 'success' });
    document.getElementById('form-product').reset();
    loadMasterProductsTable();
    loadProductsDropdown();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENYIMPAN PRODUK', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

async function loadMasterProductsTable() {
  try {
    const res = await fetch('/api/products', {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const products = await res.json();
    if (!res.ok) return;

    allProductsList = products;
    const tbody = document.getElementById('master-products-table-body');
    tbody.innerHTML = products.map(p => `
      <tr>
        <td><b>${escHtml(p.model)}</b></td>
        <td>${escHtml(p.part_name || '-')}</td>
        <td style="text-align:center">
          <button class="btn-action-edit" onclick="toggleProductStatus(${p.id})" title="Alihkan Aktif/Nonaktif" style="background:${p.is_active === 1 ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)'};color:${p.is_active === 1 ? 'var(--warning)' : 'var(--success)'};border-color:${p.is_active === 1 ? 'rgba(245,158,11,0.3)' : 'rgba(16,185,129,0.3)'}">
            <i class="fa-solid ${p.is_active === 1 ? 'fa-ban' : 'fa-check'}"></i>
          </button>
          <button class="btn-action-edit" onclick="editProduct(${p.id})" title="Ubah"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-action-delete" onclick="deleteProduct(${p.id})" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

async function toggleProductStatus(id) {
  try {
    const res = await fetch(`/api/products/${id}/toggle-status`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    loadMasterProductsTable();
    loadProductsDropdown();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENGUBAH STATUS', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

function editProduct(id) {
  const prod = allProductsList.find(p => p.id === id);
  if (prod) openProductModal(prod);
}

async function deleteProduct(id) {
  const prod = (allProductsList || []).find(p => String(p.id) === String(id));
  const model = prod ? prod.model : `#${id}`;
  if (!confirm(`Apakah Anda yakin ingin menghapus model produk "${model}"?`)) return;
  try {
    const res = await fetch(`/api/products/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showNotifModal({ title: 'PRODUK DIHAPUS', message: data.message || 'Produk berhasil dihapus.', type: 'success' });
    loadMasterProductsTable();
    loadProductsDropdown();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENGHAPUS PRODUK', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

let allUsersList = [];
function openUserModal(user = null) {
  document.getElementById('form-user').reset();
  const isEdit = !!user;
  document.getElementById('user-id').value = isEdit ? user.id : '';
  document.getElementById('modal-user-title').innerHTML = isEdit
    ? '<i class="fa-solid fa-pen-to-square"></i> Ubah Pengguna'
    : '<i class="fa-solid fa-user-plus"></i> Tambah Pengguna Baru';
  const usernameEl = document.getElementById('user-username');
  usernameEl.value = isEdit ? user.username : '';
  usernameEl.disabled = isEdit;
  document.getElementById('user-name').value = isEdit ? user.name : '';
  const pwdEl = document.getElementById('user-password');
  pwdEl.value = '';
  pwdEl.required = !isEdit;
  pwdEl.placeholder = isEdit ? 'Biarkan kosong untuk mempertahankan kata sandi saat ini' : 'Min. 6 karakter';
  document.getElementById('user-password-hint').style.display = isEdit ? 'block' : 'none';
  const roleEl = document.getElementById('user-role');
  roleEl.value = isEdit ? user.role : 'operator';
  roleEl.disabled = isEdit && String(user.id) === String(userObj && userObj.id);
  document.getElementById('btn-save-user').textContent = isEdit ? 'Perbarui Pengguna' : 'Simpan Pengguna';
  document.getElementById('modal-user').style.display = 'flex';
}

function closeUserModal() {
  document.getElementById('modal-user').style.display = 'none';
}

async function submitUser(e) {
  e.preventDefault();
  const id = document.getElementById('user-id').value;
  const body = {
    name: document.getElementById('user-name').value.trim(),
    role: document.getElementById('user-role').value
  };
  const password = document.getElementById('user-password').value;
  if (!id) body.username = document.getElementById('user-username').value.trim();
  if (!id || password) body.password = password;
  const url = id ? `/api/users/${id}` : '/api/users';
  try {
    const res = await fetch(url, {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    closeUserModal();
    showNotifModal({ title: id ? 'PENGGUNA DIPERBARUI' : 'PENGGUNA DITAMBAHKAN', message: data.message || 'Pengguna berhasil disimpan.', type: 'success' });
    loadMasterUsersTable();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENYIMPAN PENGGUNA', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

async function loadMasterUsersTable() {
  try {
    const res = await fetch('/api/users', { headers: { 'Authorization': `Bearer ${authToken}` } });
    const users = await res.json();
    if (!res.ok) throw new Error(users.error);
    allUsersList = users;
    const tbody = document.getElementById('master-users-table-body');
    tbody.innerHTML = users.map((u, idx) => {
      const self = String(u.id) === String(userObj && userObj.id);
      const roleClass = u.role === 'admin' ? 'badge-success' : 'badge-warning';
      return `<tr>
        <td>${idx + 1}</td>
        <td><b>${escHtml(u.username)}</b></td>
        <td>${escHtml(u.name)}</td>
        <td><span class="badge ${roleClass}">${escHtml(String(u.role || '').toUpperCase())}</span></td>
        <td>${escHtml(String(u.created_at || '').slice(0, 10))}</td>
        <td style="text-align:center">
          <button class="btn-action-edit" onclick="editUser(${u.id})" title="Ubah"><i class="fa-solid fa-pen"></i></button>
          ${self ? '<span class="badge badge-success">Anda</span>' : `<button class="btn-action-delete" onclick="deleteUser(${u.id})" title="Hapus"><i class="fa-solid fa-trash"></i></button>`}
        </td>
      </tr>`;
    }).join('');
  } catch (err) {
    showNotifModal({ title: 'GAGAL MEMUAT PENGGUNA', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

function editUser(id) {
  const user = (allUsersList || []).find(u => String(u.id) === String(id));
  if (user) openUserModal(user);
}

async function deleteUser(id) {
  const user = (allUsersList || []).find(u => String(u.id) === String(id));
  if (!confirm(`Apakah Anda yakin ingin menghapus pengguna "${user ? user.username : '#' + id}"?`)) return;
  try {
    const res = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    showNotifModal({ title: 'PENGGUNA DIHAPUS', message: data.message || 'Pengguna berhasil dihapus.', type: 'success' });
    loadMasterUsersTable();
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENGHAPUS PENGGUNA', message: err.message || 'Terjadi kesalahan.', type: 'error' });
  }
}

/* ── WORK ORDERS MASTER (Rich Feature Registry) ── */
let woCache = [];
// Rows currently painted in the table. Inline handlers pass an index instead of
// the WO number string, so a legacy value with quotes can never reach JS source.
let woRenderedRows = [];
const woTbl = {
  search: '',
  statusFilter: '',
  modelFilter: '',
  customerFilter: '',
  monthFilter: '',
  sortKey: 'created_at',
  sortDir: 'desc',
  page: 1,
  perPage: 10
};


const MONTH_NAMES_EN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function extractWoMonth(woNo, createdAt) {
  // Extract Year & Month from WO No: [PREFIX][YY][MM]-[SEQ] (e.g. WOM2610-001 -> 26=2026, 10=Oktober)
  const m = String(woNo || '').match(/^[A-Za-z]+(\d{2})(\d{2})-/);
  if (m) {
    const yy = m[1];
    const mm = m[2];
    const monthNum = parseInt(mm, 10);
    const monthName = (monthNum >= 1 && monthNum <= 12) ? MONTH_NAMES_EN[monthNum - 1] : ('Bulan ' + mm);
    return {
      key: '20' + yy + '-' + mm,
      rawCode: yy + mm,
      label: monthName + ' 20' + yy + ' (' + yy + mm + ')'
    };
  }
  if (createdAt) {
    const s = String(createdAt).slice(0, 7);
    const parts = s.split('-');
    if (parts.length === 2) {
      const y = parts[0];
      const mNum = parseInt(parts[1], 10);
      const mName = (mNum >= 1 && mNum <= 12) ? MONTH_NAMES_EN[mNum - 1] : parts[1];
      const yy = y.slice(-2);
      const mm = parts[1];
      return {
        key: s,
        rawCode: yy + mm,
        label: mName + ' ' + y + ' (' + yy + mm + ')'
      };
    }
  }
  return { key: 'OTHER', rawCode: '', label: 'Lainnya' };
}
window.extractWoMonth = extractWoMonth;

function safeEsc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function loadWoOrders() {
  try {
    const tbody = document.getElementById('master-wo-table-body');
    if (tbody && !woCache.length) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:30px"><i class="fa-solid fa-spinner fa-spin"></i> Memuat Work Order...</td></tr>';
    }
    const res = await fetch('/api/wo-orders', { headers: { 'Authorization': `Bearer ${authToken}` } });
    const list = await res.json();
    if (!res.ok) throw new Error(list.error || 'Gagal mengambil Work Order');
    woCache = Array.isArray(list) ? list : [];
    updateWoDropdownFilters();
    renderWoTable();
  } catch (e) {
    console.error('loadWoOrders error:', e);
    const tbody = document.getElementById('master-wo-table-body');
    if (tbody) tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;color:var(--danger);padding:30px">Gagal memuat Work Order: ${safeEsc(e.message)}</td></tr>`;
  }
}

function updateWoDropdownFilters() {
  const modelSel = document.getElementById('wo-model-filter');
  if (modelSel) {
    const current = modelSel.value;
    const models = Array.from(new Set(woCache.map(w => w.model).filter(Boolean))).sort();
    modelSel.innerHTML = '<option value="">Semua Model</option>' + models.map(m => `<option value="${safeEsc(m)}" ${m === current ? 'selected' : ''}>${safeEsc(m)}</option>`).join('');
  }
  const custSel = document.getElementById('wo-customer-filter');
  if (custSel) {
    const current = custSel.value;
    const custs = Array.from(new Set(woCache.map(w => w.customer).filter(Boolean))).sort();
    custSel.innerHTML = '<option value="">Semua Pelanggan</option>' + custs.map(c => `<option value="${safeEsc(c)}" ${c === current ? 'selected' : ''}>${safeEsc(c)}</option>`).join('');
  }

  // Populate Month Filter in Table and Chart
  const monthMap = {};
  woCache.forEach(w => {
    const info = extractWoMonth(w.no, w.created_at);
    if (info && info.key !== 'OTHER') {
      if (!monthMap[info.key]) {
        monthMap[info.key] = { ...info, count: 0 };
      }
      monthMap[info.key].count++;
    }
  });
  const sortedMonths = Object.values(monthMap).sort((a, b) => b.key.localeCompare(a.key));
  const validMonthKeys = new Set(sortedMonths.map(m => m.key));

  // One source of truth: if the selected month vanished (last WO deleted), clear
  // the filter instead of leaving the table stuck on a value the select no longer
  // offers.
  if (woTbl.monthFilter && !validMonthKeys.has(woTbl.monthFilter)) woTbl.monthFilter = '';

  const chartMonthSel = document.getElementById('wo-chart-month-filter');
  if (chartMonthSel) {
    chartMonthSel.innerHTML = '<option value="ALL">Semua Bulan</option>' +
      sortedMonths.map(m => `<option value="${safeEsc(m.key)}">${safeEsc(m.label)} — ${m.count} WO</option>`).join('');
    chartMonthSel.value = woTbl.monthFilter || 'ALL';
  }

  const tblMonthSel = document.getElementById('wo-month-filter');
  if (tblMonthSel) {
    tblMonthSel.innerHTML = '<option value="">Semua Bulan</option>' +
      sortedMonths.map(m => `<option value="${safeEsc(m.key)}">${safeEsc(m.label)} (${m.count})</option>`).join('');
    tblMonthSel.value = woTbl.monthFilter || '';
  }
}

function getFilteredWos() {
  return woCache.filter(w => {
    if (woTbl.statusFilter && w.status !== woTbl.statusFilter) return false;
    if (woTbl.modelFilter && w.model !== woTbl.modelFilter) return false;
    if (woTbl.customerFilter && (w.customer || '') !== woTbl.customerFilter) return false;
    if (woTbl.monthFilter && extractWoMonth(w.no, w.created_at).key !== woTbl.monthFilter) return false;
    if (woTbl.search) {
      const q = woTbl.search.toLowerCase();
      const match = (w.no || '').toLowerCase().includes(q) ||
                    (w.customer || '').toLowerCase().includes(q) ||
                    (w.model || '').toLowerCase().includes(q) ||
                    (w.reason || '').toLowerCase().includes(q) ||
                    (w.created_by || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });
}


// ── EXECUTIVE PRODUCTION CHARTS (Plan vs Actual & Pass Yield) ──
let woPlanActualChart = null;
let woYieldChart = null;

function renderWoCharts() {
  if (typeof Chart === 'undefined') return;
  const cvPlan = document.getElementById('wo-chart-plan-actual');
  const cvYield = document.getElementById('wo-chart-yield');
  if (!cvPlan || !cvYield) return;
  // Canvas has no layout while the tab/panel is hidden; skip so we do not build
  // charts at 0x0. They are rendered when the tab or panel is shown again.
  if (!cvPlan.clientWidth) return;

  // Charts follow the same filtered rows as the table/KPI cards (single source
  // of truth) instead of an independent month-only slice.
  const targetWos = getFilteredWos();

  const summaryEl = document.getElementById('wo-chart-month-summary');
  if (summaryEl) {
    let monthLabel = 'Semua Bulan';
    if (woTbl.monthFilter) {
      const tblSel = document.getElementById('wo-month-filter');
      const opt = tblSel ? Array.from(tblSel.options).find(o => o.value === woTbl.monthFilter) : null;
      monthLabel = opt ? opt.text.replace(/ \(\d+\)$/, '') : woTbl.monthFilter;
    }
    summaryEl.textContent = `${monthLabel} · ${targetWos.length} Work Order`;
  }

  const modelMap = {};
  let totalPlan = 0;
  let totalOk = 0;
  let totalNg = 0;

  targetWos.forEach(w => {
    const m = String(w.model || 'Tidak Diketahui').trim();
    if (!modelMap[m]) {
      modelMap[m] = { model: m, plan: 0, ok: 0, ng: 0 };
    }
    const p = Number(w.qty_plan) || 0;
    const o = Number(w.qty_actual_ok) || 0;
    const n = Number(w.qty_ng) || 0;
    modelMap[m].plan += p;
    modelMap[m].ok += o;
    modelMap[m].ng += n;
    totalPlan += p;
    totalOk += o;
    totalNg += n;
  });

  const models = Object.keys(modelMap).sort();
  const planData = models.map(m => modelMap[m].plan);
  const okData = models.map(m => modelMap[m].ok);
  const ngData = models.map(m => modelMap[m].ng);

  // 1. Plan vs Actual Grouped Bar Chart (with Value Labels on top of bars)
  const woBarValuesPlugin = {
    id: 'woBarValues',
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const textColors = ['#1d4ed8', '#047857', '#dc2626'];
      chart.data.datasets.forEach((dataset, dIdx) => {
        const meta = chart.getDatasetMeta(dIdx);
        if (meta.hidden) return;
        const color = textColors[dIdx] || '#0f172a';
        meta.data.forEach((bar, index) => {
          const val = dataset.data[index];
          if (val == null || isNaN(val) || val <= 0) return;
          const text = Number(val).toLocaleString();
          ctx.save();
          ctx.font = "bold 9.5px 'Plus Jakarta Sans', sans-serif";
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          const yPos = Math.max(bar.y - 3, chartArea.top + 8);
          // Crisp white outline so values remain legible over gridlines
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.lineJoin = 'round';
          ctx.strokeText(text, bar.x, yPos);
          // Distinct color matching the dataset
          ctx.fillStyle = color;
          ctx.fillText(text, bar.x, yPos);
          ctx.restore();
        });
      });
    }
  };

  if (woPlanActualChart) { woPlanActualChart.destroy(); woPlanActualChart = null; }
  woPlanActualChart = new Chart(cvPlan, {
    type: 'bar',
    data: {
      labels: models.length ? models : ['Tidak Ada Model'],
      datasets: [
        {
          label: 'Qty Rencana',
          data: planData.length ? planData : [0],
          backgroundColor: '#3b82f6',
          borderRadius: 4,
          maxBarThickness: 28
        },
        {
          label: 'OK Aktual',
          data: okData.length ? okData : [0],
          backgroundColor: '#10b981',
          borderRadius: 4,
          maxBarThickness: 28
        },
        {
          label: 'Qty NG',
          data: ngData.length ? ngData : [0],
          backgroundColor: '#ef4444',
          borderRadius: 4,
          maxBarThickness: 28
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: { font: { size: 10, weight: 700 }, boxWidth: 10, boxHeight: 10, color: '#0f172a' }
        },
        tooltip: {
          backgroundColor: '#0f172a',
          titleFont: { weight: 700, size: 11 },
          bodyFont: { size: 10 }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 9.5, weight: 700 }, color: '#0f172a' }
        },
        y: {
          beginAtZero: true,
          grace: '18%',
          grid: { color: 'rgba(148,163,184,0.15)' },
          ticks: { font: { size: 9.5, weight: 600 }, color: '#64748b' }
        }
      }
    },
    plugins: [woBarValuesPlugin]
  });

  // 2. Production Pass Yield Donut Chart
  const totalProduced = totalOk + totalNg;
  const yieldPct = totalProduced > 0 ? (totalOk / totalProduced) * 100 : 100;
  const defectPct = totalProduced > 0 ? (totalNg / totalProduced) * 100 : 0;

  const yieldFormatted = yieldPct.toFixed(1) + '%';
  const defectFormatted = defectPct.toFixed(1) + '%';

  const badgeEl = document.getElementById('wo-yield-badge');
  const centerEl = document.getElementById('wo-yield-center-pct');
  const okEl = document.getElementById('wo-yield-stat-ok');
  const ngEl = document.getElementById('wo-yield-stat-ng');
  const defectEl = document.getElementById('wo-yield-stat-defect');

  if (badgeEl) badgeEl.textContent = 'Hasil Lulus: ' + yieldFormatted;
  if (centerEl) centerEl.textContent = yieldFormatted;
  if (okEl) okEl.textContent = totalOk.toLocaleString() + ' pcs';
  if (ngEl) ngEl.textContent = totalNg.toLocaleString() + ' pcs';
  if (defectEl) defectEl.textContent = defectFormatted;

  let totalFf = 0, totalOc = 0, totalPu = 0, totalOt = 0;
  targetWos.forEach(w => {
    totalFf += (Number(w.ng_fail_function) || 0);
    totalOc += (Number(w.ng_over_current) || 0);
    totalPu += (Number(w.ng_pu_not_curing) || 0);
    totalOt += (Number(w.ng_others) || 0);
  });
  const elFf = document.getElementById('wo-chart-ff');
  const elOc = document.getElementById('wo-chart-oc');
  const elPu = document.getElementById('wo-chart-pu');
  const elOt = document.getElementById('wo-chart-ot');
  if (elFf) elFf.textContent = totalFf.toLocaleString();
  if (elOc) elOc.textContent = totalOc.toLocaleString();
  if (elPu) elPu.textContent = totalPu.toLocaleString();
  if (elOt) elOt.textContent = totalOt.toLocaleString();

  if (woYieldChart) { woYieldChart.destroy(); woYieldChart = null; }
  woYieldChart = new Chart(cvYield, {
    type: 'doughnut',
    data: {
      labels: ['Lulus OK', 'Cacat NG'],
      datasets: [{
        data: totalProduced > 0 ? [totalOk, totalNg] : [1, 0],
        backgroundColor: totalProduced > 0 ? ['#10b981', '#ef4444'] : ['#e2e8f0', '#cbd5e1'],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: totalProduced > 0,
          backgroundColor: '#0f172a',
          callbacks: {
            label: function(ctx) {
              const val = ctx.raw || 0;
              const pct = totalProduced > 0 ? ((val / totalProduced) * 100).toFixed(1) : 0;
              return `${ctx.label}: ${val.toLocaleString()} pcs (${pct}%)`;
            }
          }
        }
      }
    }
  });
}
window.renderWoCharts = renderWoCharts;

function toggleWoCharts() {
  const panel = document.getElementById('wo-charts-panel');
  if (!panel) return;
  const willShow = panel.style.display === 'none';
  panel.style.display = willShow ? '' : 'none';
  const btn = document.getElementById('btn-toggle-wo-charts');
  if (btn) {
    btn.innerHTML = willShow ? '<i class="fa-solid fa-chart-pie"></i> Sembunyikan Grafik' : '<i class="fa-solid fa-chart-pie"></i> Tampilkan Grafik';
    btn.style.background = willShow ? '#ffffff' : '#dbeafe';
    btn.style.color = willShow ? '#0f172a' : '#1d4ed8';
  }
  if (willShow) {
    setTimeout(renderWoCharts, 50);
  }
}
window.toggleWoCharts = toggleWoCharts;

function sortWos(rows) {
  if (!woTbl.sortKey) return rows;
  return rows.sort((a, b) => {
    let va = a[woTbl.sortKey] ?? '';
    let vb = b[woTbl.sortKey] ?? '';
    if (woTbl.sortKey === 'qty_plan' || woTbl.sortKey === 'qty_actual_ok' || woTbl.sortKey === 'qty_ng') {
      va = Number(va) || 0;
      vb = Number(vb) || 0;
    } else {
      va = String(va).toLowerCase();
      vb = String(vb).toLowerCase();
    }
    if (va < vb) return woTbl.sortDir === 'asc' ? -1 : 1;
    if (va > vb) return woTbl.sortDir === 'asc' ? 1 : -1;
    return 0;
  });
}

function updateWoKpiHighlight() {
  const map = { '': 'wo-kpi-card-total', OPEN: 'wo-kpi-card-open', CLOSED: 'wo-kpi-card-closed' };
  document.querySelectorAll('[data-wo-card]').forEach(el => el.classList.remove('is-active'));
  const active = document.getElementById(map[woTbl.statusFilter] || 'wo-kpi-card-total');
  if (active) active.classList.add('is-active');
}

function renderWoTable() {
  updateWoKpiHighlight();
  const total = woCache.length;
  const rows = sortWos(getFilteredWos());
  const openCount = rows.filter(w => w.status === 'OPEN').length;
  const closedCount = rows.filter(w => w.status === 'CLOSED').length;
  const planSum = rows.reduce((acc, w) => acc + (Number(w.qty_plan) || 0), 0);
  const actualOkSum = rows.reduce((acc, w) => acc + (Number(w.qty_actual_ok) || 0), 0);
  const ngSum = rows.reduce((acc, w) => acc + (Number(w.qty_ng) || 0), 0);

  const kTotal = document.getElementById('wo-kpi-total');
  const kOpen = document.getElementById('wo-kpi-open');
  const kClosed = document.getElementById('wo-kpi-closed');
  const kPlan = document.getElementById('wo-kpi-plan');
  const kActualOk = document.getElementById('wo-kpi-actual-ok');
  const kNg = document.getElementById('wo-kpi-ng');
  if (kTotal) kTotal.textContent = rows.length.toLocaleString();
  if (kOpen) kOpen.textContent = openCount.toLocaleString();
  if (kClosed) kClosed.textContent = closedCount.toLocaleString();
  if (kPlan) kPlan.textContent = planSum.toLocaleString();
  if (kActualOk) kActualOk.textContent = actualOkSum.toLocaleString();
  if (kNg) kNg.textContent = ngSum.toLocaleString();

  document.querySelectorAll('#wo-table .sort-ind').forEach(el => {
    el.textContent = el.dataset.k === woTbl.sortKey ? (woTbl.sortDir === 'asc' ? ' ▲' : ' ▼') : '';
  });

  const totalPages = Math.max(1, Math.ceil(rows.length / woTbl.perPage));
  if (woTbl.page > totalPages) woTbl.page = totalPages;
  if (woTbl.page < 1) woTbl.page = 1;

  const start = (woTbl.page - 1) * woTbl.perPage;
  const paginated = rows.slice(start, start + woTbl.perPage);
  woRenderedRows = paginated;

  const tbody = document.getElementById('master-wo-table-body');
  if (tbody) {
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:30px">
        <i class="fa-solid fa-inbox" style="font-size:24px;margin-bottom:8px;opacity:0.6;display:block"></i>
        Tidak ada Work Order yang cocok dengan filter saat ini.
        <div style="margin-top:8px"><button class="tbl-page-btn" onclick="resetWoFilters()">Bersihkan Filter</button></div>
      </td></tr>`;
    } else {
      tbody.innerHTML = paginated.map((w, idx) => {
        const rowNum = start + idx + 1;
        const isOpen = w.status === 'OPEN';
        const statusBadge = isOpen
          ? `<span class="badge badge-success" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;font-size:11px;font-weight:800;background:rgba(16,185,129,0.18);color:#047857;border:1.5px solid #059669"><span class="status-dot"></span> AKTIF</span>`
          : `<span class="badge badge-danger" style="background:#e2e8f0;color:#0f172a;border:1.5px solid #94a3b8;padding:4px 10px;font-size:11px;font-weight:800">DITUTUP</span>`;

        const dateStr = w.created_at ? String(w.created_at).slice(0, 10) : '-';
        const planFormatted = w.qty_plan != null ? Number(w.qty_plan).toLocaleString() : '-';

        return `<tr style="transition:background 0.15s ease">
          <td style="text-align:center;color:#000000;font-weight:700;font-size:11px;padding:5px 4px !important">${rowNum}</td>
          <td style="padding:5px 8px !important">
            <div style="display:flex;align-items:center;gap:4px">
              <b style="font-family:monospace;font-size:12px;color:#0284c7;font-weight:800">${safeEsc(w.no)}</b>
              <button class="tbl-page-btn" style="padding:1px 5px;font-size:9px;color:#000000;background:#ffffff;border:1px solid #bfdbfe;height:20px;border-radius:4px" onclick="woAct(${idx}, 'copy', this)" title="Salin Nomor WO"><i class="fa-regular fa-copy"></i></button>
            </div>
          </td>
          <td style="padding:5px 8px !important">
            ${w.customer ? `<span style="display:inline-flex;align-items:center;gap:4px;color:#000000;font-weight:700;font-size:12px"><i class="fa-regular fa-building" style="color:#0284c7;font-size:11px"></i> ${safeEsc(w.customer)}</span>` : '<span style="color:#64748b;font-weight:600">-</span>'}
          </td>
          <td style="padding:5px 8px !important">
            <span style="background:#ffffff;border:1px solid #93c5fd;padding:2px 7px;border-radius:5px;font-weight:800;font-size:11px;color:#000000;display:inline-block">${safeEsc(w.model || '-')}</span>
          </td>
          <td style="text-align:right;padding:5px 8px !important">
            <span style="font-weight:900;font-size:12.5px;color:#000000">${planFormatted}</span>
            <span style="font-size:10px;color:#1e293b;font-weight:700;margin-left:2px">Pcs</span>
          </td>
          <td style="text-align:right;padding:5px 8px !important">
            <span style="font-weight:800;font-size:12px;color:#059669">${Number(w.qty_actual_ok || 0).toLocaleString()}</span>
          </td>
          <td style="text-align:right;padding:5px 8px !important">
            <span style="font-weight:800;font-size:12px;color:${(w.qty_ng || 0) > 0 ? '#dc2626' : '#64748b'};cursor:help" title="Rincian NG:\n• Gagal Fungsi: ${w.ng_fail_function || 0}\n• Arus Lebih: ${w.ng_over_current || 0}\n• PU Tidak Mengeras: ${w.ng_pu_not_curing || 0}\n• Lainnya: ${w.ng_others || 0}">${Number(w.qty_ng || 0).toLocaleString()}</span>
          </td>
          <td style="text-align:center;padding:5px 8px !important">${statusBadge}</td>
          <td style="padding:5px 8px !important">
            <div style="max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#000000;font-weight:600;font-size:11.5px" title="${safeEsc(w.reason || '')}">
              ${safeEsc(w.reason || '-')}
            </div>
          </td>
          <td style="padding:5px 8px !important">
            <div style="font-size:11px;color:#000000;font-weight:700;white-space:nowrap;line-height:1.2">
              <i class="fa-regular fa-calendar" style="font-size:10px;margin-right:3px;color:#0284c7"></i>${dateStr}
              ${w.created_by ? `<div style="font-size:10px;color:#334155;font-weight:600;margin-top:1px"><i class="fa-regular fa-user" style="font-size:9px;margin-right:3px;color:#64748b"></i>${safeEsc(w.created_by)}</div>` : ''}
            </div>
          </td>
          <td style="text-align:center;white-space:nowrap;padding:5px 6px !important">
            <div style="display:inline-flex;gap:3px;align-items:center">
              <button class="btn-action-edit" title="Lembar Work Order A4 (PDF)" onclick="woAct(${idx}, 'sheet')" style="background:linear-gradient(135deg,#ef4444,#dc2626);color:#ffffff;border-color:#ef4444;font-weight:700;padding:2px 6px;height:24px;font-size:10.5px">
                <i class="fa-solid fa-file-pdf"></i> Lembar
              </button>
              <button class="btn-action-edit" title="Buka Lembar Cetak Langsung di Browser" onclick="woAct(${idx}, 'print')" style="background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd;font-weight:700;padding:2px 6px;height:24px;font-size:10.5px">
                <i class="fa-solid fa-print"></i>
              </button>
            </div>
          </td>
        </tr>`;
      }).join('');
    }
  }

  const infoEl = document.getElementById('wo-page-info');
  if (infoEl) {
    infoEl.textContent = rows.length
      ? `Menampilkan ${start + 1}–${Math.min(start + woTbl.perPage, rows.length)} dari ${rows.length} Work Order${rows.length !== total ? ` (difilter dari ${total} total)` : ''}`
      : '0 Work Order ditemukan.';
  }

  const pagEl = document.getElementById('wo-pagination');
  if (pagEl) {
    if (totalPages <= 1) {
      pagEl.innerHTML = '';
    } else {
      let h = `<button class="tbl-page-btn" onclick="woGoToPage(1)" ${woTbl.page <= 1 ? 'disabled style="opacity:0.5;cursor:default"' : ''} title="Halaman Pertama"><i class="fa-solid fa-angles-left"></i></button>`;
      h += `<button class="tbl-page-btn" onclick="woPage(-1)" ${woTbl.page <= 1 ? 'disabled style="opacity:0.5;cursor:default"' : ''} title="Halaman Sebelumnya"><i class="fa-solid fa-chevron-left"></i></button>`;

      const pStart = Math.max(1, woTbl.page - 2);
      const pEnd = Math.min(totalPages, pStart + 4);
      for (let p = pStart; p <= pEnd; p++) {
        h += `<button class="tbl-page-btn ${p === woTbl.page ? 'active' : ''}" onclick="woGoToPage(${p})">${p}</button>`;
      }

      h += `<button class="tbl-page-btn" onclick="woPage(1)" ${woTbl.page >= totalPages ? 'disabled style="opacity:0.5;cursor:default"' : ''} title="Halaman Berikutnya"><i class="fa-solid fa-chevron-right"></i></button>`;
      h += `<button class="tbl-page-btn" onclick="woGoToPage(${totalPages})" ${woTbl.page >= totalPages ? 'disabled style="opacity:0.5;cursor:default"' : ''} title="Halaman Terakhir"><i class="fa-solid fa-angles-right"></i></button>`;
      pagEl.innerHTML = h;
    }
  }
  renderWoCharts();
}

function sortWoBy(key) {
  if (woTbl.sortKey === key) {
    woTbl.sortDir = woTbl.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    woTbl.sortKey = key;
    woTbl.sortDir = 'asc';
  }
  renderWoTable();
}

let woSearchTimer = null;
function onWoSearch(v) {
  woTbl.search = String(v || '').trim();
  woTbl.page = 1;
  const btn = document.getElementById('btn-clear-wosearch');
  if (btn) btn.style.display = woTbl.search ? 'inline-block' : 'none';
  clearTimeout(woSearchTimer);
  woSearchTimer = setTimeout(renderWoTable, 200);
}

function clearWoSearch() {
  const inp = document.getElementById('wo-search-input');
  if (inp) inp.value = '';
  onWoSearch('');
}

function onWoFilterChange() {
  const st = document.getElementById('wo-status-filter')?.value || '';
  const md = document.getElementById('wo-model-filter')?.value || '';
  const cu = document.getElementById('wo-customer-filter')?.value || '';
  const mo = document.getElementById('wo-month-filter')?.value || '';
  woTbl.statusFilter = st;
  woTbl.modelFilter = md;
  woTbl.customerFilter = cu;
  woTbl.monthFilter = mo;
  woTbl.page = 1;
  // Keep the chart month selector in sync so table, KPI cards and charts always
  // describe the same slice of data.
  const chartMonthSel = document.getElementById('wo-chart-month-filter');
  if (chartMonthSel) chartMonthSel.value = mo || 'ALL';
  renderWoTable();
}

function woQuickFilterStatus(st) {
  const sel = document.getElementById('wo-status-filter');
  if (sel) sel.value = st;
  woTbl.statusFilter = st;
  woTbl.page = 1;
  renderWoTable();
}

function onWoPerPage(v) {
  woTbl.perPage = parseInt(v, 10) || 10;
  woTbl.page = 1;
  renderWoTable();
}

function woPage(d) {
  woTbl.page += d;
  renderWoTable();
}

function woGoToPage(p) {
  woTbl.page = p;
  renderWoTable();
}

function resetWoFilters() {
  woTbl.search = '';
  woTbl.statusFilter = '';
  woTbl.modelFilter = '';
  woTbl.customerFilter = '';
  woTbl.monthFilter = '';
  woTbl.sortKey = 'created_at';
  woTbl.sortDir = 'desc';
  woTbl.page = 1;
  clearTimeout(woSearchTimer);

  const inp = document.getElementById('wo-search-input');
  if (inp) inp.value = '';
  const clearBtn = document.getElementById('btn-clear-wosearch');
  if (clearBtn) clearBtn.style.display = 'none';

  const stSel = document.getElementById('wo-status-filter');
  if (stSel) stSel.value = '';
  const mdSel = document.getElementById('wo-model-filter');
  if (mdSel) mdSel.value = '';
  const cuSel = document.getElementById('wo-customer-filter');
  if (cuSel) cuSel.value = '';
  const moSel = document.getElementById('wo-month-filter');
  if (moSel) moSel.value = '';
  const chartMonthSel = document.getElementById('wo-chart-month-filter');
  if (chartMonthSel) chartMonthSel.value = 'ALL';

  renderWoTable();
}

function woAct(idx, action, btn) {
  const w = woRenderedRows[idx];
  if (!w) return;
  if (action === 'copy') return woCopyText(w.no, btn);
  if (action === 'sheet') return openWoPrintModal(w.no);
  if (action === 'print') return openWoPrintDirectRow(w.no);
}

function woCopyText(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    if (btn) {
      const orig = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check" style="color:var(--success)"></i>';
      setTimeout(() => { btn.innerHTML = orig; }, 1500);
    }
  }).catch(() => {});
}

function openWoPrintDirectRow(no) {
  const w = woCache.find(x => x.no === no);
  const prod = (typeof allProductsList !== 'undefined' && Array.isArray(allProductsList) && w)
    ? allProductsList.find(p => (p.model && w.model && p.model.toLowerCase() === w.model.toLowerCase()) || (p.part_number && w.model && p.part_number.toLowerCase() === w.model.toLowerCase()))
    : null;

  const partNo = prod ? prod.part_number : (w ? w.model : '');
  const partName = prod ? prod.part_name : (w ? (w.customer ? `${w.model} - ${w.customer}` : w.model) : '');
  const plan = (w && w.qty_plan != null) ? w.qty_plan : 0;
  const today = new Date().toISOString().slice(0, 10);

  const qs = new URLSearchParams({
    woNo: no,
    line: 'CCU',
    shift: '0',
    plan,
    partNo,
    partName,
    startDate: today,
    docCode: 'F-SYSTEM-25-01'
  }).toString();

  window.open('/work-order-sheet.html?' + qs, '_blank');
}

function exportWoCsv() {
  const rows = sortWos(getFilteredWos());
  if (!rows.length) {
    showNotifModal({ title: 'TIDAK ADA YANG DIEKSPOR', message: 'Tidak ada Work Order yang cocok dengan filter saat ini.', type: 'warning', buttonText: 'OK' });
    return;
  }
  const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = ['Nomor WO', 'Pelanggan', 'Model', 'Qty Rencana', 'OK Aktual', 'Qty NG', 'NG Gagal Fungsi', 'NG Arus Lebih', 'NG PU Tidak Mengeras', 'NG Lainnya', 'Status', 'Alasan', 'Dibuat Oleh', 'Dibuat Pada'];
  const csvContent = '\uFEFF' + [
    headers.join(','),
    ...rows.map(w => [
      csvCell(w.no),
      csvCell(w.customer),
      csvCell(w.model),
      Number(w.qty_plan) || 0,
      Number(w.qty_actual_ok) || 0,
      Number(w.qty_ng) || 0,
      Number(w.ng_fail_function) || 0,
      Number(w.ng_over_current) || 0,
      Number(w.ng_pu_not_curing) || 0,
      Number(w.ng_others) || 0,
      csvCell(w.status),
      csvCell(w.reason),
      csvCell(w.created_by),
      csvCell(w.created_at)
    ].join(','))
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Work_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

window.loadWoOrders = loadWoOrders;
window.renderWoTable = renderWoTable;
window.sortWoBy = sortWoBy;
window.onWoSearch = onWoSearch;
window.clearWoSearch = clearWoSearch;
window.onWoFilterChange = onWoFilterChange;
window.woQuickFilterStatus = woQuickFilterStatus;
window.onWoPerPage = onWoPerPage;
window.woPage = woPage;
window.woGoToPage = woGoToPage;
window.resetWoFilters = resetWoFilters;
window.woAct = woAct;
window.woCopyText = woCopyText;
window.openWoPrintDirectRow = openWoPrintDirectRow;
window.exportWoCsv = exportWoCsv;

/* ── WORK ORDER SHEET PRINT MODAL (A4 3-LABEL FORMAT) ── */
function openWoPrintModal(no) {
  const w = (typeof woCache !== 'undefined' && Array.isArray(woCache)) ? woCache.find(x => x.no === no) : null;
  const prod = (typeof allProductsList !== 'undefined' && Array.isArray(allProductsList) && w)
    ? allProductsList.find(p => (p.model && w.model && p.model.toLowerCase() === w.model.toLowerCase()) || (p.part_number && w.model && p.part_number.toLowerCase() === w.model.toLowerCase()))
    : null;

  const noInput = document.getElementById('wo-print-no');
  if (noInput) noInput.value = no || '';

  const lineInput = document.getElementById('wo-print-line');
  if (lineInput) lineInput.value = 'CCU';

  const shiftInput = document.getElementById('wo-print-shift');
  if (shiftInput) shiftInput.value = '0';

  const planInput = document.getElementById('wo-print-plan');
  if (planInput) planInput.value = (w && w.qty_plan != null) ? w.qty_plan : 0;

  const partNoInput = document.getElementById('wo-print-partno');
  if (partNoInput) partNoInput.value = prod ? prod.part_number : (w ? w.model : '');

  const partNameInput = document.getElementById('wo-print-partname');
  if (partNameInput) partNameInput.value = prod ? prod.part_name : (w ? (w.customer ? `${w.model} - ${w.customer}` : w.model) : '');

  const dateInput = document.getElementById('wo-print-date');
  if (dateInput) {
    const today = new Date().toISOString().slice(0, 10);
    dateInput.value = today;
  }

  const docInput = document.getElementById('wo-print-doc');
  if (docInput) docInput.value = 'F-SYSTEM-25-01';

  updateWoPrintQrPreview();

  const modal = document.getElementById('modal-wo-print');
  if (modal) modal.style.display = 'flex';
}

function closeWoPrintModal() {
  const modal = document.getElementById('modal-wo-print');
  if (modal) modal.style.display = 'none';
}

function updateWoPrintQrPreview() {
  const no = (document.getElementById('wo-print-no')?.value || '').trim();
  const partNo = (document.getElementById('wo-print-partno')?.value || '').trim();
  const plan = (document.getElementById('wo-print-plan')?.value || '').trim();
  const shift = (document.getElementById('wo-print-shift')?.value || '').trim();
  const qrPartNo = cleanQrPartNo(partNo);
  const qrPlan = formatQrQty(plan);
  const preview = `${no}-P${qrPartNo}-Q${qrPlan}-S${shift}`;
  const el = document.getElementById('wo-print-qr-preview');
  if (el) el.textContent = preview;
}

async function submitWoPrint(e) {
  if (e && e.preventDefault) e.preventDefault();
  const no = (document.getElementById('wo-print-no')?.value || '').trim();
  if (!no) return;
  const line = (document.getElementById('wo-print-line')?.value || '').trim();
  const shift = (document.getElementById('wo-print-shift')?.value || '').trim();
  const plan = (document.getElementById('wo-print-plan')?.value || '').trim();
  const partNo = (document.getElementById('wo-print-partno')?.value || '').trim();
  const partName = (document.getElementById('wo-print-partname')?.value || '').trim();
  const startDate = (document.getElementById('wo-print-date')?.value || '').trim();
  const docCode = (document.getElementById('wo-print-doc')?.value || '').trim();

  const qs = new URLSearchParams({
    line,
    shift,
    plan,
    partNo,
    partName,
    startDate,
    docCode
  }).toString();

  const url = `/api/wo-orders/${encodeURIComponent(no)}/pdf?${qs}`;
  const filename = `WO-${no.replace(/[^A-Za-z0-9._-]+/g, '-')}.pdf`;

  closeWoPrintModal();

  try {
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${authToken}` } });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showNotifModal({ title: 'GAGAL MENGUNDUH', message: err.error || 'Gagal mengunduh PDF lembar WO', type: 'error', buttonText: 'OK' });
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  } catch (err) {
    showNotifModal({ title: 'GAGAL MENGUNDUH', message: err.message || 'Kesalahan saat mengunduh PDF lembar WO', type: 'error', buttonText: 'OK' });
  }
}

window.openWoPrintModal = openWoPrintModal;
window.closeWoPrintModal = closeWoPrintModal;
window.updateWoPrintQrPreview = updateWoPrintQrPreview;
window.submitWoPrint = submitWoPrint;
window.cleanQrPartNo = cleanQrPartNo;
window.formatQrQty = formatQrQty;

function openWoPrintSheetDirect() {
  const no = (document.getElementById('wo-print-no')?.value || '').trim();
  const line = (document.getElementById('wo-print-line')?.value || '').trim();
  const shift = (document.getElementById('wo-print-shift')?.value || '').trim();
  const plan = (document.getElementById('wo-print-plan')?.value || '').trim();
  const partNo = (document.getElementById('wo-print-partno')?.value || '').trim();
  const partName = (document.getElementById('wo-print-partname')?.value || '').trim();
  const startDate = (document.getElementById('wo-print-date')?.value || '').trim();
  const docCode = (document.getElementById('wo-print-doc')?.value || '').trim();

  const qs = new URLSearchParams({
    woNo: no,
    line,
    shift,
    plan,
    partNo,
    partName,
    startDate,
    docCode
  }).toString();

  closeWoPrintModal();
  window.open('/work-order-sheet.html?' + qs, '_blank');
}
window.openWoPrintSheetDirect = openWoPrintSheetDirect;

function onWoChartMonthChange() {
  const chartSel = document.getElementById('wo-chart-month-filter');
  const value = chartSel ? chartSel.value : 'ALL';
  const tblSel = document.getElementById('wo-month-filter');
  if (tblSel) tblSel.value = value === 'ALL' ? '' : value;
  onWoFilterChange();
}
window.onWoChartMonthChange = onWoChartMonthChange;
