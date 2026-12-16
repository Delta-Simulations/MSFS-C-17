'use strict';
const assert = require('node:assert/strict');
const { rrSystems } = require('./load-ts.cjs')('mfd/Systems');

function render(mode, signals, state = {}) {
  const text = [],
    rects = [],
    strokes = [], fills = [], outlines = [];
  let path = [];
  const g = {
    fillText(value, x, y) {
      text.push({ value, x, y, color: this.fillStyle, align: this.textAlign, font: this.font });
    },
    beginPath() { path = []; },
    moveTo(x, y) { path.push(['move', x, y]); },
    lineTo(x, y) { path.push(['line', x, y]); },
    arc(x, y, r, start, end) { path.push(['arc', x, y, r, start, end]); },
    stroke() { strokes.push({ path, color: this.strokeStyle }); },
    fillRect(x, y, width, height) {
      rects.push([x, y, width, height]);
      fills.push([x, y, width, height, this.fillStyle]);
    },
    strokeRect(x, y, width, height) {
      outlines.push([x, y, width, height, this.strokeStyle]);
    },
  };
  for (const op of [
    'save',
    'restore',
    'bezierCurveTo',
    'translate',
    'rotate',
  ])
    g[op] = () => {};
  const requests = [];
  rrSystems(g, mode, (key, unit) => {
    requests.push([key, unit]);
    return signals[key] ?? null;
  }, state);
  return {
    rects, fills, outlines,
    requests,
    text,
    strokes,
    at: (y) => text.filter((t) => t.y === y).map((t) => t.value),
    labels: text.map((t) => t.value),
  };
}

const white = '#f2f7ff', green = '#40ff56', yellow = '#ffdc38', red = '#ff5050', muted = '#abb8c4';
const cfg = render(6, {
  'FLAPS HANDLE INDEX': 3,
  'GEAR LEFT POSITION': 100,
  'GEAR RIGHT POSITION': 0,
  'GEAR CENTER POSITION': 100,
  'BRAKE LEFT POSITION': 0,
  'BRAKE RIGHT POSITION': 63,
  'BRAKE PARKING POSITION': 1,
});
assert.deepEqual(cfg.labels.filter(t => t.includes('NOT BUILT')), ['INDEX NOT BUILT', 'BRAKE TEMP NOT BUILT']);
assert(cfg.labels.includes('GEAR'));
const leftTemp = 'BRAKE LEFT TEMPERATURE', rightTemp = 'BRAKE RIGHT TEMPERATURE';
const celsius = String.fromCharCode(176) + 'C';
function brakes(left, right) {
  return render(6, {
    [leftTemp]: left,
    [rightTemp]: right,
    'GEAR LEFT POSITION': 100,
    'GEAR RIGHT POSITION': 100,
    'GEAR CENTER POSITION': 100,
  });
}
const hot = brakes(290.8, 611.4);
assert.deepEqual(hot.requests.filter(([key]) => key.endsWith(' TEMPERATURE')), [
  [leftTemp, 'kelvin'], [rightTemp, 'kelvin'],
]);
const row = y => hot.text.filter(t => t.y === y).map(t => [t.x, t.value, t.color]);
assert.deepEqual(row(603), [[210, 'BRAKE TEMP ' + celsius, white], [590, 'BRAKE TEMP ' + celsius, white]]);
assert.deepEqual(row(658), [[210, '18', green], [590, '338', green]]);
for (const [left, right, lc, rc] of [[650, 651, green, yellow], [750, 751, yellow, red], [-110, 1050, green, red]]) {
  const output = brakes(273.15 + left, 273.15 + right);
  assert.deepEqual(output.text.filter(t => t.y === 658).map(t => [t.value, t.color]),
    [[String(Math.max(-99, left)), lc], [String(Math.min(999, right)), rc]]);
}
// Install-time profileBytes supplies this flag to all four 2020 MFD scripts.
const host = {};
const rel = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD1.js';
const marker = require('../source/profile.cjs').profileBytes('2020', rel, Buffer.alloc(0));
require('node:vm').runInNewContext(marker.toString(), { window: host });
global.window = host;
try {
  const legacy = brakes(290.8, 611.4);
  assert(legacy.labels.includes('BRAKE TEMP NOT BUILT'));
  assert(!legacy.requests.some(([key]) => key.endsWith(' TEMPERATURE')));
} finally {
  delete global.window;
}
assert.deepEqual(brakes(273.15, undefined).at(658), ['0', 'NOT BUILT']);
assert.deepEqual(brakes(0, 258.15).at(658), ['NOT BUILT', '-15']);
for (const invalid of [undefined, null, 0, NaN, Infinity, -10, 1, 9999, '321']) {
  const missing = brakes(invalid, invalid);
  assert.deepEqual(missing.labels.filter(t => t.includes('NOT BUILT')), ['INDEX NOT BUILT', 'BRAKE TEMP NOT BUILT']);
  assert(!missing.labels.some(t => t.includes(celsius)));
}

