// Offline reproduction of the selected KMCO RNAV Z 17L final.
// Run through the bundled WTLine, LNAV, GPS synchronizer and compiled core.
// The host returns synthetic aircraft samples and acknowledges AP mode requests.
const assert = require('node:assert/strict');
module.exports = async function testGP({ s, h, a, b, leg, facility, fix, sim, vars, values, route, sync }) {
  const runway = s.ICAO.value('R', '', 'KMCO', 'RW17L');
  const end = facility(runway, 28.443642, -81.282581);
  const faf = facility(fix('COCAS'), 28.514839, -81.28331);
  facility(fix('SEEDO'), 28.567642, -81.283852);
  facility(fix('FONIK'), 28.594044, -81.284126);
  b.runways = [
    {
      ...b.runways[0],
      designation: '17-35',
      designatorCharPrimary: 1,
      designatorCharSecondary: 2,
      latitude: 28.43105,
      longitude: -81.28245,
      direction: 179.5,
      primaryElevation: 29,
      secondaryElevation: 29,
    },
  ];
  const f = s.FixTypeFlags;
  const t = s.LegType;
  const above = (id, feet, flags, type = t.TF) =>
    s.FlightPlan.createLeg({
      type,
      fixIcaoStruct: fix(id),
      fixTypeFlags: flags,
      altDesc: 2,
      altitude1: feet * 0.3048,
    });
  const last = s.FlightPlan.createLeg({
    type: t.TF,
    fixTypeFlags: f.MAP,
    fixIcaoStruct: runway,
    altDesc: 1,
    altitude1: 44.196,
    verticalAngle: 357,
  });
  b.approaches = [
    {
      name: 'RNAV 17L Z',
      runway: '17L',
      runwayNumber: 17,
      runwayDesignator: 1,
      approachType: 10,
      approachSuffix: 'Z',
      rnavTypeFlags: 0,
      rnpAr: true,
      transitions: [
        {
          name: 'FONIK',
          legs: [above('FONIK', 3000, 32, t.IF), above('SEEDO', 2500, 32), above('COCAS', 1500, 42)],
        },
      ],
      finalLegs: [above('COCAS', 1500, 42, t.IF), last],
      missedLegs: [],
    },
  ];
  const r = s.FlightPlanRouteUtils.emptyRoute();
  Object.assign(r, { departureAirport: a.icaoStruct, destinationAirport: b.icaoStruct });
  if (process.env.RR17_TEST_2020 === '1') {
    const { legacyRoutes } = require('./load-ts.cjs')('shared/LegacyRoutes');
    const cdu = legacyRoutes(s, new s.EventBus(false), false);
    await cdu.sendRouteToAvionics(r);
  } else sync.set(r);
  const tick = (ms = 20) => new Promise((ok) => setTimeout(ok, ms));
  for (let j = 0; j < 100 && h.status !== 'ACTIVE'; j++) await tick(25);
  assert.equal(h.status, 'ACTIVE', h.lastError);
  await h.d6.action(11, 0, 'RNAV17LZ/FONIK');
  await h.d6.action(4);
  const p = h.planner.getFlightPlan(0);
  const idx = Array.from(p.legs()).findIndex((l) => l.name === 'COCAS');
  const rw = Array.from(p.legs()).find((l) => l.leg.fixIcaoStruct.ident === 'RW17L');
  assert(idx > 0 && rw?.calculated);
  console.log(
    'WTLine',
    Array.from(p.legs())
      .map((l) => l.name + '/' + s.LegType[l.leg.type] + '/' + l.leg.verticalAngle)
      .join(' ')
  );
  const cmds = [];
  const setter = sim.SetSimVarValue;
  sim.SetSimVarValue = async (k, u, v) => {
    await setter(k, u, v);
    if (!k.startsWith('K:')) return;
    cmds.push([k, v]);
    if (k === 'K:AP_PANEL_VS_ON') {
      vars['AUTOPILOT ALTITUDE LOCK'] = 0;
      vars['AUTOPILOT VERTICAL HOLD'] = 1;
    }
    if (k === 'K:AP_VS_VAR_SET_ENGLISH') vars['AUTOPILOT VERTICAL HOLD VAR'] = v;
  };
  const to = new s.GeoPoint(rw.calculated.endLat, rw.calculated.endLon);
  const inbound = new s.GeoPoint(faf.lat, faf.lon).bearingTo(to);
  let now = Date.now();
  const place = (nm, alt, agl = alt - 96) => {
    const loc = to.offset(
      inbound + 180,
      s.UnitType.NMILE.convertTo(nm, s.UnitType.GA_RADIAN),
      new s.GeoPoint(0, 0)
    );
    const bearing = (loc.bearingTo(to) * Math.PI) / 180;
    const sample = {
      'PLANE LATITUDE': loc.lat,
      'PLANE LONGITUDE': loc.lon,
      'VELOCITY WORLD X': 150 * Math.sin(bearing),
      'VELOCITY WORLD Z': 150 * Math.cos(bearing),
      'INDICATED ALTITUDE': alt,
      'RADIO HEIGHT': agl,
      'E:SIMULATION TIME': now / 1000,
      'PLANE HEADING DEGREES TRUE': inbound,
      'GROUND VELOCITY': 150,
    };
    Object.assign(values, sample);
    Object.assign(vars, sample);
    h.d6.step(now);
    now += 250;
  };
  Object.assign(vars, {
    'AUTOPILOT MASTER': 1,
    'GPS DRIVES NAV1': 1,
    'AUTOPILOT ALTITUDE LOCK': 1,
    'AUTOPILOT ALTITUDE LOCK VAR': 1800,
    'SIM ON GROUND': 0,
  });
  p.setLateralLeg(idx);
  for (let i = 0; i < 8; i++) {
    place(5.8, 1800);
    await tick(35);
  }
  assert(h.d6Good);
  await h.d6.action(6);
  vars['AUTOPILOT NAV1 LOCK'] = 1;
  for (let i = 0; i < 4; i++) {
    place(5.8, 1800);
    await tick(20);
  }
  const field = (k) => vars['L:RR17_D1_5_' + k];
  const press = () => {
    vars['L:RR17_GP_PRESS'] = (vars['L:RR17_GP_PRESS'] || 0) + 1;
    vars['L:RR17_GP_TIME'] = now / 1000;
  };
  console.log(
    'GP acquired',
    p.activeLateralLeg,
    field('GP_VALID'),
    field('XTK'),
    field('NEXTDIST'),
    vars['GPS HAS GLIDEPATH'],
    vars['GPS VERTICAL ANGLE'],
    vars['GPS VERTICAL ERROR']
  );
  assert(vars['GPS HAS GLIDEPATH']);
  assert.equal(vars['GPS VERTICAL ANGLE'], 3);
  assert(Math.abs(vars['GPS VERTICAL ERROR'] + field('GP_DEV') * 0.3048) < 0.1);
  assert.equal(field('GP_STATE'), 0);
  assert.equal(cmds.length, 0);
  // GPS guidance must be a deliberate request. A stale request, off-source
  // NAV, an approach entered high or a missing runway angle cannot descend.
  vars['L:RR17_GP_TIME'] = now / 1000 - 5;
  vars['L:RR17_GP_PRESS'] = 1;
  place(5.8, 1800);
  assert.equal(field('GP_STATE'), 0);
  for (const key of ['GPS DRIVES NAV1', 'AUTOPILOT NAV1 LOCK', 'AUTOPILOT MASTER']) {
    vars[key] = 0;
    press();
    place(5.8, 1800);
    assert.equal(field('GP_STATE'), 3, key);
    vars[key] = 1;
  }
  press();
  place(5.8, 2500);
  assert.equal(field('GP_STATE'), 3);
  const loaded = h.airports[1].approaches[0];
  loaded.finalLegs[1].verticalAngle = 0;
  press();
  place(5.8, 1800);
  assert.equal(field('GP_VALID'), 0);
  assert.equal(field('GP_STATE'), 3);
  loaded.finalLegs[1].verticalAngle = 357;
  const z = loaded.finalLegs[0];
  const savedAltitude = z.altitude1;
  z.altitude1 = 2600 * 0.3048;
  place(5.8, 1800);
  assert.equal(field('GP_VALID'), 0);
  z.altitude1 = savedAltitude;
  press();
  place(5.8, 1800);
  vars['AUTOPILOT ALTITUDE LOCK VAR'] = 1900;
  place(5.8, 1800);
  assert.equal(field('GP_STATE'), 3, 'selector changed while armed');
  vars['AUTOPILOT ALTITUDE LOCK VAR'] = 1800;
  const originalApproach = loaded.approachType;
  loaded.approachType = 4;
  place(5.8, 1800);
  assert.equal(field('GP_RNAV'), 0);
  assert.equal(field('GP_VALID'), 0);
  loaded.approachType = originalApproach;
  press();
  place(5.8, 1800);
  assert.equal(field('GP_STATE'), 1);
  press();
  place(5.8, 1800);
  assert.equal(field('GP_STATE'), 0);
  assert.equal(cmds.length, 0);
  press();
  place(5.78, 1800);
  assert.equal(field('GP_STATE'), 1);
  assert(!cmds.length);
  let altitude = 1800,
    peak = 0,
    captured = false,
    runwayTracked = false;
  for (let n = 0; n < 300; n++) {
    const nm = 5.77 - (n * 150) / 3600 / 4;
    if (field('GP_STATE') === 4) break;
    const old = field('GP_STATE');
    place(nm, altitude);
    if (old !== field('GP_STATE'))
      console.log(
        'step',
        n,
        old,
        field('GP_STATE'),
        p.activeLateralLeg,
        field('TRACK'),
        field('GP_VALID'),
        field('GP_DEV'),
        field('NEXTDIST'),
        field('XTK'),
        field('SUSP'),
        h.d6.ln.isAwaitingCalculate
      );
    if (field('GP_STATE') === 2) {
      captured = true;
      if (p.activeLateralLeg === idx + 1 && field('SUSP') === 1) runwayTracked = true;
      peak = Math.max(peak, Math.abs(field('GP_DEV')));
    }
    await tick(0);
    altitude += (vars['AUTOPILOT VERTICAL HOLD VAR'] || 0) / 60 / 4;
  }
  console.log(
    'OFFLINE ONLY GP',
    field('GP_STATE'),
    'peak deviation',
    peak,
    'handoff',
    altitude - 96,
    'last',
    cmds.slice(-3)
  );
  assert(captured && peak < 65);
  assert.equal(field('RW_TRACK'), 1, 'CDU must retain the last tracked runway');
  assert(runwayTracked, 'LNavComputer suspends on entry to the last leg, but the runway is still tracked');
  assert.equal(field('GP_STATE'), 4);
  assert(Math.abs(altitude - 96 - 1000) < 12);
  assert.equal(vars['AUTOPILOT VERTICAL HOLD VAR'], 0);
  assert(cmds.every(([k]) => ['K:AP_PANEL_VS_ON', 'K:AP_VS_VAR_SET_ENGLISH'].includes(k)));
};
