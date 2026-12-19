'use strict';
// node tests/compare116.cjs <build folder> <prior build containing rr17-world-cargo 1.0.15>
// Compare the two compiled modules in the same offline flight. Observe the
// skid, including its local descent offset, after each ramp transition ends.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const create = require('./host.cjs'), clock = require('./release-clock.cjs');
const previous = process.argv[3];
const candidate = process.argv[2];
assert(candidate && previous, 'Expected both 1.0.17 and 1.0.15 build roots');
const speed = 140 * .514444, floor = 500, lat = 34.4, lon = -117.1;
const north = 111319.49, east = north * Math.cos(lat * Math.PI / 180);
const point = o => [(o.lon - lon) * east, (o.lat - lat) * north, (o.visualAlt - floor) * .3048];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const exit = slot => (8 + 3 * Math.floor(slot / 2)) / 8;

function replay(folder, version, fps) {
  const dir = path.join(folder, 'rr17-world-cargo');
  const manifest = fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^\uFEFF/, '');
  assert.equal(JSON.parse(manifest).package_version, version);
  const h = create(fs.readFileSync(path.join(dir, 'modules/rr17_cargo.wasm')));
  h.init();
  h.height = () => floor;
  Object.assign(h.avars, {'PLANE LONGITUDE': lon, 'PLANE ALTITUDE': floor + 1000,
    'GROUND ALTITUDE': floor, 'PLANE HEADING DEGREES TRUE': 0, 'VELOCITY WORLD Z': speed,
    'AMBIENT WIND X': 1.8, 'AMBIENT WIND Z': -2.1});
  const slots = [];
  for (let tick = 0; tick < 50 * fps; ++tick) {
    const t = tick / fps;
    h.avars['PLANE LATITUDE'] = lat + speed * t / north;
    Object.assign(h.lvars, clock(t, 8));
    h.tick(1 / fps);
    const visible = new Set([...h.objects.values()].filter(o => o.visible));
    const swaps = slots.filter(r => !visible.delete(r.object));
    // A new SimObject ID is assigned for each model change. Follow the same
    // load by its last position, independent of request order or object IDs.
    for (const r of swaps) {
      const title = r.object.title.endsWith('Packed') ? 'RR17 Pallet Chute' : 'RR17 Pallet Ground';
      const matches = [...visible].filter(o => o.title === title && distance(r.last, point(o)) < 2);
      assert.equal(matches.length, 1, 'Ambiguous model change at tick ' + tick);
      r.object = matches[0];
      visible.delete(r.object);
    }
    // In level northbound flight the port side always has lower longitude.
    for (const o of [...visible].sort((a, b) => a.lon - b.lon)) {
      assert.equal(o.title, 'RR17 Pallet Packed');
      const release = exit(slots.length);
      assert.equal(tick, Math.ceil(release * fps));
      slots.push({object: o, first: Math.ceil((release + .65) * fps - 1e-8), poses: []});
    }
    for (const r of slots) {
      const o = r.object, pos = point(o);
      r.last = pos;
      if (tick < r.first) continue;
      if (r.contact == null) {
        r.poses.push(pos);
        if (o.collapse != null) {
          assert(Math.abs(pos[2]) <= .001, 'Collapse above or below ground');
          r.contact = tick;
        } else assert(pos[2] > 0, 'Airborne visual height below terrain');
      } else assert(distance(pos, r.poses.at(-1)) <= .001, 'Grounded load moved');
    }
    assert.equal(slots.filter(r => r.contact != null).length, h.lvars.RR17_WORLD_LANDED);
    if (h.lvars.RR17_WORLD_GROUNDED_CLOTH === 22) break;
  }
  assert.equal(slots.length, 22);
  assert.equal(h.lvars.RR17_WORLD_ERRORS, 0);
  assert.equal(h.lvars.RR17_WORLD_ANCHOR_USES, version==="1.0.15" ? 22 : 0);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH, 22);
  for (const r of slots) {
    assert(r.contact > r.first && r.poses.length === r.contact - r.first + 1);
    assert(r.object.visible && r.object.onGround && r.object.title.endsWith('Ground'));
  }
  h.close();
  return slots;
}

for (const fps of [30, 60]) {
  const a = replay(previous, '1.0.15', fps), b = replay(candidate, '1.0.17', fps);
  let maxPosition = 0, maxHeight = 0, maxSpeed = 0, maxFinal = 0, samples = 0;
  a.forEach((ref, i) => {
    const next = b[i], label = fps + ' Hz slot ' + (i + 1);
    assert.equal(next.contact, ref.contact, label + ' touchdown tick changed');
    assert.equal(next.first, ref.first);
    maxFinal = Math.max(maxFinal, distance(ref.last, next.last));
    assert(distance(ref.last, next.last) <= .001, label + ' final position changed');
    let previousHeightError;
    ref.poses.forEach((p, j) => {
      const q = next.poses[j], position = distance(p, q), heightError = q[2] - p[2];
      const speedError = j ? Math.abs(previousHeightError - heightError) * fps : 0;
      assert(position <= .001 && speedError <= .001, label + ' tick ' + (ref.first + j) +
        ' position delta ' + position + ' m, descent rate delta ' + speedError + ' m/s');
      previousHeightError = heightError;
      maxPosition = Math.max(maxPosition, position);
      maxHeight = Math.max(maxHeight, Math.abs(heightError));
      maxSpeed = Math.max(maxSpeed, speedError);
      ++samples;
    });
  });
  console.log('PASS 1.0.15 vs 1.0.17 at ' + fps + ' Hz, 22 matching touchdown ticks, ' + samples +
    ' poses from 0.65 s after each exit. Maximum deltas in metres and m/s',
    {maxPosition, maxHeight, maxSpeed, maxFinal});
}
