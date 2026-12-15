'use strict';
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrNavDisplay } = load('shared/NavDisplay');
const { rrNav } = load('mfd/Navigation');
const { rrPfd } = load('mfd/Primary');
const pilot = 'L:RR17_P_NAV_DISPLAY',
  copilot = 'L:RR17_CP_NAV_DISPLAY';
const data = {
  [pilot]: 1,
  [copilot]: 2,
  'AUTOPILOT NAV SELECTED': 1,
  'AUTOPILOT NAV1 LOCK': 1,
  'GPS DRIVES NAV1': 0,
  'NAV HAS NAV:1': 1,
  'NAV HAS DME:1': 1,
  'NAV OBS:1': 279,
  'NAV IDENT:1': 'PBI',
  'NAV DME:1': 32.1,
  'NAV CDI:1': -45,
  'NAV HAS NAV:2': 1,
  'NAV HAS DME:2': 1,
  'NAV OBS:2': 93,
  'NAV IDENT:2': 'IABC',
  'NAV DME:2': 4.2,
  'NAV CDI:2': 78,
  'NAV HAS LOCALIZER:2': 1,
  'NAV HAS GLIDE SLOPE:2': 1,
  'NAV GSI:2': -68,
  'HSI CDI NEEDLE': 100,
  'HSI GSI NEEDLE': 36,
  'HSI GSI NEEDLE VALID': 1,
  'GPS IS ACTIVE WAY POINT': 1,
  'GPS WP NEXT ID': 'RELTY',
  'GPS WP DISTANCE': 2.3,
  'GPS WP DESIRED TRACK': 288,
  'GPS CDI SCALING': 1852,
  'GPS WP CROSS TRK': 463,
  'PLANE HEADING DEGREES MAGNETIC': 91,
  'PLANE HEADING DEGREES TRUE': 92,
  'PLANE HEADING DEGREES GYRO': 91,
  'PLANE LATITUDE': 26,
  'PLANE LONGITUDE': -80,
};
const read = (k, u) => data[k] ?? (u === 'string' ? '' : null);
const p = rrNavDisplay(read, 'P'),
  c = rrNavDisplay(read, 'CP');
assert.deepEqual(
  [p.name, p.course, p.cdi, p.distance, p.ident, p.gsi, p.selected],
  ['VOR 1', 279, -45, 32.1, 'PBI', null, true]
);
assert.deepEqual(
  [c.name, c.course, c.cdi, c.distance, c.ident, c.gsi, c.selected],
  ['LOC 2', 93, 78, 4.2, 'IABC', -68, false]
);
// Exercise both production renderers with a capture surface. No global simulator objects.
function labels(mode, side) {
  const out = [];
  const ctx = new Proxy(
    { fillText: (s, x, y) => out.push([String(s), x, y]) },
    { get: (o, k) => o[k] ?? (() => {}) }
  );
  if (mode === 0) rrPfd(ctx, read, 1, side);
  else rrNav(ctx, mode, read, side, { points: [] }, [], false);
  return out;
}
const words = (mode, side) => labels(mode, side).map((r) => r[0]);
const map = labels(2, 'CP');
for (const mode of [0, 1]) {
  assert(words(mode, 'CP').includes('IABC'));
  assert(words(mode, 'P').includes('PBI'));
  assert(words(mode, 'CP').includes(mode ? '4.2' : 'D4.2'));
}
assert(words(0, 'CP').includes('V1'), 'FMA continues to identify the AP receiver');
for (const [pos, tag] of [
  [-3, 'TAC'],
  [-2, 'ETAC'],
  [-1, 'SKE'],
]) {
  data[copilot] = pos;
  for (const mode of [0, 1]) {
    const page = words(mode, 'CP');
    assert(page.includes(tag) && page.includes('NOT BUILT'));
    assert(!page.includes('PBI') && !page.includes('IABC'));
  }
  assert.deepEqual(labels(2, 'CP'), map, 'MAP unaffected by NAV DISPLAY');
  assert.equal(rrNavDisplay(read, 'P').ident, 'PBI');
}
data[copilot] = 0;
assert.equal(rrNavDisplay(read, 'CP').ident, 'PBI', 'unmoved selector follows coupled receiver');
data[copilot + '_SET'] = 1;
const gps = rrNavDisplay(read, 'CP');
assert.deepEqual(
  [gps.name, gps.ident, gps.distance, gps.course, gps.cdi, gps.gsi],
  ['MSN GPS', 'RELTY', 2.3, 288, 31.75, null]
);
delete data['GPS CDI SCALING'];
assert.equal(rrNavDisplay(read, 'CP').cdi, null, 'no radio HSI deviation on GPS display');
data['L:RR17_D1_5_NEXTDIST'] = 8.4;
const mission = rrNavDisplay(read, 'CP', 'FENED');
assert.deepEqual(
  [mission.ident, mission.distance, mission.cdi, mission.course],
  ['FENED', 8.4, null, null]
);
data['GPS DRIVES NAV1'] = 1;
assert.equal(rrNavDisplay(read, 'CP').cdi, 100);
data[copilot] = 2;
delete data['NAV GSI:2'];
assert.equal(rrNavDisplay(read, 'CP').gsi, null, 'unselected receiver cannot use coupled HSI');
data['NAV HAS DME:2'] = 0;
data['NAV HAS NAV:2'] = 0;
const bad = rrNavDisplay(read, 'CP');
assert.deepEqual([bad.ident, bad.cdi, bad.gsi, bad.distance, bad.course], ['', null, null, null, null]);
console.log(
  'OFFLINE ONLY - independent NAV DISPLAY sources, coupled FMA, missing signals and untouched MAP'
);
