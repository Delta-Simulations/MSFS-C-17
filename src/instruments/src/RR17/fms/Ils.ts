import { catIssue } from '../shared/Ils';

// MSFS only. APPR requests a native receiver handoff, never vertical guidance.
const difference = (a: number, b: number) => Math.abs(((a - b + 900) % 360) - 180);
function target(s, x, app) {
  const { plan: p, airport, index: i } = x;
  if (
    !airport?.icaoStruct?.ident ||
    !p.destinationAirportIcao ||
    !s.ICAO.valueEquals(airport.icaoStruct, p.destinationAirportIcao) ||
    i !== p.activeLateralLeg ||
    i < 0 ||
    i >= p.length
  )
    return null;
  const seg = p.getSegment(p.getSegmentIndex(i));
  if (seg?.segmentType !== s.FlightPlanSegmentType.Approach || i < seg.offset) return null;
  // Don't use the SDK's fallback frequency lookup by substring.
  const rw = s.RunwayUtils.matchOneWayRunway(airport, app.runwayNumber, app.runwayDesignator);
  const mhz = rw?.ilsFrequency?.freqMHz;
  const hz = Math.round(mhz * 1e6);
  if (
    !Number.isFinite(mhz) ||
    !(hz >= 108100000 && hz <= 111950000 && hz % 50000 === 0 && Math.floor(hz / 100000) % 2 === 1) ||
    ![rw.course, rw.latitude, rw.longitude].every(Number.isFinite)
  )
    return null;
  const faf = app.finalLegs?.find((l) => l.fixTypeFlags & s.FixTypeFlags.FAF)?.fixIcaoStruct;
  const end = app.finalLegs?.find((l) => l.fixTypeFlags & s.FixTypeFlags.MAP)?.fixIcaoStruct;
  if (
    !faf?.ident ||
    end?.type !== 'R' ||
    end.airport !== airport.icaoStruct.ident ||
    end.ident !== 'RW' + rw.designation
  )
    return null;
  // Only a continuous final to the actual selected runway. Require the
  // pilot to retry if a leg sequences while an action is pending.
  let found = false;
  for (let j = i; j < seg.offset + seg.legs.length; j++) {
    const def = p.getLeg(j),
      l = def.leg;
    if (
      def.flags & s.LegDefinitionFlags.MissedApproach ||
      ![s.LegType.TF, s.LegType.CF, s.LegType.DF, s.LegType.IF].includes(l.type) ||
      !l.fixIcaoStruct?.ident ||
      !Number.isFinite(def.calculated?.distanceWithTransitions)
    )
      return null;
    if (s.ICAO.valueEquals(l.fixIcaoStruct, faf)) found = true;
    if (l.fixIcaoStruct.type === 'R') {
      if (!found || !s.ICAO.valueEquals(l.fixIcaoStruct, end)) return null;
      const pos = new s.GeoPoint(x.lat, x.lon);
      return {
        hz,
        course: rw.course,
        bearing: pos.bearingTo(rw.latitude, rw.longitude),
        ident: rw.ilsFrequency.icaoStruct?.ident,
      };
    }
  }
  return null;
}

type Request = {
  stage: 'tune' | 'signal' | 'obs' | 'source' | 'apr';
  serial: number;
  leg: number;
  cat: boolean;
  hz: number;
  time: number;
  last: number;
  issued: number;
  course?: number;
  radios: { n: number; freq: number; obs: number }[];
  failed: boolean;
};

