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
  function vert(x, y, lo, hi, value, label1, label2) {
    var h = 100,
      step = h / (hi - lo);
    line(x, y, x, y + h);
    for (var n = hi; n >= lo; n -= 5) {
      var pos = y + (hi - n) * step;
      line(x - 12, pos, x, pos);
      if (n === hi || n === lo || n === 0)
        txt(n === lo && lo < 0 ? Math.abs(n) : n, x - 20, pos, 23, W, 'right');
    }
    if (label1) txt(label1, x + 28, y + 1, 24, W, 'left');
    if (label2) txt(label2, x + 28, y + h, 24, W, 'left');
    if (good(value)) pointer(x + 3, y + (hi - clamp(value, lo, hi)) * step, 90);
    else txt('--', x + 18, y + 50, 18, D);
  }
  function deflect(x, y, w, n, sign, count, travel = 40) {
    if (!good(n)) {
      txt('?', x + w / 2, y + sign * 18, 20, D);
      return;
    }
    // Gate each pair of travel limits on measured deflection, independently
    // of the handle, trim, opposite wing and minimum visible stroke width.
    const neutral = Math.abs(n) <= 0.01;
    const dir = n < 0 ? -sign : sign;
    const extent = Math.min(100, Math.abs(n)) * travel / 100;
    for (let k = 0; k < count; k++) {
      box(x + (k * w) / count, y, w / count - 4, dir * Math.max(3, extent), G, true);
    }
    if (neutral) return;
    const limit = y + dir * travel;
    for (const u of [x - 3, x + w - 1]) {
      const inward = u < x ? 1 : -1;
      line(u, y, u, limit, W, 3);
      line(u, limit, u + inward * 7, limit, W, 3);
      // The outboard aileron scales also mark half travel.
      if (count === 1) line(u, y + dir * travel / 2, u - inward * 6, y + dir * travel / 2, W, 3);
    }
  }
  function cfg() {
    const rud = get('RUDDER TRIM', 'degrees'),
      stab = get('ELEVATOR TRIM POSITION', 'degrees'),
      ail = get('AILERON TRIM', 'degrees');
    txt('RUD TRIM', 400, 28, 28);
    txt('NL', 291, 68, 24);
    txt('NR', 509, 68, 24);
    line(325, 68, 475, 68);
    for (let i = -10; i <= 10; i += 5) {
      const x = 400 + i * 7.5;
      line(x, 68, x, i % 10 === 0 ? 81 : 76);
      if (i % 10 === 0) txt(Math.abs(i), x, 97, 23);
    }
    if (good(rud)) pointer(400 + clamp(rud, -10, 10) * 7.5, 65, 0);
    else txt('--', 400, 53, 18, D);
    vert(553, 95, -5, 15, stab, 'NU', 'ND');
    txt('STAB', 640, 131, 25);
    txt('TRIM', 640, 160, 25);
    vert(750, 314, -10, 10, ail, '', '');
    txt('AIL', 730, 209, 25);
    txt('TRIM', 730, 238, 25);
    txt('RWD', 730, 277, 24);
    txt('LWD', 730, 452, 24);

    // Aft view, with the actual position of each moving surface.
    const elevator = get('ELEVATOR DEFLECTION PCT', 'percent'),
      rudder = get('RUDDER DEFLECTION PCT', 'percent');
    const handle = bounded(get('FLAPS HANDLE INDEX', 'number'), 0, 5);
    const selected = Number.isInteger(handle) ? handle : null;
    const onGround = get('SIM ON GROUND', 'bool'),
      spd = get('SPOILERS HANDLE POSITION', 'percent');
    g.beginPath();
    g.moveTo(400, 427);
    g.bezierCurveTo(365, 427, 351, 415, 353, 379);
    for (const [x, y] of [
      [110, 379], [100, 356], [111, 356], [120, 365], [390, 365],
      [393, 163], [300, 163], [300, 150], [500, 150], [500, 163], [407, 163],
      [410, 365], [680, 365], [689, 356], [700, 356], [690, 379], [447, 379],
    ]) g.lineTo(x, y);
    g.bezierCurveTo(449, 415, 435, 427, 400, 427);
    g.strokeStyle = W;
    g.lineWidth = 3;
    g.stroke();

    const sides = ['LEFT', 'RIGHT'];
    const flaps = sides.map(side => bounded(get('TRAILING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100));
    for (const [k, side] of sides.entries()) {
      const sp = get('SPOILERS ' + side + ' POSITION', 'percent'),
        a = get('AILERON ' + side + ' DEFLECTION PCT', 'percent'),
        sl = bounded(get('LEADING EDGE FLAPS ' + side + ' PERCENT', 'percent'), 0, 100);
      deflect(k ? 420 : 310, 148, 74, elevator, -1, 2, 32);
      // Opposing aileron signs on Delta's left and right surfaces.
      deflect(k ? 588 : 128, 372, 88, a, k ? -1 : 1, 1);
      const inner = k ? 460 : 228;
      deflect(inner, 363, 116, sp, -1, 4);
      deflect(inner, 381, 116, flaps[k], 1, 2);
      // Outlines show the command while the solid bars follow flap travel.
      if (selected !== null && selected > 0) {
        for (let j = 0; j < 2; j++) box(inner + j * 58, 381, 54, selected * 8, G);
      }
      if (sp > 1) {
        const ann = onGround === 1 ? 'GND' : spd > 1 && selected !== null && selected < 2 ? 'SPD BR' : '';
        if (ann) txt(ann, k ? 516 : 284, 298, 23, C);
      }
      // The four panels share a measured extension on each wing.
      if (sl === null) txt('---', k ? 533 : 267, 522, 23, D);
      else {
        for (let j = 0; j < 4; j++) {
          const x = (k ? 468 : 201) + j * 35;
          if (sl < 99.99) box(x, 511, 22, 22, D);
          if (sl > 0.01) {
            const height = 22 * sl / 100;
            box(x, 533 - height, 22, height, G, true);
          }
        }
      }
    }
    g.save();
    g.translate(400, 202);
    g.rotate(Math.PI / 2);
    deflect(0, 0, 123, rudder, -1, 2);
    g.restore();

    // Actual trailing-edge travel is independent of the selected flap index.
    // Delta [FLAPS.1] has a 40-degree range and six evenly spaced detents.
    const flapText = (value) => {
      if (value === null) return '---';
      if (value >= 99.99) return 'FULL';
      if (value <= 0.01) return 'UP';
      return num(value * 0.4, 1).replace(/\.0$/, '') + '\u00b0';
    };
    const [left, right] = flaps.map(flapText);
    const setting = left === right ? left : 'L ' + left + '  R ' + right;
    txt('FLAPS ' + setting, 400, 454, 28);
    // The unmounted X_FLAPS gauge has a separate selector. An absent LVar
    // would read as zero and falsely indicate 100, even with the flaps up.
    txt('INDEX NOT BUILT', 400, 488, 23, D);
    txt('SLATS', 400, 522, 25);

    txt('GEAR', 400, 555, 26);
    // Both main symbols on one side use the one extension state MSFS reports.
    function gear(x, y, n, size) {
      if (n === null) txt('?', x, y, 25, D);
      else if (n > 0.01) box(x - size / 2, y - size / 2, size, size, n >= 99.99 ? G : R, true);
    }
    gear(400, 600, bounded(get('GEAR CENTER POSITION', 'percent'), 0, 100), 34);
    // MSFS 2024 supplies one brake temperature per side. The bounds reject
    // invalid signals (including unsupported zero K), not overheat conditions.
    const brakeTemps = sides.map((side) => {
      if (typeof window !== 'undefined' && window.rr17Sim2020 === true) return null;
      const kelvin = bounded(get('BRAKE ' + side + ' TEMPERATURE', 'kelvin'), 100, 2500);
      return kelvin === null ? null : Math.max(-99, Math.min(999, Math.round(kelvin - 273.15)));
    });
    const hasTemp = brakeTemps.some(good);
    for (const [i, side] of sides.entries()) {
      const main = bounded(get('GEAR ' + side + ' POSITION', 'percent'), 0, 100);
      for (const y of [651, 703]) gear(i ? 426 : 374, y, main, 40);
      if (hasTemp) {
        const x = i ? 590 : 210, temp = brakeTemps[i];
        txt('BRAKE TEMP \u00b0C', x, 603, 25);
        txt(temp === null ? 'NOT BUILT' : temp, x, 658, temp === null ? 25 : 32, temp === null ? D : temp >= 751 ? R : temp >= 651 ? Y : G);
      }
    }
    if (!hasTemp) txt('BRAKE TEMP NOT BUILT', 400, 743, 22, D);
  }
  interface EngineSample {
    flow: number | null;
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
  function atEprLimit(actual: number, limit: number) {
    // Delta caps its simulated EPR at epr_max. Include a saturated sample,
    // allowing the float32 representation, without rounding e.g. 1.696 up.
    return actual >= limit - 1e-6;
  }
  function normal(es: EngineSample[], limit: number, rating: number | null) {
    // The tape extends half a division beyond the last numbered ticks.
    const top = 211, bottom = 611;
    const scale = (value: number) => bottom - (clamp(value, 0.85, 1.85) * 10 - 8.5) * 40;
    const total = es.every(e => e.flow !== null) ? es.reduce((sum, e) => sum + (e.flow ?? 0), 0) : null;
    txt('FF  PPH', 400, 72, 26);
    box(328, 94, 144, 46, W);
    txt(total === null ? '---' : Math.round(total / 100) * 100, 400, 117, 32, total === null ? D : G);

    // Use the same thrust mode supplied to Delta's standby engine display.
    const modeId = get('L:C17_THR_MODE', 'enum');
    if (rating !== null && Number.isInteger(modeId) && modeId >= 0 && modeId <= 4) {
      txt(['MAN', 'DRT', 'MCT', 'INT', 'MAX'][modeId], 284, 186, 26, C);
    }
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
      const color = e.epr === null ? D : atEprLimit(e.epr, limit) ? Y : G;
      if (e.epr !== null) {
        const y = scale(e.epr);
        if (y < bottom) box(x - 8, y, 16, bottom - y, color, true);
      }
      txt(num(e.epr, 2), x, 646, 32, color);
      if (showN1) txt(num(e.n1, 1), x, 706, 32, good(e.n1) ? e.n1color : D);
    }
    function reference(v: number, color: string, key: string, x: number) {
      const y = scale(v);
      line(83, y, 360, y, color, 3);
      line(440, y, 717, y, color, 3);
      txt(key, x, y, 26, color);
    }
    reference(limit, Y, 'L', 62);
    if (rating !== null && rating >= 0.85 && !es.some(e => e.rev !== null && e.rev > 0)) {
      // At MAX the rating shares the limit line. Leave the full yellow line
      // visible, with the cyan rating identified on its right-hand end.
      if (Math.abs(scale(rating) - scale(limit)) < 3) txt('R', 738, scale(rating), 26, C);
      else reference(rating, C, 'R', 738);
    }
  }
  function time(k, on) {
    if (!state || !good(state.seconds)) return '';
    if (!on) {
      state[k] = null;
      return '';
    }
    if (!good(state[k]) || state[k] > state.seconds) state[k] = state.seconds;
    // Count only time observed by the display. No model channel supplies
    // a remaining time budget and a page change resets the observer.
    const seconds = Math.floor(state.seconds - state[k]);
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function eng() {
    if (mode === 5) {
      multi([1, 2, 3, 4].map(oilSample), true);
      return;
    }
    const es = [1, 2, 3, 4].map(engine);
    // Delta 4.7.0 engines.cfg epr_max. Fixed simulator ceiling, not a computed rating.
    const limit = 1.7;
    // Mounted SYS!C17-SYS-ENG publishes the target and its display mirror.
    // The old standby display's SED mode is not a validity flag for this pair.
    const rating =
      bounded(get('L:C17_ENG_SET_EPR', 'number'), 0.85, limit) ??
      bounded(get('L:AP N1 rating display', 'number'), 0.85, limit);
    var expanded = mode === 4,
      revY = expanded ? 60 : 92,
      headerY = expanded ? 121 : 155,
      hot: EngineSample | null = null;
    for (const [i, e] of es.entries()) {
      if (e.rev !== null && e.rev > 0) {
        var x = columns[i],
          col = e.rev >= 99 ? C : Y;
        txt(e.rev >= 99 ? 'REV' : 'UNLK', x, revY, 24, col);
        arc(x, revY, 32, 220, 320, col);
        arc(x, revY, 32, 40, 140, col);
      }
      if (good(e.egt) && e.ecolor !== G && (!hot || e.egt > hot.egt)) hot = e;
    }
    var max = time(
      'thrAt',
      es.some(function (e) {
        return e.n1 >= 99.5;
      })
    );
    var t = time('egtAt', !!hot);
    if (expanded) {
      txt(es.some(e => good(e.epr)) ? 'LIMIT   ' + num(limit, 2) : 'LIMIT', 40, headerY, 22, W, 'left');
      txt(good(rating) ? 'RATING  ' + num(rating, 2) : 'RATING', 40, headerY + 27, 22, C, 'left');
    } else {
      if (max) txt('HI N1 ELAPSED ' + max, 50, 33, 25, G, 'left');
      txt('LIMIT   ' + num(limit, 2), 47, headerY, 26, W, 'left');
      txt('RATING  ' + (good(rating) ? num(rating, 2) : 'NOT SET'), 47, headerY + 31, 26, good(rating) ? C : D, 'left');
    }
    if (hot) {
      txt('MAX EGT  ' + num(hot.egt) + String.fromCharCode(176) + 'C', 740, headerY, 24, hot.ecolor, 'right');
      if (!expanded && t) txt('ELAPSED ' + t, 740, headerY + 31, 25, hot.ecolor, 'right');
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
