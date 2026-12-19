'use strict';
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const { rrPredictMotion, rrPredictionPath, rrClearPrediction } = load('mfd/Predictor');
const { rrNav } = load('mfd/Navigation');
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' differs from ' + b);
const pos = { lat: 26, lon: -80 };
function data(track, seconds, speed = 240, rangeIndex = 2) {
  const rad = (track * Math.PI) / 180;
  const table = {
    'PLANE LATITUDE': pos.lat,
    'PLANE LONGITUDE': pos.lon,
    'PLANE HEADING DEGREES TRUE': 0,
    'PLANE HEADING DEGREES MAGNETIC': 345,
    'VELOCITY WORLD X': Math.sin(rad) * speed,
    'VELOCITY WORLD Z': Math.cos(rad) * speed,
    'E:SIMULATION TIME': seconds,
    'L:RR17_P_RANGE': rangeIndex,
    'L:RR17_CP_RANGE': rangeIndex,
  };
  return (name) => {
    assert(!name.startsWith('GPS GROUND '), 'GPS override must not feed the predictor');
    return table[name] ?? 0;
  };
}
const sample = (owner, t, track, speed, where = pos, wall = t * 1000) =>
  rrPredictMotion(owner, data(track, t, speed), where, 0, wall);
const path = (m, heading = 0, range = 20) => rrPredictionPath(m, heading, range, 476, 400, 565);
const a = {},
  b = {};
const first = sample(a, 0, 359);
close(first.turn, 0);
sample(b, 0, 1);
const right = sample(a, 1, 0),
  left = sample(b, 1, 0);
close(right.turn, 1);
close(left.turn, -1);
const p = path(right),
  q = path(left);
assert.deepEqual(p[0], [400, 565]);
const radius = ((240 / 3600 / (Math.PI / 180)) * 476) / 20;
close(p.at(-1)[0], 400 + radius * (1 - Math.cos(Math.PI / 4)));
close(p.at(-1)[1], 565 - radius * Math.sin(Math.PI / 4));
close(q.at(-1)[0], 800 - p.at(-1)[0]);
close(q.at(-1)[1], p.at(-1)[1]);
const straight = sample({}, 0, 90);
close(path(straight, 90).at(-1)[1], 565 - (3 * 476) / 20);
close(path(straight).at(-1)[0], 400 + (3 * 476) / 20);
close(path(straight, 90, 10).at(-1)[1], 565 - (3 * 476) / 10);
close(path(sample({}, 0, 0, 700), 0, 5).at(-1)[1], 565 - 0.94 * 476);
assert.equal(path(sample({}, 0, 0, 1)).length, 0);
assert.equal(sample({}, 0, 0, NaN), null);
assert.equal(path(sample({}, NaN, 0)).length, 0);
close(sample(a, 1, 0).turn, 1); // forced repaint
const filtered = sample(a, 2, 0);
close(filtered.turn, Math.exp(-1 / 1.2));
assert.equal(sample(a, 3, 90).turn, 0);
assert.equal(sample(a, 4, 92).turn, 2);
assert.equal(sample(a, 7, 94).turn, 0);
assert.equal(sample(a, 6, 92).turn, 0);
sample(a, 7, 93);
assert.equal(sample(a, 8, 94, 240, { lat: 34, lon: 8 }).turn, 0);
sample(b, 2, 359);
assert.equal(sample(b, 3, 358, 240, pos, 9000).turn, 0);
rrClearPrediction(a);
assert.equal(sample(a, 9, 95).turn, 0);
const cross = {};
sample(cross, 0, 359, 240, { lat: 0, lon: 179.9995 });
close(sample(cross, 1, 0, 240, { lat: 0, lon: -179.9995 }).turn, 1);

// Draw with the real navigation-page function, empty plan and disabled FPL.
// Each pair of alternating canvas elements shares one instrument parent.
function draw(parent, track, t, side = 'P', range = 2) {
  let current = [],
    clips = 0;
  const output = [],
    labels = [];
  const ctx = new Proxy(
    {
      canvas: { parentNode: parent },
      clip() {
        clips++;
      },
      beginPath() {
        current = [];
      },
      moveTo(x, y) {
        current.push([x, y]);
      },
      lineTo(x, y) {
        current.push([x, y]);
      },
      stroke() {
        if (current.length > 10) output.push({ points: current, color: this.strokeStyle, clips });
      },
      fillText(s) {
        labels.push(s);
      },
    },
    { get: (obj, k) => obj[k] ?? (() => {}) }
  );
  rrNav(ctx, 2, data(track, t, 240, range), side, { points: [] }, [], false);
  assert(labels.includes('GS 240'));
  assert(labels.includes('FLT PLN OFF'));
  if (!output.length) return null;
  assert.deepEqual(
    output.map((l) => l.color),
    ['#010308', '#26e9ff']
  );
  assert(output[1].clips >= 2);
  assert.deepEqual(output[1].points[0], [400, 565]);
  return output[1].points.at(-1);
}
const one = {},
  two = {},
  three = {};
draw(one, 359, 0);
draw(two, 1, 0);
draw(three, 0, 0, 'CP');
assert(draw(one, 0, 1)[0] > 400);
assert(draw(two, 0, 1)[0] < 400);
close(draw(three, 0, 1, 'CP')[0], 400);
assert.equal(draw(one, 0, 2, 'P', 6), null);
console.log(
  'OFFLINE ONLY: velocity-based prediction, heading and turn signs, north wrap, smoothing, reset, clipping, zoom, no flight plan, alternating buffers and isolated MFDs.'
);