assert(!cfg.labels.some(value => /PEDAL|PARK BRAKE|HANDLE/.test(value)));
assert(!cfg.requests.some(([key]) => /^BRAKE .* POSITION/.test(key)));
assert(!cfg.labels.includes('FLAPS FULL'));
assert.deepEqual(cfg.at(454), ['FLAPS ---']);
assert.deepEqual(cfg.at(488), ['INDEX NOT BUILT']);
assert.deepEqual(cfg.at(555), ['GEAR']);
assert.deepEqual(cfg.at(68), ['NL', 'NR']);
assert.deepEqual(cfg.at(97), ['10', '0', '10']);
for (const label of ['RUD TRIM', 'STAB', 'AIL', 'NU', 'ND', 'RWD', 'LWD']) {
  assert(cfg.text.some(t => t.value === label && t.color === white));
}
assert.deepEqual([95, 170, 195].map(y => cfg.at(y)[0]), ['15', '0', '5']);
assert.deepEqual([314, 364, 414].map(y => cfg.at(y)[0]), ['10', '0', '10']);
const outline = cfg.strokes.find(s => s.path.length > 15);
assert.equal(outline.color, white);
for (const [x, y] of [[300, 150], [500, 150], [390, 365], [410, 365], [100, 356], [700, 356]]) {
  assert(outline.path.some(p => p[1] === x && p[2] === y));
}

// Local coordinates include the rudder's quarter-turn transform.
// A small input below the bar's minimum pixel height must still get a full
// range bracket. Returning to neutral or losing the sample clears it.
const surfaces = [
  ['ELEVATOR DEFLECTION PCT', 310, 148, 74, -32],
  ['ELEVATOR DEFLECTION PCT', 420, 148, 74, -32],
  ['RUDDER DEFLECTION PCT', 0, 0, 123, -40],
  ['AILERON LEFT DEFLECTION PCT', 128, 372, 88, 40],
  ['AILERON RIGHT DEFLECTION PCT', 588, 372, 88, -40],
  ['SPOILERS LEFT POSITION', 228, 363, 116, -40],
  ['SPOILERS RIGHT POSITION', 460, 363, 116, -40],
  ['TRAILING EDGE FLAPS LEFT PERCENT', 228, 381, 116, 40],
  ['TRAILING EDGE FLAPS RIGHT PERCENT', 460, 381, 116, 40],
];
function hasStroke(page, x, y, u, v) {
  return page.strokes.some(({color, path: [a,b]}) => color === white && b &&
    a[1] === x && a[2] === y && b[1] === u && b[2] === v);
}
const neutralInputs = Object.fromEntries(surfaces.map(([key]) => [key, 0]));
for (const [name, x, y, width, travel] of surfaces) {
  const reversible = name.includes('DEFLECTION');
  for (const value of [null, NaN, 0, 1, 35, 100, ...(reversible ? [-1, -100] : []), 0]) {
    const page = render(6, {...neutralInputs, 'FLAPS HANDLE INDEX': 5, [name]: value});
    for (const [key, left, base, span, range] of surfaces) {
      for (const direction of [-1, 1]) {
        const end = base + direction * range;
        const visible = key === name && Math.sign(value) === direction;
        for (const [u, step] of [[left - 3, 7], [left + span - 1, -7]]) {
          assert.equal(hasStroke(page, u, base, u, end), visible, key + ' travel');
          assert.equal(hasStroke(page, u, end, u + step, end), visible, key + ' cap');
        }
      }
    }
    if (Number.isFinite(value)) {
      const mark = page.fills.find(([u,v]) => x === u && y === v);
      assert.equal(mark[4], green);
      assert.equal(mark[3], (value < 0 ? -1 : 1) * Math.sign(travel) *
        Math.max(3, Math.abs(value * travel / 100)));
    }
  }
}

