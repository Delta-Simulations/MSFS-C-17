'use strict';
// TO 1C-17A-1, figure 1-200, sheets 1-4. All inputs here are test fixtures.
const assert = require('node:assert/strict');
const { rrSystems } = require('./load-ts.cjs')('mfd/Systems');

function page(sim) {
  const text = [], positions = [], reads = [];
  const canvas = {
    fillText(value, x, y) { text.push({ value, x, y, color: this.fillStyle }); },
    translate(x, y) { positions.push([x, y]); },
  };
  for (const key of ['beginPath', 'moveTo', 'lineTo', 'bezierCurveTo', 'stroke',
    'save', 'rotate', 'restore', 'fillRect', 'strokeRect']) canvas[key] = () => {};
  rrSystems(canvas, 6, (key, unit) => {
    reads.push([key, unit]);
    if (sim[key] === 'unsupported') throw Error('Unavailable: ' + key);
    return sim[key] ?? null;
  }, {});
  return {
    reads, positions,
    row(y) { return text.filter(item => item.y === y).sort((a,b) => a.x - b.x); },
  };
}

const approach = {
  'SIM ON GROUND': 0, 'FLAPS HANDLE INDEX': 5, 'L:RR17_FLAP_INDEX': 80,
  'SPOILERS LEFT POSITION': 13, 'SPOILERS RIGHT POSITION': 13,
  'SPOILERS HANDLE POSITION': 0,
};
const landing = page(approach);
assert.deepEqual(landing.row(454).map(t => t.value), ['FLAPS FULL']);
assert.deepEqual(landing.row(488).map(t => t.value), ['INDEX 80']);
assert.deepEqual(landing.row(298).map(t => [t.x, t.value, t.color]),
  [[287, 'DLC', '#33f6ff'], [513, 'DLC', '#33f6ff']]);
function spoilers(extra) { return page({...approach, ...extra}).row(298).map(t => t.value); }
assert.deepEqual(spoilers({'SIM ON GROUND': 1}), ['GND', 'GND']);
assert.deepEqual(spoilers({'SIM ON GROUND': 1, 'SPOILERS RIGHT POSITION': 0}), ['GND']);
for (const key of ['SIM ON GROUND', 'FLAPS HANDLE INDEX', 'SPOILERS RIGHT POSITION'])
  assert.deepEqual(spoilers({[key]: 'unsupported'}), []);
assert.deepEqual(spoilers({'SPOILERS RIGHT POSITION': 0}), []);
for (const n of [0, 1, 2, 3, 4, 5]) {
  const modes = spoilers({'FLAPS HANDLE INDEX': n, 'SPOILERS HANDLE POSITION': 50});
  assert.deepEqual(modes, n < 2 ? ['SPD BR', 'SPD BR'] : n < 4 ? [] : ['DLC', 'DLC']);
}

// Valid readings can move past the outer trim tick, but stab is removed out of bounds.
const trim = page({'RUDDER TRIM': 18, 'AILERON TRIM': -15, 'ELEVATOR TRIM POSITION': 13});
assert.deepEqual(trim.positions.slice(0, 3), [[400 + 12.9 * 5.2, 65], [553, 105], [742, 435]]);
for (const n of [13.1, -5.1, 'unsupported'])
  assert(!page({'ELEVATOR TRIM POSITION': n}).positions.some(([x]) => x === 553));

// Individual providers may be partially available. Side readings never populate a wheel slot.
const inputs = {
  'BRAKE LEFT TEMPERATURE': 443.15, 'BRAKE RIGHT TEMPERATURE': 439.15,
  'GEAR LEFT POSITION': 100, 'GEAR RIGHT POSITION': 100,
};
const sample = { LEFT: [165, 172, 173, 171, 169, 178], RIGHT: [650, 651, 750, 751, -14, 99] };
for (const side of ['LEFT', 'RIGHT'])
  sample[side].forEach((v, i) => inputs['L:RR17_BRAKE_' + side + '_' + (i + 1) + '_K'] = v + 273.15);
const twelve = page(inputs);
assert.equal(twelve.reads.filter(([name, unit]) =>
  /^L:RR17_BRAKE_(LEFT|RIGHT)_[1-6]_K$/.test(name) && unit === 'number').length, 12);
assert.deepEqual(twelve.row(651).map(t => t.value), ['165','172','173','650','651','750']);
assert.deepEqual(twelve.row(713).map(t => t.value), ['171','169','178','751','-14','99']);
assert.deepEqual(twelve.row(651).slice(3).map(t => t.color), ['#40ff56', '#ffdc38', '#ffdc38']);
assert.equal(twelve.row(713)[3].color, '#ff5050');
assert.deepEqual(twelve.row(682), []);
for (const bad of ['unsupported', 0, null, Infinity, NaN]) {
  const partial = page({...inputs, 'L:RR17_BRAKE_RIGHT_5_K': bad});
  assert.deepEqual(partial.row(713).map(t => t.value), ['171','169','178','751','---','99']);
  assert.deepEqual(partial.row(682).map(t => t.value), ['R 166\u00b0']);
}
console.log('OFFLINE ONLY - CFG spoiler modes, trim travel, selected flaps and independent/side brake inputs');
