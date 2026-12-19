'use strict';
// node tests/handoff116.cjs <patch root> <Community>
// Compare the staged WASM in the offline host with the installed aircraft's
// last visible motion. All coordinates are relative to the moving aircraft.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const create = require('./host.cjs');
const clock = require('./release-clock.cjs');
assert(process.argv[2] && process.argv[3], 'Expected patch root and Community');
const cargo = path.resolve(process.argv[2], 'rr17-world-cargo');
const aircraft = path.resolve(process.argv[3], 'deltasimulations-c17/SimObjects/Airplanes/C17/model');
const xml = fs.readFileSync(path.join(aircraft, 'C17INT.xml'), 'utf8');
const rollHz = 8, hz = 960, rad = Math.PI / 180;
const exitKey = i => 8 + 3 * Math.floor(i / 2);
const difference = (a, b, scale = 1) => a.map((v, j) => (v - b[j]) * scale);

function nativeTrack(name) {
  const g = JSON.parse(fs.readFileSync(path.join(aircraft, name), 'utf8'));
  const bin = fs.readFileSync(path.join(aircraft, g.buffers[0].uri));
  const pivot = g.nodes.find(n => n.name === 'Airdrop_Pivot');
  assert.equal(pivot.children.length, 22);
  const motion = g.animations.find(a => a.name === 'AIRDROP_HUMMER');
  const cutoff = g.animations.find(a => a.name === 'RR17_RAMP_CUTOFF');
  function sample(id, k) {
    const a = g.accessors[id], view = g.bufferViews[a.bufferView];
    assert.equal(a.componentType, 5126);
    assert.equal(view.buffer, 0);
    assert(k >= 0 && k < a.count);
    const width = {SCALAR: 1, VEC3: 3, VEC4: 4}[a.type];
    const off = (view.byteOffset || 0) + (a.byteOffset || 0) + k * (view.byteStride || width * 4);
    return Array.from({length: width}, (_, j) => bin.readFloatLE(off + 4 * j));
  }
  // Read actual vertex positions. The six native pallet designs have
  // different upper surfaces and their local origins are above the skids.
  const centers = new Map();
  function center(mesh) {
    if (!centers.has(mesh)) {
      const positions = new Set(g.meshes[mesh].primitives.map(p => p.attributes.POSITION));
      const lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v);
      for (const id of positions) for (let k = 0; k < g.accessors[id].count; k++) {
        sample(id, k).forEach((v, j) => {
          lo[j] = Math.min(lo[j], v);
          hi[j] = Math.max(hi[j], v);
        });
      }
      centers.set(mesh, lo.map((v, j) => (v + hi[j]) / 2));
    }
    return centers.get(mesh);
  }
  return pivot.children.map((root, i) => {
    const key = exitKey(i);
    const pallet = g.nodes[root].children.find(n => g.nodes[n].name.startsWith('A22_Pallet'));
    const node = g.nodes[pallet];
    const id = 'RR17_WORLD_' + String(i + 1).padStart(2, '0');
    const tag = '<Component ID="' + id + '" Node="' + node.name + '">';
    const start = xml.indexOf(tag);
    assert(start >= 0 && xml.slice(start, xml.indexOf('</Component>', start))
      .includes('(L:RR17_AD_FRAME, number) ' + key + ' &gt;='), id + ' XML cutoff');
    function keys(clip, target, prop) {
      const channels = clip.channels.filter(c => c.target.node === target && c.target.path === prop);
      assert.equal(channels.length, 1);
      const s = clip.samplers[channels[0].sampler];
      assert.equal(s.interpolation, clip === cutoff ? 'STEP' : 'LINEAR');
      return [key - 1, key].map(k => {
        assert(Math.abs(sample(s.input, k)[0] * 24 - k) < 1e-5);
        return sample(s.output, k);
      });
    }
    const [before, after] = keys(cutoff, pallet, 'scale');
    assert(before.every(v => v === 1) && after.every(v => v <= .001 && v >= 0), id + ' scale cutoff');
    const origin = keys(motion, root, 'translation');
    const offset = keys(motion, pallet, 'translation');
    const pitch = keys(motion, root, 'rotation').map(([x, y, z, w]) => {
      assert(Math.hypot(y, z) < 1e-6, 'Expected pitch-only motion');
      return 2 * Math.atan2(x, w);
    });
    const mid = center(node.mesh);
    // Evaluate the incoming side of the cutoff. For pitch-only rotations
    // shortest-path quaternion interpolation is linear in angle.
    function at(u) {
      const lerp = ([a, b]) => a + u * (b - a);
      const point = track => track[0].map((_, j) => lerp([track[0][j], track[1][j]]));
      const [ox, oy, oz] = point(origin).map((v, j) => v + pivot.translation[j]);
      const [x, y, z] = point(offset).map((v, j) => v + mid[j]);
      const angle = lerp(pitch), c = Math.cos(angle), s = Math.sin(angle);
      return [ox + x, oy + y * c - z * s, oz + y * s + z * c, angle / rad];
    }
    const pose = at(1), eps = 1e-5;
    return {pose, rate: difference(pose, at(1 - eps), rollHz / eps)};
  });
}

