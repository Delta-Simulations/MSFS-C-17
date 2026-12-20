'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { paint, PanelClock, distance, clockTime } = require('./load-ts.cjs')('clock/Display');
const transform = require('../source/auxiliary.cjs');
const model = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17');
const read = (f) => fs.readFileSync(path.join(model, f), 'utf8');
const g = JSON.parse(read('model/C17int.gltf')),
  xml = read('model/C17INT.xml');
const before = JSON.stringify(g);
assert.equal(transform(g, xml).xml, xml);
assert.equal(JSON.stringify(g), before);
assert.equal(g.buffers[0].uri, transform.uri);
assert(read('Panel/panel.cfg').includes('texture=$RR17_AUX'));
assert(read('Panel/panel.cfg').includes('htmlgauge00=C17/RR17_AUX/template.html,0,0,1024,1024'));
for (const [side, name] of [
  ['P', 'CLOCK'],
  ['CP', 'CLOCK.001'],
]) {
  const housing = g.nodes.find((n) => n.name === name);
  for (const key of ['SEL', 'CTRL']) {
    const id = 'RR17_CLOCK_' + side + '_' + key;
    const hit = housing.children.map((i) => g.nodes[i]).find((n) => n.name === id);
    assert(hit);
    assert.equal(hit.translation[2] > 0, key === 'SEL');
    assert.equal(xml.split('Node="' + id + '"').length, 2);
    assert(xml.includes('(&gt;L:' + id + ',number)'));
  }
}
const state = {
  'CIRCUIT GENERAL PANEL ON': 1,
  'E:ZULU TIME': 86399,
  'E:LOCAL TIME': 18001,
  'E:SIMULATION TIME': 998234,
  'NAV HAS DME:1': 1,
  'NAV DME:1': 24.63,
  'NAV HAS DME:2': 0,
  'NAV DME:2': 156.4,
};
const readValue = (k) => (k in state ? state[k] : k.startsWith('L:') ? 0 : NaN);
const clocks = [new PanelClock('P'), new PanelClock('CP')];
const sample = () => {
  const calls = [];
  paint({ fillRect() {}, fillText: (s, x, y) => calls.push([s, x, y]) }, readValue, clocks);
  return calls;
};
assert.equal(clockTime(86400), '00:00:00');
assert.equal(clockTime(NaN), '--:--:--');
assert.equal(clockTime(90062, true), '25:01:02');
assert.deepEqual(
  sample()
    .slice(-3)
    .map((c) => c[0]),
  ['ET 00:00:00.0', 'RESET', '---']
);
assert.deepEqual(
  sample().filter((c) => c[2] === 722),
  [
    ['24.6', 256, 722],
    ['---', 768, 722],
  ]
);
state['NAV HAS DME:2'] = 1;
state['NAV DME:1'] = 0;
assert.deepEqual(
  sample().filter((c) => c[2] === 722),
  [
    ['0.0', 256, 722],
    ['156', 768, 722],
  ]
);
state['NAV DME:1'] = -1;
assert.equal(distance(readValue, 1), '---');
state['NAV DME:1'] = NaN;
assert.equal(distance(readValue, 1), '---');
state['L:RR17_CLOCK_P_SEL'] = 1;
assert.deepEqual(
  sample()
    .filter((c) => c[2] === 226)
    .map((c) => c[0]),
  ['05:00:01', '23:59:59']
);
state['L:RR17_CLOCK_P_SEL'] = 2;
state['L:RR17_CLOCK_P_CTRL'] = 1;
sample();
state['E:SIMULATION TIME'] += 70;
state['E:ZULU TIME'] = 69;
assert.deepEqual(
  sample()
    .filter((c) => c[2] === 226)
    .map((c) => c[0]),
  ['00:01:10.0', '00:01:09']
);
state['L:RR17_CLOCK_P_CTRL'] = 2;
sample();
state['E:SIMULATION TIME'] += 3600;
assert.equal(clocks[0].sample(readValue).time, '00:01:10.0');
state['L:RR17_CLOCK_P_CTRL'] = 3;
assert.equal(clocks[0].sample(readValue).time, '00:00:00.0');
// Reproduce the short LOCAL-mode start and stop observed in the cockpit.
const pilotRows = () =>
  sample()
    .filter((c) => c[1] === 256 && c[2] < 512)
    .map((c) => c[0]);
