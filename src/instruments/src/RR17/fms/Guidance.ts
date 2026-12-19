import { createIls } from './Ils';
import { vnavRefusal } from '../shared/VnavPanel';
import { createGlidepath } from './Glidepath';
import { arrivalRate } from './Arrival';
import { rrBus } from '../shared/SimulatorBus';
import { rnavConstraint } from './Descent';
import { d6Vertical } from './Vertical';
import { rrGroundMotion } from './Motion';
import { write, geometry, publish } from './Path';
export function d6Start(h, s, repo) {
  const { bus, planner, fac, fms } = h,
    read = (n, u?) => SimVar.GetSimVarValue(n, u || 'number');
  // Keep the SDK synchronizer isolated when the pilot releases GPS output.
  const output = rrBus(s),
    out = output.getSubscriber();
  const plans = Object.create(planner);
  plans.onEvent = (k) => out.on(k);
  const pub = (k, v) => {
      bus.pub(k, v, false, true);
      if (owns) output.pub(k, v, false, true);
    },
    d: {
      dtk: number;
      xtk: number;
      is_tracking: boolean;
      is_suspended: boolean;
      leg_distance_remaining: number;
      course_to_steer: number;
    } = Object.create(null),
    mag = (a) => (a + 720) % 360;
  const sub = bus.getSubscriber(),
    subs: { destroy(): void }[] = [];
  for (const k of ['dtk', 'xtk', 'is_tracking', 'is_suspended', 'leg_distance_remaining', 'course_to_steer'])
    subs.push(sub.on('lnav_' + k).handle((v) => (d[k] = v)));
  const ln = new s.LNavComputer(0, bus, planner, undefined, {});
  let gps: any = null,
    owns = false,
    lock = false,
    last = 0,
    wp = '',
    revision = -1,
    lastTracked = -Infinity;
  const vertical = d6Vertical(read, write, (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v));
  const ils = createIls(s, read, write, (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v));
  const gp = createGlidepath(
    s,
    read,
    write,
    pub,
    (k, v) => SimVar.SetSimVarValue('K:' + k, 'number', v),
    vertical
  );
  write('VSTATE', 0);
  write('GUIDE', 0);
  const active = () => planner.getFlightPlan(0);
  const press = () => read('L:RR17_LNAV_PRESS');
  const wanted = () => read('L:RR17_LNAV_WANT') === 1;
  const clearRequest = () => SimVar.SetSimVarValue('L:RR17_LNAV_WANT', 'number', 0);
  const verticalPress = () => read('L:RR17_VNAV_PRESS');
  let seenVertical = verticalPress();
  let seen = press(),
    noticeUntil = 0;
  clearRequest();
  write('LNAV', 0);
  write('VNOTICE', 0);
  function release() {
    ils.reset();
    gp.reset();
    vertical.stop(0);
    if (owns) SimVar.SetSimVarValue('GPS OVERRIDDEN', 'Bool', false);
    owns = false;
    write('GUIDE', 0);
  }
  function step(now) {
    if (!h.published || !h.alive) return;
    if (noticeUntil && now >= noticeUntil) {
      noticeUntil = 0;
      write('LNAV', 0);
    }
    const p = active(),
      lat = read('PLANE LATITUDE', 'degrees'),
      lon = read('PLANE LONGITUDE', 'degrees');
    const hdg = read('PLANE HEADING DEGREES TRUE', 'degrees'),
      v = read('MAGVAR', 'degrees'),
      alt = read('INDICATED ALTITUDE', 'feet');
    const motion = rrGroundMotion(read('VELOCITY WORLD X', 'knots'), read('VELOCITY WORLD Z', 'knots'), hdg);
    if (!motion || ![lat, lon, hdg, v, alt].every(Number.isFinite)) return release();
    const gs = motion.gs;
    pub('gps-position', { lat, long: lon, alt: alt * 0.3048 });
    pub('magvar', v);
    pub('ground_speed', gs);
    pub('hdg_deg_true', hdg);
    pub('track_deg_true', motion.track);
    pub('zulu_time', read('E:ZULU TIME', 'seconds'));
    if (!h.editingPlan) ln.update();
    const i = p.activeLateralLeg,
      l = p.tryGetLeg(i),
      c = l && l.calculated;
    const good = !!(
      d.is_tracking &&
      c &&
      [d.dtk, d.xtk, d.leg_distance_remaining, c.endLat, c.endLon].every(Number.isFinite)
    );
    // The SDK advances activeLateralLeg before publishing the new leg's
    // distance. Never pair the new runway with the last yards to the FAF.
    // Keep the last coherent outputs only for a short recalculation.
    if (!ln.isAwaitingCalculate && good) lastTracked = now;
    if (
      ln.isAwaitingCalculate &&
      good &&
      now >= lastTracked &&
      now - lastTracked <= 500 &&
      !h.editingPlan &&
      !h.loading &&
      !repo.planInMod.get() &&
      (!gp.active() ||
        (read('AUTOPILOT MASTER', 'Bool') &&
          read('AUTOPILOT NAV1 LOCK', 'Bool') &&
          read('GPS DRIVES NAV1', 'Bool') &&
          read('RADIO HEIGHT', 'feet') > 1000))
    )
      return;
    const dis = good ? Math.max(0, d.leg_distance_remaining) : 0;
    let total = dis,
      target = 0,
      leg = -1,
      vs = 0,
      dist = 0,
      spd = 0;
    for (let j = i; good && j < p.length; j++) {
      const a = p.getLeg(j),
        z = a.verticalData;
      if (
        [
          s.LegType.Discontinuity,
          s.LegType.ThruDiscontinuity,
          s.LegType.HM,
          s.LegType.VM,
          s.LegType.FM,
        ].includes(a.leg.type)
      )
        break;
      if (j > i) total += ((a.calculated && a.calculated.distanceWithTransitions) || 0) / 1852;
      if (!spd && z.speedDesc && z.speedUnit === s.SpeedUnit.IAS) spd = z.speed;
      if (!target && z.altDesc === s.AltitudeRestrictionType.At && z.altitude1 > 0) {
        leg = j;
        target = Math.round(z.altitude1 / 0.3048);
        dist = total;
        if (total > 0.2 && gs > 30) vs = arrivalRate(p, i, j, dis, alt, gs, target, s);
      }
    }
    const path = good && rnavConstraint(p, i, h.airports, s);
    if (path) {
      leg = path.leg;
      target = path.target;
      dist = dis + path.extra;
      vs = dist > 0.2 ? Math.round(((target - alt) * gs) / dist / 60) : 0;
    }
    if (good) {
      pub('lnavdata_dtk_mag', mag(d.dtk - v));
      pub('lnavdata_xtk', d.xtk);
      pub('lnavdata_waypoint_distance', dis);
      pub('lnavdata_waypoint_bearing_mag', mag(new s.GeoPoint(lat, lon).bearingTo(c.endLat, c.endLon) - v));
      pub('lnavdata_destination_distance', total);
      pub('lnavdata_cdi_scale', 1);
    }
    if (owns && good) {
      output.pub('lnav_course_to_steer', d.course_to_steer, false, true);
      gps.update();
      if (revision !== h.lastSerial) {
        revision = h.lastSerial;
        output.pub('fplSegmentChange', {}, false, false);
        wp = '';
      }
      if (wp !== String(i)) {
        wp = String(i);
        output.pub('fplActiveLegChange', {}, false, false);
      }
    }
    if (owns && !good && !ln.isAwaitingCalculate) release();
    const agl = read('RADIO HEIGHT', 'feet');
    const sample = {
      plan: p,
      index: i,
      airport: h.airports[1],
      serial: h.lastSerial,
      lat,
      lon,
      alt,
      agl,
      gs,
      track: motion.track,
      remaining: dis,
      xtk: d.xtk,
      good: good && !ln.isAwaitingCalculate,
      suspended: !!d.is_suspended,
      owns,
      now,
      changing: !!(h.editingPlan || h.loading || repo.planInMod.get()),
    };
    gp.update(sample);
    ils.update({ ...sample, changing: sample.changing || !!h.editing || vertical.active() || gp.active() });
    if (path && path.buffered && gp.active() && !gp.tracking() && vertical.active()) {
      // Remove the advisory +120 ft buffer at the FAF during an armed
      // intercept, while respecting its published minimum altitude.
      const intercept = gp.fafTarget(leg);
      if (intercept !== null && intercept <= target && intercept >= target - 120) {
        target = intercept;
        vs = dist > 0.2 ? Math.round(((target - alt) * gs) / dist / 60) : 0;
      }
    }
    vertical.tick({
      now,
      serial: h.lastSerial,
      leg,
      target,
      alt,
      dist,
      vs,
      gs,
      owns,
      good,
      suspended: d.is_suspended,
      path: path ? { runway: !!path.runway, xtk: d.xtk, agl } : undefined,
    });
    if (now - last >= 250 || now < last) {
      last = now;
      const label = good
        ? String(l.name || l.leg.fixIcaoStruct.ident || '')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 6)
        : '';
      const next = Array.from(label as string).reduce((v, ch) => 37 * v + parseInt(ch, 36) + 1, 0);
      const data = {
        NEXT: next,
        NEXTDIST: dis,
        LEG: i + 1,
        TRACK: +good,
        SUSP: +!!d.is_suspended,
        // The SDK suspends on entry to the last leg, even miles before the runway.
        RW_TRACK: +(
          !!d.is_suspended &&
          i === p.length - 1 &&
          gp.runwayTracked() &&
          l.leg.fixIcaoStruct?.type === 'R'
        ),
        GUIDE: +owns,
        ALT: target,
        VS: Number.isFinite(vs) ? vs : 0,
        DIST: dist,
        SPD: spd,
        XTK: good ? d.xtk : 0,
      };
      for (const k of Object.keys(data)) write(k, data[k]);
    }
    h.d6Good = good;
  }
  async function preview(rows) {
    await write('MODN', 0);
    if (!rows) return;
    for (let i = 0; i < rows.length; i += 24) {
      const batch: Promise<void>[] = [];
      rows.slice(i, i + 24).forEach((point, j) => {
        const k = 'MOD' + (i + j);
        batch.push(write(k + 'A', point.lat), write(k + 'B', point.lon), write(k + 'G', +(point.type >= 10)));
      });
      await Promise.all(batch);
    }
    await write('MODREV', (h.revision || 0) + 1);
    await write('MODN', rows.length);
  }
  async function action(op, index?, arg?) {
    const p = active(),
      a = h.airports[0],
      b = h.airports[1],
      mod = repo.planInMod.get();
    if (op === 13) {
      if (gp.active()) gp.reset();
      vertical.stop(0);
      return;
    }
    if (op === 12) {
      if (gp.tracking()) throw Error('GP ACTIVE');
      if (mod) throw Error('CHECK MOD');
      vertical.arm(Date.now());
      return;
    }
    if (op === 14) {
      const yes = (k) => !!read(k, 'Bool'),
        armed = () => yes('AUTOPILOT NAV1 LOCK');
      const token = press(),
        planSerial = h.lastSerial,
        initialHeading = yes('AUTOPILOT HEADING LOCK');
      const guard = () => {
        if (
          token !== press() ||
          (arg === 'PANEL' && !wanted()) ||
          (!initialHeading && yes('AUTOPILOT HEADING LOCK')) ||
          h.lastSerial !== planSerial
        )
          throw Error('CANCELLED');
        if (!h.alive || !h.d6Good || d.is_suspended || repo.planInMod.get()) throw Error('CHECK LEG');
        if (
          yes('AUTOPILOT APPROACH HOLD') ||
          yes('AUTOPILOT GLIDESLOPE ACTIVE') ||
          yes('AUTOPILOT GLIDESLOPE ARM')
        )
          throw Error('APPROACH ACTIVE');
        if (!yes('AUTOPILOT MASTER')) throw Error('AP MASTER OFF');
        if (yes('SIM ON GROUND')) throw Error('AIRBORNE ONLY');
      };
      const wait = async (fn, msg) => {
        for (let n = 0; n < 18; n++) {
          guard();
          if (fn()) return;
          await new Promise((ok) => setTimeout(ok, 85));
        }
        throw Error(msg);
      };
      const gpsSource = () => yes('GPS DRIVES NAV1');
      const valid = () => {
        const l = p.tryGetLeg(p.activeLateralLeg),
          c = l && l.calculated;
        if (
          !c ||
          !l.name ||
          !owns ||
          !yes('GPS OVERRIDDEN') ||
          !yes('GPS IS ACTIVE WAY POINT') ||
          !yes('GPS IS ACTIVE FLIGHT PLAN')
        )
          return false;
        const id = String(read('GPS WP NEXT ID', 'string') || '')
          .trim()
          .toUpperCase();
        const lat = read('GPS WP NEXT LAT', 'degrees'),
          lon = read('GPS WP NEXT LON', 'degrees');
        if (
          ![lat, lon, c.endLat, c.endLon].every(Number.isFinite) ||
          Math.abs(lat - c.endLat) >= 0.002 ||
          Math.abs(lon - c.endLon) >= 0.002
        )
          return false;
        if (id) return id === String(l.name).trim().toUpperCase();
        // Some simulator sessions report an empty identifier while the numeric guidance is valid.
        const bearing = (read('GPS WP DESIRED TRACK', 'radians') * 180) / Math.PI;
        const distance = read('GPS WP DISTANCE', 'meters') / 1852;
        const expected = mag(d.dtk - read('MAGVAR', 'degrees'));
        return (
          revision === h.lastSerial &&
          wp === String(p.activeLateralLeg) &&
          d.is_tracking &&
          [expected, bearing, distance, d.leg_distance_remaining].every(Number.isFinite) &&
          Math.abs(((bearing - expected + 540) % 360) - 180) < 1 &&
          distance > 0 &&
          Math.abs(distance - d.leg_distance_remaining) < 0.1
        );
      };
      guard();
      if (armed() && (!gpsSource() || !owns)) throw Error('DISENGAGE NAV');
      if (!owns) await action(6);
      await wait(valid, 'CHECK GPS WP');
      if (!gpsSource()) {
        if (armed()) throw Error('DISENGAGE NAV');
        await SimVar.SetSimVarValue('K:TOGGLE_GPS_DRIVES_NAV1', 'number', 0);
        await wait(gpsSource, 'CHECK GPS SOURCE');
      }
      guard();
      if (!valid() || !gpsSource()) throw Error('CHECK GPS WP');
      if (!armed()) await SimVar.SetSimVarValue('K:AP_NAV1_HOLD_ON', 'number', 0);
      await wait(() => armed() && gpsSource() && valid(), 'NAV UNCONFIRMED');
      return;
    }
    if (op === 6) {
      if (!h.d6Good || d.is_suspended || mod || read('AUTOPILOT APPROACH HOLD', 'Bool'))
        throw Error('CHECK LEG');
      if (!owns && read('GPS OVERRIDDEN', 'Bool')) throw Error('GPS BUSY');
      if (!gps) gps = new s.GpsSynchronizer(output, plans, fac);
      revision = -1;
      wp = '';
      owns = true;
      last = 0;
      return;
    }
    if (op === 7) {
      if (read('AUTOPILOT NAV1 LOCK', 'Bool') && read('GPS DRIVES NAV1', 'Bool'))
        throw Error('DISENGAGE NAV');
      release();
      return;
    }
    if (op === 8) {
      if (!d.is_suspended) throw Error('NOT SUSPENDED');
      pub('suspend_sequencing', false);
      return;
    }
    if (op === 4 || op === 5) {
      if (op === 4 && (vertical.active() || gp.active())) throw Error('CANCEL VNAV');
      if (!mod || !h.pending) throw Error('NO MOD');
      await preview(null);
      if (op === 4) {
        const plan = fms.getPrimaryModFlightPlan();
        await plan.calculate(0);
        const rows = geometry(s, plan, a, b);
        fms.execModFlightPlan();
        h.path = rows;
        h.pending = null;
        await publish(rows, h);
      } else {
        fms.cancelMod();
        h.pending = null;
      }
    } else {
      if (mod) throw Error('EXEC OR CANCEL');
      const l = p.tryGetLeg(index);
      if (op <= 3 && (!l || !l.leg.fixIcaoStruct.ident)) throw Error('SELECT FIX');
      const seg = l ? p.getSegmentIndex(index) : 0,
        j = l ? index - p.getSegment(seg).offset : 0;
      try {
        if (op === 1) {
          if (!fms.canDirectTo(seg, j)) throw Error('INVALID DTO');
          fms.createDirectTo(seg, j);
        } else if (op === 2) {
          const m = /^(\d{1,3})([LR])$/.exec(arg);
          if (!m || +m[1] > 360) throw Error('USE 090R');
          const hold = s.FlightPlan.createLeg({
            type: s.LegType.HM,
            fixIcaoStruct: l.leg.fixIcaoStruct,
            course: +m[1],
            turnDirection: m[2] === 'L' ? s.LegTurnDirection.Left : s.LegTurnDirection.Right,
            distanceMinutes: true,
            distance: 1,
          });
          if (!fms.insertHold(seg, j, hold)) throw Error('HOLD REFUSED');
        } else if (op === 3) {
          const m = /^(\d{2,3})\/(\d{1,5})$/.exec(arg);
          if (!m || +m[1] < 60 || +m[1] > 450 || +m[2] > 50000) throw Error('USE 220/6000');
          if (
            !fms.setUserConstraint(index, {
              altDesc: s.AltitudeRestrictionType.At,
              altitude1: +m[2] * 0.3048,
              speedDesc: s.SpeedRestrictionType.At,
              speed: +m[1],
              speedUnit: s.SpeedUnit.IAS,
            })
          )
            throw Error('INVALID FIX');
        } else if (op >= 9 && op <= 11) {
          const [name, tr] = arg.split('/'),
            norm = (x) =>
              String(x || '')
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '');
          const apt = op === 9 ? a : b,
            choices = op === 9 ? a.departures : op === 10 ? b.arrivals : b.approaches;
          const find = (items, test) => {
            const hits = items.map((x, i) => (test(x) ? i : -1)).filter((i) => i >= 0);
            if (hits.length !== 1) throw Error(hits.length ? 'AMBIGUOUS' : 'NO PROC MATCH');
            return hits[0];
          };
          const idx = find(choices, (x) => norm(x.name) === norm(name)),
            proc = choices[idx],
            ts = proc.enRouteTransitions || proc.transitions || [];
          const ti = tr ? find(ts, (x) => norm(x.name) === norm(tr)) : -1;
          const rw = op === 9 ? p.originRunway : p.destinationRunway;
          if (op === 11) {
            if (rw && proc.runwayNumber && norm(proc.runway) !== norm(rw.designation))
              throw Error('RUNWAY MISMATCH');
            const inserted = await fms.insertApproach(b, idx, ti);
            if (!inserted) throw Error('CHECK APPROACH');
          } else {
            const ri =
              rw && proc.runwayTransitions.length
                ? find(
                    proc.runwayTransitions,
                    (x) => x.runwayNumber === rw.direction && x.runwayDesignation === rw.runwayDesignator
                  )
                : -1;
            if (op === 9) fms.insertDeparture(a, idx, ri, ti, rw);
            else fms.insertArrival(b, idx, ri, ti, rw);
          }
        } else throw Error('UNKNOWN ACTION');
        if (!repo.planInMod.get()) throw Error('NO MOD');
        const m = fms.getPrimaryModFlightPlan();
        await m.calculate(0);
        await preview(geometry(s, m, a, b));
        h.pending = { op, index, arg };
      } catch (e) {
        if (repo.planInMod.get()) fms.cancelMod();
        throw e;
      }
    }
    h.rrSent4 = 0;
    h.revision = (h.revision || 0) + 1;
  }
  const key = (i, k) => 'L:RR17_D6_' + i + '_' + k;
  async function poll() {
    // Use CDU AUTO VS with the same constraint, altitude and capture checks.
    // A stale press or two taps within one poll must never engage guidance.
    const verticalId = verticalPress();
    if (Number.isInteger(verticalId) && verticalId !== seenVertical) {
      const count = (verticalId - seenVertical + 65536) % 65536;
      seenVertical = verticalId;
      const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_VNAV_TIME');
      const serial = read('L:RR17_VNAV_SERIALHI') * 1e6 + read('L:RR17_VNAV_SERIAL');
      if (count !== 1 || !(age >= -0.1 && age < 1.5)) return;
      if (!h.alive || !h.published || h.rrWriting || h.loading || serial !== h.lastSerial) {
        write('VNOTICE', 15);
        return;
      }
      if (vertical.active()) {
        // A separate approach arm belongs to APR. Leave it intact.
        vertical.stop(0);
        write('VNOTICE', 14);
        return;
      }
      if (lock || h.editing || ln.isAwaitingCalculate || !h.d6Good) {
        write('VNOTICE', 2);
        return;
      }
      try {
        await action(12);
        write('VNOTICE', 0);
      } catch (error) {
        h.lastError = String(error.message || error);
        write('VNOTICE', vnavRefusal(h.lastError));
      }
      return;
    }
    // Only an explicit click starts FOLLOW. Do not infer intent from NAV or AP
    // state. Ignore stale requests, and never queue one behind a route change.
    const id = press();
    if (id !== seen) {
      seen = id;
      if (!wanted()) return;
      const age = read('E:SIMULATION TIME', 'seconds') - read('L:RR17_LNAV_TIME');
      if (lock || !h.published || h.rrWriting || h.loading || !(age >= -0.1 && age < 1.5)) {
        await clearRequest();
        return;
      }
      lock = true;
      h.editing = true;
      const wasOwner = owns;
      try {
        write('LNAV', 1);
        await action(14, 0, 'PANEL');
        write('LNAV', 0);
      } catch (e) {
        const why = String(e.message || e);
        h.lastError = why;
        if (!wasOwner && owns && !read('AUTOPILOT NAV1 LOCK', 'Bool')) release();
        const code =
          why === 'AP MASTER OFF'
            ? 2
            : why === 'AIRBORNE ONLY'
              ? 3
              : why === 'CHECK LEG'
                ? 4
                : why === 'APPROACH ACTIVE'
                  ? 5
                  : why === 'CANCELLED'
                    ? 0
                    : 6;
        write('LNAV', code);
        noticeUntil = Date.now() + 5000;
      } finally {
        lock = false;
        h.editing = false;
        if (press() === id) await clearRequest();
      }
      return;
    }
    if (lock || !h.published || h.rrWriting || h.loading) return;
    for (let i = 1; i <= 4; i++) {
      const get = (k) => read(key(i, k)),
        id = get('REQ');
      if (!id || id === get('ACK') || Math.abs(Date.now() - (get('TIMEHI') * 1e6 + get('TIMELO'))) > 6000)
        continue;
      lock = true;
      h.editing = true;
      h.editingPlan = [1, 2, 3, 4, 5, 9, 10, 11].includes(get('OP'));
      let result = 1;
      try {
        if (get('SERHI') * 1e6 + get('SER') !== h.lastSerial || get('REV') !== (h.revision || 0))
          throw Error('STALE');
        let arg = '';
        for (let j = 0; j < 18; j++) {
          const n = get('C' + j);
          if (!n) break;
          arg += String.fromCharCode(n);
        }
        await action(get('OP'), get('IDX'), arg);
      } catch (e) {
        h.lastError = String(e.message || e) + ' ' + String(e.stack || '');
        result = 2;
        const msg = String(e.message).toUpperCase().slice(0, 17);
        await Promise.all(
          Array.from({ length: 18 }, (_, j) =>
            SimVar.SetSimVarValue(key(i, 'E' + j), 'number', msg.charCodeAt(j) || 0)
          )
        );
      } finally {
        lock = false;
        h.editing = false;
        h.editingPlan = false;
      }
      await SimVar.SetSimVarValue(key(i, 'RESULT'), 'number', result);
      await SimVar.SetSimVarValue(key(i, 'ACK'), 'number', id);
      break;
    }
  }
  h.d6 = {
    vertical,
    gp,
    step,
    poll,
    action,
    ln,
    close() {
      if (owns) release();
      else ils.reset();
      subs.forEach((x) => x.destroy());
    },
  };
}
