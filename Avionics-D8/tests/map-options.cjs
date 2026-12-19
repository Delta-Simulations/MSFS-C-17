'use strict';
const assert = require('node:assert/strict');
const { rrNav } = require('./load-ts.cjs')('mfd/Navigation');
const base = {
  'PLANE HEADING DEGREES MAGNETIC': 350,
  'PLANE HEADING DEGREES TRUE': 0,
  'PLANE LATITUDE': 0,
  'PLANE LONGITUDE': 0,
  'L:RR17_P_RANGE': 2,
  'L:RR17_CP_RANGE': 2,
  'L:MFDX2 MAP mode': 0,
  'L:MFDX3 MAP mode': 0,
  'L:RR17_P_NVAD': 1,
  'L:RR17_P_FPL': 1,
  'L:RR17_D2_INIT_P': 1,
};
const station = (kind, id, lat, lon) => ({ kind, id, lat, lon });
const near = [
  station('Vor', 'VAA', 0.06, -0.14),
  station('Ndb', 'NBB', 0.12, 0.1),
  station('Airport', 'KAAA', 0.19, 0),
];
function render(mode, values = {}, side = 'P', points = []) {
  const signals = { ...base, ...values };
  const labels = [],
    arcs = [];
  const g = new Proxy(
    {
      fillText(s, x, y) {
        labels.push(s);
      },
      arc(...args) {
        arcs.push(args);
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  rrNav(g, mode, (k) => signals[k] ?? null, side, { points }, near, true);
  return { labels, arcs, has: (label) => labels.includes(label) };
}
for (const mode of [2, 7, 11]) {
  for (const nv of [0, 1, 2, 3]) {
    const view = render(mode, { 'L:RR17_P_NVAD_MODE': nv });
    assert.equal(view.has('VAA'), nv !== 3);
    assert.equal(view.has('NBB'), nv !== 1);
    assert(view.has('KAAA'));
  }
  assert(!render(mode, { 'L:RR17_P_DCLT': 1 }).has('KAAA'));
  assert(!render(mode, { 'L:MFDX2 MAP mode': 1 }).has('KAAA'));
  assert(!render(mode, {}, 'CP').has('VAA'));
  assert(!render(mode, { 'L:RR17_P_NVAD': 0 }).has('NBB'));
}
const aft = render(2, { 'L:RR17_P_MAP_POS': 2, 'L:RR17_P_VIDEO': 2 }, 'P', [
  station('Fix', 'AHEAD', 0.1, 0),
  station('Fix', 'BEHIND', -0.1, 0),
]);
assert(aft.has('AFT') && aft.has('BEHIND') && !aft.has('AHEAD'));
assert(aft.arcs.some(([x, y, r]) => x === 400 && y === 155 && r === 476));
assert(render(2, { 'L:RR17_P_HDG_REF': 1 }).has('360'));
assert(render(2, { 'L:RR17_P_HDG_REF': 1 }).has('T'));
const noFeed = render(2, {
  'L:RR17_P_HDG_REF': 2,
  'L:RR17_P_GRP': 1,
  'L:RR17_P_SEC_PLN': 1,
  'L:RR17_P_TACT': 1,
  'L:RR17_P_BCN': 1,
  'L:RR17_P_RZ_TAC': 1,
});
assert(noFeed.has('M'));
assert(!noFeed.labels.some((t) => t.includes('GRP')), 'GRP availability is reported by the obstacle layer');
for (const key of ['GRID', 'VO', 'SEC PLN', 'TACT', 'BCN', 'RZ TAC'])
  assert(noFeed.labels.some((t) => t.startsWith('NO DATA') && t.includes(key)));
const nav = {
  'L:RR17_P_NAV_DISPLAY': 1,
  'NAV HAS NAV:1': 1,
  'NAV OBS:1': 20,
  'NAV CDI:1': 42,
  'NAV RADIAL:1': 170,
  'NAV HAS DME:1': 1,
  'NAV DME:1': 5,
  'L:RR17_P_CRS1': 1,
  'L:RR17_P_CDI': 1,
};
assert(render(2, nav).has('V1'));
assert(render(2, nav).arcs.some(([x, y, r]) => x === 44 && y === 0 && r === 4));
assert(!render(2, { ...nav, 'NAV HAS NAV:1': 0 }).has('V1'));
console.log('PASS MAP/CHART overlay selection, aft, heading, CDI, VOR course and unavailable data.');
