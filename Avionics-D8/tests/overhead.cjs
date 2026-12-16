'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const overhead = require('../source/overhead.cjs');

let firstHooks;
function sample(values) {
  const hooks = [];
  const data = overhead.inputs((name, unit) => {
    hooks.push([name, unit]);
    return [values[name]];
  });
  firstHooks ??= hooks;
  assert.deepEqual(hooks, firstHooks);
  return data;
}
const missing = 'NOT BUILT';
const empty = { rpm: missing, hyd: Array(4).fill(missing), fuel: Array(4).fill(missing),
  supply: [missing, missing], missing, discharge: [missing,missing], inlet: Array(3).fill(missing),
  zones: Array(3).fill(missing), temp: Array(4).fill(missing), qty: Array(4).fill(missing) };
assert.deepEqual(sample({}), empty);
for (const invalid of [NaN, Infinity, -1, null, '23']) {
  assert.deepEqual(sample({ 'A:APU PCT RPM': invalid, 'A:ENG HYDRAULIC PRESSURE:4': invalid,
    'A:FUELSYSTEM TANK WEIGHT:2': invalid, 'A:BLEED AIR ENGINE:3': 1, 'A:TURB ENG BLEED AIR:3': invalid }), empty);
}
const signals = {
  'A:APU PCT RPM': 98.67,
  'A:BLEED AIR APU': 0, 'A:APU BLEED PRESSURE RECEIVED BY ENGINE': 27,
  'A:AMBIENT TEMPERATURE': 20, 'A:SIM ON GROUND': 1, 'E:ABSOLUTE TIME': 2000,
};
for (let i = 1; i <= 4; i++) {
  signals['A:ENG HYDRAULIC PRESSURE:' + i] = [0, 144000, 432000, 583200][i - 1];
  signals['A:ENG HYDRAULIC QUANTITY:' + i] = 100;
  signals['A:FUELSYSTEM TANK WEIGHT:' + i] = [0, 41249, 35350, 34697][i - 1];
  signals['A:BLEED AIR ENGINE:' + i] = i === 4 ? 0 : true;
  signals['A:TURB ENG BLEED AIR:' + i] = [45, 36, 12, 60][i - 1];
}
const data = sample(signals);
assert.deepEqual(data, { rpm: 99, hyd: [0, 1000, 3000, 4050], fuel: [0, 41200, 35400, 34700],
  supply: [45, 12], missing, discharge: ['68','68'], inlet: ['68','68','68'], zones: ['68','68','68'],
  temp: ['20','20','20','20'], qty: ['7.7','15.8','7.7','7.2'] });
assert.deepEqual(sample({ ...signals, 'A:BLEED AIR APU': 1 }).supply, [45, 27]);
assert.deepEqual(sample({ ...signals, 'A:BLEED AIR ENGINE:3': false }).supply, [45, missing]);
for (const [name, unit] of firstHooks) {
  if (name.includes('HYDRAULIC')) assert.equal(unit, name.includes('QUANTITY') ? 'percent' : 'psf');
  if (name.includes('TANK')) assert.equal(unit, 'pounds');
}
assert.equal(overhead.text(45, 32, true).children, 'SRC 45');
assert.equal(overhead.text(missing, 32, true).children, missing);
assert.throws(() => overhead.readout(''), /Ap_Disp/);

const base = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const g = JSON.parse(fs.readFileSync(path.join(base, 'C17int.gltf'), 'utf8'));
const xml = fs.readFileSync(path.join(base, 'C17INT.xml'), 'utf8');
const updated = overhead.model(g, xml);
assert.equal(updated.g, g);
assert.equal(overhead.model(g, updated.xml).xml, updated.xml);
assert.throws(() => overhead.model({ nodes: [] }, xml), /lamp/);
assert(!updated.xml.includes('Korry_Emmis_FuelPump_Low_DELTASIM'));
function signal(id) {
  const re = new RegExp('<NODE_ID>' + id + '</NODE_ID>\\s*<TRUECODE>([^<]*)</TRUECODE>', 'g');
  const hits = [...updated.xml.matchAll(re)];
  assert.equal(hits.length, 1, id);
  return hits[0][1];
}
assert.match(signal('KORRY_ELEC_BATT_BUS_OFF'), /ELECTRICAL BATTERY BUS VOLTAGE,volts/);
assert.match(signal('KORRY_APU_IN_USE'), /APU GENERATOR ACTIVE:1/);
assert.match(signal('KORRY_EXTPWR_AVAIL'), /EXTERNAL POWER AVAILABLE:1/);
assert.match(signal('KORRY_EXTPWR_IN_USE'), /EXTERNAL POWER ON:1.+EXTERNAL POWER AVAILABLE:1.+ and$/);
for (let n = 0; n < 12; n++) {
  const position = n >= 8 ? 'XFEED' : n % 2 ? 'AFT' : 'FWD';
  const engine = n >= 8 ? n - 7 : Math.floor(n / 2) + 1;
  const code = signal('KORRY_' + position + '_PUMP_LOW_ENG' + engine);
  assert(code.includes('PUMP SWITCH:' + (n + 1) + ',bool)'));
  assert(code.includes('PUMP ACTIVE:' + (n + 1) + ',bool) !'));
  if (n >= 8) assert(!code.includes('FUEL PRESSURE'));
  else assert(code.includes('LINE FUEL PRESSURE:' + [3, 4, 7, 8, 11, 12, 15, 16][n] + ',psi) 0 &lt;= or'));
  assert(code.endsWith(' and'));
}
console.log('OFFLINE ONLY - hydraulic and selected bleed source PSI, fuel, RPM, 12 pump and 4 electrical lamps');