// The nose and two columns of main gear are independent. No implied wheel data.
const gear = page => page.fills.filter(([x,y]) => y > 560);
assert.deepEqual(gear(hot), [
  [383, 583, 34, 34, green],
  [354, 631, 40, 40, green], [354, 683, 40, 40, green],
  [406, 631, 40, 40, green], [406, 683, 40, 40, green],
]);
assert.deepEqual(gear(cfg), gear(hot).slice(0, 3));
const partial = render(6, { 'GEAR LEFT POSITION': 0, 'GEAR CENTER POSITION': 1000, 'GEAR RIGHT POSITION': 53 });
assert.deepEqual(gear(partial), [[406, 631, 40, 40, red], [406, 683, 40, 40, red]]);
assert.deepEqual(partial.at(600), ['?']);

function configFlaps(handle, left, right) {
  return render(6, {
    'FLAPS HANDLE INDEX': handle,
    'TRAILING EDGE FLAPS LEFT PERCENT': left,
    'TRAILING EDGE FLAPS RIGHT PERCENT': right,
    'LEADING EDGE FLAPS LEFT PERCENT': 100,
    'LEADING EDGE FLAPS RIGHT PERCENT': 100,
    'AILERON LEFT DEFLECTION PCT': 25,
    'AILERON RIGHT DEFLECTION PCT': 25,
    'SPOILERS LEFT POSITION': 0,
    'SPOILERS RIGHT POSITION': 0,
  });
}
for (let n = 0; n <= 5; n++) {
  const extension = configFlaps(n, n * 20, n * 20);
  const label = ['UP', '8\u00b0', '16\u00b0', '24\u00b0', '32\u00b0', 'FULL'][n];
  assert.deepEqual(extension.at(454), ['FLAPS ' + label]);
  assert.deepEqual(extension.at(488), ['INDEX NOT BUILT']);
}
const moving = configFlaps(5, 60, 60);
assert.deepEqual(moving.at(454), ['FLAPS 24\u00b0']);
assert.deepEqual(moving.at(488), ['INDEX NOT BUILT']);
assert.deepEqual(moving.outlines, [228, 286, 460, 518].map(x => [x, 381, 54, 40, green]));
assert.deepEqual(moving.fills.filter(r => r[1] === 381), [228, 286, 460, 518].map(x => [x, 381, 54, 24, green]));
assert.deepEqual(moving.fills.filter(r => r[1] === 372), [[128, 372, 84, 10, green], [588, 372, 84, -10, green]]);
assert.deepEqual(moving.fills.filter(r => r[1] === 511),
  [201, 236, 271, 306, 468, 503, 538, 573].map(x => [x, 511, 22, 22, green]));
