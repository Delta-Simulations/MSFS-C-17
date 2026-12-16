'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const model = require('../source/environment.cjs');
const run = vm.runInNewContext('(' + String(model) + ')');
const data = { 'E:ABSOLUTE TIME': 64000000000, 'A:SIM ON GROUND': 1, 'A:AMBIENT TEMPERATURE': 20,
  'L:RR17_FLTCOMP_TEMP': -50, 'L:RR17_CREWREST_TEMP': 50, 'L:RR17_CARGO_TEMP': 0 };
let hooks;
function sample(state, flow, dt = 1) {
  data['E:ABSOLUTE TIME'] += dt;
  const units = [];
  const result = run((key, unit) => {
    units.push([key, unit]);
    return [data[key]];
  }, state, flow);
  hooks ??= units;
  assert.deepEqual(units, hooks);
  return JSON.parse(JSON.stringify(result));
}
const memory = {};
const both = [45,42];
const initial = sample(memory, both);
assert.deepEqual(initial.zones, ['68','68','68']);
assert.deepEqual(initial.inlet, initial.zones);
assert.deepEqual(initial.discharge, ['68','68']);
assert.equal(initial.dt,0);
let next;
for (let i = 0; i < 900; i++) next = sample(memory,both);
assert.deepEqual(next.zones,['65','85','75']);
assert(+next.discharge[0] < +next.discharge[1]);
assert(+next.inlet[1] > +next.inlet[2]);
assert(+next.inlet[0] < +next.inlet[2]);
assert.equal(sample(memory,both,0).dt,0);
assert.deepEqual(sample(memory,both,7200).zones,next.zones);
const before = JSON.stringify(memory.air);
sample(memory,both,0);
assert.equal(JSON.stringify(memory.air),before);
// Free cooling changes the rounded cargo reading by one degree in about
// nine minutes at this outside temperature. Check the intermediate state.
const warm = memory.air.zones[2];
for (let i = 0; i < 400; i++) next = sample(memory,[45,0]);
assert(memory.air.zones[2] < warm);
for (let i = 0; i < 400; i++) next = sample(memory,[45,0]);
assert.deepEqual(next.discharge,[ '65','68' ]);
assert(+next.zones[2] < 75);
data['A:AMBIENT TEMPERATURE'] = -20;
const rewind = sample(memory,[0,0],-40);
assert.deepEqual(rewind.zones,['-4','-4','-4']);
assert.equal(rewind.dt,0);
data['A:SIM ON GROUND']=0;
const cruise = sample({},both);
assert.deepEqual(cruise.zones,['65','85','75']);
data['A:AMBIENT TEMPERATURE']=NaN;
assert(sample(memory,both).zones.every(x => x === 'NOT BUILT'));
assert.equal(hooks.length,6);
console.log('OFFLINE ONLY - two pack discharges, independent duct and cabin temperatures, clock and bleed loss');
