'use strict';
const assert = require('node:assert/strict');
const { rrSystems } = require('./load-ts.cjs')('mfd/Systems');

function render(mode, signals, state = {}) {
  const text = [],
    rects = [];
  const g = {
    fillText(value, x, y) {
      text.push({ value, x, y });
    },
    fillRect(x, y, width, height) {
      rects.push([x, y, width, height]);
    },
  };
  for (const op of [
    'save',
    'restore',
    'beginPath',
    'moveTo',
    'lineTo',
    'stroke',
    'arc',
    'bezierCurveTo',
    'translate',
    'rotate',
    'strokeRect',
  ])
    g[op] = () => {};
  rrSystems(g, mode, (key) => signals[key] ?? null, state);
  return {
    rects,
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
const oil = render(5, {
  'GENERAL ENG OIL LEAKED PERCENT:1': 0,
  'GENERAL ENG OIL LEAKED PERCENT:2': 100,
  'GENERAL ENG FUEL USED SINCE START:1': 1210,
});
assert.deepEqual(oil.at(577), ['23*', '0*', '---', '---']);
assert.deepEqual(oil.at(685), ['1210', '---', '---', '---']);
console.log('OFFLINE ONLY - ENG rating, elapsed time, oil, CFG brake support and gear indications');