const slats = render(6, {'LEADING EDGE FLAPS LEFT PERCENT': 0, 'LEADING EDGE FLAPS RIGHT PERCENT': 50});
assert.equal(slats.outlines.filter(r => r[1] === 511 && r[4] === muted).length, 8);
assert.deepEqual(slats.fills.filter(r => r[1] === 522), [468, 503, 538, 573].map(x => [x, 522, 22, 11, green]));
assert.deepEqual(configFlaps(5, 80, 100).at(454), ['FLAPS L 32\u00b0  R FULL']);
assert.deepEqual(configFlaps(5, NaN, 100).at(454), ['FLAPS L ---  R FULL']);
assert.deepEqual(configFlaps(5, 99.9, 100).at(454), ['FLAPS L 40\u00b0  R FULL']);
assert.deepEqual(configFlaps(9, 101, -5).at(454), ['FLAPS ---']);
assert.equal(configFlaps(9, 101, -5).outlines.length, 0);

// Normal ENG is an independent EPR scale with one total FF readout.
const cyan = '#33f6ff', centers = [126, 285, 515, 674];
const eprSignals = {
  'L:C17_ENG_SET_EPR': 1.7, 'L:C17_THR_MODE': 4,
  'TURB ENG PRESSURE RATIO:1': 1, 'TURB ENG PRESSURE RATIO:2': 1.4,
  'TURB ENG PRESSURE RATIO:3': 1.95, 'TURB ENG PRESSURE RATIO:4': 0,
  'TURB ENG FUEL FLOW PPH:1': 4000, 'TURB ENG FUEL FLOW PPH:2': 4010,
  'TURB ENG FUEL FLOW PPH:3': 4020, 'TURB ENG FUEL FLOW PPH:4': 4030,
  'TURB ENG REVERSE NOZZLE PERCENT:1': 50, 'TURB ENG REVERSE NOZZLE PERCENT:2': 100,
  'TURB ENG REVERSE NOZZLE PERCENT:3': 0, 'TURB ENG REVERSE NOZZLE PERCENT:4': 150,
};
const epr = render(3, eprSignals);
assert.deepEqual(epr.outlines.filter(r => r[1] === 231), centers.map(x => [x - 11, 231, 22, 360, white]));
assert.deepEqual(epr.fills, [[118, 551, 16, 40, green],[277, 391, 16, 200, green],[507, 231, 16, 360, yellow]]);
assert.deepEqual(epr.at(117), ['16100']);
assert.deepEqual(epr.text.filter(t => t.y === 92).map(t => [t.x,t.value]), [[126,'UNLK'],[285,'REV']]);
for (const label of ['RATING  1.70', 'MAX']) assert(epr.text.some(t => t.value === label && t.color === cyan));
for (let n = 9; n <= 18; n++) {
  const y = 591 - (n-9)*40;
  assert(epr.text.some(t => t.x === 400 && t.y === y && t.value === (n === 9 ? '.9' : (n/10).toFixed(1))));
  const ticks = epr.strokes.filter(({path:[a,b],color}) => b && a[2] === y && b[2] === y && color === white);
  assert.equal(ticks.length,4);
}
const dark = render(3, { 'L:C17_THR_MODE':4 });
assert.deepEqual(dark.at(117), ['---']);
assert(!dark.labels.some(v => ['UNLK','REV','MAX'].includes(v)));
assert.equal(dark.fills.length, 0);
for (const [i,label] of ['MAN','DRT','MCT','INT','MAX'].entries()) {
  const mode = render(3, {'L:C17_THR_MODE':i,'L:C17_ENG_SET_EPR':1.7});
  assert(mode.text.some(t => t.value === label && t.color === cyan));
}

