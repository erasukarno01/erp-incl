// Camera input helper tests: dynamic scan buttons + QR kind detection.
// Loads public/js/09-camera-nav.js in a minimal DOM sandbox.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const INPUT_IDS = [
  'racklog-search', 'wo-search-input',
  'prod-model', 'prod-name', 'prod-number',
  'wo-print-line', 'wo-print-shift', 'wo-print-partno',
  'wo-print-partname', 'wo-print-doc'
];

function makeEl(id) {
  return {
    id,
    value: '',
    dataset: {},
    className: '',
    type: '',
    title: '',
    innerHTML: '',
    style: {},
    nextSibling: null,
    parentElement: { querySelector: () => null },
    setAttribute() {},
    dispatchEvent() {},
    insertAdjacentElement(pos, el) { this.nextSibling = el; return el; }
  };
}

function loadCameraNav() {
  const els = {};
  INPUT_IDS.forEach(id => { els[id] = makeEl(id); });
  const document = {
    readyState: 'complete',
    addEventListener() {},
    getElementById: (id) => els[id] || null,
    createElement: () => makeEl('button')
  };
  const sandbox = { document, window: {}, console, Event: class { constructor(type) { this.type = type; } } };
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', '09-camera-nav.js'), 'utf8');
  vm.runInContext(src, sandbox);
  return { sandbox, els };
}

test('scan buttons are injected next to every configured input', () => {
  const { els } = loadCameraNav();
  for (const id of INPUT_IDS) {
    assert.equal(els[id].dataset.scanReady, '1', id);
    assert.equal(els[id].nextSibling.dataset.scanButton, '1', id);
    assert.equal(els[id].nextSibling.className, 'input-scan-btn', id);
  }
});

test('QR kind detection recognizes Jig, WO, and free text', () => {
  const { sandbox } = loadCameraNav();
  assert.equal(sandbox.detectScanKind('jig-01'), 'jig');
  assert.equal(sandbox.detectScanKind('JIG-42'), 'jig');
  assert.equal(sandbox.detectScanKind('WFG-2610-001-0002'), 'wo');
  assert.equal(sandbox.detectScanKind('WFG2610-001-0002-PART-Q12-SA'), 'wo');
  assert.equal(sandbox.detectScanKind('COMMUNICATION CONTROL UNIT'), 'text');
});
