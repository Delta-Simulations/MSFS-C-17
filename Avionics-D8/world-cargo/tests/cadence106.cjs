'use strict';
const releaseClock=require('./release-clock.cjs');
// Exercise the compiled modules on identical normal-clock traces. This measures
// commanded poses in the offline host, not the simulator's rendered frames.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const create = require('./host.cjs');
const load = dir => fs.readFileSync(path.join(dir, 'rr17-world-cargo/modules/rr17_cargo.wasm'));
const floor = 520, nominal = .025;

function run(bytes, trace, sink, slowRoll) {
  const h = create(bytes);
  h.height = () => floor;
  h.init();
  Object.assign(h.avars, {
    'PLANE LONGITUDE': -117.1, 'PLANE ALTITUDE': floor + 3400, 'GROUND ALTITUDE': floor,
    'PLANE HEADING DEGREES TRUE': 0, 'VELOCITY WORLD Z': 68, 'AMBIENT WIND X': 2
  });
  function tick(t, dt) {
    h.avars['PLANE LATITUDE'] = 34.4 + t * 68 / 111319.49;
    Object.assign(h.lvars,releaseClock(t,slowRoll));
    h.tick(dt);
    h.visual(1 / dt);
  }
  // Start measuring after all pairs have deployed and reached terminal speed.
  for (let i = 0; i < 400; ++i) tick(i * nominal, nominal);
  const chutes = [...h.objects].filter(([, o]) => o.title === 'RR17 Pallet Chute' && o.visible);
  assert.equal(chutes.length, 22);
  const initial = chutes.map(([, o]) => o.alt);
  let t = 0, distance = 0, checkpoint, finalRateError = 0, maxStep = 0;
  function step(dt) {
    const before = chutes.map(([, o]) => o.alt);
    tick(10 + t, dt);
    t += dt;
    let total = 0;
    for (const [i, [id, o]] of chutes.entries()) {
      assert(h.objects.get(id) === o && o.visible && o.alt - floor > 2000);
      const stepM = (before[i] - o.alt) * .3048;
      assert(stepM > 0, trace.name + ' stalled or reversed at ' + t);
      maxStep = Math.max(maxStep, stepM);
      total += (initial[i] - o.alt) * .3048;
    }
    const next = total / chutes.length;
    if (t > 38) finalRateError = Math.max(finalRateError, Math.abs((next - distance) / dt - sink));
    distance = next;
    if (!checkpoint && t >= 20) checkpoint = {t, distance};
  }
  // Clip only the final interval so even the 149 ms pair totals exactly 30 s.
  for (let i = 0; t < 30 - 1e-8; ++i) step(Math.min(trace.dt(i), 30 - t));
  const rate = distance / t;
  const tailRate = (distance - checkpoint.distance) / (t - checkpoint.t);
  for (let i = 0; i < 400; ++i) step(nominal);
  const lost = t - distance / sink;
  assert.equal(h.lvars.RR17_WORLD_PAUSE_MASK, 0);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE, 22);
  assert.equal(h.lvars.RR17_WORLD_ERRORS, 0);
  h.close();
  return {rate, tailRate, lost, maxStep, finalRateError};
}

const traces = [
  {name: '100/20 ms', dt: i => i % 2 ? .020 : .100},
  {name: '119/30 ms', dt: i => i % 2 ? .030 : .119},
  {name: 'irregular', dt: i => .029 + .018 * Math.sin(i * 2) + .005 * Math.cos(i * .77)},
  {name: 'isolated hitches', dt: i => i === 160 || i === 640 ? .350 : nominal, hitch: true}
];
function summary(r) {
  return r.rate.toFixed(3) + ' m/s, final 10 s of trace ' + r.tailRate.toFixed(3) +
    ' m/s, lost after recovery ' + r.lost.toFixed(4) + ' s, max step ' + r.maxStep.toFixed(3) + ' m';
}
const folder = process.argv[2] || require('./paths.cjs').stage;
const next = load(folder), {sink,slowRoll} = require('./motion-profile.cjs')(folder);
traces.forEach((trace) => {
  const r = run(next, trace, sink, slowRoll), report = trace.name + ' ' + summary(r);
  assert(Math.abs(r.rate - sink) <= .01 * sink, report);
  assert(Math.abs(r.tailRate - sink) <= .01 * sink, 'ongoing drift ' + report);
  assert(Math.abs(r.lost) < .05, 'more than two 40 Hz frames of residual drift ' + report);
  assert(r.finalRateError <= .01 * sink, 'unsettled recovery ' + report);
  if (trace.hitch) assert(r.maxStep < .46, 'unfiltered stall ' + report);
  console.log('PASS ' + report);
});