state['L:RR17_CLOCK_P_SEL'] = 1;
state['L:RR17_CLOCK_P_CTRL'] = 7; // Four events since the last sample: one cycle plus start.
state['E:SIMULATION TIME'] = 63932973580.77089;
assert.deepEqual(pilotRows(), ['LOCAL', '05:00:01', 'ET 00:00:00.0', 'RUN']);
state['E:SIMULATION TIME'] = 63932973580.928444;
state['L:RR17_CLOCK_P_CTRL'] = 8;
assert.deepEqual(pilotRows(), ['LOCAL', '05:00:01', 'ET 00:00:00.1', 'HOLD']);
state['E:SIMULATION TIME'] += 50;
state['L:RR17_CLOCK_P_SEL'] = 0;
assert.deepEqual(pilotRows(), ['UTC', '00:01:09', 'ET 00:00:00.1', 'HOLD']);
state['L:RR17_CLOCK_P_SEL'] = 2;
assert.deepEqual(pilotRows(), ['ET', '00:00:00.1', 'UTC 00:01:09', 'HOLD']);
state['L:RR17_CLOCK_P_CTRL'] = 9;
assert.deepEqual(pilotRows(), ['ET', '00:00:00.0', 'UTC 00:01:09', 'RESET']);
state['L:RR17_CLOCK_P_CTRL'] = 10;
assert.equal(pilotRows()[3], 'RUN');
state['E:SIMULATION TIME'] += 0.04;
state['L:RR17_CLOCK_P_CTRL'] = 11;
assert.deepEqual(pilotRows(), ['ET', '<0.1 s', 'UTC 00:01:09', 'HOLD']);
assert.equal(clocks[1].sample(readValue).bottom, 'ET 00:00:00.0');

// Check the furthest corner of every declared clock row within the 238 px radius.
paint(
  {
    fillRect() {},
    fillText(s, x, y, width) {
      if (y >= 512) return;
      const size = Number(this.font.match(/(\d+)px/)[1]);
      assert(Math.hypot(width / 2, Math.abs(y - 256) + size / 2) < 238, s);
      if (y === 226) assert(size > 90);
    },
  },
  readValue,
  clocks
);
// A wide fallback font must fit using canvas transforms even when maxWidth is ignored.
const scaled = [];
paint(
  {
    fillRect() {},
    measureText: () => ({ width: 600 }),
    save() {},
    translate() {},
    scale(horizontal, vertical) {
      assert.equal(vertical, 1);
      scaled.push(Math.round(600 * horizontal));
    },
    fillText() {},
    restore() {},
  },
  readValue,
  clocks
);
assert.deepEqual(scaled, [254, 416, 398, 214, 254, 416, 398, 214]);
state['CIRCUIT GENERAL PANEL ON'] = 0;
assert.deepEqual(sample(), []);
console.log(
  'OFFLINE ONLY - clock controls, two independent timers, day rollover, DME validity and panel power'
);

// Run the staged instrument with the host APIs that its template actually loads.
// Simulate a throttled Update, a frozen sim, and two separate CTRL sequences.
{
  const vm = require('node:vm');
  const gauge = path.resolve(__dirname, '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR17_AUX');
  assert(fs.readFileSync(path.join(gauge, 'template.html'), 'utf8').includes('/JS/simvar.js'));
  let Aux, wall = 0, callback = null;
  const faces = [];
  function face() {
    const rows = [];
    return {
      rows, style: {}, parentNode: { appendChild: (f) => faces.push(f) },
      setAttribute() {}, cloneNode: face,
      getContext: () => ({
        fillRect() { rows.length = 0; },
        fillText(s, x, y) { if (y < 512) rows.push(s); },
      }),
    };
  }
  faces.push(face());
  const signals = {
    'CIRCUIT GENERAL PANEL ON': 1,
    'E:ZULU TIME': 86399, 'E:LOCAL TIME': 17999, 'E:SIMULATION TIME': 500,
    'L:RR17_CLOCK_P_CTRL': 0, 'L:RR17_CLOCK_CP_CTRL': 0, 'L:RR17_CLOCK_CP_SEL': 1,
  };
  const keys = new Set();
  const context = {
    Date: { now: () => wall },
    SimVar: { GetSimVarValue(k, unit) {
      keys.add(k);
      if (k.startsWith('E:')) assert.equal(unit, 'seconds');
      return signals[k] ?? 0;
    } },
    BaseInstrument: class {
      querySelector(selector) { return faces[selector === 'canvas' ? 0 : 1]; }
      connectedCallback() {}
      disconnectedCallback() {}
      Update() {}
    },
    registerInstrument(name, cls) { assert.equal(name, 'rr17-aux-element'); Aux = cls; },
    setInterval(fn, period) { assert.equal(callback, null); assert.equal(period, 100); callback = fn; return 1; },
    clearInterval(id) { assert.equal(id, 1); callback = null; },
  };
  vm.runInNewContext(fs.readFileSync(path.join(gauge, 'template.js'), 'utf8'), context);
  const panel = new Aux();
  panel.connectedCallback();
  const visible = () => {
    const shown = faces.filter((f) => f.style.visibility === 'visible');
    assert.equal(shown.length, 1);
    return shown[0];
  };
  assert.equal(visible().rows[1], '23:59:59');
  assert.equal(visible().rows[5], '04:59:59');
  const tick = (seconds, update = false) => {
    const before = visible();
    wall += 1000;
    for (const key of ['E:ZULU TIME', 'E:LOCAL TIME', 'E:SIMULATION TIME']) signals[key] += seconds;
    if (update) panel.Update();
    else callback();
    assert.notEqual(visible(), before);
    return visible().rows;
  };
  signals['L:RR17_CLOCK_P_CTRL']++;
  assert.equal(tick(1, true)[3], 'RUN');
  assert.equal(visible().rows[1], '00:00:00');
  assert.equal(tick(2.5)[2], 'ET 00:00:02.5');
  assert.equal(tick(0)[2], 'ET 00:00:02.5');
  signals['L:RR17_CLOCK_P_CTRL']++;
  signals['L:RR17_CLOCK_CP_CTRL']++;
  assert.equal(tick(1)[3], 'HOLD');
  assert.equal(tick(2)[6], 'ET 00:00:02.0');
  assert.equal(visible().rows[2], 'ET 00:00:03.5');
  signals['L:RR17_CLOCK_P_CTRL']++;
  assert.equal(tick(1)[3], 'RESET');
  assert.equal(tick(-20)[7], 'RESET');
  for (const key of ['ZULU TIME', 'LOCAL TIME', 'ABSOLUTE TIME']) assert(!keys.has(key));
  panel.disconnectedCallback();
  assert.equal(callback, null);
  panel.connectedCallback();
  assert.equal(faces.length, 2);
  panel.disconnectedCallback();
  console.log('OFFLINE ONLY - staged AUX redraw, visibility, CTRL, UTC rollover, pause and reconnect');
}

