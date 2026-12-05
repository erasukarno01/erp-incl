// ── RACK 3D WEBGL VIEW ──
// This file contains only 3D-specific functions.
// Shared functions (rackSlotClick, rackModal*, rackOpenWos, etc.) are in 06-rack.js

window.rack3dState = { layer: 0, initialized: false, rx: RACK_CONFIG.DEFAULT_3D_RX, ry: RACK_CONFIG.DEFAULT_3D_RY, zoom: RACK_CONFIG.DEFAULT_3D_ZOOM, auto: false, boxes: [], animationFrameId: null, isVisible: false };
let rack3dDrag = null, rack3dMoved = 0;
let rack3dPts = new Map();
let rack3dPinch = 0;
let rack3dCenterY = 0;

const RACK3D_VIEWS = {
  depan: { rx: -20, ry: -180, label: 'Depan' },
  belakang: { rx: -20, ry: 0, label: 'Belakang' },
  kiri: { rx: -20, ry: -90, label: 'Kiri' },
  kanan: { rx: -20, ry: 90, label: 'Kanan' },
  atas: { rx: -85, ry: -180, label: 'Atas' },
  bawah: { rx: 5, ry: -180, label: 'Bawah' }
};

const RACK3D_EDGE_VIEWS = {
  'depan-kanan': { rx: -25, ry: 135, label: 'Depan–Kanan (Isometrik)' },
  'depan-kiri': { rx: -25, ry: -135, label: 'Depan–Kiri (Isometrik)' },
  'belakang-kanan': { rx: -25, ry: 45, label: 'Belakang–Kanan (Isometrik)' },
  'belakang-kiri': { rx: -25, ry: -45, label: 'Belakang–Kiri (Isometrik)' },
  'depan-atas': { rx: -50, ry: -180, label: 'Depan–Atas (Isometrik)' },
  'belakang-atas': { rx: -50, ry: 0, label: 'Belakang–Atas (Isometrik)' },
  'kiri-atas': { rx: -50, ry: -90, label: 'Kiri–Atas (Isometrik)' },
  'kanan-atas': { rx: -50, ry: 90, label: 'Kanan–Atas (Isometrik)' },
  'depan-bawah': { rx: 5, ry: -180, label: 'Depan–Bawah (Isometrik)' },
  'belakang-bawah': { rx: 5, ry: 0, label: 'Belakang–Bawah (Isometrik)' },
  'kiri-bawah': { rx: 5, ry: -90, label: 'Kiri–Bawah (Isometrik)' },
  'kanan-bawah': { rx: 5, ry: 90, label: 'Kanan–Bawah (Isometrik)' }
};

const RACK3D_FACE_EDGES = {
  depan: ['depan-atas', 'depan-kanan', 'depan-bawah', 'depan-kiri'],
  belakang: ['belakang-atas', 'belakang-kiri', 'belakang-bawah', 'belakang-kanan'],
  kiri: ['kiri-atas', 'depan-kiri', 'kiri-bawah', 'belakang-kiri'],
  kanan: ['kanan-atas', 'belakang-kanan', 'kanan-bawah', 'depan-kanan'],
  atas: ['depan-atas', 'kiri-atas', 'belakang-atas', 'kanan-atas'],
  bawah: ['belakang-bawah', 'kiri-bawah', 'depan-bawah', 'kanan-bawah']
};

// ============================================================
// ERROR BOUNDARY WRAPPER
// ============================================================
function rack3dSafe(fn, fallback = null) {
  try {
    return fn();
  } catch (err) {
    console.error('Rack3D Error:', err);
    return fallback;
  }
}

