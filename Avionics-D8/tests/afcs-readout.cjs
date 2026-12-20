'use strict';
// OFFLINE ONLY. Give this test a local, original READOUT/template.html for the
// integration checks. Nothing from that template is stored in the repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const transform = require('../source/afcs-readout.cjs');
const element = (tag, props, key) => ({ tag, ...props, key });
const jsxRuntime = { jsx: element, jsxs: element };
const base = {
  jsxRuntime, AFCS_Color: false, AP_API: 3, AT_MODE: false, AT_CMMD_MODE: 0,
  IAS_SPD: 249.8, MACH_SPD: 0.78, AP_HDG: 0, HDG_LOCK: 0,
  AP_VertSpd: -1400, VS_HOLD: 0, AP_ALT: 5000,
};

function inspect(group) {
  const children = Array.from(group.children);
  // Local panel UV extents and a conservative half-em for each Digital glyph.
  const windows = [[13.34, 62.78], [83.5, 220.87], [244.63, 340.5], [364.5, 501.25], [526, 622.5]];
  for (const { x, y, fontSize, textAnchor, children: value } of children) {
    assert.equal(typeof value, 'string');
    assert.doesNotMatch(value, /NaN|Infinity|undefined/);
    const width = value.length * fontSize * 0.5;
    const l = x - (textAnchor === 'middle' ? width / 2 : width);
    assert(windows.some(([left, right]) => l >= left && l + width <= right), 'clipped ' + value);
    assert(y - 0.68 * fontSize > 521 && y + 0.02 * fontSize < 570, 'clipped ' + value);
  }
  return (x, y = 555) => children.find((n) => n.x === x && n.y === y)?.children;
}
const show = (change = {}) => inspect(transform.windows({ ...base, ...change }));
const page = show();
assert.equal(page(38), '3.0');
assert.equal(page(152), '250THR');
assert.equal(page(292), '---');
assert.equal(page(448), '--');
assert.equal(page(488, 549), '---');
assert.equal(page(406, 553), undefined);
assert.equal(page(578) + page(618, 549), '5000');
assert.equal(show({ AP_API: 0 })(38), '0.0');
assert.equal(show({ AP_API: 2.799999 })(38), '2.8');
assert.equal(show({ AP_API: 10 })(38), '10.0');
assert.equal(show({ AT_MODE: 1, AT_CMMD_MODE: true })(152), '0.78PCH');
assert.equal(show({ AT_MODE: true, MACH_SPD: 0.8 })(152), '0.80THR');
assert.equal(show({ HDG_LOCK: true })(292), '000M');
assert.equal(show({ AP_HDG: 7 })(292), '007M');
assert.equal(show({ AP_HDG: 359.9 })(292), '000M');
assert.equal(show({ AP_HDG: -1 })(292), '---');
for (const bad of [NaN, undefined, null, Infinity]) {
  const missing = show({ AP_API: bad, IAS_SPD: bad, AP_HDG: bad, AP_ALT: bad, VS_HOLD: true, AP_VertSpd: bad });
  assert.equal(missing(38), '---');
  assert.equal(missing(152), '---THR');
  assert.equal(missing(292), '---');
  assert.equal(missing(488, 549), '---');
  assert.equal(missing(618, 549), '---');
}
for (const [value, left, right] of [
  [0, undefined, '000'], [50, undefined, '050'], [450, undefined, '450'],
  [-1400, '1', '400'], [10000, '10', '000'], [12345, '12', '345'],
]) {
  const active = show({ VS_HOLD: 1, AP_VertSpd: value, AP_ALT: value });
  assert.equal(active(406, 553), value === 0 ? undefined : value > 0 ? '+' : '-');
  assert.equal(active(448), left);
  assert.equal(active(488, 549), right);
  assert.equal(active(578), value < 0 ? '-' + left : left);
  assert.equal(active(618, 549), right);
}
assert.throws(() => transform(''), /READOUT/);
console.log('OFFLINE ONLY - AFCS digit formatting, modes, invalid data and window bounds');

if (process.argv[2]) {
  const file = process.argv[2];
  const original = fs.readFileSync(file, 'utf8');
  const output = transform(original);
  assert.equal(transform(original), output);
  assert.throws(() => transform(output), /READOUT/);
  assert.throws(() => transform(original.replace('const AP_VS_SIGN = ', '')), /READOUT/);
  const before = original.slice(0, original.indexOf('const Ap_Disp = '));
  const after = original.slice(original.indexOf('const WACAP_Left = '));
  assert(output.startsWith(before) && output.endsWith(after));
  new vm.Script(/<script id="READOUT_BUNDLED_LOGIC">([\s\S]*?)<\/script>/.exec(output)[1]);
  // Exercise the real local component with read-only hooks. No sim connection.
  const samples = {
    'A:AUTOPILOT AIRSPEED HOLD VAR': 250, 'A:AUTOPILOT MACH HOLD VAR': 0.78,
    'A:AUTOPILOT ALTITUDE LOCK VAR': 5000, 'L:C17_API': 3,
    'AUTOPILOT VERTICAL HOLD VAR': -1400, 'A:FUEL TOTAL QUANTITY WEIGHT': 55400,
  };
  const calls = [];
  const useSimVar = (name, unit) => {
    calls.push([name, unit]);
    return [samples[name.toUpperCase()] ?? 0];
  };
  const react = { useEffect() {}, useState: (v) => [v, () => {}] };
  function run(html) {
    const component = html.slice(before.length, -after.length);
    const render = vm.runInNewContext(component + '\nAp_Disp;', { jsxRuntime, useSimVar, react });
    calls.length = 0;
    const result = render({});
    return { children: Array.from(result.children), hooks: calls.slice() };
  }
  const prior = run(original), current = run(output);
  assert.deepEqual(current.hooks, prior.hooks.concat([
    ['A:AUTOPILOT HEADING LOCK', 'bool'], ['A:AUTOPILOT VERTICAL HOLD', 'bool'],
  ]));
  const unaffected = ({ children }) => JSON.stringify(children.filter((v) =>
    v.tag !== 'g' && !(v.className === 'FrontPNL' && v.y >= 520 && v.y < 570)));
  assert.equal(unaffected(current), unaffected(prior));
  const fields = ({ children }) => children.find((v) => v.tag === 'g');
  assert.equal(JSON.stringify(fields(current)), JSON.stringify(transform.windows(base)));
  Object.assign(samples, {
    'A:AUTOPILOT VERTICAL HOLD': 1, 'A:AUTOPILOT HEADING LOCK': 1,
    'L:C17_MACHIAS': 1, 'L:C17_THRPCH': 1, 'L:C17_CPIT_ILLUM_MODE': 1, 'L:C17_API': 3.2,
  });
  const changed = run(output);
  assert.deepEqual(changed.hooks, current.hooks);
  const active = inspect(fields(changed));
  assert.equal(active(38), '3.2');
  assert.equal(active(152), '0.78PCH');
  assert.equal(active(292), '000M');
  assert.equal(active(406, 553) + active(448) + active(488, 549), '-1400');
  assert(fields(changed).children.every((n) => n.fill === '#C6C6C6'));
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  console.log('OFFLINE ONLY - local Delta READOUT integration, hook order and unrelated displays');
}
