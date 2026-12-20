'use strict';
const assert = require('node:assert/strict');
const { createIls } = require('./load-ts.cjs')('fms/Ils');
const station = 110300000;
function fixture(dual = false) {
  const airportId = { type: 'A', ident: 'KAAA' },
    faf = { type: 'W', ident: 'TESTF' },
    end = { type: 'R', airport: 'KAAA', ident: 'RW18L' };
  const rw = {
    designation: '18L',
    course: 180,
    latitude: 30,
    longitude: -80,
    ilsFrequency: { freqMHz: 110.3 },
  };
  const app = {
    approachType: 4,
    runwayNumber: 18,
    runwayDesignator: 1,
    finalLegs: [
      { fixTypeFlags: 1, fixIcaoStruct: faf },
      { fixTypeFlags: 2, fixIcaoStruct: end },
    ],
  };
  const legs = [faf, end].map((fixIcaoStruct) => ({
    leg: { type: 1, fixIcaoStruct },
    calculated: { distanceWithTransitions: 1000 },
  }));
  const segment = { offset: 0, segmentType: 'APP', legs };
  const plan = {
    length: legs.length,
    getLeg: (i) => legs[i],
    getSegment: () => segment,
    getSegmentIndex: () => 0,
    destinationAirportIcao: airportId,
    activeLateralLeg: 0,
    procedureDetails: { approachIndex: 0 },
  };
  const airport = { icaoStruct: airportId, approaches: [app] };
  const s = {
    ICAO: { valueEquals: (a, b) => a.ident === b.ident && a.airport === b.airport },
    GeoPoint: class {
      bearingTo() {
        return 180;
      }
    },
    RunwayUtils: { matchOneWayRunway: (apt, n, d) => (apt === airport && n === 18 && d === 1 ? rw : null) },
    FlightPlanSegmentType: { Approach: 'APP' },
    FixTypeFlags: { FAF: 1, MAP: 2 },
    LegType: { TF: 1, CF: 2, IF: 3, DF: 4 },
    LegDefinitionFlags: { MissedApproach: 1 },
  };
  const x = {
    airport,
    plan,
    serial: 123000456,
    now: Date.now(),
    index: 0,
    owns: true,
    good: true,
    xtk: 0,
    lat: 30.15,
    lon: -80,
    track: 180,
    agl: 3000,
    gs: 150,
  };
  const v = {
    'L:RR17_CAT_II': +dual,
    'L:RR17_ILS_CAT': +dual,
    'AUTOPILOT MASTER': 1,
    'AUTOPILOT NAV1 LOCK': 1,
    'AUTOPILOT NAV SELECTED': 1,
    'GPS DRIVES NAV1': 1,
    MAGVAR: -5,
    'L:RR17_ILS_PRESS': 65535,
    'L:RR17_ILS_TIME': 100,
    'E:SIMULATION TIME': 100,
    'L:RR17_ILS_SERIALHI': 123,
    'L:RR17_ILS_SERIAL': 456,
    'L:RR17_ILS_LEG': 1,
    'RADIO HEIGHT': 3000,
  };
  for (let n = 1; n <= 4; n++) {
    v['L:RR17_D3_LIVE_' + n] = Math.floor(Date.now() / 1000) % 1e6;
    v['L:RR17_D3_SHOWN_' + n] = n % 2 ? 1 : 2;
  }
  for (const n of [1, 2]) {
    for (const k of [
      'AUTOPILOT FLIGHT DIRECTOR ACTIVE',
      'NAV HAS NAV',
      'NAV HAS LOCALIZER',
      'NAV HAS GLIDE SLOPE',
    ])
      v[k + ':' + n] = 1;
    v['NAV SIGNAL:' + n] = 128;
    v['NAV LOCALIZER:' + n] = (185 * Math.PI) / 180;
    v['NAV GLIDE SLOPE ERROR:' + n] = -0.4;
    v['NAV ACTIVE FREQUENCY:' + n] = 113000000;
    v['NAV OBS:' + n] = 230;
  }
  const out = {},
    commands = [];
  const unit = createIls(
    s,
    (k) => (Object.hasOwn(v, k) ? v[k] : 0),
    (k, value) => (out[k] = value),
    (name, value) => commands.push([name, value])
  );
  function tick(dt = 50) {
    x.now += dt;
    v['E:SIMULATION TIME'] += dt / 1000;
    unit.update(x);
  }
  function press() {
    v['L:RR17_ILS_PRESS'] = (v['L:RR17_ILS_PRESS'] + 1) % 65536;
    tick();
  }
  function confirm(field, value) {
    for (const n of dual ? [1, 2] : [1]) v[field + ':' + n] = value;
    tick();
  }
  tick();
  assert.deepEqual(commands, []);
  assert.equal(out.ILS_PLAN, 1);
  return {
    app,
    x,
    plan,
    segment,
    rw,
    legs,
    v,
    out,
    commands,
    tick,
    press,
    unit,
    tuned: () => confirm('NAV ACTIVE FREQUENCY', station),
    obs: () => confirm('NAV OBS', 185),
  };
}
for (const dual of [false, true]) {
  const f = fixture(dual),
    { v, out, commands } = f;
  f.press();
  f.tick();
  assert.equal(out.ILS_STATUS, 1);
  const expected = (dual ? [1, 2] : [1]).map((n) => ['NAV' + n + '_RADIO_SET_HZ', station]);
  assert.deepEqual(commands, expected);
  f.tuned();
  f.tick();
  for (const n of dual ? [1, 2] : [1]) expected.push(['VOR' + n + '_SET', 185]);
  assert.deepEqual(commands, expected);
  f.obs();
  f.tick();
  expected.push(['TOGGLE_GPS_DRIVES_NAV1', 0]);
  assert.deepEqual(commands, expected);
  v['GPS DRIVES NAV1'] = 0;
  f.tick();
  f.tick();
  expected.push(['AP_APR_HOLD_ON', 0]);
  assert.deepEqual(commands, expected);
  assert.equal(out.ILS_STATUS, 1);
  v['AUTOPILOT APPROACH HOLD'] = 1;
  v['AUTOPILOT NAV1 LOCK'] = 0;
  f.tick();
  assert.equal(out.ILS_STATUS, 7);
  v['AUTOPILOT APPROACH HOLD'] = 0;
  f.tick();
  assert.equal(out.ILS_STATUS, 0);
  assert.deepEqual(commands, expected);
}
for (const mutate of [
  (f) => (f.app.approachType = 10),
  (f) => (f.plan.destinationAirportIcao = { ident: 'OTHER' }),
  (f) => (f.app.runwayDesignator = 2),
  (f) => (f.rw.ilsFrequency.freqMHz = 110.2),
  (f) => (f.legs[1].leg.type = 999),
  (f) => (f.legs[0].flags = 1),
  (f) => (f.segment.segmentType = 'ARR'),
  (f) => (f.v['AUTOPILOT MASTER'] = 0),
  (f) => (f.v['GPS DRIVES NAV1'] = 0),
  (f) => (f.x.track = 359),
  (f) => (f.x.suspended = true),
  (f) => (f.x.changing = true),
  (f) => f.x.serial++,
  (f) => (f.v['L:RR17_ILS_CAT'] = 1),
  (f) => (f.v['L:RR17_ILS_TIME'] = 90),
  (f) => (f.v['L:RR17_ILS_TIME'] = 110),
  (f) => (f.v['L:RR17_ILS_LEG'] = 2),
  (f) => (f.v['AUTOPILOT GLIDESLOPE ARM'] = 1),
  (f) => (f.v['L:RR17_ILS_PRESS'] = 0),
]) {
  const f = fixture();
  mutate(f);
  f.press();
  assert.deepEqual(f.commands, [], String(mutate));
}
for (const mutate of [
  (f) => f.press(),
  (f) => f.unit.reset(),
  (f) => f.tick(1300),
  (f) => f.x.serial++,
  (f) => (f.v['L:RR17_CAT_II'] = 1),
  (f) => (f.v['NAV OBS:1'] = 70),
  (f) => (f.v['NAV ACTIVE FREQUENCY:1'] = 109500000),
  (f) => (f.v['AUTOPILOT HEADING LOCK'] = 1),
  (f) => (f.v['NAV HAS LOCALIZER:1'] = 0),
  (f) => (f.v['NAV HAS GLIDE SLOPE:1'] = 0),
  (f) => (f.v['NAV SIGNAL:1'] = 0),
  (f) => (f.v['NAV GLIDE SLOPE ERROR:1'] = 1),
  (f) => (f.v['NAV LOCALIZER:1'] = 1),
]) {
  const f = fixture();
  f.press();
  mutate(f);
  f.tick();
  f.tuned();
  for (let i = 0; i < 4; i++) f.tick(1000);
  assert.equal(f.commands.length, 1, String(mutate));
  assert.notEqual(f.out.ILS_STATUS, 1);
}
{
  const f = fixture(true);
  f.v['AUTOPILOT FLIGHT DIRECTOR ACTIVE:2'] = 0;
  f.press();
  f.tuned();
  f.obs();
  assert.equal(f.out.ILS_STATUS, 5);
  assert.equal(f.commands.length, 4);
}
{
  const f = fixture();
  f.press();
  f.tuned();
  f.obs();
  f.v['GPS DRIVES NAV1'] = 0;
  f.press();
  f.tick();
  assert.equal(f.commands.length, 3);
  assert.equal(f.out.ILS_STATUS, 8);
}
for (const invalid of [NaN, Infinity, null, undefined]) {
  for (const field of [
    'NAV ACTIVE FREQUENCY',
    'NAV OBS',
    'NAV LOCALIZER',
    'NAV CDI',
    'NAV SIGNAL',
    'NAV GLIDE SLOPE ERROR',
    'NAV HAS NAV',
    'NAV HAS LOCALIZER',
    'NAV HAS GLIDE SLOPE',
  ]) {
    for (const n of [1, 2]) {
      const f = fixture(true);
      f.press();
      f.tuned();
      f.v[field + ':' + n] = invalid;
      f.tick();
      f.obs();
      assert(!f.commands.some(([name]) => name === 'TOGGLE_GPS_DRIVES_NAV1'), field + ':' + n);
    }
  }
  const f = fixture();
  f.press();
  f.tuned();
  f.obs();
  f.v['GPS DRIVES NAV1'] = invalid;
  f.tick();
  assert.equal(f.commands.length, 3);
}
{
  const f = fixture();
  f.press();
  f.tuned();
  f.obs();
  f.v['GPS DRIVES NAV1'] = 0;
  f.v['AUTOPILOT NAV1 LOCK'] = 0;
  f.tick();
  assert.equal(f.commands.length, 3);
  assert.equal(f.out.ILS_STATUS, 3);
}
{
  const f = fixture();
  f.rw.ilsFrequency.icaoStruct = { ident: 'ILOC' };
  f.v['NAV IDENT:1'] = 'IWRG';
  f.press();
  f.tuned();
  f.obs();
  assert.equal(f.commands.length, 1);
}
{
  const f = fixture();
  f.press();
  f.tuned();
  f.obs();
  for (let n = 0; n < 3; n++) f.tick(900);
  f.v['GPS DRIVES NAV1'] = 0;
  f.tick();
  assert.equal(f.commands.length, 3);
  assert.equal(f.out.ILS_STATUS, 6);
}
console.log(
  'OFFLINE ONLY - ILS panel handoff, dual receivers, real CAT checks, stale and cancelled requests'
);