// ============================================================
// 3D RENDERING CORE
// ============================================================
function rack3dMk(w, h, d, x, y, z, cls, label, hue) {
  const world = document.getElementById('rack3d-world');
  if (!world) return null;
  const el = document.createElement('div');
  el.className = 'rack-3d-b3 ' + cls;
  el.style.transform = `translate3d(${x}px,${y + rack3dCenterY}px,${z}px)`;
  if (hue != null) el.style.setProperty('--h', hue);
  const faces = [
    ['fk', w, h, `translateZ(${d/2}px)`],
    ['fb', w, h, `rotateY(180deg) translateZ(${d/2}px)`],
    ['fl', d, h, `rotateY(-90deg) translateZ(${w/2}px)`],
    ['fr', d, h, `rotateY(90deg) translateZ(${w/2}px)`],
    ['ft', w, d, `rotateX(90deg) translateZ(${h/2}px)`],
    ['fd', w, d, `rotateX(-90deg) translateZ(${h/2}px)`]
  ];
  for (const [n, fw, fh, t] of faces) {
    const f = document.createElement('div');
    f.className = 'rack-3d-f rack-3d-' + n;
    f.style.cssText = `width:${fw}px;height:${fh}px;left:${-fw/2}px;top:${-fh/2}px;transform:${t}`;
    if (label && (n === 'fk' || n === 'fb')) f.textContent = label;
    el.appendChild(f);
  }
  world.appendChild(el);
  return el;
}

function rack3dBuildRack() {
  return rack3dSafe(() => {
    const world = document.getElementById('rack3d-world');
    if (!world) {
      console.warn('rack3d-world not found, skipping build');
      return;
    }
    world.innerHTML = '';
    const L = rackState.layerCount || 7;
    const g = rackGrid();
    const C = g.cols;
    const R = g.rows;
    const letters = g.letters;
    const W = 56, H = 40, D = 56, G = 10, PITCH = 72;
    const rackW = C * W + (C + 1) * G;
    const rackD = R * D + (R + 1) * G;
    rack3dCenterY = L * PITCH / 2;
    window.rack3dState.fitRef = { w: Math.hypot(rackW, rackD) * 1.25, h: (L * PITCH + 20) * 1.12 };

    // Build rack posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      rack3dMk(6, L * PITCH + 6, 6, sx * rackW / 2, (6 - L * PITCH) / 2, sz * rackD / 2, 'rack-3d-post');

    // Build rack plates (layers)
    for (let l = 0; l <= L; l++)
      rack3dMk(rackW, 6, rackD, 0, -l * PITCH + 3, 0, 'rack-3d-plate');

    // Build slot boxes
    window.rack3dState.boxes = [];
    for (let l = 0; l < L; l++) {
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const slotCol = c + 1;
          // Columns flipped in X so the default FRONT view reads left-to-right.
          const x = rackW / 2 - G - W / 2 - c * (W + G);
          const z = -rackD / 2 + G + D / 2 + r * (D + G);
          const y = -l * PITCH - H / 2;
          // Layer 0 renders at the BOTTOM of the stack, layer L-1 at the TOP.
          const layerNum = L - l;
          const rowLetter = letters[r];
          const slotKey = `L${layerNum}-${rowLetter}${slotCol}`;
          const el = rack3dMk(W, H, D, x, y, z, 'rack-3d-box empty', slotTagNum(layerNum, slotCol, rowLetter), 0);
          if (!el) continue;
          el.dataset.layer = layerNum;
          el.dataset.row = r + 1;
          el.dataset.col = c + 1;
          el.dataset.rowLetter = rowLetter;
          el.dataset.slot = slotCol;
          el.dataset.key = slotKey;
          window.rack3dState.boxes.push(el);
        }
      }
    }

    // Row identity markers — visual tags only, not slot boxes.
    const midY = -((L - 1) * PITCH) / 2 - H / 2;
    const tagX = -(rackW / 2 + 56);
    letters.forEach((letter, idx) => {
      const z = -rackD / 2 + G + D / 2 + idx * (D + G);
      const rowName = letter === 'A' ? 'Depan' : (letter === 'B' ? 'Belakang' : `BARIS ${letter}`);
      rack3dMk(104, 26, 10, tagX, midY, z, 'rack-3d-rowtag', rowName, null);
    });
  });
}

