import { approachDescent } from './Descent';
interface VerticalSample {
  path?: { runway: boolean; xtk: number; agl: number };
  now: number;
  serial: number;
  leg: number;
  target: number;
  alt: number;
  dist: number;
  vs: number;
  gs: number;
  owns: boolean;
  good: boolean;
  suspended: boolean;
}
interface ArmedConstraint {
  floor?: number;
  target: number;
  serial: number;
  leg: number;
  direction: number;
  start: number;
  sent: number;
  rate: number | null;
}
// Simulator-only vertical speed coupling to the next exact altitude constraint.
// The pilot owns AP master, lateral mode and the altitude selector.
export function d6Vertical(read, write, send) {
  let armed: ArmedConstraint | null = null,
    latest: VerticalSample | null = null,
    reason = 0,
    capture = 0;
  const yes = (k) => !!read(k, 'Bool'),
    ap = (k) => yes('AUTOPILOT ' + k);
  const selected = () => read('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
  const setpoint = () => read('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
  function status(n) {
    reason = n;
    write('VSTATE', n);
  }
  // Removing the coupling alone leaves MSFS flying the last VS setpoint.
  // Drop only a rate that still belongs to us. GP and ALT capture take over
  // directly, so a zero-rate command must not race those transfers.
  function stop(n, transfer = false) {
    const previous = armed;
    armed = null;
    status(n || 0);
    if (
      transfer ||
      !previous ||
      previous.rate === null ||
      previous.rate === 0 ||
      !ap('MASTER') ||
      yes('SIM ON GROUND') ||
      !ap('VERTICAL HOLD') ||
      ap('ALTITUDE LOCK') ||
      ap('APPROACH HOLD') ||
      ap('GLIDESLOPE ARM') ||
      ap('GLIDESLOPE ACTIVE') ||
      ap('FLIGHT LEVEL CHANGE')
    )
      return;
    const feedback = setpoint();
    if (!Number.isFinite(feedback) || Math.abs(feedback - previous.rate) > 60) return;
    const failed = () => {
      if (!armed && reason === n) status(5);
    };
    try {
      Promise.resolve(send('AP_VS_VAR_SET_ENGLISH', 0)).catch(failed);
    } catch (_) {
      failed();
    }
  }
  function descent(x: VerticalSample) {
    return approachDescent({
      altitude: x.alt,
      agl: x.path!.agl,
      xtk: x.path!.xtk,
      speed: x.gs,
      distance: x.dist,
      selected: selected(),
      target: x.target,
      runway: x.path!.runway,
      ap: ap('MASTER'),
      nav: ap('NAV1 LOCK') && yes('GPS DRIVES NAV1'),
    });
  }
  function check(x) {
    if (!x || !x.good || !x.owns || x.suspended || !yes('GPS DRIVES NAV1') || !ap('NAV1 LOCK'))
      return 'CHECK GPS NAV';
    if (yes('SIM ON GROUND') || !ap('MASTER') || !Number.isFinite(x.gs) || x.gs < 60)
      return 'CHECK AP AIRBORNE';
    if (ap('APPROACH HOLD') || ap('GLIDESLOPE ARM') || ap('GLIDESLOPE ACTIVE') || ap('FLIGHT LEVEL CHANGE'))
      return 'CHECK AP MODE';
    if (x.path) {
      if (!Number.isFinite(selected()) || selected() >= x.alt - 50) return 'SET LOWER ALT';
      if (descent(x).status !== 'TRACK') return 'CHECK GUIDANCE';
      return '';
    }
    if (!x.target || ![x.alt, x.vs, x.dist, x.target].every(Number.isFinite)) return 'NO AT CONSTRAINT';
    if (!Number.isFinite(selected()) || Math.abs(selected() - x.target) > 50) return 'SET ALT SEL';
    return '';
  }
  function command(k, v) {
    const token = armed;
    try {
      Promise.resolve(send(k, v)).catch(() => {
        if (token && token === armed) stop(5);
      });
    } catch (e) {
      stop(5);
      throw e;
    }
  }
  function arm(now) {
    const x = latest,
      err = check(x);
    if (!x || err) throw Error(err);
    if (armed) throw Error('ALREADY ACTIVE');
    if (
      now - x.now > 1200 ||
      now < x.now ||
      x.dist < 0.5 ||
      (!x.path && (Math.abs(x.alt - x.target) < 100 || !x.vs))
    )
      throw Error('CHECK PATH');
    if (x.path && x.alt < x.target - 50) throw Error('BELOW PATH');
    if (Math.abs(x.vs) > 3000) throw Error('PATH TOO STEEP');
    armed = {
      floor: x.path ? selected() : undefined,
      target: x.target,
      serial: x.serial,
      leg: x.leg,
      direction: Math.sign(x.target - x.alt),
      start: now,
      sent: 0,
      rate: null,
    };
    status(1);
    if (!ap('VERTICAL HOLD')) command('AP_PANEL_VS_ON', 1);
  }
  function tick(x: VerticalSample) {
    latest = x;
    if (!armed) {
      if (reason === 6) {
        if (ap('ALTITUDE LOCK') && !ap('VERTICAL HOLD')) status(3);
        else if (x.now - capture > 2200) status(5);
      } else if (reason === 3 && !ap('ALTITUDE LOCK')) status(0);
      return;
    }
    const a = armed,
      t = x.now;
    if (
      t < a.start ||
      !ap('MASTER') ||
      yes('SIM ON GROUND') ||
      ap('APPROACH HOLD') ||
      ap('GLIDESLOPE ACTIVE') ||
      ap('GLIDESLOPE ARM')
    )
      return stop(4);
    if (a.floor !== undefined) {
      if (
        a.serial !== x.serial ||
        !Number.isFinite(selected()) ||
        Math.abs(a.floor - selected()) > 1 ||
        ap('FLIGHT LEVEL CHANGE') ||
        !ap('NAV1 LOCK') ||
        !yes('GPS DRIVES NAV1')
      )
        return stop(4);
      if (!ap('VERTICAL HOLD')) {
        if (ap('ALTITUDE LOCK') && Math.abs(x.alt - a.floor) < 100) return stop(3);
        if (a.rate !== null || t - a.start > 2200) stop(5);
        return;
      }
      if (
        a.rate !== null &&
        t - a.sent > 900 &&
        (!Number.isFinite(setpoint()) || Math.abs(setpoint() - a.rate) > 60)
      )
        return stop(4);
      const cue = x.path && x.good && x.owns && !x.suspended ? descent(x) : undefined;
      if (!cue || cue.status !== 'TRACK') {
        if (cue && cue.status === 'PILOT') return stop(4);
        return stop(cue && cue.status === 'HANDOFF' ? 7 : 8);
      }
      if (a.rate === null || (t - a.sent >= 1000 && cue.rate !== a.rate)) {
        command('AP_VS_VAR_SET_ENGLISH', cue.rate);
        a.rate = cue.rate;
        a.sent = t;
      }
      if (reason === 1 && t - a.sent >= 250 && Math.abs(setpoint() - cue.rate) <= 60) status(2);
      return;
    }
    const remaining = (a.target - x.alt) * a.direction;
    if (ap('ALTITUDE LOCK') && !ap('VERTICAL HOLD') && Math.abs(remaining) < 100) return stop(3);
    if (check(x) || a.serial !== x.serial || x.target !== a.target || x.leg !== a.leg) return stop(4);
    if (!ap('VERTICAL HOLD')) {
      if (a.rate !== null || t - a.start > 2200) stop(5);
      return;
    }
    if (
      a.rate !== null &&
      t - a.sent > 900 &&
      (!Number.isFinite(setpoint()) || Math.abs(setpoint() - a.rate) > 60)
    )
      return stop(4);
    if (remaining <= 35) {
      capture = t;
      command('AP_ALT_HOLD_ON', 1);
      stop(6, true);
      return;
    }
    if (x.dist <= 0.2 || Math.abs(x.vs) > 3300 || Math.sign(x.vs) !== a.direction) return stop(4);
    const rate = a.direction * Math.min(3000, Math.max(100, Math.round(Math.abs(x.vs) / 100) * 100));
    if (a.rate === null || (t - a.sent >= 1000 && rate !== a.rate)) {
      command('AP_VS_VAR_SET_ENGLISH', rate);
      a.rate = rate;
      a.sent = t;
    }
    if (reason === 1 && t - a.sent >= 250 && Math.abs(setpoint() - rate) <= 60) status(2);
  }
  return { arm, tick, stop, active: () => !!armed };
}
