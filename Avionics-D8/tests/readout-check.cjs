'use strict';
// OFFLINE ONLY. Use the compiled component with local callbacks, without sim globals.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const readout = require('../source/readout.cjs');
const bundle = fs.readFileSync(path.join(__dirname, '../source/radio-display.js'), 'utf8');
const render = vm.runInNewContext(bundle + '\nRR17Radio;', {});
const element = (tag, props, key) => ({ tag, ...props, key });
const jsx = { jsx: element, jsxs: element };
const base = {
  'E:SIMULATION RATE': 1,
  'A:COM ACTIVE FREQUENCY:1': 118000000,
  'A:COM STANDBY FREQUENCY:1': 120025000,
  'A:COM SPACING MODE:1': 0,
  'A:COM STATUS:1': 0,
  'A:COM ACTIVE FREQUENCY:2': 136990000,
  'A:COM STANDBY FREQUENCY:2': 120005000,
  'A:COM SPACING MODE:2': 1,
  'A:COM STATUS:2': 0,
  'A:NAV ACTIVE FREQUENCY:1': 108000000,
  'A:NAV STANDBY FREQUENCY:1': 117950000,
  'A:NAV HAS NAV:1': true,
  'A:NAV IDENT:1': ' PBI ',
  'A:NAV HAS DME:1': true,
  'A:NAV DME:1': 24.36,
  'A:NAV ACTIVE FREQUENCY:2': 113700000,
  'A:NAV STANDBY FREQUENCY:2': 110500000,
  'A:NAV HAS NAV:2': 1,
  'A:NAV IDENT:2': 'ABC12',
  'A:NAV HAS DME:2': 1,
  'A:NAV DME:2': 145.6,
  'A:ADF ACTIVE FREQUENCY:1': 372.5,
  'A:ADF STANDBY FREQUENCY:1': 1490,
  'A:TACAN ACTIVE CHANNEL:1': 1,
  'A:TACAN ACTIVE MODE:1': false,
  'A:TACAN STANDBY CHANNEL:1': 127,
  'A:TACAN STANDBY MODE:1': 1,
  'A:TRANSPONDER CODE:1': 64,
};

// Estimate ordinary monospace glyphs at 0.62 em on the shared atlas.
// This catches layout regressions without claiming actual Coherent font metrics.
function checkGeometry(nodes) {
  const glyphs = [];
  for (const node of nodes) {
    const { tag, x, y, fontSize, children, width, height } = node;
    if (tag === 'rect') {
      assert(x >= 12 && y >= 763 && x + width <= 325 && y + height <= 1020);
      continue;
    }
    if (tag !== 'text') continue;
    assert.equal(node.textAnchor, 'middle');
    assert.equal(typeof children, 'string');
    assert(!/NaN|undefined|Infinity/.test(children));
    const r = fontSize * children.length * 0.31;
    const left = x - r, right = x + r, top = y - fontSize * 0.78, bottom = y + fontSize * 0.18;
    assert(left >= 12 && right <= 325 && top >= 763 && bottom <= 1020, 'clipped ' + children);
    for (const other of glyphs) {
      assert(right <= other.left || left >= other.right || top >= other.bottom || bottom <= other.top,
        children + ' overlaps ' + other.children);
    }
    glyphs.push({ left, right, top, bottom, children });
  }
}

