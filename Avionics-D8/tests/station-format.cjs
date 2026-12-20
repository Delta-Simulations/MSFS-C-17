'use strict';
const assert = require('node:assert/strict');
const { rrStation } = require('./load-ts.cjs')('mfd/Station');

const active = {
  state: 2,
  points: [
    { lat: 0, lon: -0.003 },
    { lat: 0, lon: 0.003 },
  ],
};
const live = {
  status: 'LIVE',
  primary: '',
  secondary: '',
  targets: [{ lat: 0.002, lon: 0, altitude: -315, verticalSpeed: 0, level: 1 }],
};
function draw(side = 'P', overrides = {}, route = active, frame = live) {
  const vars = {
    'PLANE LATITUDE': 0,
    'PLANE LONGITUDE': 0,
    'PLANE HEADING DEGREES TRUE': 0,
    'PLANE HEADING DEGREES MAGNETIC': 355,
    'GPS GROUND MAGNETIC TRACK': 5,
    'GROUND VELOCITY': 240,
    'AMBIENT WIND DIRECTION': 90,
    'AMBIENT WIND VELOCITY': 22,
    'SIM ON GROUND': 0,
    'L:RR17_P_PPI_PLN': 1,
    'L:RR17_CP_TFC_POS': 1,
    'L:RR17_CP_RING': 2,
    'L:RR17_CP_HDG_REF': 1,
    ...overrides,
  };
  const calls = [],
    g = new Proxy(
      {},
      {
        get(target, key) {
          return target[key] ?? ((...args) => calls.push([key, ...args, target.strokeStyle]));
        },
      }
    );
  rrStation(g, (n) => (Object.hasOwn(vars, n) ? vars[n] : 0), side, route, frame);
  const of = (name) => calls.filter((c) => c[0] === name);
  const labels = of('fillText').map((c) => c[1]);
  assert.equal(of('save').length, of('restore').length);
  assert(labels.includes('NO SKE DATA'));
  assert(!labels.some((s) => /NOT BUILT|NaN|undefined|MASTER|LEAD|SKE MAX/.test(s)));
  assert(!calls.some((c) => c.some((v) => typeof v === 'number' && !Number.isFinite(v))));
  return { labels, of, legs: of('lineTo').filter((c) => c.at(-1) === '#ff52e6').length };
}
const pilot = draw();
for (const label of ['355', 'M', 'DA 10R', 'GS 240', '22', 'PLN', 'TCAS TA/RA', '-03', '1 KFT/DIV'])
  assert(pilot.labels.includes(label), label);
assert.equal(pilot.legs, 1);
const copilot = draw('CP');
for (const label of ['360', 'T', '4 KFT/DIV']) assert(copilot.labels.includes(label), label);
assert.equal(copilot.legs, 0);
assert(!copilot.labels.includes('PLN'));
for (const [pos, y] of [664, 375, 90].entries()) {
  for (let ring = 0; ring < 5; ring++) {
    const f = draw('P', { 'L:RR17_P_TFC_POS': pos, 'L:RR17_P_RING': ring });
    assert(f.labels.includes(2 ** ring + ' KFT/DIV'));
    assert.deepEqual(
      f
        .of('arc')
        .slice(0, 4)
        .map((c) => c.slice(1, 4)),
      [1, 2, 3, 4].map((i) => [400, y, ((pos === 1 ? 296 : 565) * i) / 4])
    );
    assert(f.of('translate').some(([, x, v]) => Math.abs(x - 400) < 0.01 && v < y));
  }
}
for (const route of [
  { ...active, state: 3 },
  { ...active, samples: [active.points[0], null, active.points[1]] },
  { ...active, points: [active.points[0], { ...active.points[1], gap: true }] },
]) {
  assert.equal(draw('P', {}, route).legs, 0);
}
for (const [vars, frame, label] of [
  [{ 'SIM ON GROUND': 1 }, live, 'TCAS STBY'],
  [{}, { ...live, status: 'WAIT' }, 'TFC WAIT'],
  [{ 'PLANE LATITUDE': null }, live, 'TFC POS'],
  [{ 'PLANE HEADING DEGREES TRUE': NaN }, live, 'TFC POS'],
  [{}, null, 'TFC WAIT'],
]) {
  const f = draw('P', vars, active, frame);
  assert(f.labels.includes(label));
  assert(!f.labels.includes('-03'));
  if (label === 'TCAS STBY') assert(!f.labels.includes('22'));
  if (label === 'TFC POS') assert.equal(f.legs, 0);
}
const invalid = draw('P', { 'PLANE HEADING DEGREES MAGNETIC': NaN, 'GROUND VELOCITY': null });
assert(
  invalid.labels.includes('GS ---') && invalid.labels.includes('DA ---') && invalid.labels.includes('---')
);
assert(draw('P', {}, active, { ...live, primary: 'IncreaseClimb' }).labels.includes('RA  INCREASE CLIMB'));
console.log('Station format passed for both seats, 15 range/position pairs, legs, TCAS and missing inputs.');