for (const mode of [3, 4]) {
  const signals = {
    'L:C17_ENG_SET_EPR': 1.6,
    'L:AP N1 rating display': 1.35,
    'TURB ENG N1:1': 100,
    'GENERAL ENG EXHAUST GAS TEMPERATURE:2': 661,
  };
  const state = { seconds: 200 };
  const shown = render(mode, signals, state);
  assert(shown.labels.includes('RATING  1.60'));
  assert(shown.labels.includes('MAX EGT  661°C'));
  state.seconds += 61;
  assert(render(mode, signals, state).labels.includes('HI N1 ELAPSED 01:01'));
  signals['L:C17_ENG_SET_EPR'] = 0;
  assert(render(mode, signals).labels.includes('RATING  1.35'));
  assert(render(mode, {}).labels.includes('RATING  NOT SET'));
}
// Expanded ENG keeps the four engines aligned, including UNLK and REV.
// The center column names jet-engine parameters. Missing values have no pointer.
const expanded = render(4, {
  'TURB ENG N1:1': 83.6,
  'TURB ENG N1:2': 100.6,
  'TURB ENG N1:3': 14.7,
  'GENERAL ENG STARTER ACTIVE:3': 1,
  'TURB ENG N2:1': 93.6,
  'TURB ENG N2:2': 100.1,
  'TURB ENG N2:3': 53.9,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:1': 482,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:2': 630,
  'GENERAL ENG EXHAUST GAS TEMPERATURE:3': 495,
  'TURB ENG PRESSURE RATIO:1': 1.29,
  'TURB ENG PRESSURE RATIO:2': 1.71,
  'TURB ENG FUEL FLOW PPH:1': 4131,
  'TURB ENG REVERSE NOZZLE PERCENT:2': 80,
  'TURB ENG REVERSE NOZZLE PERCENT:3': 100,
}, { seconds: 200 });
const columns = expanded.text.filter(t => t.y === 118).sort((a,b) => a.x - b.x);
assert.deepEqual(columns.map(t => t.value), ['1', 'UNLK', 'REV', '4']);
const values = (y) => expanded.text.filter(t => t.y === y && t.x !== 400);
for (const [y, readings, colors] of [
  [266, ['83.6', '100.6', '14.7', '---'], [white, red, yellow, muted]],
  [399, ['93.6', '100.1', '53.9', '---'], [white, red, yellow, muted]],
  [532, ['482', '630', '495', '---'], [white, yellow, red, muted]],
]) {
  const row = values(y + 29);
  assert.deepEqual(row.map(t => t.value), readings);
  assert.deepEqual(row.map(t => t.color), colors);
  for (const [i, {x}] of columns.entries()) {
    const arcs = expanded.strokes.filter(({path:[p]}) => p[0] === 'arc' && p[1] === x && p[2] === y);
    assert.equal(arcs.length, 1);
    assert.equal(arcs[0].color, white);
    const [, , , radius, start, end] = arcs[0].path[0];
    const rad = Math.PI / 180;
    assert.equal(start, 155 * rad);
    assert.equal(end, 315 * rad);
    // The red radial mark uses the same clock sweep as the needle. During
    // start EGT has the lower, existing 495 C limit.
    const threshold = y === 266 ? 100.5 : y === 399 ? 100 : i === 2 ? 495 : 655;
    const limitAngle = (155 + 160 * threshold / (y === 532 ? 720 : 110)) * rad;
    const markerX = x + (radius + 10) * Math.cos(limitAngle);
    const markerY = y + (radius + 10) * Math.sin(limitAngle);
    assert(expanded.strokes.some(({color,path:[,tip]}) =>
      color === red && tip && Math.abs(tip[1]-markerX)<1e-6 && Math.abs(tip[2]-markerY)<1e-6));
    const pointers = expanded.strokes.filter(({path:[p]}) => p[0] === 'move' && p[1] === x && p[2] === y);
    assert.deepEqual(pointers.map(s => s.color), i === 3 ? [] : [colors[i]]);
    if (i !== 3) {
      const [, tipX, tipY] = pointers[0].path[1];
      const angle = (155 + 160 * Number(readings[i]) / (y === 532 ? 720 : 110)) * rad;
      assert(Math.abs(tipX - x - (radius - 3) * Math.cos(angle)) < 1e-6);
      assert(Math.abs(tipY - y - (radius - 3) * Math.sin(angle)) < 1e-6);
    }
    assert(row[i].align === 'center' && row[i].x > x);
  }
}
assert.deepEqual(values(178).map(t => [t.value, t.color]), [
  ['1.29', white], ['1.71', yellow], ['---', muted], ['---', muted],
]);
assert.deepEqual(values(681).map(t => t.value), ['4130', '---', '---', '---']);
for (const y of [178, 681]) assert.deepEqual(values(y).map(t => t.x), columns.map(t => t.x));
assert.deepEqual(expanded.text.filter(t => t.x === 400 && t.y >= 178).map(t => t.value),
  ['EPR','N1','% RPM','N2','% RPM','EGT',celsius,'FF','PPH']);