let hooks;
function draw(mode, data = {}) {
  const signals = { ...base, 'L:C17_Nav_System_Active': mode, ...data };
  const calls = [];
  const tree = render((key, unit, age) => {
    calls.push([key, unit, age]);
    return [signals[key]];
  }, jsx);
  // The containing React instrument must be able to switch modes in place.
  if (!hooks) hooks = calls;
  assert.deepEqual(calls, hooks, 'hook order changed in mode ' + mode);
  assert.equal(tree.tag, 'g');
  checkGeometry(tree.children);
  const strings = Array.from(tree.children).filter((v) => v.tag === 'text');
  return {
    at: (x, y) => strings.find((v) => v.x === x && v.y === y)?.children,
    labels: strings.map((v) => v.children),
    node: (value) => strings.find((v) => v.children === value),
    frames: Array.from(tree.children).filter((node) => node.tag === 'rect'),
  };
}
function check(mode, name, active, standby, detail, data = {}) {
  const page = draw(mode, data);
  assert.equal(page.at(106, 828), name);
  assert.equal(page.at(219, 925), active);
  assert.equal(page.at(97, 925), standby);
  assert.equal(page.at(168, 955), detail);
  return page;
}
const initial = check(0, 'COM1', '118.000', '120.025', 'MHz');
assert.deepEqual(initial.labels, draw(1).labels);
assert.equal(initial.at(142, 1011), '25');
assert.equal(check(2, 'COM2', '136.990', '120.005', 'MHz').at(142, 1011), '8.33');
assert.equal(draw(1, { 'A:COM SPACING MODE:1': 1 }).at(142, 1011), '8.33');
assert.equal(draw(1, { 'A:COM SPACING MODE:1': null }).at(142, 1011), undefined);
check(1, 'COM1', '120.025', '118.000', 'MHz', {
  'A:COM ACTIVE FREQUENCY:1': base['A:COM STANDBY FREQUENCY:1'],
  'A:COM STANDBY FREQUENCY:1': base['A:COM ACTIVE FREQUENCY:1'],
});
const white = '#f7fff9', green = '#8eff69';
for (const value of ['COM1', '118.000', '120.025']) assert.equal(initial.node(value).fill, white);
for (const value of ['STBY', 'ACT', '25', 'COM', 'NAV']) assert.equal(initial.node(value).fill, green);
assert(initial.node('COM1').x < initial.node('ACT').x);
assert(initial.node('118.000').fontSize > initial.node('120.025').fontSize);
const inFrame = (n, f) => n.x - n.children.length * n.fontSize * 0.31 > f.x &&
  n.x + n.children.length * n.fontSize * 0.31 < f.x + f.width &&
  n.y - n.fontSize * 0.78 > f.y && n.y + n.fontSize * 0.18 < f.y + f.height;
