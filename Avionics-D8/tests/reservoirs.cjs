'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
// Exercise the same standalone copy that is injected in Delta's gauge.
const model = vm.runInNewContext('(' + String(require('../source/reservoirs.cjs')) + ')');
const four = v => Array(4).fill(v);
const missing = 'NOT BUILT';
const names = ['GEAR LEFT POSITION', 'TRAILING EDGE FLAPS RIGHT PERCENT',
  'LEADING EDGE FLAPS RIGHT PERCENT'];
for (let i = 1; i <= 4; i++) names.push('ENG HYDRAULIC QUANTITY:' + i, 'TURB ENG N2:' + i);
function step(state, dt, psi, options = {}) {
  const { cargo = 20, ambient = 20, level = four(100), rpm = four(0),
    gear = 100, flaps = 0, slats = 0 } = options;
  const inputs = [gear, flaps, slats];
  for (let i = 0; i <= 3; i++) inputs.push(level[i], rpm[i]);
  let index = 0;
  const out = model((name, unit) => {
    assert.equal(name, names[index]);
    assert.equal(unit, 'percent');
    return inputs[index++];
  }, state, dt, cargo, ambient, psi);
  assert.equal(index, names.length);
  return { temp: Array.from(out.temp), qty: Array.from(out.qty) };
}
const high = four(4050), off = four(0);
const full = ['7.2', '11.7', '7.4', '7.2'], resting = ['7.7', '17.2', '8.7', '7.7'];
assert.deepEqual(step({}, 0, high), { temp: four('20'), qty: full });
assert.deepEqual(step({}, 0, high, { ambient: -55, cargo: 23 }).temp, four('23'));
assert.deepEqual(step({}, 0, off, { ambient: -8.2 }), { temp: four('-8'), qty: resting });
assert.deepEqual(step({}, 0, high, { level: [0, 50, 100, 25] }).qty, ['0.0', '5.9', '7.4', '1.8']);
assert.deepEqual(step({}, 0, [3854, 3881, 3901, 3834], {
  level: [97.2394, 97.9173, 98.4150, 96.7282],
}).qty, ['7.0', '11.6', '7.3', '7.0']);
assert.deepEqual(step({}, 0, high, { ambient: NaN, cargo: NaN }), { temp: four(missing), qty: full });
assert.deepEqual(step({}, 0, high, { cargo: NaN, ambient: 18 }).temp, four('18'));
assert.deepEqual(step({}, 0, off, { ambient: NaN, cargo: 19 }).temp, four('19'));
assert.deepEqual(step({}, 1, [4050, -1, NaN, Infinity], { level: [NaN, 100, 50, 25] }),
  { temp: ['20', missing, missing, missing], qty: four(missing) });
assert.deepEqual(step({}, 1, high, { level: [101, -1, '98', null] }).qty, four(missing));

const state = {};
step(state, 0, off);
assert.deepEqual(step(state, 0, high).qty, resting);
const partial = step(state, 1, high);
assert(partial.qty.every((g, i) => +g > +full[i] && +g < +resting[i]));
for (let j = 0; j < 4; j++) step(state, 10, high);
assert.deepEqual(step(state, 0, high).qty, full);
step(state, 10, off);
assert(state.reservoirs[1].charge > state.reservoirs[0].charge);
assert(state.reservoirs[2].charge > state.reservoirs[3].charge);
for (let j = 0; j < 60; j++) step(state, 10, off);
assert.deepEqual(step(state, 0, off).qty, resting);

const heat = {}, slow = {};
for (let j = 0; j < 60; j++) step(heat, 1, high, { rpm: [0, 90, 0, 0] });
for (let j = 0; j < 6; j++) step(slow, 10, high, { rpm: [0, 90, 0, 0] });
assert(Math.abs(heat.reservoirs[0].celsius - 20.3) < 0.01);
assert(heat.reservoirs[1].celsius > heat.reservoirs[0].celsius);
assert(Math.abs(slow.reservoirs[1].celsius - heat.reservoirs[1].celsius) < 1e-9);
const warm = heat.reservoirs[1].celsius;
step(heat, 10, off);
assert(heat.reservoirs[1].celsius < warm);
for (const [movement, heated] of [[{ gear: 0 }, [2]], [{ flaps: 100 }, [0, 3]], [{ slats: 100 }, [1, 2]]]) {
  const motion = {};
  step(motion, 0, high);
  step(motion, 1, high, movement);
  motion.reservoirs.forEach((channel, i) => assert.equal(channel.celsius > 20.2, heated.includes(i)));
  step(motion, 1, high, movement);
  assert(motion.reservoirs.every(c => c.celsius < 20.4));
}
console.log('OFFLINE ONLY - four reservoir estimates, service volumes, settling, load heat and missing sensors');
