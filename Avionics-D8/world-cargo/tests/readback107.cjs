'use strict';
const releaseClock=require('./release-clock.cjs');
// Count actual movement paths for assigned props in the compiled module.
// A bad altitude sample must not be mistaken for a rejected position write.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const create = require('./host.cjs');
const load = dir => fs.readFileSync(path.join(dir, 'rr17-world-cargo/modules/rr17_cargo.wasm'));
const fps = 40;
const open = o => o.title === 'RR17 Pallet Chute';
const moving = o => open(o) || o.title === 'RR17 Pallet Packed';

function run(bytes, mode, target = 5.50, slowRoll=false) {
  // Exercise ten full seconds at terminal speed after the last canopy settles.
  const start = (slowRoll===8 ? 14 : 10) * fps;
  const h = create(bytes), records = new Map(), packets = new Map(), direct = new Set();
  let tick = 0, ignored = 0, writes = 0, tracked;
  h.height = () => 500;
  h.init();
  Object.assign(h.avars, {
    'PLANE LONGITUDE': -117.1, 'PLANE ALTITUDE': 3200, 'GROUND ALTITUDE': 500,
    'PLANE HEADING DEGREES TRUE': 0, 'VELOCITY WORLD Z': 68, 'AMBIENT WIND X': 2
  });
  h.reportedHeight = o => {
    if (!moving(o)) return o.alt;
    if (!records.has(o)) records.set(o, {count: 0});
    const s = records.get(o), n = ++s.count;
    switch (mode) {
      case 'isolated stale':
        // One repeated value on the sixth read of each open chute.
        if (n !== 6) s.height = o.alt - 28.69;
        return s.height;
      case 'noisy bias':
        // Periodic correct readings among varying model-origin offsets.
        return n % 8 === 0 ? o.alt : o.alt - 39.887 + [0, -1.7, 1.6, -1.4, .9][n % 5];
      case 'stepped':
        // The reported height holds two samples then catches up in one step.
        if (n % 3 === 1) s.height = o.alt - 39.887;
        return s.height;
      case 'stalled':
        return o.alt - 32;
      default: assert.fail('Unknown readback mode ' + mode);
    }
  };
  h.rejectDirect = (id, o) => {
    if (moving(o)) direct.add(o);
    if (mode === 'stalled' && tick >= start && open(o)) {
      ++ignored;
      return 'ignore'; // Host reports success without applying any of the three fields.
    }
    return false;
  };
  h.rejectMove = (id, o) => {
    if (moving(o)) {
      ++writes;
      if (!packets.has(o)) packets.set(o, tick);
    }
    return '';
  };
  for (; tick < start + 10 * fps; ++tick) {
    const t = tick / fps;
    h.avars['PLANE LATITUDE'] = 34.4 + t * 68 / 111319.49;
    Object.assign(h.lvars,releaseClock(t,slowRoll));
    if (tick === start) {
      tracked = [...h.objects].filter(([, o]) => open(o) && o.visible)
        .map(([id, o]) => ({id, o, previous: o.alt, initial: o.alt}));
      assert.equal(tracked.length, 22);
      if (mode === 'stalled') assert.equal(writes, 0, 'switched before the actual stall');
    }
    h.tick(1 / fps);
    h.visual(fps);
    if (!tracked) continue;
    for (const c of tracked) {
      assert(h.objects.get(c.id) === c.o && c.o.visible, 'chute disappeared or was replaced');
      if (mode !== 'stalled' || packets.has(c.o)) {
        assert(c.o.alt < c.previous, 'missed descent in ' + mode + ' at tick ' + tick);
      } else {
        assert.equal(c.o.alt, c.initial, 'test did not freeze the direct path');
      }
      c.previous = c.o.alt;
    }
  }
  for (const {o, initial} of tracked) {
    assert(direct.has(o) && records.get(o)?.count >= 8, 'readback fixture did not exercise a chute');
    const sink = (initial - o.alt) * .3048 / 10;
    assert(Math.abs(sink-target) < .09, 'did not follow the commanded trajectory in ' + mode);
  }
  const switched = tracked.filter(c => packets.has(c.o));
  const slowest = Math.max(...switched.map(c => (packets.get(c.o) - start + 1) / fps));
  if (mode === 'stalled') {
    assert(ignored > 0);
    assert.equal(switched.length, 22, 'not all stalled chutes recovered');
  }
  assert.equal(h.lvars.RR17_WORLD_ERRORS, 0);
  assert.equal(h.lvars.RR17_WORLD_WRITE_ERRORS, 0);
  assert.equal(h.lvars.RR17_WORLD_BLOCKED, 0);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE, 22);
  {
    const expected=mode==='stalled'?22:0;
    assert.equal(h.lvars.RR17_WORLD_LOCAL_MOVERS,22-expected);
    assert.equal(h.lvars.RR17_WORLD_QUEUED_MOVERS,expected);
    assert.equal(h.lvars.RR17_WORLD_STALL_SWITCHES,expected);
    assert.equal(h.lvars.RR17_WORLD_PACKET_MODELS,expected);
  }
  h.close();
  return {writes, count: switched.length, slowest};
}

const modes = ['isolated stale', 'noisy bias', 'stepped', 'stalled'];
const folder = process.argv[2] || require('./paths.cjs').stage;
const next = load(folder), {sink,slowRoll} = require('./motion-profile.cjs')(folder);
for (const mode of modes) {
  const r = run(next, mode, sink, slowRoll);
  if (mode === 'stalled') {
    assert(r.slowest <= 2, 'last fallback took ' + r.slowest + ' seconds');
    console.log('PASS 22/22 stalled direct paths recovered within ' + r.slowest + ' s');
  } else {
    assert.equal(r.writes, 0, mode + ' caused an unnecessary packet fallback');
    console.log('PASS ' + mode + ', zero moving prop packets, all 22 chutes descending');
  }
}