if (process.argv[2]) {
  const original = fs.readFileSync(process.argv[2], 'utf8');
  const html = overhead.readout(original);
  assert.equal(overhead.readout(html), html);
  assert(!html.includes('...rr17OverheadText('));
  assert.equal((html.match(/textAnchor: "end" \}, rr17OverheadText\(/g) || []).length, 28);
  const script = /<script id="READOUT_BUNDLED_LOGIC">([\s\S]*?)<\/script>/.exec(html)[1];
  new vm.Script(script);
  const start = html.indexOf('const Ap_Disp = ');
  const end = html.indexOf('\n\t};', start);
  const component = html.slice(start, end + 4);
  assert(!component.includes('APU_PCT * 4'));
  const make = vm.runInNewContext('(useSimVar, react, jsxRuntime, setTimeout, clearTimeout) => {' +
    component + ' return Ap_Disp; }', {});
  let mode, timer, priorMode;
  const refs = [];
  let index = 0;
  const el = (name, props) => name === 'text' ? props : props.children;
  signals['L:C17_Fuel_Qty_Sel'] = 1;
  const ap = make((key, unit) => {
    if (key === 'L:C17_Fuel_Qty_Sel') assert.equal(unit, 'enum');
    return [signals[key] ?? 0];
  }, {
    useState(initial) { mode ??= initial; return [mode, next => { mode = next; }]; },
    useRef(initial) { const slot = index++; refs[slot] ??= { current: initial }; return refs[slot]; },
    useEffect(fn, [dep]) { if (dep !== priorMode) { priorMode = dep; fn(); } },
  }, { jsx: el, jsxs: el }, (fn, delay) => { assert.equal(delay, 5000); timer = fn; }, () => {});
  const render = () => {
    index = 0;
    return Array.from(ap().flat(Infinity)).filter(p => p && p.y <= 482 && p.x <= 746);
  };
  const rows = render();
  assert.equal(rows.length, 28);
  assert(rows.every(row => row.textAnchor === 'end' && Number.isInteger(row.x)));
  assert.equal(rows.filter(p => p.children === missing).length, 1);
  const at = (x,y) => rows.find(p => p.x === x && p.y === y).children;
  assert.deepEqual([319,406].map(x => at(x,115)), data.discharge);
  assert.deepEqual([261,366,467].map(x => at(x,181)), data.inlet);
  assert.deepEqual([261,366,467].map(x => at(x,235)), data.zones);
  [[302,152,225],[302,320,395],[300,504,577],[299,678,746]].forEach(([y,t,q],i) => {
    assert.equal(at(t,y), data.temp[i]);
    assert.equal(at(q,y), data.qty[i]);
  });
  assert.deepEqual(rows.filter(p => p.y === 48).map(p => p.children), ['SRC 45', 'SRC 12']);
  assert.deepEqual(rows.filter(p => p.y === 425).map(p => p.children), data.hyd);
  assert.deepEqual(rows.filter(p => p.y === 482).map(p => p.children), data.fuel);
  assert.equal(rows.find(p => p.y === 408).children, 99);
  assert.equal(rows.find(p => p.y === 448).children, missing);
  assert.equal(timer, undefined);
  signals['L:C17_Fuel_Qty_Sel'] = 2;
  render();
  assert(render().filter(p => p.y === 482).every(p => p.children === '88888'));
  timer();
  assert.deepEqual(render().filter(p => p.y === 482).map(p => p.children), data.fuel);
  assert.equal(fs.readFileSync(process.argv[2], 'utf8'), original);
  console.log('OFFLINE ONLY - local Delta READOUT, all 28 overhead windows, fuel selector change and reset');
}
