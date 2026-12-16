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
  function vert(x, y, lo, hi, min, max, value, label1, label2) {
    var h = 100,
      step = h / (hi - lo);
    line(x, y, x, y + h);
    for (var n = hi; n >= lo; n -= 5) {
      var pos = y + (hi - n) * step;
      line(x - 12, pos, x, pos);
      if (n === hi || n === lo || n === 0)
        txt(n === lo && lo < 0 ? Math.abs(n) : n, x - 20, pos, 23, W, 'right');
    }
    txt(label1, x + 14, y + 1, 24, W, 'left');
    txt(label2, x + 14, y + h, 24, W, 'left');
    if (good(value) && value >= min && value <= max) pointer(x + 3, y + (hi - value) * step, 90);
    else if (!good(value)) txt('--', x + 18, y + 50, 18, D);
  }
  function deflect(x, y, w, n, sign, count) {
    if (!good(n)) {
      txt('?', x + w / 2, y + sign * 18, 20, D);
      return;
    }
    if (Math.abs(n) < 1) return;
    var h = clamp(n, -100, 100) * sign * 0.43,
      d = h > 0 ? 1 : -1;
    for (var k = 0; k < count; k++) box(x + (k * w) / count, y, w / count - 4, h, G, true);
    [x - 3, x + w - 1].forEach(function (u) {
      line(u, y, u, y + d * 43, D, 2);
      for (var t = 0; t <= 2; t++) line(u, y + t * d * 21.5, u + (u < x ? 6 : -6), y + t * d * 21.5, D, 2);
    });
  }
  function cfg() {
    var rud = get('RUDDER TRIM', 'degrees'),
      stab = get('ELEVATOR TRIM POSITION', 'degrees');
    var ail = get('AILERON TRIM', 'degrees');
    txt('RUD TRIM', 400, 30, 27);
    txt('NL', 316, 69, 24);
    txt('NR', 484, 69, 24);
    line(350, 68, 450, 68);
    for (var i = -10; i <= 10; i += 5) {
      line(400 + i * 5, 68, 400 + i * 5, 81);
      if (i % 10 === 0) txt(Math.abs(i), 400 + i * 5, 99, 23);
    }
    if (good(rud) && Math.abs(rud) <= 12.9) pointer(400 + rud * 5, 65, 0);
    else if (!good(rud)) txt('--', 400, 52, 18, D);
    vert(543, 85, -5, 15, -5, 13, stab, 'NU', 'ND');
    txt('STAB', 631, 122, 24);
    txt('TRIM', 631, 149, 24);
    vert(712, 304, -10, 10, -14.2, 16.6, ail, '', '');
    txt('AIL', 710, 205, 24);
    txt('TRIM', 710, 231, 24);
    txt('RWD', 710, 268, 24);
    txt('LWD', 710, 440, 24);

    // Aft view. Delta uses opposing aileron polarity on the two sim surfaces.
    var elevator = get('ELEVATOR DEFLECTION PCT', 'percent'),
      rudder = get('RUDDER DEFLECTION PCT', 'percent');
    var flap = bounded(get('FLAPS HANDLE INDEX', 'number'), 0, 5);
    var onGround = get('SIM ON GROUND', 'bool'),
      spd = get('SPOILERS HANDLE POSITION', 'percent');
    g.beginPath();
    g.moveTo(400, 432);
    g.bezierCurveTo(360, 432, 343, 421, 355, 372);
    [
      [131, 372],
      [121, 350],
      [132, 350],
      [141, 360],
      [391, 360],
      [393, 159],
      [311, 159],
      [311, 147],
      [489, 147],
      [489, 159],
      [407, 159],
      [409, 360],
      [659, 360],
      [668, 350],
      [679, 350],
      [669, 372],
      [445, 372],
    ].forEach(function (pt) {
      g.lineTo(pt[0], pt[1]);
    });
    g.bezierCurveTo(457, 421, 440, 432, 400, 432);
    g.strokeStyle = D;
    g.lineWidth = 3;
    g.stroke();
    for (var k = 0; k < 2; k++) {
      var side = k ? 'RIGHT' : 'LEFT',
        sp = get('SPOILERS ' + side + ' POSITION', 'percent');
      var a = get('AILERON ' + side + ' DEFLECTION PCT', 'percent');
      var f = get('TRAILING EDGE FLAPS ' + side + ' PERCENT', 'percent');
      var sl = get('LEADING EDGE FLAPS ' + side + ' PERCENT', 'percent');
      deflect(k ? 419 : 322, 147, 63, elevator, -1, 2);
      deflect(k ? 578 : 151, 366, 72, a, k ? -1 : 1, 1);
      deflect(k ? 456 : 240, 371, 104, f, 1, 2);
      deflect(k ? 450 : 234, 359, 116, sp, -1, 4);
      if (sp > 1) {
        var ann = onGround === 1 ? 'GND' : spd > 1 && flap !== null && flap < 2 ? 'SPD BR' : '';
        if (ann) txt(ann, k ? 508 : 292, 288, 24, C);
      }
      if (sl > 1) for (var j = 0; j < 4; j++) box((k ? 462 : 204) + j * 34, 516, 26, 16, G, sl >= 99);
      else if (sl === null) txt('---', k ? 528 : 272, 524, 23, D);
    }
    g.save();
    g.translate(400, 200);
    g.rotate(Math.PI / 2);
    deflect(0, 0, 112, rudder, -1, 2);
    g.restore();
    // The active package does not load the legacy Flaps Index XML. Delta's
    // flight_model.cfg [FLAPS.1] defines six trailing-edge handle detents.
    const detents = ['UP', '8°', '16°', '24°', '32°', 'FULL'];
    txt('FLAPS ' + (detents[flap] || '---'), 400, 456, 26);
    if (Number.isInteger(flap)) txt('HANDLE ' + flap + '/5', 400, 489, 25);
    const leftFlap = get('TRAILING EDGE FLAPS LEFT PERCENT', 'percent'),
      rightFlap = get('TRAILING EDGE FLAPS RIGHT PERCENT', 'percent');
    if (good(leftFlap) && good(rightFlap)) {
      txt(num(leftFlap) + '%', 246, 465, 22, G);
      txt(num(rightFlap) + '%', 554, 465, 22, G);
    }
    txt('SLATS', 400, 525, 25);
    txt('GEAR', 400, 560, 25);
    // MSFS models the pair on each side as a single extension state.
    function gear(x, y, n, w, h) {
      if (n === null) txt('?', x, y, 25, D);
      else if (n > 0.01) box(x - w / 2, y - h / 2, w, h, n >= 99.99 ? G : R, true);
    }
    gear(400, 605, get('GEAR CENTER POSITION', 'percent'), 26, 32);
    for (var b = 0; b < 2; b++) {
      var main = get(b ? 'GEAR RIGHT POSITION' : 'GEAR LEFT POSITION', 'percent');
      var cx = b ? 620 : 180;
      txt('BRAKE TEMP ' + String.fromCharCode(176) + 'C', cx, 616, 24);
      for (var z = 0; z < 2; z++) {
        var cy = 658 + z * 56;
        gear(b ? 427 : 373, cy, main, 34, 44);
      }
      // Delta exposes pedal positions and parking status, but no wheel temperatures.
      // Keep the input in a separately labeled row with its own units.
      txt('NOT BUILT', cx, 658, 25, D);
      const pedal = bounded(get(b ? 'BRAKE RIGHT POSITION' : 'BRAKE LEFT POSITION', 'percent'), 0, 100);
      txt((b ? 'R' : 'L') + ' PEDAL ' + num(pedal) + '%', cx, 714, 24, good(pedal) ? C : D);
    }
    if (get('BRAKE PARKING POSITION', 'bool') === 1) txt('PARK BRAKE', 400, 747, 20, C);
  }
  interface EngineSample {
    flow: number | null;
    n1: number;
    n2: number;
    start: boolean;
    rev: number;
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
    data.rev = sim('TURB ENG REVERSE NOZZLE PERCENT', 'percent');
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
    // Keep the upper left quadrant free for the reading in expanded ENG.
    // The oil page retains its original scale and needle convention.
    const compact = mode === 4,
      r = compact ? 56 : 71,
      lo = compact ? -84 : 147,
      span = compact ? 240 : 156;
    const ink = !good(v) ? D : compact && color === G ? W : color;
    function angle(t) {
      return (lo + span * clamp(t / max, 0, 1)) * rad;
    }
    arc(x, y, r, lo, lo + span, compact ? (good(v) ? G : D) : W, compact ? 4.5 : 3.3);
    if (compact) {
      for (let i = 1; i < 4; i++) {
        const a = angle((max * i) / 4),
          u = Math.cos(a),
          w = Math.sin(a);
        line(x + (r - 10) * u, y + (r - 10) * w, x + r * u, y + r * w, good(v) ? G : D, 3);
      }
    }
    marks.forEach(function (m) {
      var a = angle(m[0]),
        u = Math.cos(a),
        w = Math.sin(a);
      line(x + (r - 4) * u, y + (r - 4) * w, x + (r + 10) * u, y + (r + 10) * w, m[1], 4);
    });
    if (good(v)) {
      var a = angle(v);
      line(x, y, x + (r - 3) * Math.cos(a), y + (r - 3) * Math.sin(a), ink, 4);
    }
    if (compact) txt(num(v, precision), x - 9, y - 35, 29, ink, 'right');
    else txt(num(v, precision) + (flag && good(v) ? '*' : ''), x, y + 31, 32, ink);
  }
  function labels(name, unit, y) {
    txt(name, 400, y - 18, 26);
    txt(unit, 400, y + 14, 24);
  }
  function multi(es, oil, limit?) {
    const X = columns;
    if (oil) {
      txt('ENGINE OIL', 400, 83, 32);
      txt('* DELTA EST', 675, 83, 19, D);
      labels('PRESS', 'PSI', 218);
      labels('TEMP', String.fromCharCode(176) + 'C', 379);
      labels('QTY', 'QTS', 540);
      labels('FUEL', 'USED', 687);
    } else {
      // Fixed columns keep a reverser indication aligned with its engine.
      for (const y of [82, 573, 696]) line(35, y, 765, y, G, 2.5);
      for (const [i, e] of es.entries()) {
        if (!(e.rev > 0)) txt(i + 1, X[i], 118, 25, G);
      }
      const row = (name: string, unit: string, y: number) => {
        txt(name, 400, y, 26, G);
        txt(unit, 400, y + 29, 23, G);
      };
      row('N1', '% RPM', 211);
      row('N2', '% RPM', 355);
      row('EGT', String.fromCharCode(176) + 'C', 499);
      txt('EPR', 400, 607, 26, G);
      row('FF', 'PPH', 645);
    }
    es.forEach(function (e, i) {
      var x = X[i];
      if (oil) {
        dial(x, 224, e.p, 250, [[70, R]], e.p < 70 ? R : G);
        dial(
          x,
          385,
          e.t,
          200,
          [
            [39, Y],
            [163, Y],
            [177, R],
          ],
          e.t > 177 ? R : e.t < 39 || e.t > 163 ? Y : G
        );
        dial(x, 546, e.q, 23, [[4, Y]], e.q < 4 ? Y : G, 0, true);
        txt(good(e.used) ? Math.round(e.used / 10) * 10 : '---', x, 685, 29, good(e.used) ? C : D);
      } else {
        txt(num(e.epr, 2), x, 607, 29, good(e.epr) ? (e.epr > limit ? Y : W) : D);
        dial(
          x,
          211,
          e.n1,
          110,
          [
            [15, Y],
            [100.5, R],
          ],
          e.n1color,
          1
        );
        dial(
          x,
          355,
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
          499,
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
        txt(good(e.flow) ? Math.round(e.flow / 10) * 10 : '---', x, 659, 29, good(e.flow) ? W : D);
      }
    });
  }
  function normal(es, limit, rating) {
    var X = [170, 301, 499, 630],
      someRev = es.some(function (e) {
        return e.rev > 0;
      });
    function scale(p) {
      return 593 - 373 * clamp(p - 0.85, 0, 1);
    }
    var total = es.every(function (e) {
      return good(e.flow);
    })
      ? es.reduce(function (sum, e) {
          return sum + e.flow;
        }, 0)
      : null;
    txt('FF  PPH', 400, 79, 25);
    box(334, 101, 132, 44, W);
    txt(good(total) ? Math.round(total / 100) * 100 : '---', 400, 124, 32, good(total) ? G : D);
    for (var k = 9; k <= 18; k++) txt((k / 10).toFixed(1), 400, scale(k / 10), 26);
    txt('EPR', 400, 646, 26);
    // Keep N1 visible beside EPR in normal format.
    var n1 = true;
    if (n1) labels('N1', '% RPM', 706);
    es.forEach(function (e, i) {
      var x = X[i],
        s = i < 2 ? 1 : -1;
      box(x - 9, 220, 18, 373, W);
      for (var j = 9; j <= 18; j++) line(x + s * 9, scale(j / 10), x + s * 34, scale(j / 10), W, 2.5);
      var col = e.epr > limit ? Y : G;
      if (good(e.epr)) box(x - 7, scale(e.epr), 14, 593 - scale(e.epr), col, true);
      txt(num(e.epr, 2), x, 646, 32, good(e.epr) ? col : D);
      if (n1) txt(num(e.n1, 1), x, 706, 32, good(e.n1) ? e.n1color : D);
    });
    function ref(v, c, key) {
      line(100, scale(v), 364, scale(v), c, 3.4);
      line(436, scale(v), 700, scale(v), c, 3.4);
      txt(key, 79, scale(v), 28, c);
    }
    ref(limit, Y, 'L');
    if (good(rating) && rating <= limit && !someRev) ref(rating, C, 'R');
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
      revY = expanded ? 118 : 92,
      headerY = expanded ? 31 : 155,
      hot: EngineSample | null = null;
    for (const [i, e] of es.entries()) {
      if (e.rev > 0) {
        var x = expanded ? columns[i] : [115, 247, 553, 685][i],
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
    if (max) txt('HI N1 ELAPSED ' + max, 50, expanded ? 725 : 33, 25, C, 'left');
    txt('LIMIT   ' + num(limit, 2), 47, headerY, 26, W, 'left');
    txt(
      'RATING  ' + (good(rating) ? num(rating, 2) : 'NOT SET'),
      47,
      headerY + 31,
      26,
      good(rating) ? C : D,
      'left'
    );
    if (hot) {
      txt('MAX EGT  ' + num(hot.egt) + String.fromCharCode(176) + 'C', 740, headerY, 24, hot.ecolor, 'right');
      if (t) txt('ELAPSED ' + t, 740, headerY + 31, 25, hot.ecolor, 'right');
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