function rack3dFit() {
  const stage = document.getElementById('rack3d-stage');
  if (!stage || !stage.clientWidth || !stage.clientHeight) return window.rack3dState.lastScale || 1;
  const ref = window.rack3dState.fitRef || { w: 480, h: 560 };
  const scale = Math.min(stage.clientWidth / ref.w, stage.clientHeight / ref.h);
  window.rack3dState.lastScale = scale;
  stage.style.setProperty('--rack3d-label-scale', String(Math.max(0.85, Math.min(1.15, scale))));
  return scale;
}

function rack3dDraw() {
  const world = document.getElementById('rack3d-world');
  if (world) {
    world.style.transform = `scale(${rack3dFit() * window.rack3dState.zoom}) rotateX(${window.rack3dState.rx}deg) rotateY(${window.rack3dState.ry}deg)`;
  }
  const cube = document.getElementById('rack3d-vc-cube');
  if (cube) cube.style.transform = `rotateX(${window.rack3dState.rx}deg) rotateY(${window.rack3dState.ry}deg)`;
}

function rack3dReset() {
  window.rack3dState.rx = RACK_CONFIG.DEFAULT_3D_RX;
  window.rack3dState.ry = RACK_CONFIG.DEFAULT_3D_RY;
  window.rack3dState.zoom = RACK_CONFIG.DEFAULT_3D_ZOOM;
  rack3dDraw();
}

function rack3dSetView(name) {
  const v = RACK3D_VIEWS[name] || RACK3D_EDGE_VIEWS[name];
  if (!v) return;
  window.rack3dState.auto = false;
  if (window.rack3dState.autoBtn) window.rack3dState.autoBtn.classList.remove('on');
  window.rack3dState.rx = v.rx;
  window.rack3dState.ry = v.ry;
  const world = document.getElementById('rack3d-world');
  if (world) {
    world.classList.add('rack3d-snap');
    clearTimeout(window.rack3dState.snapT);
    window.rack3dState.snapT = setTimeout(() => world.classList.remove('rack3d-snap'), 400);
  }
  const info = document.getElementById('rak3d-info');
  if (info) info.textContent = `Tampilan: ${v.label}`;
  rack3dDraw();
}

let rack3dIsoIdx = 0;
function rack3dCycleIso() {
  const names = ['depan-kanan', 'belakang-kanan', 'belakang-kiri', 'depan-kiri'];
  rack3dSetView(names[rack3dIsoIdx % names.length]);
  rack3dIsoIdx++;
}

function rack3dSelectBox(b) {
  window.rack3dState.boxes.forEach(x => x.classList.remove('sel'));
  if (!b) {
    const info = document.getElementById('rak3d-info');
    if (info) info.textContent = RACK_CONFIG.I18N.INFO_DRAG;
    return;
  }
  b.classList.add('sel');
  const info = document.getElementById('rak3d-info');
  if (info) info.textContent = `${RACK_CONFIG.I18N.INFO_LAYER} ${b.dataset.layer} · ${RACK_CONFIG.I18N.INFO_POSITION} ${b.dataset.slot} (${RACK_CONFIG.I18N.INFO_ROW} ${b.dataset.row}, ${RACK_CONFIG.I18N.INFO_COL} ${b.dataset.col})`;
}

