import type { SimRead } from '../shared/Types';
// Delta C-17 MSFS only. Coordinates are in 800 x 760 active glass.
// read is a read-only numeric SimVar adapter. Optional state.seconds is monotonic sim time.
// Asterisk denotes a Delta model estimate. A dash denotes unavailable data.
export function rrSystems(g: CanvasRenderingContext2D, mode: number, read: SimRead, state) {
  'use strict';
  var W = '#f2f7ff',
    D = '#abb8c4',
    G = '#40ff56',
    C = '#33f6ff',
    Y = '#ffdc38',
    R = '#ff5050';
  var rad = Math.PI / 180,
    good = Number.isFinite;
  function get(name, unit) {
    try {
      var n = read(name, unit);
      return good(n) ? n : null;
    } catch (e) {
      return null;
    }
  }
  function bounded(n, a, b) {
    return good(n) && n >= a && n <= b ? n : null;
  }
  function clamp(n, a, b) {
    return Math.min(b, Math.max(a, n));
  }
  function num(n, p?) {
    return good(n) ? n.toFixed(p || 0) : '---';
  }
  function txt(s, x, y, size, col?, align?) {
    g.font = 'bold ' + size + 'px Consolas, "Lucida Console", monospace';
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.fillStyle = col || W;
    g.fillText(String(s), x, y);
  }
  function line(x, y, u, v, col?, w?) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.strokeStyle = col || W;
    g.lineWidth = w || 3;
    g.stroke();
  }
  function box(x, y, w, h, col, solid?) {
    if (solid) {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    } else {
      g.lineWidth = 2.6;
      g.strokeStyle = col;
      g.strokeRect(x, y, w, h);
    }
  }
  function arc(x, y, r, start, end, col, w?) {
    g.beginPath();
    g.arc(x, y, r, start * rad, end * rad);
    g.strokeStyle = col;
    g.lineWidth = w || 3;
    g.stroke();
  }
  function pointer(x, y, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle * rad);
    line(-9, -17, 0, 0, G, 4);
    line(0, 0, 9, -17, G, 4);
    g.restore();
  }
  // TO 1C-17A-1 Figure 1-200. Scales remain white, while the silhouette
  // and travel brackets are drawn at reduced brightness.
  function vert(x, y, lo, hi, value, label1, label2) {
    const h = 100, step = h / (hi - lo);
    line(x, y, x, y + h);
    for (let n = hi; n >= lo; n -= 5) {
      const pos = y + (hi - n) * step;
      line(x - 12, pos, n === 0 ? x + 12 : x, pos);
      if (n === hi || n === lo || n === 0)
        txt(Math.abs(n), x - 20, pos, 23, W, 'right');
    }
    if (label1) txt(label1, x + 28, y + 1, 24, W, 'left');
    if (label2) txt(label2, x + 28, y + h, 24, W, 'left');
    if (!good(value)) txt('--', x + 18, y + 50, 18, D);
    else if (!label1 || (value >= -5 && value <= 13)) {
      const reading = label1 ? value : clamp(value, -14.2, 16.6);
      pointer(x + 3, y + (hi - reading) * step, 90);
    }
  }
  function deflect(x, y, w, n, sign, count, travel = 40) {
    if (!good(n)) {
      txt('?', x + w / 2, y + sign * 18, 20, D);
      return;
    }
    // Faired surfaces have neither a bar nor travel brackets. All panels on
    // a given simulator channel share its measured travel, never a command.
    if (Math.abs(n) <= 0.01) return;
    const dir = n < 0 ? -sign : sign;
    const extent = Math.min(100, Math.abs(n)) * travel / 100;
    for (let k = 0; k < count; k++)
      box(x + (k * w) / count, y, w / count - 4, dir * Math.max(3, extent), G, true);
    const limit = y + dir * travel;
    for (const u of [x - 3, x + w - 1]) {
      const inward = u < x ? 1 : -1;
      line(u, y, u, limit, D, 3);
      line(u, limit, u + inward * 7, limit, D, 3);
      if (count === 1) line(u, y + dir * travel / 2, u - inward * 6, y + dir * travel / 2, D, 3);
    }
  }
  function cfg() {
    const rud = get('RUDDER TRIM', 'degrees'),
      stab = get('ELEVATOR TRIM POSITION', 'degrees'),
      ail = get('AILERON TRIM', 'degrees');
    txt('RUD TRIM', 400, 28, 26);
    txt('NL', 312, 68, 24);
    txt('NR', 488, 68, 24);
    line(348, 68, 452, 68);
    for (let i = -10; i <= 10; i += 5) {
      const x = 400 + i * 5.2;
      line(x, i === 0 ? 56 : 68, x, 81);
      if (i % 10 === 0) txt(Math.abs(i), x, 97, 23);
    }
    if (good(rud)) pointer(400 + clamp(rud, -12.9, 12.9) * 5.2, 65, 0);
    else txt('--', 400, 53, 18, D);
    vert(550, 95, -5, 15, stab, 'NU', 'ND');
    txt('STAB', 632, 131, 25);
    txt('TRIM', 632, 160, 25);
    vert(739, 314, -10, 10, ail, '', '');
    txt('AIL', 739, 209, 25);
    txt('TRIM', 739, 238, 25);
    txt('RWD', 739, 268, 24);
    txt('LWD', 739, 460, 24);

    // Aft view. The T-tail and wing roots stop at the fuselage contour.
    g.beginPath();
    g.moveTo(400, 427);
    g.bezierCurveTo(365, 427, 347, 418, 360, 379);
    for (const [x, y] of [
      [126, 379], [117, 353], [127, 353], [133, 365], [393, 365],
      [393, 163], [309, 163], [309, 150], [491, 150], [491, 163], [407, 163],
      [407, 365], [667, 365], [673, 353], [683, 353], [674, 379], [440, 379],
    ]) g.lineTo(x, y);
    g.bezierCurveTo(453, 418, 435, 427, 400, 427);
    g.strokeStyle = D;
    g.lineWidth = 3;
    g.stroke();

    const elevator = bounded(get('ELEVATOR DEFLECTION PCT', 'percent'), -100, 100),
      rudder = bounded(get('RUDDER DEFLECTION PCT', 'percent'), -100, 100);
    // Delta 4.7.0 has six detents. 0 and 1 are the two UP selections,
    // 2 and 3 bracket half, 4 is three quarters and 5 is the 40-degree stop.
    const handle = bounded(get('FLAPS HANDLE INDEX', 'number'), 0, 5);
    const selected = Number.isInteger(handle) ? handle : null;
    const onGround = get('SIM ON GROUND', 'bool'),
      spd = get('SPOILERS HANDLE POSITION', 'percent');
    const sides = ['LEFT', 'RIGHT'];
    const flaps = sides.map(side => bounded(get('TRAILING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100));
    const spoilers = sides.map(side => bounded(get('SPOILERS ' + side + ' POSITION', 'percent'), 0, 100));
    // Delta has no direct lift mode signal. Infer a lift-control indication
    // only from bilateral deployment in the airborne approach configuration.
    const lift = onGround === 0 && selected !== null && selected >= 4 &&
      spoilers.every(v => v !== null && v > 1);
    for (const [k, side] of sides.entries()) {
      const sp = spoilers[k],
        a = bounded(get('AILERON ' + side + ' DEFLECTION PCT', 'percent'), -100, 100),
        sl = bounded(get('LEADING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100);
      deflect(k ? 420 : 310, 148, 74, elevator, -1, 2, 32);
      deflect(k ? 582 : 144, 372, 78, a, k ? -1 : 1, 1, 34);
      const inner = k ? 450 : 228;
      deflect(inner, 363, 126, sp, -1, 4, 32);
      // Fig. 1-200 suppresses the trailing edge panels below 0.5 degrees.
      // On this aircraft 100 percent corresponds to 40 degrees.
      deflect(inner + 6, 381, 114, flaps[k] !== null && flaps[k] * .4 < .5 ? 0 : flaps[k], 1, 2, 34);
      if (sp !== null && sp > 1) {
        const ann = onGround === 1 ? 'GND' : lift ? 'DLC' :
          onGround === 0 && spd > 1 && selected !== null && selected < 2 ? 'SPD BR' : '';
        if (ann) txt(ann, k ? 513 : 287, 298, 25, C);
      }
      // MSFS provides one slat channel per wing. Do not stagger the panels.
      if (sl === null) txt('---', k ? 533 : 267, 522, 23, D);
      else if (sl > 0.01) {
        for (let j = 0; j < 4; j++)
          box((k ? 464 : 202) + j * 35, 512, 29, 20, G, sl >= 99.99);
      }
    }
    g.save();
    g.translate(400, 202);
    g.rotate(Math.PI / 2);
    deflect(0, 0, 108, rudder, -1, 2, 33);
    g.restore();

    const setting = selected === null ? '---' : ['UP', 'UP', '1/2', '1/2', '3/4', 'FULL'][selected];
    txt('FLAPS ' + setting, 400, 454, 27);
    // Preserve the measured angle when in transit or at intermediate stops.
    // A hidden left or right signal must not silently inherit the other side.
    if (flaps.some(v => v === null || (v > .01 && v < 99.99)) || flaps[0] !== flaps[1] ||
        (selected !== null && Math.abs((flaps[0] ?? -1) - selected * 20) > .01)) {
      flaps.forEach((v, k) => {
        const value = v === null ? '---' : num(v * .4, 1).replace(/\.0$/, '') + '\u00b0';
        txt((k ? 'R ' : 'L ') + value, k ? 590 : 210, 458, 22, v === null ? D : W);
      });
    }
    const index = bounded(get('L:RR17_FLAP_INDEX', 'number'), 0, 100);
    txt('INDEX ' + (index === null ? '---' : Math.round(index)), 400, 488, 25, W);
    txt('SLATS', 400, 522, 25);
    txt('GEAR', 400, 555, 26);
    function gear(x, y, n, size) {
      if (n === null) txt('?', x, y, 25, D);
      else if (n > 0.01) box(x - size / 2, y - size / 2, size, size, n >= 99.99 ? G : R, true);
    }
    gear(400, 600, bounded(get('GEAR CENTER POSITION', 'percent'), 0, 100), 34);

    // Optional, independently measured wheel temperatures in Kelvin, numbered
    // 1–3 across the upper row and 4–6 across the lower row on each side.
    // Zero means no provider. The native side value must never fill six cells.
    function temperature(k) {
      const kelvin = bounded(k, 100, 2500);
      return kelvin === null ? null : clamp(Math.round(kelvin - 273.15), -99, 999);
    }
    function tint(v) {
      return v === null ? D : v >= 751 ? R : v >= 651 ? Y : G;
    }
    const legacy = typeof window !== 'undefined' && window.rr17Sim2020 === true;
    for (const [i, side] of sides.entries()) {
      const main = bounded(get('GEAR ' + side + ' POSITION', 'percent'), 0, 100);
      for (const y of [651, 713]) gear(i ? 426 : 374, y, main, 40);
      const x = i ? 571 : 229;
      txt('BRAKE TEMP \u00b0C', x, 607, 24);
      let count = 0;
      for (let j = 0; j < 6; j++) {
        const t = temperature(get('L:RR17_BRAKE_' + side + '_' + (j + 1) + '_K', 'number'));
        if (t !== null) count++;
        txt(t === null ? '---' : t, x + (j % 3 - 1) * 84, j < 3 ? 651 : 713, 26, tint(t));
      }
      if (count < 6 && !legacy) {
        const t = temperature(get('BRAKE ' + side + ' TEMPERATURE', 'kelvin'));
        if (t !== null) txt((i ? 'R ' : 'L ') + t + '\u00b0', x, 682, 25, tint(t));
      }
    }
  }
  interface EngineSample {
    flow: number | null;
    lever: number | null;
    n1: number;
    n2: number;
    start: boolean;
    rev: number | null;
    egt: number;
    high: number;
    epr: number | null;
    n1color: string;
    n2color: string;
    ecolor: string;
  }
  function oilSample(i: number) {
    function sim(key, u) {
      return get(key + ':' + i, u);
    }
    const data = {} as { p: number; t: number; q: number | null; used: number | null };
    data.p = sim('GENERAL ENG OIL PRESSURE', 'psi');
    data.t = sim('GENERAL ENG OIL TEMPERATURE', 'celsius');
    // Delta's oil page derives quarts from the simulator's leak percentage and 23 qt full scale.
    var leaked = bounded(sim('GENERAL ENG OIL LEAKED PERCENT', 'percent'), 0, 100);
    data.q = good(leaked) ? (100 - leaked) * 0.23 : null;
    data.used = bounded(sim('GENERAL ENG FUEL USED SINCE START', 'pounds'), 0, 999999);
    return data;
  }
  function engine(i: number) {
    function sim(key: string, u: string) {
      return get(key + ':' + i, u);
    }
    const data = {} as EngineSample;
    data.lever = bounded(sim('GENERAL ENG THROTTLE LEVER POSITION', 'percent'), 0, 100);
    data.flow = bounded(sim('TURB ENG FUEL FLOW PPH', 'pounds per hour'), 0, 99999);
    data.n1 = sim('TURB ENG N1', 'percent');
    data.n2 = sim('TURB ENG N2', 'percent');
    data.start = sim('GENERAL ENG STARTER ACTIVE', 'bool') === 1;
    data.rev = bounded(sim('TURB ENG REVERSE NOZZLE PERCENT', 'percent'), 0, 100);
    data.egt = sim('GENERAL ENG EXHAUST GAS TEMPERATURE', 'celsius');
    data.high = data.start ? 495 : 655;
    data.epr = bounded(sim('TURB ENG PRESSURE RATIO', 'ratio'), 0.01, 5);
    data.n1color = data.n1 > 100.5 ? R : data.start && data.n1 <= 15 ? Y : G;
    data.n2color = data.n2 > 100 ? R : data.start && data.n2 < 54 ? Y : G;
    data.ecolor = data.egt >= data.high ? R : data.egt > 625 ? Y : G;
    return data;
  }
  const columns = [126, 285, 515, 674];
  function dial(x, y, v, max, marks, color, precision?, flag?) {
    // Expanded ENG sweeps clockwise from lower left across the top, leaving the lower right for digits.
    // The oil page retains its original scale and needle convention.
    const expanded = mode === 4,
      r = expanded ? 66 : 69,
      lo = expanded ? 158 : 149,
      span = expanded ? 155 : 153;
    const ink = !good(v) ? D : expanded && color === G ? W : color;
    function angle(t) {
      return (lo + span * clamp(t / max, 0, 1)) * rad;
    }
    arc(x, y, r, lo, lo + span, W, expanded ? 5 : 3.3);
    marks.forEach(function (m) {
      var a = angle(m[0]),
        u = Math.cos(a),
        w = Math.sin(a);
      const inner = r - (expanded ? 2 : 4), outer = r + (expanded ? 8 : 10);
      line(x + inner * u, y + inner * w, x + outer * u, y + outer * w, m[1], 4);
    });
    if (good(v)) {
      var a = angle(v);
      line(x, y, x + (r - 3) * Math.cos(a), y + (r - 3) * Math.sin(a), ink, 4);
    }
    if (expanded) {
      if (good(v)) txt(num(v, precision), x + 12, y + 29, 29, ink);
    } else txt(num(v, precision) + (flag && good(v) ? '*' : ''), x + 12, y + 31, 32, ink);
  }
  function labels(name, unit, y) {
    txt(name, 400, y - 18, 26);
    txt(unit, 400, y + 14, 24);
  }
  function multi(es, oil, limit?) {
    const X = columns;
    if (oil) {
      txt('ENGINE OIL', 400, 75, 32);
      if (es.some(e => good(e.q))) txt('* DELTA EST', 671, 75, 19, D);
      labels('PRESS', 'PSI', 212);
      labels('TEMP', '\u00b0C', 378);
      labels('QTY', 'QTS', 544);
      labels('FUEL', 'USED', 690);
    } else {
      // Fixed white legends remain on the glass when sensor values are absent.
      const rpm = (name: string, y: number) => {
        txt(name, 400, y, 28);
        txt('%', 400, y + 26, 24);
        txt('RPM', 400, y + 52, 26);
      };
      txt('EPR', 400, 182, 28);
      rpm('N1', 232);
      rpm('N2', 398);
      txt('EGT', 400, 578, 27);
      txt('\u00b0C', 400, 604, 25);
      txt('FF', 400, 693, 27);
      txt('PPH', 400, 720, 26);
    }
    es.forEach(function (e, i) {
      var x = X[i];
      if (oil) {
        dial(x, 218, e.p, 250, [[70, R]], e.p < 70 ? R : G);
        dial(
          x,
          384,
          e.t,
          200,
          [
            [39, Y],
            [163, Y],
            [177, R],
          ],
          e.t > 177 ? R : e.t < 39 || e.t > 163 ? Y : G
        );
        dial(x, 550, e.q, 23, [[4, Y]], e.q < 4 ? Y : G, 0, true);
        txt(good(e.used) ? Math.round(e.used / 10) * 10 : '---', x, 688, 29, good(e.used) ? G : D);
      } else {
        if (good(e.epr)) txt(num(e.epr, 2), x, 182, 29, atEprLimit(e.epr, limit) ? Y : W);
        dial(
          x,
          268,
          e.n1,
          110,
          e.start ? [[15, Y], [100.5, R]] : [[100.5, R]],
          e.n1color,
          1
        );
        dial(
          x,
          434,
          e.n2,
          110,
          e.start
            ? [
                [54, Y],
                [100, R],
              ]
            : [[100, R]],
          e.n2color,
          1
        );
        dial(
          x,
          600,
          e.egt,
          720,
          e.start
            ? [[495, R]]
            : [
                [625, Y],
                [655, R],
              ],
          e.ecolor
        );
        if (good(e.flow)) txt(Math.round(e.flow / 10) * 10, x, 706, 29, W);
      }
    });
  }
  // Figure 1-36. Compare the unrounded signal, even if two tapes show
  // the same hundredths. Ignore float32 noise at an exactly met limit.
  function atEprLimit(actual: number, limit: number | null) {
    return limit !== null && actual > limit + 1e-6;
  }
  function drum(raw: number, unit: 100 | 0.01, x: number, y: number, color: string) {
    const flow = unit === 100;
    const q = Math.min(999, Math.max(0, raw / unit));
    const value = (n: number) => flow ? String(n * unit) : (n / 100).toFixed(2);
    const a = Math.floor(q), b = a + 1;
    // The drum rolls only around the transition. The first digits remain
    // fixed except on a carry, including when the flow crosses 10,000 PPH.
    const t = clamp((q - a - 0.35) / 0.3, 0, 1);
    if (t <= 0 || t >= 1 || typeof g.clip !== 'function' || typeof g.rect !== 'function') {
      txt(value(Math.round(q)), x, y, flow ? 36 : 32, color);
      return;
    }
    const left = value(a).padStart(flow ? 5 : 4), right = value(b).padStart(flow ? 5 : 4);
    const h = flow ? 40 : 34, dx = flow ? 22 : 19;
    g.save();
    g.beginPath();
    g.rect(x - 68, y - h / 2, 136, h);
    g.clip();
    for (let j = 0; j < left.length; j++) {
      const u = x + (j - (left.length - 1) / 2) * dx, size = flow ? 36 : 32;
      if (left[j] === right[j] && !(flow && j >= 2)) txt(left[j], u, y, size, color);
      else {
        txt(left[j], u, y - h * t, size, color);
        txt(right[j], u, y + h * (1 - t), size, color);
      }
    }
    g.restore();
  }
  function normal(es: EngineSample[], limit: number | null, rating: number | null) {
    const top = 211, bottom = 611;
    const scale = (value: number) => bottom - (clamp(value, 0.85, 1.85) * 10 - 8.5) * 40;
    const total = es.every(e => e.flow !== null) ? es.reduce((sum, e) => sum + (e.flow ?? 0), 0) : null;
    txt('FF  PPH', 400, 72, 26);
    box(328, 94, 144, 46, W);
    if (total !== null && total <= 99999) drum(total, 100, 400, 117, G);
    for (let n = 9; n <= 18; n++) {
      txt(n === 9 ? '.9' : (n / 10).toFixed(1), 400, scale(n / 10), 26);
    }
    txt('EPR', 400, 646, 26);
    const showN1 = es.some(e => (e.rev !== null && e.rev > 0) || e.start || e.n1 > 100.5);
    if (showN1) labels('N1', '% RPM', 706);
    for (const [i, e] of es.entries()) {
      const x = columns[i], s = i < 2 ? 1 : -1;
      box(x - 11, top, 22, bottom - top, W);
      for (let n = 9; n <= 18; n++) {
        const y = scale(n / 10);
        line(x + s * 11, y, x + s * 36, y, W, 2.5);
      }
      if (e.epr !== null) {
        const color = atEprLimit(e.epr, limit) ? Y : G;
        const y = scale(e.epr);
        if (y < bottom) box(x - 8, y, 16, bottom - y, color, true);
        drum(e.epr, 0.01, x, 646, color);
      }
      if (showN1 && good(e.n1)) txt(num(e.n1, 1), x, 706, 32, e.n1color);
    }
    function reference(v: number, color: string, key: string, x: number) {
      const y = scale(v);
      line(83, y, 360, y, color, 3);
      line(440, y, 717, y, color, 3);
      txt(key, x, y, 26, color);
    }
    if (limit !== null) {
      reference(limit, Y, 'L', 62);
      if (rating !== null && rating <= limit) {
        if (Math.abs(scale(rating) - scale(limit)) < 3) txt('R', 738, scale(rating), 26, C);
        else reference(rating, C, 'R', 738);
      }
    }
    for (const [i, e] of es.entries()) {
      if (e.lever === null || e.start || e.epr === null || (e.rev ?? 0) > 0 || e.n1 === 0) continue;
      // Delta's C17-SYS-ENG MAN mode maps EPR / 1.70 to throttle percent.
      // This is a forward demand cue, not an F117 EEC performance table.
      const predicted = 1.70 * e.lever / 100;
      if (predicted < 0.85) continue;
      const x = columns[i], s = i < 2 ? 1 : -1;
      const y = scale(limit === null ? predicted : Math.min(limit, predicted));
      line(x - s * 34, y - 13, x - s * 11, y, C, 4);
      line(x - s * 34, y + 13, x - s * 11, y, C, 4);
    }
  }
  function eng() {
    if (mode === 5) {
      multi([1, 2, 3, 4].map(oilSample), true);
      return;
    }
    const es = [1, 2, 3, 4].map(engine);
    const modeId = get('L:C17_THR_MODE', 'enum');
    const rating =
      bounded(get('L:C17_ENG_SET_EPR', 'number'), 0.85, 1.70) ??
      bounded(get('L:AP N1 rating display', 'number'), 0.85, 1.70);
    // Mounted C17-SYS-ENG forces MAX to INT above 17,000 ft. Its other
    // selected targets are not maximum limits. No reverse schedule is
    // published by this model, so do not show a forward limit in reverse.
    const high = get('INDICATED ALTITUDE', 'feet') > 17000;
    const ceiling = high ? 1.60 : 1.70;
    const reverse = es.some(e => (e.rev ?? 0) > 0);
    const limit = reverse ? null : modeId === 4 && rating !== null ? Math.min(ceiling, rating) : ceiling;
    const expanded = mode === 4, revY = expanded ? 60 : 92, headerY = expanded ? 121 : 155;
    let hot: EngineSample | null = null;
    for (const [i, e] of es.entries()) {
      if (e.rev !== null && e.rev > 0) {
        const x = columns[i], col = e.rev >= 99 ? C : Y;
        txt(e.rev >= 99 ? 'REV' : 'UNLK', x, revY, 24, col);
        arc(x, revY, 32, 220, 320, col);
        arc(x, revY, 32, 40, 140, col);
      }
      if (good(e.egt) && e.ecolor !== G && (!hot || e.egt > hot.egt)) hot = e;
    }
    updateEngineClock(state, es.some(aboveInt), !!hot);
    const max = duration(state, 'thrAt'), t = duration(state, 'egtAt');
    const row = expanded ? 14 : 31, size = expanded ? 19 : 24;
    if (max) txt('MAX THR TIME ' + max.text, 40, row, size, C, 'left');
    // Match CFG's per-wheel provider and optional native side fallback.
    let hottest = 0;
    for (const side of ['LEFT', 'RIGHT']) {
      let count = 0;
      for (let j = 1; j <= 6; j++) {
        const k = bounded(get('L:RR17_BRAKE_' + side + '_' + j + '_K', 'number'), 100, 2500);
        if (k !== null) {
          count++;
          hottest = Math.max(hottest, Math.round(k - 273.15));
        }
      }
      if (count < 6 && (typeof window === 'undefined' || window.rr17Sim2020 !== true)) {
        const k = bounded(get('BRAKE ' + side + ' TEMPERATURE', 'kelvin'), 100, 2500);
        if (k !== null) hottest = Math.max(hottest, Math.round(k - 273.15));
      }
    }
    if (hottest >= 200) txt('BRAKE ' + Math.min(hottest, 999) + '\u00b0C', 760, row, size,
      hottest >= 751 ? R : hottest >= 651 ? Y : G, 'right');
    const x = expanded ? 40 : 47, dy = expanded ? 27 : 31, font = expanded ? 22 : 26;
    const haveLimit = limit !== null && (rating !== null || es.some(e => good(e.epr)));
    txt(haveLimit ? 'LIMIT   ' + num(limit, 2) : 'LIMIT', x, headerY, font, W, 'left');
    txt(rating === null ? 'RATING' : 'RATING  ' + num(rating, 2), x, headerY + dy, font, C, 'left');
    if (rating !== null) {
      const name = Number.isInteger(modeId) && modeId >= 0 && modeId <= 4 ?
        ['MAN', 'DRT', 'MCT', 'INT', 'MAX'][modeId] : '***';
      txt(name, expanded ? 252 : 284, headerY + dy, font, C);
    } else if (!expanded) txt('***', 284, headerY + dy, font, C);
    if (hot) {
      txt('MAX EGT  ' + num(hot.egt) + '\u00b0C', 740, headerY, 24, hot.ecolor, 'right');
      if (t) txt('TIME ' + t.text, 740, headerY + dy, font, t.over >= 300 ? R : t.over > 0 ? Y : G, 'right');
    }
    if (mode === 3) normal(es, limit, rating);
    else multi(es, false, limit);
  }
  g.save();
  try {
    if (mode === 6) cfg();
    else if (mode === 3 || mode === 4 || mode === 5) eng();
  } finally {
    g.restore();
  }
}

interface EngineClock {
  seconds?: number;
  lastEngineCheck?: number;
  thrAt?: number;
  egtAt?: number;
}
function aboveInt(e: { lever: number | null; start: boolean; rev: number | null; n1: number }) {
  // 94 percent is Delta's INT throttle cap. Do not infer a takeoff
  // from wheel speed, reverse thrust, or a high N1 reading alone.
  return e.lever !== null && e.lever > 94 && !e.start && (e.rev ?? 0) <= 0 && e.n1 !== 0;
}
function updateEngineClock(state: EngineClock, max: boolean, hot: boolean) {
  if (!state || state.seconds === undefined || !Number.isFinite(state.seconds)) return;
  const now = state.seconds;
  const rewind = state.lastEngineCheck !== undefined && now < state.lastEngineCheck;
  state.lastEngineCheck = now;
  if (!max) state.thrAt = undefined;
  else if (rewind || !Number.isFinite(state.thrAt)) state.thrAt = now;
  if (!hot) state.egtAt = undefined;
  else if (rewind || !Number.isFinite(state.egtAt)) state.egtAt = now;
}
function duration(state: EngineClock, key: 'thrAt' | 'egtAt') {
  const now = state?.seconds, start = state?.[key];
  if (now === undefined || start === undefined || !Number.isFinite(now) || !Number.isFinite(start)) return null;
  const elapsed = Math.floor(now - start);
  const over = elapsed - 300;
  const seconds = Math.min(key === 'thrAt' ? 900 : over < 0 ? 299 : 5999, Math.abs(over));
  const digits = (v: number) => String(v).padStart(2, '0');
  return { text: (over > 0 ? 'OVER ' : 'REM ') + digits(Math.floor(seconds / 60)) + ':' + digits(seconds % 60), over };
}
// Keep the threshold observers running when this MFD shows another format.
// Time comes from the simulator and does not advance on a frozen clock.
export function rrEngineClock(read: SimRead, state: EngineClock, engPage: boolean) {
  const safe = (key: string, unit: string) => {
    try {
      const n = read(key, unit);
      return Number.isFinite(n) ? n : null;
    } catch { return null; }
  };
  const now = safe('E:ABSOLUTE TIME', 'seconds');
  state.seconds = now ?? undefined;
  const last = state.lastEngineCheck;
  if (now === null || engPage || (last !== undefined && now >= last && now - last < 0.5)) return;
  let max = false, hot = false;
  for (let i = 1; i <= 4 && !(max && hot); i++) {
    const lever = safe('GENERAL ENG THROTTLE LEVER POSITION:' + i, 'percent');
    const egt = safe('GENERAL ENG EXHAUST GAS TEMPERATURE:' + i, 'celsius');
    if (!(lever > 94 || egt >= 495)) continue;
    const start = safe('GENERAL ENG STARTER ACTIVE:' + i, 'bool') === 1;
    if (egt > 625 || (start && egt >= 495)) hot = true;
    if (!max && lever > 94 && lever <= 100) {
      const rev = safe('TURB ENG REVERSE NOZZLE PERCENT:' + i, 'percent');
      const n1 = safe('TURB ENG N1:' + i, 'percent');
      max = aboveInt({ lever, start, rev, n1 });
    }
  }
  updateEngineClock(state, max, hot);
}
