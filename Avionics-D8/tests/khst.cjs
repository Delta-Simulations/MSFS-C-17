// Regression for the observed route shape. Synthetic facilities only.
const assert = require('node:assert/strict');
module.exports = async function khst({ s, h, Gauge, data, env, facility, fix, airport, leg, a, b }) {
  const org = facility(airport('KHST'), 25.49, -80.38);
  const ids = ['ALNZO', 'FLMGO', 'WAPOM', 'MUNGI', 'HIJON', 'PARRX', 'HAANZ', 'WONMR'];
  ids.forEach((name, i) => facility(fix(name), 26.4 + i * 0.24, -80.56 - i * 0.08));
  const runway = (x, n, d) => ({
    ...a.runways[0],
    designation: n + '-' + (n + 18),
    direction: n * 10,
    latitude: x.lat,
    longitude: x.lon,
    designatorCharPrimary: d,
    designatorCharSecondary: d ? 2 : 0,
  });
  org.runways = [runway(org, 6, 0)];
  b.runways = [runway(b, 17, 1)];
  org.departures = [
    {
      name: 'FLMGO2',
      runwayTransitions: [{ runwayNumber: 6, runwayDesignation: 0, legs: [] }],
      commonLegs: [leg('ALNZO', s.LegType.IF), leg('FLMGO')],
      enRouteTransitions: [{ name: 'WAPOM', legs: [leg('WAPOM')] }],
    },
  ];
  b.arrivals = [
    {
      name: 'MUNGI1',
      runwayTransitions: [{ runwayNumber: 17, runwayDesignation: 1, legs: [] }],
      commonLegs: [leg('PARRX'), leg('HAANZ'), leg('WONMR'), leg('WONMR', s.LegType.FM)],
      enRouteTransitions: [{ name: 'WAPOM', legs: [leg('WAPOM', s.LegType.IF), leg('MUNGI'), leg('HIJON')] }],
    },
  ];
  const ui = new Gauge();
  ui.connectedCallback();
  ui.goto('FPL');
  ui.scratch = 'KHST';
  await ui.press('L1');
  ui.scratch = 'KMCO';
  await ui.press('R1');
  for (const key of ['L4', 'L1', 'L1', 'L1', 'L1', 'R1', 'L1', 'L1', 'L1', 'L6']) await ui.press(key);
  assert.equal(ui.plan.sid?.name, 'FLMGO2', ui.msg);
  assert.equal(ui.plan.star?.name, 'MUNGI1', ui.msg);
  console.log('KHST', ui.plan.sid, ui.plan.star);
  const old = h.lastSerial;
  await ui.press('EXEC');
  assert.equal(ui.msg, 'AVIONICS MATCH', ui.msg + ' ' + h.lastError);
  assert(h.lastSerial > old);
  const all = Array.from(h.planner.getFlightPlan(0).legs());
  assert.deepEqual(
    all.filter((l) => l.leg.type !== s.LegType.FM && ids.includes(l.name)).map((l) => l.name),
    ids
  );
  assert(
    all.some((l) => l.leg.type === s.LegType.FM),
    'manual vector removed'
  );
  assert.equal(h.rrExecuted.departureRunway.number, '06');
  assert.equal(h.rrExecuted.destinationRunway.number, '17');
  assert.equal(h.rrExecuted.destinationRunway.designator, 'L');
  assert(!h.rrExecuted.approach.type);
  console.log(
    'OFFLINE ONLY - KHST 06 FLMGO2 WAPOM MUNGI1 KMCO 17L, single shared transition and vector preserved.'
  );
};