function rack3dShowLayer(n) {
  window.rack3dState.layer = parseInt(n);
  rack3dRefresh();
}
let rack3dUserToggled = false;
function rack3dToggle(forceCollapse) {
  const stage = document.getElementById('rack3d-stage');
  const btn = document.getElementById('rack3d-toggle');
  if (!stage) return;
  const collapse = forceCollapse === true ? true : !stage.classList.contains('collapsed');
  stage.classList.toggle('collapsed', collapse);
  if (btn) btn.innerHTML = collapse
    ? '<i class="fa-solid fa-chevron-up"></i> Tampilkan'
    : '<i class="fa-solid fa-chevron-down"></i> Sembunyikan';
  if (forceCollapse !== true) rack3dUserToggled = true;
  if (!collapse) requestAnimationFrame(rack3dDraw);
}
function rack3dFocusLayer() {
  const sel = document.getElementById('rack3d-layer-select');
  const layer = sel ? parseInt(sel.value, 10) || 0 : 0;
  if (typeof rackSetFilter === 'function') rackSetFilter(layer);
  rack3dShowLayer(layer);
}

// ============================================================
// 3D CONTROLS & INTERACTION
// ============================================================
function rack3dBindControls() {
  const stage = document.getElementById('rack3d-stage');
  if (!stage || stage.dataset.initialized) return;
  stage.dataset.initialized = 'true';

  stage.addEventListener('pointerdown', e => {
    stage.setPointerCapture(e.pointerId);
    rack3dPts.set(e.pointerId, e);
    rack3dDrag = { x: e.clientX, y: e.clientY };
    rack3dMoved = 0;
  });

  stage.addEventListener('pointermove', e => {
    if (!rack3dPts.has(e.pointerId)) return;
    rack3dPts.set(e.pointerId, e);
    if (rack3dPts.size === 2) {
      const [a, b] = [...rack3dPts.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (rack3dPinch) window.rack3dState.zoom = Math.max(RACK_CONFIG.ZOOM_MIN, Math.min(RACK_CONFIG.ZOOM_MAX, window.rack3dState.zoom * d / rack3dPinch));
      rack3dPinch = d;
      rack3dMoved = 99;
      rack3dDraw();
      return;
    }
    const dx = e.clientX - rack3dDrag.x, dy = e.clientY - rack3dDrag.y;
    rack3dDrag = { x: e.clientX, y: e.clientY };
    rack3dMoved += Math.abs(dx) + Math.abs(dy);
    window.rack3dState.ry += dx * RACK_CONFIG.ROTATION_SPEED_Y;
    window.rack3dState.rx = Math.max(-85, Math.min(5, window.rack3dState.rx - dy * RACK_CONFIG.ROTATION_SPEED_X));
    rack3dDraw();
  });

  function up(e) {
    rack3dPts.delete(e.pointerId);
    rack3dPinch = 0;
    if (rack3dMoved < RACK_CONFIG.DRAG_THRESHOLD && e.type === 'pointerup') {
      const t = document.elementFromPoint(e.clientX, e.clientY);
      const b = t && t.closest && t.closest('.rack-3d-box');
      if (b) { rack3dSelectBox(b); rackSlotClick(b.dataset.key); }
    }
  }
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);

  stage.addEventListener('wheel', e => {
    e.preventDefault();
    window.rack3dState.zoom = Math.max(RACK_CONFIG.ZOOM_MIN, Math.min(RACK_CONFIG.ZOOM_MAX, window.rack3dState.zoom * (e.deltaY < 0 ? RACK_CONFIG.ZOOM_WHEEL_IN : RACK_CONFIG.ZOOM_WHEEL_OUT)));
    rack3dDraw();
  }, { passive: false });

  window.addEventListener('resize', rack3dDraw);

  // Visibility API - stop animation when tab is hidden
  document.addEventListener('visibilitychange', () => {
    window.rack3dState.isVisible = !document.hidden;
  });

  const controls = document.getElementById('rack3d-controls');
  if (controls) {
    controls.innerHTML = '';
    function btn(t, fn) {
      const b = document.createElement('button');
      b.textContent = t;
      b.onclick = () => fn(b);
      controls.appendChild(b);
      return b;
    }
    btn('Semua', () => rack3dShowLayer(0));
    for (let i = 1; i <= (rackState.layerCount || 7); i++) btn('L' + i, () => rack3dShowLayer(i));
    btn('Atur Ulang', () => { rack3dReset(); rack3dShowLayer(0); rack3dSelectBox(null); });
    btn('Otomatis', b => {
      window.rack3dState.auto = !window.rack3dState.auto;
      b.classList.toggle('on', window.rack3dState.auto);
      window.rack3dState.autoBtn = b;
    });
  }

  const vc = document.getElementById('rack3d-viewcube');
  if (vc && !vc.dataset.initialized) {
    vc.dataset.initialized = 'true';
    vc.addEventListener('pointerdown', e => e.stopPropagation());
    vc.querySelectorAll('.rack3d-vc-face').forEach(face => {
      face.addEventListener('click', () => rack3dSetView(face.dataset.view));
      const edges = RACK3D_FACE_EDGES[face.dataset.view] || [];
      ['top', 'right', 'bottom', 'left'].forEach((side, i) => {
        if (!edges[i]) return;
        const bar = document.createElement('div');
        bar.className = 'rack3d-vc-edge vc-edge-' + side;
        bar.title = (RACK3D_EDGE_VIEWS[edges[i]] || {}).label || edges[i];
        bar.addEventListener('click', e => { e.stopPropagation(); rack3dSetView(edges[i]); });
        face.appendChild(bar);
      });
    });
  }

  // Animation loop with visibility check
  (function loop() {
    if (window.rack3dState.auto && !rack3dPts.size && window.rack3dState.isVisible !== false) {
      window.rack3dState.ry += RACK_CONFIG.ROTATION_SPEED_Y;
      rack3dDraw();
    }
    window.rack3dState.animationFrameId = requestAnimationFrame(loop);
  })();
}