// Read the staged model, including the bag. Ignore invisible bounds guards.
function packedCenter(lod) {
  const dir=path.join(cargo,'SimObjects/Misc/RR17_Pallet_Packed/model');
  const g=JSON.parse(fs.readFileSync(path.join(dir,'RR17_Pallet_Packed_LOD'+lod+'.gltf')));
  const buf=fs.readFileSync(path.join(dir,g.buffers[0].uri));
  let low=Infinity, high=-Infinity;
  for(const p of g.meshes[0].primitives) {
    if(g.materials[p.material].name==='RR17_ViewBounds')continue;
    const a=g.accessors[p.attributes.POSITION], v=g.bufferViews[a.bufferView],m=p.extras.ASOBO_primitive;
    for(let i=0;i<m.VertexCount;i++) {
      const y=buf.readFloatLE((v.byteOffset||0)+(a.byteOffset||0)+((m.BaseVertexIndex||0)+i)*v.byteStride+4);
      low=Math.min(low,y);high=Math.max(high,y);
    }
  }
  assert(Math.abs(high-1.68)<.0001 && Math.abs(low)<.0001);
  return (low+high)/2;
}
const arm=packedCenter(0);
assert.equal(arm,packedCenter(1));

function worldTrack() {
  const h = create(fs.readFileSync(path.join(cargo, 'modules/rr17_cargo.wasm')));
  const m = 111319.49, speed = 68, lat = 34.4, lon = -117.1, alt = 1530;
  h.init();
  h.height = () => 530;
  h.revealPending = true;
  Object.assign(h.avars, {'PLANE LONGITUDE': lon, 'PLANE ALTITUDE': alt, 'GROUND ALTITUDE': 530,
    'PLANE HEADING DEGREES TRUE': 0, 'PLANE PITCH DEGREES': 0, 'VELOCITY WORLD Z': speed});
  function center(o) {
    // Packed object's pivot is at skid height. Recover the visible center
    // for each tick before differentiating, including the pitch rotation.
    const a = o.pitch * rad;
    return [(o.lon - lon) * m * Math.cos(o.lat * rad),
      (o.visualAlt - alt) * .3048 + arm * Math.cos(a),
      (o.lat - h.avars['PLANE LATITUDE']) * m + arm * Math.sin(a), o.pitch];
  }
  const tracks = [], seen = new Set();
  for (let step = 0; step <= exitKey(21) * hz / rollHz + 1; step++) {
    const t = step / hz;
    h.avars['PLANE LATITUDE'] = lat + t * speed / m;
    Object.assign(h.lvars, clock(t, rollHz));
    h.tick(1 / hz);
    const visible = [...h.objects.values()].filter(o => o.visible);
    const count = 2 * Math.max(0, 1 + Math.floor((step - hz) / (3 * hz / rollHz)));
    assert.equal(visible.length, count, 'Visible load count at tick ' + step);
    if (tracks.length < count) {
      const pair = visible.filter(o => o.title.endsWith('Packed') && !seen.has(o));
      assert.equal(pair.length, 2, 'Expected two new packed loads on the exit key');
      for (const o of pair.sort((a, b) => a.lon - b.lon)) {
        seen.add(o);
        tracks.push({step, o, pose: center(o)});
      }
    }
    for (const r of tracks) if (step === r.step + 1) {
      assert(visible.includes(r.o), 'Packed object lost after one tick');
      r.rate = difference(center(r.o), r.pose, hz);
    }
  }
  assert.equal(tracks.length, 22);
  assert.equal(h.lvars.RR17_WORLD_ERRORS, 0);
  h.close();
  return tracks;
}

const world = worldTrack();
const failures = [];
for (const name of ['C17int.gltf', 'C17int_LOD01.gltf']) {
  const errors = nativeTrack(name).map(({pose, rate}, i) => {
    const p = difference(world[i].pose, pose), v = difference(world[i].rate, rate);
    return [Math.hypot(...p.slice(0, 3)), Math.hypot(...v.slice(0, 3)), Math.abs(p[3]), Math.abs(v[3])];
  });
  const labels = ['center (m)', 'velocity (m/s)', 'pitch (deg)', 'pitch rate (deg/s)'];
  const summary = [.015, .15, .02, 1].map((limit, j) => {
    const max = Math.max(...errors.map(e => e[j]));
    const slot = errors.findIndex(e => Object.is(e[j], max)) + 1;
    const result = labels[j] + ' ' + max.toFixed(5) + ' at slot ' + slot;
    if (!(max <= limit)) failures.push(name + ' ' + result + ' exceeds ' + limit);
    return result;
  });
  console.log(name, '22 exits, maximum errors', summary.join(', '));
}
assert.equal(failures.length, 0, failures.join('\n'));
console.log('PASS 22 measured handoffs against both native LODs at ' + hz + ' Hz');
