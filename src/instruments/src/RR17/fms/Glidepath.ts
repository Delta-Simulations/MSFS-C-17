// Simulator-only RNAV vertical guidance. The simulator's AP still owns the
// aircraft. Arming never changes NAV, the altitude selector, or AP master.
type Sample = {
  plan: any;
  airport: any;
  index: number;
  serial: number;
  now: number;
  lat: number;
  lon: number;
  alt: number;
  agl: number;
  gs: number;
  track: number;
  remaining: number;
  xtk: number;
  good: boolean;
  suspended: boolean;
  owns: boolean;
  changing: boolean;
};
interface Path {
  angle: number;
  meters: number;
  deviation: number;
  scale: number;
  vs: number;
  aligned: boolean;
  final: boolean;
  faf: number;
  crossing: number;
}
const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

// WTLine can replace the runway leg with a generated TF with verticalAngle=0.
// Read the actual angle and threshold crossing altitude from that same runway
// in the selected facility. Never assume a standard angle on an unknown path.
export function finalPath(s, x: Sample, app): Path | null {
  const { plan: p, index: i } = x;
  if (
    !x.owns ||
    !x.good ||
    !app ||
    app.approachType !== 10 ||
    ![x.alt, x.agl, x.gs, x.lat, x.lon, x.track, x.xtk, x.remaining].every(Number.isFinite) ||
    x.remaining < 0 ||
    Math.abs(x.xtk) > 1 ||
    x.gs < 40 ||
    Math.abs(x.lat) > 90 ||
    Math.abs(x.lon) > 180
  )
    return null;
  const seg = p.getSegment(p.getSegmentIndex(i));
  if (!seg || seg.segmentType !== s.FlightPlanSegmentType.Approach) return null;
  const legs = app.finalLegs || [];
  const faf = legs.find((l) => l.fixTypeFlags & s.FixTypeFlags.FAF);
  const end = legs.find((l) => l.fixIcaoStruct?.type === 'R' && l.fixTypeFlags & s.FixTypeFlags.MAP);
  if (
    !faf?.fixIcaoStruct?.ident ||
    !end?.fixIcaoStruct?.ident ||
    ![s.AltitudeRestrictionType.At, s.AltitudeRestrictionType.AtOrAbove].includes(end.altDesc) ||
    !Number.isFinite(end.altitude1) ||
    !Number.isFinite(end.verticalAngle)
  )
    return null;
  const angle = 360 - end.verticalAngle;
  if (angle < 1 || angle > 6) return null;
  let f = -1,
    r = -1;
  for (let j = seg.offset; j < seg.offset + seg.legs.length; j++) {
    const l = p.getLeg(j);
    if (l.flags & s.LegDefinitionFlags.MissedApproach) break;
    if (s.ICAO.valueEquals(l.leg.fixIcaoStruct, faf.fixIcaoStruct)) f = j;
    if (l.leg.fixIcaoStruct?.type === 'R' && l.leg.fixIcaoStruct.ident === end.fixIcaoStruct.ident) {
      r = j;
      break;
    }
  }
  if (f < 0 || r <= f || i > r || i < seg.offset) return null;
  // LNavComputer suspends sequencing on entry to the last leg. A
  // final runway remains trackable all the way to its MAP. No other
  // suspension (hold, vector, discontinuity) is eligible.
  if (x.suspended && !(i === r && r === p.length - 1)) return null;
  const runway = p.getLeg(r),
    c = runway.calculated;
  if (
    !c ||
    ![c.endLat, c.endLon].every(Number.isFinite) ||
    (end.fixIcaoStruct.airport && end.fixIcaoStruct.airport !== x.airport.icaoStruct?.ident)
  )
    return null;
  let meters = x.remaining * 1852,
    afterFaf = 0;
  for (let j = Math.min(i, f); j <= r; j++) {
    const l = p.getLeg(j),
      d = l.calculated?.distanceWithTransitions;
    if (
      !Number.isFinite(d) ||
      d < 0 ||
      l.flags & s.LegDefinitionFlags.MissedApproach ||
      ![s.LegType.TF, s.LegType.IF, s.LegType.DF, s.LegType.CF, s.LegType.RF, s.LegType.AF].includes(
        l.leg.type
      )
    )
      return null;
    if (j > i) meters += d;
    if (j > f) afterFaf += d;
  }
  if (!(meters > 0 && meters <= 30 * 1852 && afterFaf > 0)) return null;
  const altitude = (d: number) => (end.altitude1 + s.VNavUtils.altitudeForDistance(angle, d)) / 0.3048;
  const deviation = altitude(meters) - x.alt;
  const scale = Math.max(49, Math.min(492, s.VNavUtils.altitudeForDistance(0.7, meters) / 0.3048));
  const vs = s.VNavUtils.getVerticalSpeedFromFpa(-angle, x.gs);
  const pos = new s.GeoPoint(x.lat, x.lon);
  const bearing = pos.bearingTo(c.endLat, c.endLon);
  const straight = s.UnitType.GA_RADIAN.convertTo(pos.distance(c.endLat, c.endLon), s.UnitType.METER);
  const final = i >= f;
  const aligned =
    final &&
    Math.abs(x.xtk) < 0.25 &&
    angleDiff(x.track, bearing) < 15 &&
    Math.abs(straight - meters) < 0.4 * 1852;
  const crossing = altitude(afterFaf);
  // Use the stricter of the procedure and any edited crossing. Allow
  // rounding of published runway coordinates to within a few feet.
  const v = s.AltitudeRestrictionType;
  const constraints = [faf, p.getLeg(f).verticalData];
  for (const z of constraints) {
    if (!z || z.altDesc === v.Unused) continue;
    const a = z.altitude1 / 0.3048;
    if (!Number.isFinite(a)) return null;
    if (z.altDesc === v.At && Math.abs(crossing - a) > 15) return null;
    if (z.altDesc === v.AtOrAbove && crossing < a - 15) return null;
    if (z.altDesc === v.AtOrBelow && crossing > a + 15) return null;
    if (z.altDesc === v.Between) {
      const b = z.altitude2 / 0.3048;
      if (!Number.isFinite(b) || crossing < Math.min(a, b) - 15 || crossing > Math.max(a, b) + 15)
        return null;
    }
  }
  if (![crossing, deviation, vs, scale].every(Number.isFinite)) return null;
  return { angle, meters, deviation, scale, vs, aligned, final, faf: f, crossing };
}

