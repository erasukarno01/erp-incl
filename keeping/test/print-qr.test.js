// Print QR page: ranges and labels must follow Rack Settings.
// Loads public/js/06-rack.js in a minimal DOM sandbox (no browser needed).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeEl(id) {
  return {
    id,
    value: '',
    max: '',
    textContent: '',
    className: '',
    style: {},
    children: [],
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; this.children.length = 0; },
    appendChild(child) { this.children.push(child); return child; }
  };
}

function runPrintQr() {
  const ids = [
    'rack-qr-jigs', 'rack-qr-jigs-hint',
    'rack-jig-from', 'rack-jig-to'
  ];
  const els = {};
  ids.forEach(id => { els[id] = makeEl(id); });
  els['rack-jig-from'].value = '1';
  els['rack-jig-to'].value = '20';
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: () => makeEl('')
  };
  class QRCode {
    constructor() {}
  }
  QRCode.CorrectLevel = { M: 0, H: 2 };
  const sandbox = { document, window: { addEventListener() {} }, console, QRCode, localStorage: { getItem: () => null, setItem: () => {} } };
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', '06-rack.js'), 'utf8');
  vm.runInContext(src + `
    ;(function () {
      rackState.layerCount = 7;
      rackState.settings = { slotRows: 2, slotCols: 3, maxJigs: 42, standardHours: 12, productPerJig: 42 };
      rackSyncPrintQr(true);
      const out = {
        from: document.getElementById('rack-jig-from').value,
        to: document.getElementById('rack-jig-to').value,
        jigsHint: document.getElementById('rack-qr-jigs-hint').textContent
      };
      rackGenJigQr();
      const cards = document.getElementById('rack-qr-jigs').children;
      out.jigCards = cards.length;
      out.firstLabel = cards[0].children[0].textContent;
      out.firstNum = cards[0].children[1].children[0].textContent;
      out.firstSub = cards[0].children[2].textContent;
      out.fifthSub = cards[4].children[2].textContent;
      out.lastSub = cards[cards.length - 1].children[2].textContent;
      rackState.settings = { slotRows: 3, slotCols: 4, maxJigs: 30, standardHours: 12, productPerJig: 42 };
      rackSyncPrintQr(true);
      out.shrunkTo = document.getElementById('rack-jig-to').value;
      out.shrunkHint = document.getElementById('rack-qr-jigs-hint').textContent;
      rackGenJigQr();
      const cards2 = document.getElementById('rack-qr-jigs').children;
      out.nineSub = cards2[8].children[2].textContent;
      out.thirtySub = cards2[29].children[2].textContent;
      globalThis.__result = out;
    })();
  `, sandbox);
  return sandbox.__result;
}

test('Print QR follows Rack Settings: active Jig range and layer labels', () => {
  const r = runPrintQr();
  assert.equal(r.from, '1');
  assert.equal(r.to, '42');
  assert.match(r.jigsHint, /1–42 dari 42 slot \(2 baris × 3 kolom × 7 layer\)/);
  assert.equal(r.jigCards, 42);
  assert.equal(r.firstLabel, 'JIG-01');
  assert.equal(r.firstNum, '01');
  assert.equal(r.firstSub, 'L1 · A1');
  assert.equal(r.fifthSub, 'L1 · B2');
  assert.equal(r.lastSub, 'L7 · B3');
});

test('Print QR shrinks to active max and maps 3x4 rows correctly', () => {
  const r = runPrintQr();
  assert.equal(r.shrunkTo, '30');
  assert.match(r.shrunkHint, /1–30 dari 84 slot \(3 baris × 4 kolom × 7 layer\)/);
  assert.match(r.shrunkHint, /Tag di atas 30 nonaktif/);
  assert.equal(r.nineSub, 'L1 · C1');
  assert.equal(r.thirtySub, 'L3 · B2');
});
