import type { Side, SimRead } from '../shared/Types';
import { rrNavDisplay } from '../shared/NavDisplay';
export function rrPfd(g: CanvasRenderingContext2D, read: SimRead, bg: number, side: Side) {
  const W = '#ffffff',
    H = '#ffffff',
    G = '#00ff11',
    C = '#00ffff',
    M = '#ff00ff',
    A = '#ffdc38',
    R = '#ff5050',
    B = '#010308';
  const D = Math.PI / 180,
    rad = 229,
    ky = 12.65,
    cy = 324,
    cx = 400,
    trim = (v, l, h) => Math.min(h, Math.max(l, v));
  const ok = Number.isFinite;
  const get = (name, unit) => {
    const n = read(name, unit);
    return ok(n) ? n : null;
  };
  const on = (name) => get(name, 'Bool') === 1,
    deg = (name) => get(name, 'degrees'),
    ft = (name) => get(name, 'feet');
  const ap = (name) => on('AUTOPILOT ' + name);
  const delta = (a) => (((a % 360) + 540) % 360) - 180;
  const fmt = (n, width) => ('0000' + n).slice(-width);
  const frame = (x, y, w, h, c) => {
    g.strokeStyle = c || W;
    g.lineWidth = 2.5;
    g.strokeRect(x, y, w, h);
  };
  function line(c, w, p, fill?) {
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    if (fill) {
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
  }
  function circle(x, y, r, c, fill?) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.strokeStyle = c;
    g.lineWidth = 2.6;
    g.stroke();
  }
  function t(s, x, y, sz, col, align?) {
    g.fillStyle = col || W;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + sz + 'px Consolas, "Lucida Console", monospace';
    g.fillText(String(s), x, y);
  }
  const copilot = side === 'CP',
    ref = ft('L:C17_Alt_Set_' + (copilot ? 'CP' : 'P'));
  const roll = deg('ATTITUDE INDICATOR BANK DEGREES'),
    pit = deg('ATTITUDE INDICATOR PITCH DEGREES');
  const speed = on('PARTIAL PANEL AIRSPEED') ? null : get('AIRSPEED INDICATED', 'knots');
  const alt = on('PARTIAL PANEL ALTIMETER') ? null : ft('INDICATED ALTITUDE');
  const vs = on('PARTIAL PANEL VERTICAL VELOCITY') ? null : get('VERTICAL SPEED', 'feet per minute');
  const ra = ft('RADIO HEIGHT'),
    mach = get('AIRSPEED MACH', 'mach'),
    hdg = deg('PLANE HEADING DEGREES GYRO');
  const fd = ap('FLIGHT DIRECTOR ACTIVE'),
    master = ap('MASTER'),
    nav = ap('NAV1 LOCK'),
    gps = get('GPS DRIVES NAV1', 'Bool');
  const loc = on('HSI HAS LOCALIZER'),
    ils = ap('APPROACH HOLD');
  const speedSet = get('AUTOPILOT AIRSPEED HOLD VAR', 'knots'),
    altSet = ft('AUTOPILOT ALTITUDE LOCK VAR');
  const hdgSet = deg('AUTOPILOT HEADING LOCK DIR'),
    iasMode = ap('AIRSPEED HOLD'),
    altMode = ap('ALTITUDE LOCK'),
    hdgMode = ap('HEADING LOCK');
  const rx = get('AUTOPILOT NAV SELECTED', 'number') === 2 ? 2 : 1;
  const navId = gps === 1 ? 'GPS' : gps === 0 ? (loc ? 'I' : 'V') + rx : '';
  const source = rrNavDisplay(read, side);
  const gs = get('GROUND VELOCITY', 'knots'),
    hdgTrue = deg('PLANE HEADING DEGREES TRUE'),
    track = deg('GPS GROUND TRUE TRACK');
  const navCol = nav && source.selected ? G : C;
  g.save();
  try {
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    // The simulator reports nose-down as positive pitch; use Delta's same sign conventions.
    if (ok(pit) && ok(roll) && !on('PARTIAL PANEL ATTITUDE')) {
      g.save();
      g.translate(cx, cy);
      g.beginPath();
      g.rect(-197, -rad, 394, rad * 2);
      g.clip();
      g.beginPath();
      g.arc(0, 0, rad, 0, Math.PI * 2);
      g.clip();
      g.save();
      g.rotate(roll * D);
      g.translate(0, -pit * ky);
      g.save();
      g.globalAlpha *= ok(bg) ? trim(bg, 0.1, 1) : 1;
      g.fillStyle = '#2584ae';
      g.fillRect(-250, -1500, 500, 1500);
      g.fillStyle = '#9d612e';
      g.fillRect(-250, 0, 500, 1500);
      g.restore();
      line(W, 3, [-244, 0, 244, 0]);
      for (let a = -90; a <= 90; a += 2.5) {
        if (!a || Math.abs(pit + a) > 21) continue;
        const y = -a * ky,
          s = a > 0 ? 1 : -1;
        for (let d = -1; d <= 1; d += 2) {
          if (a % 5 && Math.abs(a) > 2.5) continue;
          const out = a % 5 ? 91 : a % 10 ? 132 : 139,
            inn = a % 5 ? 53 : a % 10 ? 61 : 78;
          if (s === 1) line(W, 3, [d * inn, y, d * out, y]);
          else for (let x = inn; x < out; x += 23) line(W, 3, [d * x, y, d * Math.min(x + 15, out), y]);
          line(W, 3, [d * out, y, d * out, y + s * 15]);
          if (Math.abs(a) > 30) line(W, 3, [d * inn, y, d * (inn - 14), y + s * 16]);
          if (a % 10 === 0) t(Math.abs(a), d * 164, y, 23, W);
        }
      }
      g.restore();
      g.save();

      g.rotate(roll * D);
      line(W, 3, [0, -232, -10, -212, 10, -212], B);
      const slip = get('TURN COORDINATOR BALL', 'position');
      if (ok(slip)) {
        const k = trim(slip, -1, 1) * 17;
        line(W, 3, [k - 11, -207, k + 11, -207, k + 15, -199, k - 15, -199], B);
      }
      g.restore();
      // Flight path vector approximated from MSFS true track, velocity and climb rate.
      if (speed >= 60 && gs > 1 && ok(track) && ok(hdgTrue) && ok(vs)) {
        let x = delta(track - hdgTrue) * ky,
          y = -(pit + Math.atan2(vs, gs * 101.2686) / D) * ky;
        const mult = Math.max(1, Math.abs(x) / 162, Math.sqrt(x * x + y * y) / 201);
        if (mult === 1 || Math.floor(Date.now() / 320) % 2 === 0) {
          x /= mult;
          y /= mult;
          circle(x, y, 14, W);
          line(W, 3, [x - 34, y, x - 14, y]);
          line(W, 3, [x + 14, y, x + 34, y]);
          line(W, 3, [x, y - 14, x, y - 30]);
        }
      }
      if (fd) {
        const dp = deg('AUTOPILOT FLIGHT DIRECTOR PITCH'),
          db = deg('AUTOPILOT FLIGHT DIRECTOR BANK');
        if (ok(dp)) {
          const y = trim((dp - pit) * 3, -140, 140);
          line(M, 6, [-124, y, 124, y]);
        }
        if (ok(db)) {
          const x = trim(delta(roll - db) * 3, -140, 140);
          line(M, 6, [x, -120, x, 120]);
        }
      }
      const wing = [-43, 0, -29, 0, -13, 18, 0, 4, 13, 18, 29, 0, 43, 0];
      line(B, 8, wing);
      line(W, 3.5, wing);
      circle(0, -3, 3.8, B, W);
      g.restore();
      g.save();
      g.translate(cx, cy);
      g.beginPath();
      g.arc(0, 0, 235, -150 * D, -30 * D);
      g.strokeStyle = A;
      g.lineWidth = 2.6;
      g.stroke();
      for (let d = -1; d <= 1; d += 2) {
        for (const a of [10, 20, 30, 45, 60]) {
          const x = Math.sin(a * d * D),
            y = -Math.cos(a * d * D),
            r = a % 30 ? 252 : 263;
          line(W, 3, [x * 239, y * 239, x * r, y * r]);
        }
      }
      line(W, 3, [-13, -267, 13, -267, 0, -239], B);
      g.restore();
    } else t('ATT', cx, cy, 34, R);
    // Selected targets park at scale limits. Current IAS and BA stay in fixed windows.
    function chevron(x, raw, d, c) {
      const y = trim(raw, 121, 521);
      for (let j = 0; j < (raw !== y ? 2 : 1); j++) {
        let k = x - d * 10 * j;
        line(c, 4, [k - d * 13, y - 12, k, y, k - d * 13, y + 12]);
      }
    }
    if (ok(speed)) {
      for (let a = 40; a <= 450; a += 10) {
        const y = cy + (a - speed) * 4.7;
        if (y < 130 || y > 523) continue;
        line(W, 2.6, [a % 20 ? 118 : 106, y, 135, y]);
        if (a % 20 === 0 && Math.abs(y - cy) > 48) t(a, 98, y, 28, W, 'right');
      }
    }
    // Uniform 100 ft divisions, major marks every 500 feet.
    function ordinate(n) {
      return n * 0.175;
    }
    if (ok(alt)) {
      const center = ordinate(alt);
      for (let a = Math.floor((alt - 1100) / 20) * 20; a <= alt + 1100; a += 20) {
        if (a < -1000 || a > 50000) continue;
        const step = 100;
        if (a % step) continue;
        const y = cy + center - ordinate(a);
        if (y < 129 || y > 524) continue;
        const major = a % (5 * step) === 0;
        line(H, 2.5, [642, y, major ? 670 : 659, y]);
        if (major && Math.abs(y - cy) > 53) t(a, 787, y, 26, H, 'right');
      }
    }
    line(
      H,
      3,
      [
        14, 302, 82, 302, 82, 282, 116, 282, 116, 302, 139, 324, 116, 346, 116, 366, 82, 366, 82, 346, 14,
        346,
      ],
      B
    );
    line(
      H,
      3,
      [640, 324, 659, 302, 729, 302, 729, 282, 788, 282, 788, 366, 729, 366, 729, 346, 659, 346],
      B
    );
    t(
      ok(speed) ? Math.round(Math.max(0, speed)) : '---',
      112,
      325,
      44,
      ok(speed) ? (on('OVERSPEED WARNING') ? R : G) : A,
      'right'
    );
    const ba = ok(alt) ? (Math.abs(alt) < 50 ? Math.round(alt) : Math.round(alt / 10) * 10) : null;
    t(
      ok(ba) ? ba : '----',
      782,
      325,
      ba !== null && ok(ba) && ba <= -10000 ? 30 : 37,
      ok(ba) ? G : A,
      'right'
    );
    if (ok(speed) && speedSet > 0 && !ap('MACH HOLD'))
      chevron(146, cy + (speedSet - speed) * 4.7, -1, iasMode ? G : C);
    if (ok(alt) && ok(altSet)) chevron(637, cy + ordinate(alt) - ordinate(altSet), 1, altMode ? G : C);
    // The scales follow this seat's NAV DISPLAY selector. The FMA below stays on the coupled source.
    function deviation(x, y, vertical, n) {
      g.save();
      g.translate(x, y);
      if (vertical) g.rotate(Math.PI / 2);
      for (const i of [-2, -1, 1, 2]) circle(i * 50, 0, 5, W);
      if (ok(n)) {
        frame(-5, -10, 10, 20, W);
        let u = trim(n / (vertical ? 119 : 127), -1.1, 1.1) * 100;
        line(M, 4, [u - 12, 0, u, -12, u + 12, 0, u, 12, u - 12, 0]);
      } else {
        frame(-11, -10, 22, 20, A);
        line(A, 3, [-11, 10, 11, -10]);
      }
      g.restore();
    }
    if (source.supported) deviation(400, 575, false, source.cdi);
    const gpState = get('L:RR17_D1_5_GP_STATE', 'number');
    if (source.loc) deviation(617, cy, true, source.gsi);
    else if (
      gps === 1 &&
      source.gps &&
      source.selected &&
      (gpState === 0 || gpState === 1 || gpState === 2) &&
      get('L:RR17_D1_5_GP_VALID', 'number') === 1
    ) {
      const dev = get('L:RR17_D1_5_GP_DEV', 'number'),
        scale = get('L:RR17_D1_5_GP_SCALE', 'number');
      // GP is positive above the aircraft. The rotated display axis increases down.
      if (ok(dev) && ok(scale) && scale > 0 && Math.abs(dev) <= scale)
        deviation(610, cy, true, -119 * (dev / scale));
    }
    // Bottom magnetic heading strip, 5 degree ticks, shortest-turn parking.
    if (ok(hdg) && !on('PARTIAL PANEL HEADING')) {
      for (let i = Math.ceil((hdg - 25) / 5) * 5; i <= hdg + 25; i += 5) {
        const x = 400 + (i - hdg) * 6.3;
        line(W, 2.7, [x, i % 10 ? 697 : 686, x, 711]);
        if (i % 10 === 0) t(fmt(((i + 360) % 360) / 10, 2), x, 734, 25, W);
      }
      line(G, 3, [390, 651, 410, 651, 400, 682], B);
      t('M', 592, 711, 23, W);
      if (ok(hdgSet)) frame(389 + trim(delta(hdgSet - hdg), -25, 25) * 6.3, 622, 22, 21, hdgMode ? G : C);
      const crs = source.course;
      if (crs !== null && ok(crs) && Math.abs(delta(crs - hdg)) <= 25) {
        const x = 400 + delta(crs - hdg) * 6.3;
        line(navCol, 3, [x - 10, 671, x + 10, 671]);
        line(navCol, 3, [x, 661, x, 681]);
      }
    } else t('HDG', 400, 710, 28, R);
    t('VV', 619, 562, 25, G, 'left');
    t(ok(vs) ? Math.round(vs / 20) * 20 : '---', 786, 562, 26, ok(vs) ? G : A, 'right');
    const raClr = ok(ra) ? (ok(ref) && ref > 0 && ra <= ref ? A : G) : R;
    t('RA', 619, 599, 25, raClr, 'left');
    t(ok(ra) ? Math.round(Math.max(0, ra)) : '---', 786, 599, 26, raClr, 'right');
    if (ok(mach) && ok(speed)) t('M ' + mach.toFixed(2), 15, 599, 25, G, 'left');
    t(source.name, 150, 566, 22, source.supported ? navCol : A, 'left');
    if (!source.supported) t('NOT BUILT', 150, 599, 20, A, 'left');
    else {
      if (source.ident) t(source.ident.slice(0, 8), 150, 596, 20, navCol, 'left');
      const dist = source.distance;
      if (dist !== null)
        t('D' + (dist < 100 ? dist.toFixed(1) : Math.round(dist)), 150, 624, 22, navCol, 'left');
    }
    const baro = get('KOHLSMAN SETTING HG:' + (copilot ? '2' : '1'), 'inches of mercury');
    if (ok(baro) && baro > 0) t(baro.toFixed(2), 785, 635, 23, G, 'right');
    const force = get('G FORCE', 'G Force');
    if (ok(force) && (force >= 1.4 || force <= 0.8) && get('SIM ON GROUND', 'Bool') === 0)
      t(force.toFixed(1) + ' G', 785, 713, 26, G, 'right');
    // Display only reported simulator modes. Avoid inferring a captured mode from a selected target.
    function fma(s, x, y, detail = '') {
      if (!s) return;
      frame(x, y, 157, detail ? 56 : 32, W);
      if (detail) {
        line(W, 2, [x, y + 31, x + 157, y + 31]);
        t(detail, x + 78, y + 45, 21, W);
      }
      t(s, x + 78, y + 16, 24, G);
    }
    const vSet = get('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute');
    const mSet = get('AUTOPILOT MACH HOLD VAR', 'mach');
    if (ap('TAKEOFF POWER ACTIVE')) t('TOGA', 236, 28, 24, C);
    if (iasMode) fma('IAS' + (speedSet > 0 ? ' ' + Math.round(speedSet) : ''), 17, 13);
    else if (ap('MACH HOLD')) fma('MACH' + (ok(mSet) ? ' ' + mSet.toFixed(2) : ''), 17, 13);
    let pitch = '';
    if (ap('TAKEOFF POWER ACTIVE')) pitch = 'TAKE OFF';
    else if (ap('GLIDESLOPE ACTIVE')) pitch = 'G/S';
    else if (altMode) pitch = 'ALT' + (ok(altSet) ? ' ' + Math.round(altSet) : '');
    else if (ap('FLIGHT LEVEL CHANGE')) pitch = 'FLC';
    else if (ap('VERTICAL HOLD'))
      pitch =
        (get('L:RR17_D1_5_VSTATE', 'number') === 2 ? 'VNAV' : 'VS') +
        (ok(vSet) ? ' ' + Math.round(vSet) : '');
    else if (ap('PITCH HOLD')) pitch = 'PITCH';
    fma(pitch, 626, 13, !altMode && ok(altSet) ? 'ALT ' + fmt(Math.round(altSet / 100), 3) : '');
    const lateral = hdgMode
      ? 'HDG' + (ok(hdgSet) ? ' ' + fmt(Math.round(hdgSet) % 360, 3) : '')
      : nav
        ? gps === 0 && loc
          ? 'LOC'
          : navId || 'NAV'
        : ap('WING LEVELER')
          ? 'LVL'
          : '';
    fma(lateral, 17, 676);
    const request = get('L:RR17_D1_5_LNAV', 'number');
    const notice = ['', 'LNAV WAIT', 'AP OFF', 'ON GROUND', 'CHECK LEG', 'APPR ACTIVE', 'CHECK GPS'][request];
    if (notice) t(notice, 98, 653, 20, request === 1 ? C : A);
    if (ils && !ap('TAKEOFF POWER ACTIVE'))
      t(ap('GLIDESLOPE ACTIVE') ? 'G/S' : ap('GLIDESLOPE ARM') ? 'GS ARM' : 'APPR', 236, 28, 22, C);
    // The shared mode indication remains independent of each seat's NAV selector.
    if (gpState === 1 && gps === 1) t('GP ARM', cx, 29, 24, C);
    else if (gpState === 2 && gps === 1) t('GP', cx, 29, 24, G);
    else if (gpState === 3) t('CHECK GP', cx, 29, 24, A);
    else if (gpState === 4) t('HANDOFF', cx, 29, 24, A);
    if (master) t('AP', 513, 29, 24, G);
    if (fd) t('FD', 568, 29, 24, M);
  } finally {
    g.restore();
  }
}
