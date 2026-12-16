'use strict';
const assert = require('node:assert/strict');
const { rrSystems } = require('./load-ts.cjs')('mfd/Systems');

function render(mode, signals, state = {}) {
  const text = [],
    rects = [],
    strokes = [];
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
    },
  };
  for (const op of [
    'save',
    'restore',
    'bezierCurveTo',
    'translate',
    'rotate',
    'strokeRect',
  ])
    g[op] = () => {};
  rrSystems(g, mode, (key) => signals[key] ?? null, state);
  return {
    rects,
    text,
    strokes,
    at: (y) => text.filter((t) => t.y === y).map((t) => t.value),
    labels: text.map((t) => t.value),
  };
}

const cfg = render(6, {
  'FLAPS HANDLE INDEX': 3,
  'GEAR LEFT POSITION': 100,
  'GEAR RIGHT POSITION': 0,
  'GEAR CENTER POSITION': 100,
  'BRAKE LEFT POSITION': 0,
  'BRAKE RIGHT POSITION': 63,
  'BRAKE PARKING POSITION': 1,
});
assert.deepEqual(cfg.at(658), ['NOT BUILT', 'NOT BUILT']);
assert.deepEqual(cfg.at(714), ['L PEDAL 0%', 'R PEDAL 63%']);
assert.equal(cfg.rects.filter((r) => r[3] === 44).length, 2);
assert(cfg.labels.includes('PARK BRAKE'));
assert(cfg.labels.includes('HANDLE 3/5') && cfg.labels.includes('FLAPS 24°'));
assert.deepEqual(render(6, { 'BRAKE RIGHT POSITION': 101 }).at(714), [
  '?',
  'L PEDAL ---%',
  '?',
  'R PEDAL ---%',
]);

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
const white = '#f2f7ff', green = '#40ff56', yellow = '#ffdc38', red = '#ff5050', muted = '#abb8c4';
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
  [211, ['83.6', '100.6', '14.7', '---'], [white, red, yellow, muted]],
  [355, ['93.6', '100.1', '53.9', '---'], [white, red, yellow, muted]],
  [499, ['482', '630', '495', '---'], [white, yellow, red, muted]],
]) {
  const row = values(y - 35);
  assert.deepEqual(row.map(t => t.value), readings);
  assert.deepEqual(row.map(t => t.color), colors);
  for (const [i, {x}] of columns.entries()) {
    const arcs = expanded.strokes.filter(({path:[p]}) => p[0] === 'arc' && p[1] === x && p[2] === y);
    assert.equal(arcs.length, 1);
    assert.equal(arcs[0].color, i === 3 ? muted : green);
    const pointers = expanded.strokes.filter(({path:[p]}) => p[0] === 'move' && p[1] === x && p[2] === y);
    assert.deepEqual(pointers.map(s => s.color), i === 3 ? [] : [colors[i]]);
    assert(row[i].align === 'right' && row[i].x < x);
  }
}
assert.deepEqual(values(607).map(t => [t.value, t.color]), [
  ['1.29', white], ['1.71', yellow], ['---', muted], ['---', muted],
]);
assert.deepEqual(values(659).map(t => t.value), ['4130', '---', '---', '---']);
for (const y of [607, 659]) assert.deepEqual(values(y).map(t => t.x), columns.map(t => t.x));
for (const label of ['N1', 'N2', '% RPM', 'EGT', String.fromCharCode(176) + 'C', 'EPR', 'FF', 'PPH']) {
  assert(expanded.text.some(t => t.value === label && t.x === 400 && t.color === green));
}
assert.equal(expanded.strokes.filter(({path:[a,b],color}) =>
  b && b[1] - a[1] > 700 && a[2] === b[2] && color === green
).length, 3);
assert(expanded.labels.includes('MAX EGT  630' + String.fromCharCode(176) + 'C'));
assert(expanded.labels.includes('HI N1 ELAPSED 00:00'));
for (const t of expanded.text) {
  const size = parseFloat(t.font.split(' ')[1]);
  const width = t.value.length * size * 0.64;
  const left = t.x - (t.align === 'right' ? width : t.align === 'left' ? 0 : width / 2);
  assert(left >= 0 && left + width <= 800 && t.y - size / 2 >= 0 && t.y + size / 2 <= 760, t.value);
}

const oil = render(5, {
  'GENERAL ENG OIL LEAKED PERCENT:1': 0,
  'GENERAL ENG OIL LEAKED PERCENT:2': 100,
  'GENERAL ENG FUEL USED SINCE START:1': 1210,
});
assert.deepEqual(oil.at(577), ['23*', '0*', '---', '---']);
assert.deepEqual(oil.at(685), ['1210', '---', '---', '---']);
console.log('OFFLINE ONLY - ENG dials, limits, reversers, rating, elapsed time, oil, CFG brake support and gear indications');