export function createIls(s, read, write, send) {
  const key = (k) => finite('L:RR17_ILS_' + k, 'number');
  const yes = (k) => Number(read(k, 'Bool')) === 1;
  const finite = (k, u) => {
    const v = read(k, u);
    return Number.isFinite(v) ? v : NaN;
  };
  const gps = () => {
    const v = read('GPS DRIVES NAV1', 'Bool');
    return typeof v === 'boolean' ? +v : v;
  };
  const armed = () =>
    yes('AUTOPILOT APPROACH ARM') ||
    yes('AUTOPILOT APPROACH HOLD') ||
    yes('AUTOPILOT GLIDESLOPE ARM') ||
    yes('AUTOPILOT GLIDESLOPE ACTIVE');
  const freq = (n) => Math.round(finite('NAV ACTIVE FREQUENCY:' + n, 'Hz'));
  const obs = (n) => finite('NAV OBS:' + n, 'degrees');
  let seen = key('PRESS'),
    shown = -1,
    plan = -1,
    until = 0;
  let pending: Request | null = null;
  function show(status: number) {
    if (shown !== status) write('ILS_STATUS', (shown = status));
  }
  function route(value: number) {
    if (plan !== value) write('ILS_PLAN', (plan = value));
  }
  function reset() {
    pending = null;
    seen = key('PRESS');
    route(0);
    show(0);
  }
  // All commands are sent inline, once per stage. Delayed promises never
  // issue a follow-up event, even after a cancellation or a new press.
  function event(q: Request, name: string, value: number) {
    const result = send(name, value);
    if (result?.catch)
      result.catch(() => {
        q.failed = true;
      });
  }
  function step(x) {
    const now = x.now;
    const stop = (status: number) => {
      pending = null;
      until = now + 5000;
      show(status);
    };
    const app = x.airport?.approaches?.[x.plan.procedureDetails?.approachIndex];
    route(+(app?.approachType === 4));
    const press = key('PRESS'),
      delta = (press - seen + 65536) % 65536;
    seen = press;
    if (!plan) {
      if (pending || shown !== 0) stop(0);
      return;
    }
    if (!pending && delta === 0) {
      if ((shown === 7 && (!armed() || gps())) || now >= until) show(0);
      return;
    }
    const sim = finite('E:SIMULATION TIME', 'seconds');
    const cat = yes('L:RR17_CAT_II');
    if (!Number.isInteger(delta) || ![0, 1].includes(gps())) return stop(8);
    if (delta) {
      const age = sim - key('TIME');
      if (
        pending ||
        delta !== 1 ||
        !(age >= 0 && age < 1.5) ||
        !x.serial ||
        key('SERIALHI') * 1e6 + key('SERIAL') !== x.serial ||
        key('CAT') !== +cat ||
        key('LEG') !== x.index + 1
      )
        return stop(8);
    }
    if (
      pending &&
      (pending.failed ||
        cat !== pending.cat ||
        x.serial !== pending.serial ||
        x.index !== pending.leg ||
        !(sim >= pending.time && sim - pending.time <= 10) ||
        !(now >= pending.last && now - pending.last <= 1200))
    )
      return stop(8);
    if (
      x.changing ||
      !x.owns ||
      !x.good ||
      x.suspended ||
      ![x.lat, x.lon, x.track, x.agl, x.gs, x.xtk, now].every(Number.isFinite)
    )
      return stop(2);
    if (
      !yes('AUTOPILOT MASTER') ||
      yes('AUTOPILOT HEADING LOCK') ||
      yes('AUTOPILOT BACKCOURSE HOLD') ||
      yes('SIM ON GROUND') ||
      x.agl <= 0 ||
      x.gs < 40 ||
      read('AUTOPILOT NAV SELECTED', 'number') !== 1 ||
      (pending?.stage !== 'apr' && armed())
    )
      return stop(3);
    if (pending?.stage === 'apr') {
      if (gps()) return stop(8);
      if (armed()) return stop(7);
    } else if (pending?.stage !== 'source' && !gps()) return stop(8);
    if (!yes('AUTOPILOT NAV1 LOCK')) return stop(3);
    const path = target(s, x, app);
    if (!path || !Number.isFinite(path.bearing) || (pending && path.hz !== pending.hz)) return stop(2);
    const { hz, course, bearing } = path;
    if (!(difference(x.track, course) <= 30 && difference(course, bearing) <= 20 && Math.abs(x.xtk) <= 1))
      return stop(9);
    if (!pending) {
      const radios = (cat ? [1, 2] : [1]).map((n) => ({ n, freq: freq(n), obs: obs(n) }));
      if (radios.some((r) => !(r.freq >= 108000000 && r.freq <= 117950000 && r.obs >= 0 && r.obs <= 360)))
        return stop(4);
      pending = {
        stage: 'tune',
        serial: x.serial,
        leg: x.index,
        cat,
        hz,
        time: sim,
        last: now,
        issued: now,
        radios,
        failed: false,
      };
      show(1);
      for (const r of radios) if (r.freq !== hz) event(pending, 'NAV' + r.n + '_RADIO_SET_HZ', hz);
      return;
    }
    const q = pending;
    q.last = now;
    if (now - q.issued > 2500) return stop(q.stage === 'source' || q.stage === 'apr' ? 6 : 4);
    const advance = (stage: Request['stage']) => {
      q.stage = stage;
      q.issued = now;
    };
    let waiting = false;
    for (const r of q.radios) {
      const f = freq(r.n),
        o = obs(r.n);
      if (!Number.isFinite(f) || !Number.isFinite(o)) return stop(4);
      if (f !== hz) {
        if (q.stage !== 'tune' || f !== r.freq) return stop(8);
        waiting = true;
      } else r.freq = f;
      if (q.course === undefined || difference(o, q.course) > 0.51) {
        if (o !== r.obs || (q.course !== undefined && q.stage !== 'obs')) return stop(8);
        if (q.course !== undefined) waiting = true;
      } else r.obs = o;
    }
    if (waiting) return;
    if (q.stage === 'tune') advance('signal');
    const mag = finite('MAGVAR', 'degrees');
    let received: number | undefined;
    for (const { n } of q.radios) {
      // C2SDK's NavProcessor receives NAV LOCALIZER as a raw radian angle.
      const raw = finite('NAV LOCALIZER:' + n, 'number');
      const degrees = (raw * 180) / Math.PI;
      if (
        (path.ident &&
          String(read('NAV IDENT:' + n, 'string') || '')
            .trim()
            .toUpperCase() !== path.ident) ||
        !yes('NAV HAS NAV:' + n) ||
        !yes('NAV HAS LOCALIZER:' + n) ||
        !yes('NAV HAS GLIDE SLOPE:' + n) ||
        !(
          finite('NAV SIGNAL:' + n, 'number') > 0 &&
          Math.abs(raw) <= 2 * Math.PI &&
          difference(degrees + mag, course) <= 5 &&
          Math.abs(finite('NAV CDI:' + n, 'number')) < 127
        )
      ) {
        if (q.stage === 'signal') return;
        return stop(4);
      }
      const error = finite('NAV GLIDE SLOPE ERROR:' + n, 'degrees');
      if (!(error >= -1.5 && error <= 0.05)) return stop(9);
      const obsTarget = Math.round(degrees + 360) % 360;
      if (
        (received !== undefined && received !== obsTarget) ||
        (q.course !== undefined && q.course !== obsTarget)
      )
        return stop(4);
      received = obsTarget;
    }
    if (q.stage === 'signal') {
      if (received === undefined) return stop(4);
      q.course = received;
      advance('obs');
      for (const r of q.radios)
        if (difference(r.obs, received) > 0.51) event(q, 'VOR' + r.n + '_SET', received);
      return;
    }
    if (cat && catIssue(read)) return stop(5);
    if (q.stage === 'obs') {
      advance('source');
      event(q, 'TOGGLE_GPS_DRIVES_NAV1', 0);
    } else if (q.stage === 'source' && !gps()) {
      advance('apr');
      event(q, 'AP_APR_HOLD_ON', 0);
    }
  }
  reset();
  return {
    reset,
    update(x) {
      try {
        step(x);
      } catch {
        pending = null;
        until = x.now + 5000;
        show(2);
      }
    },
  };
}
