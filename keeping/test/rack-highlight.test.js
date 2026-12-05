// Jig turn highlight + disabled affordance tests.
// Loads public/js/06-rack.js in a minimal DOM sandbox.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeEl(id) {
  return {
    id,
    style: {},
    dataset: {},
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    options: [],
    children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(child) { this.children.push(child); return child; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {}
  };
}

function loadRack(opts = {}) {
  const els = {};
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const document = {
    hidden: false,
    getElementById: (id) => (els[id] = els[id] || makeEl(id)),
    createElement: () => makeEl(''),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  const notifications = [];
  const sandbox = {
    document,
    window: { addEventListener() {} },
    console,
    setTimeout() {},
    clearTimeout() {},
    userObj: { name: 'Admin', username: 'admin', role: opts.admin ? 'admin' : 'operator' },
    authToken: 'test',
    rackOpenWos: [],
    allProductsList: [],
    canMaster: () => !!opts.admin,
    canRackScan: () => true,
    escHtml: (v) => String(v == null ? '' : v),
    showNotifModal: (cfg) => notifications.push(cfg),
    localStorage,
    fetch: async () => { throw new Error('no fetch in sandbox'); }
  };
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', '06-rack.js'), 'utf8');
  vm.runInContext(src, sandbox);
  vm.runInContext(`
    rackState.loaded = true;
    rackState.layerCount = 7;
    rackState.nextInTag = ${opts.nextInTag || 1};
    rackState.nextOutTag = ${opts.nextOutTag || 1};
    rackState.settings = { slotRows: 2, slotCols: 3, standardHours: 12, productPerJig: 42, maxJigs: 42 };
    rackState.slots = ${JSON.stringify(opts.slots || {})};
  `, sandbox);
  return { sandbox, els, notifications, store };
}

test('slotHomeFromTagNum returns the slot key for every tag', () => {
  const { sandbox } = loadRack();
  assert.equal(sandbox.slotHomeFromTagNum(1).key, 'L1-A1');
  assert.equal(sandbox.slotHomeFromTagNum(7).key, 'L2-A1');
  assert.equal(sandbox.slotHomeFromTagNum(42).key, 'L7-B3');
});

test('empty rack highlights exactly JIG-01 and disables every other card', () => {
  const { sandbox, els } = loadRack({ nextInTag: 1, nextOutTag: 1 });
  const next = sandbox.rackFindNextToPut();
  assert.equal(next.key, 'L1-A1');
  assert.equal(next.jigId, 'JIG-01');
  sandbox.rackRenderDashboard();
  const html = els['rack-grid'].innerHTML;
  assert.match(html, /class="rack-slot state-empty next-to-put"/);
  assert.match(html, /⬆ Jig Masuk Selanjutnya/);
  assert.match(html, /minmax\(132px,1fr\)/);
  assert.equal((html.match(/rack-next-put-badge/g) || []).length, 1);
  assert.equal((html.match(/class="rack-slot state-empty next-to-put"/g) || []).length, 1);
  assert.equal((html.match(/aria-disabled="true"/g) || []).length, 41);
  assert.equal((html.match(/onclick="rackSlotClick/g) || []).length, 1);
  assert.doesNotMatch(html, /L1-A2[^>]*class="rack-slot state-empty next-to-put"/);
});

test('highlight moves with nextInTag and non-turn cards show no click handler', () => {
  const { sandbox, els } = loadRack({ nextInTag: 2 });
  sandbox.rackRenderDashboard();
  const html = els['rack-grid'].innerHTML;
  assert.match(html, /class="rack-slot state-empty next-to-put"[^>]*data-key="L1-A2"/);
  assert.doesNotMatch(html, /class="rack-slot state-empty next-to-put"[^>]*data-key="L1-A1"/);
  assert.match(html, /Menunggu JIG-02/);
});

test('non-turn occupied card is disabled but admin gets a KOREKSI button', () => {
  const slots = { 'L1-A1': { key: 'L1-A1', jigId: 'JIG-01', layer: 1, startTime: new Date(Date.now() - 13 * 3600000).toISOString(), operator: 'Budi', productCount: 36 } };
  const { sandbox, els } = loadRack({ admin: true, nextInTag: 2, nextOutTag: 2, slots });
  sandbox.rackRenderDashboard();
  const html = els['rack-grid'].innerHTML;
  assert.match(html, /class="rack-slot state-disabled"/);
  assert.match(html, /rack-admin-fix/);
  assert.match(html, /rackAdminCorrection\('L1-A1'\)/);
  assert.match(html, /background:linear-gradient\(135deg, hsl\(/);
});

test('rackFindNextToPick preserves the server-provided slot key', () => {
  const slots = { 'L1-A1': { key: 'L1-A1', jigId: 'JIG-01', layer: 1, startTime: new Date(Date.now() - 13 * 3600000).toISOString(), operator: 'Budi', productCount: 36 } };
  const { sandbox } = loadRack({ nextInTag: 2, nextOutTag: 1, slots });
  const next = sandbox.rackFindNextToPick();
  assert.ok(next);
  assert.equal(next.key, 'L1-A1');
  assert.equal(next.jigId, 'JIG-01');
});

test('wrong-turn click is still rejected defensively', () => {
  const { sandbox, notifications } = loadRack({ nextInTag: 1 });
  sandbox.rackSlotClick('L1-A2');
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].title, 'BUKAN GILIRAN');
});

test('WO number extraction follows 3 char-YYMM-3 digit-4 digit format', () => {
  const { sandbox } = loadRack();
  assert.equal(sandbox.woNumberFromTextJs('WFG-2610-001-0002'), 'WFG-2610-001-0002');
  assert.equal(sandbox.woNumberFromTextJs('wfg2610-001-0002-PART-Q12-SA'), 'WFG2610-001-0002');
  assert.equal(sandbox.woNumberFromTextJs('ABC'), null);
});

test('active Work Order persists and restores across loads', () => {
  const { sandbox, store } = loadRack();
  vm.runInContext("rackLockedWo = 'WFG-2610-001-0002'; rackLockedVirtualWo = true;", sandbox);
  sandbox.rackPersistActiveWo();
  assert.ok(store.get('wfg_rack_active_wo'));
  vm.runInContext("rackLockedWo = ''; rackLockedVirtualWo = false;", sandbox);
  assert.equal(sandbox.rackRestoreActiveWo(), true);
  assert.equal(vm.runInContext('rackLockedWo', sandbox), 'WFG-2610-001-0002');
  assert.equal(vm.runInContext('rackLockedVirtualWo', sandbox), true);
  sandbox.rackWoClear();
  assert.equal(vm.runInContext('rackLockedWo', sandbox), '');
  assert.equal(store.get('wfg_rack_active_wo'), undefined);
});

test('GANTI WO reveals input and LEPAS clears the active Work Order', () => {
  const { sandbox, els, store } = loadRack();
  vm.runInContext("rackLockedWo = 'WFG-2610-001-0002';", sandbox);
  sandbox.rackPersistActiveWo();
  sandbox.rackWoChange();
  assert.equal(els['rack-modal-wo-entry'].style.display, 'block');
  assert.equal(els['rack-modal-wo-pill'].style.display, 'none');
  assert.equal(els['rack-modal-wo-input'].value, 'WFG-2610-001-0002');
  sandbox.rackWoRelease();
  assert.equal(vm.runInContext('rackLockedWo', sandbox), '');
  assert.equal(store.get('wfg_rack_active_wo'), undefined);
  assert.equal(els['rack-modal-wo-entry'].style.display, 'block');
});

test('correction modal prefills slot data and switches action fields', () => {
  const slots = { 'L1-A1': { key: 'L1-A1', jigId: 'JIG-01', wo_full: 'WFG-2610-001-0002', operator: 'Budi', productCount: 36, startTime: new Date().toISOString() } };
  const { sandbox, els } = loadRack({ admin: true, nextInTag: 2, nextOutTag: 2, slots });
  sandbox.rackAdminCorrection('L1-A1');
  assert.equal(els['modal-rack-correction'].style.display, 'flex');
  assert.match(els['rack-corr-slot'].textContent, /JIG-01/);
  assert.equal(els['rack-corr-jig'].value, 'JIG-01');
  assert.equal(els['rack-corr-wo'].value, 'WFG-2610-001-0002');
  els['rack-corr-action'].value = 'ubah_wo';
  sandbox.rackCorrActionChanged();
  assert.equal(els['rack-corr-field-wo'].style.display, 'block');
  assert.equal(els['rack-corr-warning'].style.display, 'none');
  els['rack-corr-action'].value = 'hapus';
  sandbox.rackCorrActionChanged();
  assert.equal(els['rack-corr-warning'].style.display, 'block');
  assert.match(els['rack-corr-warning'].textContent, /Giliran OUT lompat/);
});

test('API error messages include error field and type instead of generic Kesalahan', () => {
  const { sandbox } = loadRack();
  assert.match(sandbox.rackApiErrorMessage({ error: 'Invalid token.' }, { status: 403 }), /Invalid token/);
  assert.match(sandbox.rackApiErrorMessage({ ok: false, type: 'not_ready', message: 'not mature' }, { status: 400 }), /\[not_ready\]/);
  assert.match(sandbox.rackApiErrorMessage({}, { status: 500 }), /HTTP 500/);
});

test('disabled card CSS does not override the progress gradient', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'app.css'), 'utf8');
  assert.doesNotMatch(css, /\.rack-slot\.state-disabled[^}]*background:/);
});
