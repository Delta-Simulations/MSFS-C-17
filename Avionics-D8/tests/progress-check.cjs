'use strict';
const assert = require('node:assert/strict');
const { progressRows } = require('./load-ts.cjs')('cdu/FlightPlan');
const at = Date.now();
const hi = Math.floor(at / 1000000);
const lo = at % 1000000;
const fms = {
  STATE: 2,
  BEATHI: hi,
  BEAT: lo,
  SERIALHI: hi,
  SERIAL: lo,
  COMMITHI: hi,
  COMMIT: lo,
  TRACK: 1,
  SUSP: 0,
  NEXT: 31286481,
  NEXTDIST: 17.467,
  LEG: 14,
  XTK: 0,
};
const gps = {
  'GPS IS ACTIVE WAY POINT': 0,
  'GPS IS ACTIVE FLIGHT PLAN': 0,
  'GPS WP NEXT ID': '',
  'GPS WP DISTANCE': 0,
};
const plan = { serial: at, legs: Array.from({ length: 15 }, () => ['OTHER', 'TF']) };
function rows(changes = {}, snapshot = null) {
  const vars = { ...fms, ...changes };
  const prefix = 'L:RR17_D1_5_';
  return progressRows(
    (key) => (key.startsWith(prefix) ? vars[key.slice(prefix.length)] : gps[key]),
    snapshot
  );
}
const expected = ['FONIK', '17.5 NM', 'FMS NEXT', 'DISTANCE'];
assert.deepEqual(rows().next, expected, 'Packed FMS NEXT is independent of the CDU plan reader');
gps['GPS IS ACTIVE WAY POINT'] = 1;
gps['GPS WP NEXT ID'] = 'WRONG';
assert.deepEqual(rows({}, { ...plan, mod: {} }).next, expected, 'MOD and GPS cannot replace the active leg');
assert.deepEqual(rows({ XTK: -5.1 }, plan).next, expected);
assert.deepEqual(rows({ XTK: -5.1 }, plan).detail, ['OFF PATH']);
assert.deepEqual(rows({ XTK: 5 }, plan).detail, []);
assert.equal(rows({ NEXTDIST: 0 }).next[1], '0.0 NM');
for (const bad of [NaN, null, -1]) assert.equal(rows({ NEXTDIST: bad }).next[1], 'NO DATA');
for (const offset of [-12000, 10000]) assert.equal(rows({ BEAT: lo + offset }).next[0], 'FMS STALE');
assert.equal(rows({ COMMIT: 0, COMMITHI: 0 }).next[0], 'FMS UPDATING');
const rw = Array.from('RW17L').reduce((v, ch) => 37 * v + parseInt(ch, 36) + 1, 0);
assert.deepEqual(rows({ SUSP: 1, LEG: 15, RW_TRACK: 1, NEXT: rw, NEXTDIST: 4.27 }, plan).next, [
  'RW17L',
  '4.3 NM',
  'FMS NEXT',
  'DISTANCE',
]);
assert.equal(rows({ SUSP: 1 }, plan).next[0], 'SUSPENDED');
assert.equal(rows({ SUSP: 1, LEG: 15 }, plan).next[0], 'END / SUSP');
assert.equal(rows({ TRACK: 0, LEG: 16 }, plan).next[0], 'END OF PLAN');
assert.equal(rows({ TRACK: 0, LEG: 16 }, { ...plan, mod: {} }).next[0], 'NO TRACK');
assert.equal(rows({ TRACK: 0, NEXTDIST: 0 }, plan).next[0], 'NO TRACK');
assert.equal(rows({ NEXT: 0 }, plan).next[0], 'NO FIX ID');
gps['GPS WP NEXT ID'] = 'PBI';
assert.deepEqual(rows({ STATE: 0 }).next, ['PBI', '0.0 NM', 'GPS NEXT', 'DISTANCE']);
gps['GPS IS ACTIVE WAY POINT'] = 0;
assert.equal(rows({ STATE: 0 }).next[0], 'NO ROUTE');
gps['GPS IS ACTIVE FLIGHT PLAN'] = 1;
assert.equal(rows({ STATE: 0 }).next[0], 'NO TARGET');
console.log('OFFLINE ONLY - CDU PROGRESS FONIK 17.5 NM, MOD, OFF PATH, zero, stale, SUSP, end and GPS');