export function createGlidepath(s, read, write, pub, send, vertical) {
  const press = () => read('L:RR17_GP_PRESS', 'number');
  let sampleTime = 0;
  let path: Path | null = null,
    hadPath = false,
    routed = false;
  let seen = press(),
    state = 0,
    serial = 0,
    engaging = false,
    requestedAt = 0,
    lastSent = 0,
    rate: number | null = null,
    lastUpdate = -Infinity,
    alertUntil = 0,
    epoch = 0,
    selected = 0;
  const yes = (k: string) => !!read(k, 'Bool');
  const ap = (k: string) => yes('AUTOPILOT ' + k);
  const setpoint = () => read('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
  const active = () => state === 1 || state === 2;
  const status = (n: number) => {
    state = n;
    write('GP_STATE', n);
  };
  function publish(g: Path | null, rnav: boolean, now: number) {
    // GPS synchronizer contract: deviation and scale in feet, distance in
    // feet, angle in degrees, required vertical speed in ft/min.
    pub('gp_fpa', g?.angle || 0);
    pub('gp_distance', g ? g.meters / 0.3048 : 0);
    pub('gp_vertical_deviation', g?.deviation || 0);
    pub('gp_gsi_scaling', g?.scale || 0);
    pub('gp_required_vs', g?.vs || 0);
    pub('gp_available', !!g);
    write('GP_RNAV', +rnav);
    write('GP_VALID', +!!g);
    write('GP_DEV', g?.deviation || 0);
    write('GP_SCALE', g?.scale || 0);
    lastUpdate = now;
    hadPath = !!g;
    routed = rnav;
  }
  function command(k: string, v: number) {
    const key = epoch;
    const fail = () => {
      if (epoch === key && active()) stop(3, false);
    };
    try {
      Promise.resolve(send(k, v)).catch(fail);
    } catch (_) {
      fail();
    }
  }
  function stop(n: number, level: boolean) {
    // Remove our last rate only while it is still ours. Never override a
    // pilot disconnect, different setpoint, AP mode change or a native ILS.
    const ours =
      level &&
      rate !== null &&
      ap('MASTER') &&
      ap('VERTICAL HOLD') &&
      !ap('ALTITUDE LOCK') &&
      !yes('SIM ON GROUND') &&
      !ap('GLIDESLOPE ARM') &&
      !ap('GLIDESLOPE ACTIVE') &&
      !ap('APPROACH HOLD') &&
      !ap('FLIGHT LEVEL CHANGE') &&
      Math.abs(setpoint() - rate) <= 60;
    ++epoch;
    engaging = false;
    rate = null;
    alertUntil = sampleTime + 6000;
    status(n);
    if (ours) {
      const id = epoch;
      const failed = () => {
        if (epoch === id) status(3);
      };
      try {
        Promise.resolve(send('AP_VS_VAR_SET_ENGLISH', 0)).catch(failed);
      } catch (_) {
        failed();
      }
    }
  }
  function reset() {
    if (active()) stop(3, true);
    else status(0);
    path = null;
    seen = press();
    publish(null, false, -Infinity);
  }
  function update(x: Sample) {
    const { plan: p, index: i, now } = x;
    sampleTime = now;
    const app = x.airport?.approaches?.[p.procedureDetails.approachIndex];
    const rnav = app?.approachType === 10;
    const g = (path = finalPath(s, x, app));
    if (
      !!g !== hadPath ||
      routed !== rnav ||
      now < lastUpdate ||
      (g && now - lastUpdate >= 100) ||
      press() !== seen
    )
      publish(g, rnav, now);
    const token = press();
    const locked =
      ap('MASTER') &&
      ap('NAV1 LOCK') &&
      yes('GPS DRIVES NAV1') &&
      !yes('SIM ON GROUND') &&
      !ap('HEADING LOCK') &&
      !ap('APPROACH HOLD') &&
      !ap('GLIDESLOPE ARM') &&
      !ap('GLIDESLOPE ACTIVE') &&
      !ap('FLIGHT LEVEL CHANGE');
    const selection = read('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
    if (!active() && state === 3 && now > alertUntil) status(0);
    if (state === 4 && (!rnav || x.serial !== serial || x.agl > 1300)) status(0);
    if (token !== seen) {
      seen = token;
      const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_GP_TIME', 'number');
      if (!(age >= -0.1 && age < 1.5)) return;
      if (active()) {
        stop(0, true);
        return;
      }
      if (
        !g ||
        !locked ||
        x.changing ||
        !Number.isFinite(selection) ||
        x.agl <= 1000 ||
        x.gs < 60 ||
        x.gs > 300 ||
        (g.final && g.deviation < -100)
      ) {
        stop(3, false);
        return;
      }
      ++epoch;
      serial = x.serial;
      selected = selection;
      status(1);
    }
    if (!active()) return;
    if (
      !locked ||
      x.changing ||
      x.serial !== serial ||
      !Number.isFinite(selection) ||
      Math.abs(selected - selection) > 1 ||
      !g ||
      x.gs < 60 ||
      x.gs > 300
    ) {
      stop(3, true);
      return;
    }
    if (x.agl <= 1000) {
      stop(4, true);
      return;
    }
    if (!engaging && state === 1) {
      if (!g.final) return;
      if (g.deviation < -100 || g.meters < 0.5 * 1852) {
        stop(3, false);
        return;
      }
      // Capture from below, in the guarded +45/-15 ft capture band.
      if (!g.aligned || g.deviation > 45 || g.deviation < -15) return;
      if (!ap('VERTICAL HOLD') && !ap('ALTITUDE LOCK')) return;
      vertical.stop(0, true);
      engaging = true;
      requestedAt = now;
      if (!ap('VERTICAL HOLD')) {
        command('AP_PANEL_VS_ON', 1);
        return;
      }
    }
    if (!g.aligned || Math.abs(g.deviation) > 200) {
      stop(3, true);
      return;
    }
    if (!ap('VERTICAL HOLD')) {
      if (state === 2 || now - requestedAt > 2200) stop(3, false);
      return;
    }
    const feedback = setpoint();
    if (rate === null && !Number.isFinite(feedback)) {
      stop(3, false);
      return;
    }
    if (rate !== null && (!Number.isFinite(feedback) || Math.abs(feedback - rate) > 60)) {
      if (now - lastSent > 900) stop(3, false);
      return;
    }
    if (engaging && rate !== null && now - lastSent >= 200) {
      engaging = false;
      status(2);
    }
    // Native MSFS VS is the servo. Follow the published slope plus a bounded
    // correction for actual displacement. No scripted pilot inputs or teleport.
    const desired =
      Math.round(
        Math.max(-1800, Math.min(-100, g.vs + Math.max(-400, Math.min(400, 4 * g.deviation)))) / 100
      ) * 100;
    if (rate === null || (now - lastSent >= 800 && rate !== desired)) {
      rate = desired;
      lastSent = now;
      command('AP_VS_VAR_SET_ENGLISH', desired);
    }
  }
  status(0);
  write('GP_RNAV', 0);
  write('GP_VALID', 0);
  return {
    update,
    reset,
    active,
    runwayTracked: () => !!path && path.final && path.aligned,
    fafTarget: (leg: number) => (path && path.faf === leg ? Math.floor(path.crossing) : null),
    tracking: () => state === 2 || engaging,
    state: () => state,
  };
}