// Optional read-only geometry verification against the owner's original 4.7.0 buffer.
if (process.argv[2]) {
  const source = fs.readFileSync(process.argv[2]);
  const patched = transform.remap({...g,buffers:[{...g.buffers[0],byteLength:source.length}]}, source);
  const full=require('../source/display-tester.cjs').buffer(g,patched);
  assert.equal(full.length,g.buffers[0].byteLength);
  assert(full.subarray(0,patched.length).equals(patched));
  const data = new DataView(patched.buffer, patched.byteOffset, patched.length);
  const restored = Buffer.from(patched);
  let total = 0;
  for (const [name, slot, cx] of [
    ['Cylinder.052', 0, 256],
    ['Cylinder.2436', 0, 768],
    ['BDHI 1', 1, 0],
    ['BDHI 1.002', 1, 0],
  ]) {
    const face = g.meshes[g.nodes.find((n) => n.name === name).mesh].primitives[slot];
    const p = face.extras.ASOBO_primitive;
    const accessor = (k) => g.accessors[k];
    const start = (a) => (g.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0);
    const idx = accessor(face.indices),
      uv = accessor(face.attributes.TEXCOORD_0);
    const seen = new Set();
    for (let i = 0; i < p.PrimitiveCount * 3; i++) {
      const vertex =
        source.readUInt16LE(start(idx) + ((p.StartIndex || 0) + i) * 2) + (p.BaseVertexIndex || 0);
      if (seen.has(vertex)) continue;
      seen.add(vertex);
      const at = start(uv) + vertex * g.bufferViews[uv.bufferView].byteStride;
      const pos = start(accessor(face.attributes.POSITION)) + vertex * 36;
      const x = source.readFloatLE(pos),
        y = source.readFloatLE(pos + 4),
        z = source.readFloatLE(pos + 8);
      const u = data.getFloat16(at, true) * 1024,
        v = data.getFloat16(at + 2, true) * 1024;
      if (cx) {
        assert(Math.abs(Math.hypot(u - cx, v - 256) - 238) < 1);
        assert(Math.abs(z) < 0.001 || (u - cx) * z < 0);
        assert(Math.abs(x) < 0.001 || (v - 256) * x > 0);
      } else {
        const center = x > 0 ? 256 : 768;
        assert(Math.abs(u - center) < 221 && Math.abs(v - 720) < 124);
        assert((y - 0.031262) * (v - 720) < 0);
        assert((Math.abs(x) - 0.0155365) * (u - center) * Math.sign(x) < 0);
      }
      source.copy(restored, at, at, at + 4);
    }
    assert.equal(seen.size, p.VertexCount);
    total += seen.size;
  }
  assert.equal(total, 124);
  assert(restored.equals(source));
  console.log('OFFLINE ONLY - validated all 124 display vertices. No other buffer bytes changed.');
}