// ============================================================
// 3D STATE MANAGEMENT
// ============================================================
async function rack3dInit() {
  window.rack3dState.isVisible = !document.hidden;
  if (!rack3dUserToggled && window.innerWidth <= 640) rack3dToggle(true);

  const sel = document.getElementById('rack3d-layer-select');
  if (sel) {
    const cur = sel.value || '0';
    sel.innerHTML = '<option value="0">Semua Layer</option>';
    for (let i = 1; i <= (rackState.layerCount || 7); i++) {
      sel.innerHTML += `<option value="${i}">Layer ${i}</option>`;
    }
    sel.value = cur;
  }

  const g = rackGrid();
  const want = (rackState.layerCount || 7) * g.rows * g.cols;
  const gridKey = (rackState.layerCount || 7) + '-' + g.rows + '-' + g.cols;
  if (!window.rack3dState.initialized || (window.rack3dState.boxes || []).length !== want || window.rack3dState.gridKey !== gridKey) {
    window.rack3dState.initialized = true;
    window.rack3dState.gridKey = gridKey;
    rack3dBuildRack();
    rack3dBindControls();
    rack3dDraw();
  }
  await rack3dRefresh();
}

async function rack3dRefresh() {
  try {
    const res = await fetch('/api/keeping/state', { headers: { 'Authorization': `Bearer ${authToken}` } });
    if (res.ok) {
      const d = await res.json();
      rackState.slots = d.slots || {};
      rackState.settings = d.settings || rackState.settings;
      rackState.layerCount = d.layerCount || 7;
      rackState.nextInTag = d.nextInTag || (d.settings && d.settings.nextInTag) || 1;
      rackState.nextOutTag = d.nextOutTag || (d.settings && d.settings.nextOutTag) || 1;
    }
  } catch (e) { console.error('rack3d refresh error:', e); }

  if (!rackState.slots) return;

  const slots = rackState.slots;
  const settings = rackState.settings || {};
  const stdMs = (settings.standardHours || 12) * 3600000;
  const now = Date.now();
  const C = RACK_CONFIG;

  // Next to pick
  const ntp = (typeof rackFindNextToPick === 'function') ? rackFindNextToPick() : null;
  const nextToPick = ntp ? ntp.key : null;
  // Next to put (nomor Jig berikutnya) — same source as the 2D dashboard
  const npt = (typeof rackFindNextToPut === 'function') ? rackFindNextToPut() : null;
  const nextToPut = npt ? npt.key : null;

  // Calculate stats
  let empty = 0, process = 0, almost = 0, ready = 0;
  Object.values(slots).forEach(slot => {
    if (!slot) return;
    const elapsed = now - new Date(slot.startTime).getTime();
    if (elapsed >= stdMs) ready++;
    else if (elapsed >= stdMs * C.STATUS_ALMOST) almost++;
    else process++;
  });
  const grid = rackGrid();
  const cap = settings.maxJigs || ((rackState.layerCount || 7) * grid.perLayer);
  empty = cap - Object.keys(slots).length;

  // Update stats display
  const stEmpty = document.getElementById('rack3d-st-empty');
  const stProcess = document.getElementById('rack3d-st-process');
  const stReady = document.getElementById('rack3d-st-ready');
  const stTotal = document.getElementById('rack3d-st-total');
  if (stEmpty) stEmpty.textContent = empty;
  if (stProcess) stProcess.textContent = process + almost;
  if (stReady) stReady.textContent = ready;
  if (stTotal) stTotal.textContent = cap;

  // Update box colors and states
  const maxN = cap;
  window.rack3dState.boxes.forEach(box => {
    const key = box.dataset.key;
    const slotData = slots[key];
    box.classList.remove('empty', 'process', 'almost', 'ready', 'overdue', 'next-to-pick', 'next-to-put', 'dim');

    // Update slot number label (same layer numbering as 2D, matches Jig No)
    const tagLabel = slotTagNum(parseInt(box.dataset.layer, 10), parseInt(box.dataset.slot, 10), box.dataset.rowLetter);
    const faces = box.querySelectorAll('.rack-3d-f');
    faces.forEach(f => {
      if (f.classList.contains('rack-3d-fk') || f.classList.contains('rack-3d-fb')) f.textContent = tagLabel;
    });

    // Color painting helper
    const paint = (bg, bd, fg) => faces.forEach(f => { f.style.background = bg; f.style.borderColor = bd; f.style.color = fg; });

    // Deactivated slots (above Max Jigs): grey + dimmed, clicks guarded in rackSlotClick
    const tagN = Number(slotTagNum(parseInt(box.dataset.layer, 10), parseInt(box.dataset.slot, 10), box.dataset.rowLetter));
    if (tagN > maxN) {
      paint('var(--status-empty)', 'var(--status-empty-border)', '#0f172a');
      box.classList.add('dim');
      box.title = `${key} — Tidak beroperasi`;
      return;
    }

    if (!slotData) {
      box.classList.add('empty');
      paint('var(--status-empty)', 'var(--status-empty-border)', '#0f172a');
      box.title = `${key} — Kosong`;
      // Next to Put is always an empty slot → highlight here (not in the occupied branch)
      if (key === nextToPut) {
        box.classList.add('next-to-put');
      }
    } else {
      const elapsed = now - new Date(slotData.startTime).getTime();
      const pct = Math.max(0, (elapsed / stdMs) * 100);
      const st = rackSlotStatus(slotData);
      if (st === 'ready') box.classList.add('ready');
      else box.classList.add('process');

      let fbg, fbd;
      // Faces use the same red→green gradient as 2D (saturated variants for white text)
      const pc = rackGetProgressColor(pct);
      fbg = pc.face; fbd = pc.faceBorder;
      paint(fbg, fbd, pc.faceText);
      box.title = `${key} — ${slotData.jigId || '?'} — ${Math.min(100, pct).toFixed(0)}%`;

      if (key === nextToPick) {
        box.classList.add('next-to-pick');
      }
    }

    if (window.rack3dState.layer !== 0 && parseInt(box.dataset.layer) !== window.rack3dState.layer) {
      box.classList.add('dim');
    }
  });

  rack3dDraw();
}