const activeBox = initial.frames.find((f) => f.stroke === white);
assert(inFrame(initial.node('ACT'), activeBox));
assert(inFrame(initial.node('118.000'), activeBox));
assert(!inFrame(initial.node('120.025'), activeBox));
assert(initial.frames.some((f) => f.stroke === green && inFrame(initial.node('25'), f)));
const unpowered = check(1, 'COM1', 'OFF', '120.025', 'MHz', { 'A:COM STATUS:1': 2 });
assert(!unpowered.labels.includes('118.000'));
assert(inFrame(unpowered.node('OFF'), activeBox));
assert.equal(unpowered.node('OFF').fill, white);
check(2, 'COM2', 'OFF', 'N/A', 'MHz', {
  'A:COM STATUS:2': 2, 'A:COM ACTIVE FREQUENCY:2': 0, 'A:COM STANDBY FREQUENCY:2': NaN,
});
check(2, 'COM2', 'N/A', 'N/A', 'NOT BUILT', { 'A:COM STATUS:2': 1 });
check(2, 'COM2', 'FAIL', 'N/A', 'CHECK COM', { 'A:COM STATUS:2': 3 });
for (const status of [-1, null, NaN]) {
  const invalid = check(1, 'COM1', 'N/A', 'N/A', 'CHECK COM', { 'A:COM STATUS:1': status });
  assert(!invalid.labels.includes('OFF'));
  assert(!invalid.labels.includes('25'));
}
assert.deepEqual(initial.labels, draw(1, { 'A:COM STATUS:2': 2 }).labels);
assert.equal(draw(1, { 'A:COM STATUS:1': 2, 'L:C17_WACAP_Test': 1 }).at(219, 925), '888.888');
check(7, 'NAV1', '108.000', '117.950', 'PBI  24.4 NM');
check(8, 'NAV2', '113.700', '110.500', 'ABC12  146 NM');
check(7, 'NAV1', '108.000', '117.950', 'MHz', {
  'A:NAV HAS NAV:1': false, 'A:NAV HAS DME:1': false,
});
check(8, 'NAV2', '113.700', '110.500', '0.0 NM', { 'A:NAV IDENT:2': '###', 'A:NAV DME:2': 0 });
check(8, 'NAV2', 'N/A', 'N/A', 'ABC12', {
  'A:NAV DME:2': -1, 'A:NAV ACTIVE FREQUENCY:2': 118000000, 'A:NAV STANDBY FREQUENCY:2': null,
});
check(9, 'TAC', '1X', '127Y', 'CH');
check(9, 'TAC', 'N/A', 'N/A', 'CH', {
  'A:TACAN ACTIVE CHANNEL:1': 0, 'A:TACAN STANDBY CHANNEL:1': 128,
});
check(9, 'TAC', 'N/A', 'N/A', 'CH', {
  'A:TACAN ACTIVE MODE:1': undefined, 'A:TACAN STANDBY CHANNEL:1': 12.5,
});
check(10, 'ADF', '372.5', '1490.0', 'kHz');
check(10, 'ADF', 'N/A', 'N/A', 'kHz', {
  'A:ADF ACTIVE FREQUENCY:1': 0.3725, 'A:ADF STANDBY FREQUENCY:1': Infinity,
});
const ident = draw(11, { 'A:TRANSPONDER IDENT:1': true });
assert.equal(ident.at(168, 925), '0064');
assert.equal(ident.at(168, 955), 'IDENT');
assert(!ident.labels.includes('STBY'));
assert.equal(draw(11, { 'A:TRANSPONDER CODE:1': 0 }).at(168, 925), '0000');
assert.equal(draw(11, { 'A:TRANSPONDER CODE:1': 8000 }).at(168, 925), 'N/A');
const reverse = draw(1, {
  'L:C17_REV_THRUST': 1, 'E:SIMULATION RATE': 0.25, 'A:TRANSPONDER IDENT:1': true,
});
assert.equal(reverse.at(87, 783), 'REVERSE THR');
assert.equal(reverse.at(244, 783), 'SIM RATE 0.25');
assert.equal(reverse.at(168, 977), 'XPDR 0064  IDENT');
for (const [mode, name] of [[3, 'UHF'], [4, 'VHF'], [5, 'HF1'], [6, 'HF2']]) {
  const page = draw(mode);
  assert.equal(page.at(106, 828), name);
  assert(page.labels.includes('NOT BUILT'));
  assert(!page.labels.includes('ACT') && !page.labels.includes('STBY'));
}
assert(draw(99).labels.includes('SELECT RADIO'));
for (let mode = 0; mode <= 11; mode++) {
  const test = draw(mode, { 'L:C17_WACAP_Test': 1, 'L:C17_Nav_System_Secured': 2 });
  assert.equal(test.labels.filter((s) => s === '888.888').length, 2);
}
const units = new Map(hooks);
for (const [signal, unit] of [
  ['A:COM ACTIVE FREQUENCY:1', 'Hz'], ['A:NAV STANDBY FREQUENCY:2', 'Hz'],
  ['A:NAV DME:2', 'nautical miles'], ['A:ADF ACTIVE FREQUENCY:1', 'kilohertz'],
]) assert.equal(units.get(signal), unit);
assert.throws(() => readout.render(''), /READOUT/);
console.log('OFFLINE ONLY - CNCP radio labels, units, receiver changes, stable hooks and atlas bounds');

// Optional compatibility check against the locally installed, unmodified Delta gauge.
// Compile in memory only. No local installation files or generated HTML are written.
if (process.argv[2]) {
  const original = fs.readFileSync(process.argv[2], 'utf8');
  const result = readout.render(original).toString('utf8');
  assert.notEqual(readout.original, readout.generated);
  assert.equal(result.split(bundle).length, 2);
  assert(result.includes('RR17Radio(useSimVar, jsxRuntime)'));
  assert(result.includes('circuit: "65"') && !result.includes('circuit: "81"'));
  assert(!result.includes('...rr17OverheadText') && !result.includes('.padStart('));
  assert.throws(() => readout.render(original.replace('circuit: "81"', 'circuit: "0"')), /power gate/);
  assert.throws(() => readout.render(result), /READOUT/);
  assert.throws(() => readout.render(original.replace('/C17/READOUT/template.js', '')), /READOUT/);
  assert.equal(readout.render(original).toString('utf8'), result);
  assert.equal(fs.readFileSync(process.argv[2], 'utf8'), original);
  console.log('OFFLINE ONLY - local READOUT integration, duplicate and incompatible template guards');
}
