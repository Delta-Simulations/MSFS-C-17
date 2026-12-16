'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const wacap = require('../source/wacap.cjs');

let hooks;
function sample(data) {
  const calls = [];
  const result = wacap.inputs((name, unit) => {
    calls.push([name, unit]);
    return [data[name]];
  });
  if (!hooks) hooks = calls;
  assert.deepEqual(calls, hooks, 'hook order must be stable');
  return result;
}
const quiet = { Park_brake: false, Speed_brake: false, Landing_light: false, Taxi_light: false };
assert.deepEqual(sample({}), quiet);
assert.deepEqual(sample({ 'A:BRAKE PARKING POSITION': true }), { ...quiet, Park_brake: true });
for (const side of ['LEFT', 'RIGHT']) {
  assert.deepEqual(sample({ ['A:SPOILERS ' + side + ' POSITION']: 1 }), quiet, 'roll deflection');
}
assert(sample({ 'A:SPOILERS HANDLE POSITION': 0.25 }).Speed_brake);
assert(sample({ 'A:SPOILERS LEFT POSITION': 1, 'A:SPOILERS RIGHT POSITION': 0.1 }).Speed_brake);
for (const bad of [0, -1, 2, null, NaN, '1']) {
  assert.deepEqual(sample({
    'A:BRAKE PARKING POSITION': bad,
    'A:SPOILERS HANDLE POSITION': bad,
    'A:LIGHT LANDING': bad,
    'A:LIGHT TAXI ON:1': bad,
  }), quiet);
}
for (const [type, count, key] of [['LANDING', 4, 'Landing_light'], ['TAXI', 2, 'Taxi_light']]) {
  const name = 'A:LIGHT ' + type;
  for (let i = 0; i <= count; i++) {
    const signal = i === 0 ? name : name + ' ON:' + i;
    assert.deepEqual(sample({ [signal]: 1 }), { ...quiet, [key]: true }, signal);
  }
}
for (const [name, unit] of hooks) {
  assert.equal(unit, name.includes('SPOILERS') ? 'percent over 100' : 'Bool');
}
assert.throws(() => wacap(''), /READOUT/);
const xml = fs.readFileSync(path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17INT.xml'), 'utf8');
for (const name of ['Test', 'BRT', 'VIEW_L', 'VIEW_R']) {
  assert(xml.includes('(&gt;L:C17_WACAP_' + name), name);
}
const model = JSON.parse(fs.readFileSync(path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17int.gltf'), 'utf8'));
const panel = require('../source/overhead.cjs').model(model, xml).xml;
function control(name, signal) {
  const id = 'BUTTON_WAP_' + name;
  assert(model.nodes.some(n => n.name === id), id);
  const index = panel.indexOf('<NODE_ID>' + id + '</NODE_ID>');
  assert(index !== -1 && panel.slice(index, panel.indexOf('</UseTemplate>', index)).includes(signal), name);
}
control('ANNUN_TEST', '(L:C17_WACAP_Test, bool) ! (&gt;L:C17_WACAP_Test, bool)');
control('BRT_DIM', '(L:C17_WACAP_BRT) ! (&gt;L:C17_WACAP_BRT)');
for (const side of ['L', 'R']) {
  const key = 'L:C17_WACAP_VIEW_' + side;
  control('SCRLL_UP_' + side, '(' + key + ') -- 0 max (&gt;' + key + ')');
  control('SCRLL_DWN_' + side, '(' + key + ') ++ (&gt;' + key + ')');
}
const brt = panel.match(/<EMISSIVE_CODE>(\(L:C17_WACAP_BRT,[^<]+)<\/EMISSIVE_CODE>/)[1];
assert.equal(brt, '(L:C17_WACAP_BRT,bool) 3 * 0.5 + (A:CIRCUIT ON:65,bool) *');
const previous = { current: [] };
const refs = { useEffect(fn) { fn(); }, useRef() { return previous; } };
function move(n, pos) {
  let corrected = pos;
  const list = Array.from({ length: n }, (_, id) => ({ id }));
  const result = wacap.scroll(refs, list, pos, Math.max(0, n - 9), next => { corrected = next; });
  assert.equal(corrected, result);
  return result;
}
assert.equal(move(11, 22), 0);
assert.equal(move(11, 1), 1);
assert.equal(move(11, 22), 2);
assert.equal(move(10, 2), 1);
assert.equal(move(11, 1), 0);
assert.equal(move(5, -1), 0);
console.log('OFFLINE ONLY - WACAP panel nodes, BRT power gate, TEST toggle and scroll bounds');
console.log('OFFLINE ONLY - WACAP parking brake, spoilerons, speed brakes, all six lights and panel bindings');

// Optional in-memory check of the installed Delta template. No simulator
// globals or aircraft assets are required by the regular regression suite.
if (process.argv[2]) {
  const original = fs.readFileSync(process.argv[2], 'utf8');
  const updated = wacap(original);
  assert.equal(wacap(updated), updated);
  assert.equal(updated.split('/* RR17 WACAP inputs */').length, 2);
  const script = /<script id="READOUT_BUNDLED_LOGIC">([\s\S]*?)<\/script>/.exec(updated);
  new vm.Script(script[1]);
  assert(updated.includes('SlatDisable, Fuel_Delta]);'));
  assert(updated.includes('OilPressEng3, OilPressEng4]);'));
  const before = original.indexOf('const WACAP_Warning = ');
  assert(before > 0 && updated.endsWith(original.slice(before)));
  const functions = ['WACAP', 'WACAP_Left', 'WACAP_Right', 'WACAP_Warning'];
  function component(name) {
    const at = updated.indexOf('const ' + name + ' = ');
    const end = updated.indexOf('\n\t};', at);
    return updated.slice(at, end + 4);
  }
  assert(!component('WACAP_Right').includes('\x19'));
  for (const name of functions) assert(component(name).includes('L:C17_WACAP_Test'));
  // Exercise the actual local center component. Simulate its two render
  // passes with local callbacks, without executing unrelated gauge logic.
  const build = vm.runInNewContext('(useSimVar, react, jsxRuntime) => {' + component('WACAP') + ' return WACAP; }', {});
  function messages(values, coordinates = false) {
    const signals = { 'A:FUEL TOTAL QUANTITY WEIGHT': 90000, ...values };
    let state = [];
    const el = (tag, props) => tag === 'text' && coordinates ? [props.children, props.y] : props.children;
    const center = build((k) => [signals[k] ?? 0], {
      useState() { return [state, (next) => { state = next; }]; },
      useEffect(fn) { fn(); },
    }, { jsx: el, jsxs: el });
    center();
    return Array.from(center()[0]);
  }
  const expected = ['PARK BRAKE ON L, R', 'SPEED BRAKES', 'LANDING/TAXI LTS'].sort();
  assert.deepEqual(messages({}), []);
  assert.deepEqual(messages({
    'A:BRAKE PARKING POSITION': 1, 'A:SPOILERS HANDLE POSITION': 0.3, 'A:LIGHT TAXI ON:2': true,
  }).sort(), expected);
  const test = messages({ 'L:C17_WACAP_Test': 1 });
  assert(expected.every((label) => test.includes(label)));
  const lines = new Map(messages({ 'L:C17_WACAP_Test': 1 }, true));
  assert.equal(lines.get('PARK BRAKE ON L, R'), 609);
  assert.equal(lines.get('SPEED BRAKES'), 651);
  assert.equal(lines.get('LANDING/TAXI LTS'), 735);
  assert.equal(new Set(lines.values()).size, test.length);
  assert([...lines.values()].every(y => y >= 609 && y <= 777));
  assert.deepEqual(messages({ 'A:LIGHT TAXI ON:2': 1 }, true), [['LANDING/TAXI LTS', 735]]);
  for (const side of ['L', 'R']) {
    const key = 'L:C17_WACAP_VIEW_' + side;
    const name = side === 'L' ? 'WACAP_Left' : 'WACAP_Right';
    const make = vm.runInNewContext('(useSimVar, react, jsxRuntime) => {' + component(name) + ' return ' + name + '; }', {});
    const values = { [key]: 0, 'L:C17_WACAP_Test': 1 };
    let state = [];
    const ref = { current: [] };
    const el = (tag, props) => props.children;
    const render = make(k => [values[k] ?? 0, v => { assert.equal(k, key); values[k] = v; }], {
      useState() { return [state, v => { state = v; }]; },
      useEffect(fn) { fn(); },
      useRef() { return ref; },
    }, { jsx: el, jsxs: el });
    render();
    const first = render();
    assert.equal(first[0].length, 9);
    assert.deepEqual(Array.from(first[1]), ['', '\u2193']);
    values[key]++;
    assert.equal(render()[0][0], first[0][1]);
    values[key] = 25;
    assert.deepEqual(Array.from(render()[1]), ['\u2191', '']);
    assert.equal(values[key], side === 'L' ? 2 : 1);
    values[key]--;
    assert.equal(render()[1][1], '\u2193');
    values['L:C17_WACAP_Test'] = 0;
    render();
    assert.equal(render()[1], false);
    assert.equal(values[key], 0);
  }
  assert.equal(fs.readFileSync(process.argv[2], 'utf8'), original);
  console.log('OFFLINE ONLY - WACAP local READOUT component, lamp test and warning preservation');
}