assert.deepEqual(expanded.text.filter(t => t.y > 590 && t.x === 400).map(t => t.value), ['FF','PPH']);
const unlocked = render(4, Object.fromEntries([1,2,3,4].map(i=>['TURB ENG REVERSE NOZZLE PERCENT:'+i, 42])));
assert.deepEqual(unlocked.text.filter(t=>t.value==='UNLK' && t.color===yellow).map(t=>t.x), centers);
for (const label of ['N1', 'N2', '% RPM', 'EGT', String.fromCharCode(176) + 'C', 'EPR', 'FF', 'PPH']) {
  assert(expanded.text.some(t => t.value === label && t.x === 400 && t.color === green));
}
assert.equal(
  expanded.strokes.filter(({ path: [a, b] }) => b && Math.abs(b[1] - a[1]) > 700 && a[2] === b[2]).length,
  0,
  'Expanded ENG should have no full-width horizontal dividers'
);
assert(expanded.labels.includes('MAX EGT  630' + String.fromCharCode(176) + 'C'));
assert(expanded.labels.includes('HI N1 ELAPSED 00:00'));
for (const t of expanded.text) {
  const size = parseFloat(t.font.split(' ')[1]);
  const width = t.value.length * size * 0.64;
  const left = t.x - (t.align === 'right' ? width : t.align === 'left' ? 0 : width / 2);
  assert(left >= 0 && left + width <= 800 && t.y - size / 2 >= 0 && t.y + size / 2 <= 760, t.value);
}

const oil = render(5, {
  'GENERAL ENG OIL PRESSURE:1': 135,
  'GENERAL ENG OIL TEMPERATURE:1': 155,
  'GENERAL ENG OIL LEAKED PERCENT:1': 0,
  'GENERAL ENG OIL LEAKED PERCENT:2': 100,
  'GENERAL ENG FUEL USED SINCE START:1': 1210,
});
assert.deepEqual(oil.at(249), ['135', '---', '---', '---']);
assert.deepEqual(oil.at(415), ['155', '---', '---', '---']);
assert.deepEqual(oil.at(581), ['23*', '0*', '---', '---']);
assert.deepEqual(oil.at(688), ['1210', '---', '---', '---']);
assert(oil.labels.includes('* DELTA EST'));
assert(!render(5, {}).labels.includes('* DELTA EST'));
for(const y of [218,384,550]) {
  const arcs = oil.strokes.filter(({path:[p]})=>p[0]==='arc' && p[2]===y);
  assert.deepEqual(arcs.map(({path:[p]})=>p[1]), centers);
  assert(arcs.every(({path:[p],color}) => color === white && p[5] > p[4] && p[5]-p[4] < Math.PI));
  const needles = oil.strokes.filter(({path:[p]})=>p[0]==='move' && p[2]===y && centers.includes(p[1]));
  assert.deepEqual(needles.map(({path:[p]})=>p[1]), y===550 ? [126,285] : [126]);
}
assert.deepEqual(oil.text.filter(t=>t.x===400).map(t=>t.value),
  ['ENGINE OIL','PRESS','PSI','TEMP',celsius,'QTY','QTS','FUEL','USED']);
console.log('OFFLINE ONLY - EPR, reversers, engine dials and limits, oil, CFG surfaces, brake support and gear');
