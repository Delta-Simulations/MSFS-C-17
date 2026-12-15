const assert = require('node:assert/strict');
const { rrLiveTexture: isTexture } = require('./load-ts.cjs')('mfd/Layers');
const live = [true, true, 13, 13, 'JS_BINGMAP_RR17_NATIVE_2_6_13', 1024, 1024, false];
assert.equal(isTexture(...live), true);
for (const [k, value] of [
  [0, false],
  [1, false],
  [2, 14],
  [3, 14],
  [4, 'JS_BINGMAP_RR17_NATIVE_2_6_15'],
  [4, 'image.png'],
  [4, ''],
  [5, 0],
  [6, 0],
  [7, true],
]) {
  const a = live.slice();
  a[k] = value;
  assert.equal(isTexture(...a), false, 'reject ' + k + ' ' + value);
}
console.log(
  'OFFLINE ONLY: terrain texture identity, binding, dimensions, sleep, error and native WX resources'
);

const { rrLevel, rrVideo } = require('./load-ts.cjs')('mfd/Controls');
const settings = new Map(),
  read = (k) => settings.get(k) || 0;
for (let device = 1; device <= 4; device++) {
  const key = 'L:RR17_MFD' + device;
  assert.deepEqual(rrLevel(device, read), { brightness: 1, contrast: 1 });
  settings.set(key + '_BRT', -4);
  settings.set(key + '_BKGND', 2);
  const adjusted = rrLevel(device, read);
  assert(adjusted.brightness < 1 && adjusted.brightness > 0);
  assert(adjusted.contrast > 1);
  assert.deepEqual(rrLevel((device % 4) + 1, read), { brightness: 1, contrast: 1 });
  settings.clear();
}
for (const side of ['P', 'CP']) {
  const key = 'L:RR17_' + side,
    other = side === 'P' ? 'CP' : 'P';
  assert.equal(rrVideo(2, read, side), 'TERR');
  assert.equal(rrVideo(10, read, side), 'WX');
  settings.set(key + '_VIDEO', 1);
  settings.set(key + '_PPI_TERR', 1);
  assert.equal(rrVideo(2, read, side), 'OFF');
  assert.equal(rrVideo(10, read, side), 'TERR');
  settings.set(key + '_VIDEO', 2);
  assert.equal(rrVideo(2, read, side), 'WX');
  assert.equal(rrVideo(2, read, other), 'TERR');
  assert.equal(rrVideo(10, read, other), 'WX');
  for (const mode of [0, 1, 3, 4, 5, 6, 8, 9, -1]) assert.equal(rrVideo(mode, read, side), 'OFF');
  settings.clear();
}
console.log('OFFLINE ONLY - all four BRT/BKGND pairs, both terrain and WX selectors');

const fs = require('node:fs');
const dir = require('node:path').join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/');
const xml = fs.readFileSync(dir + 'C17INT.xml', 'utf8');
const g = JSON.parse(fs.readFileSync(dir + 'C17int.gltf', 'utf8'));
// All native multi-material meshes in this 4.7.0 cockpit use a single
// packed index stream. Multiple sliced streams are unsafe to assume.
for (const m of g.meshes) {
  assert.equal(new Set(m.primitives.map(p=>p.indices)).size, 1, m.name);
}
assert(!g.accessors.some(a=>a.name?.startsWith('RR17_Rocker_')));
const bodies = g.nodes.filter(n=>g.meshes[n.mesh]?.name === 'Cube.275');
assert.equal(bodies.length,4);
for (let n = 1; n <= 4; n++) {
  for (const key of ['BRT', 'BKGND']) {
    const root = 'RR17_MFD' + n + '_' + key;
    for (const suffix of ['_INC', '_DEC']) {
      const name = root + suffix;
      const hits = g.nodes.filter((x) => x.name === name);
      assert.equal(hits.length, 1, name);
      const target = hits[0];
      assert(bodies.some(body=>body.children.includes(g.nodes.indexOf(target))));
      const primitive=g.meshes[target.mesh].primitives[0];
      assert.equal(primitive.extras.ASOBO_primitive.PrimitiveCount,2);
      assert(g.materials[primitive.material].extensions.ASOBO_material_invisible);
      const [x,y,z]=target.translation;
      assert(x>0.004075 && x<0.0044);
      assert.equal(y>0,suffix==='_INC');
      assert.equal(z<-.02,key==='BRT');
      assert(Math.abs(y)>target.scale[0]*.004194);
      assert(
        g.meshes[hits[0].mesh].primitives.every(
          (p) => g.accessors[p.indices].count === p.extras.ASOBO_primitive.PrimitiveCount * 3
        )
      );
      const pieces = xml.split('Node="' + name + '"');
      assert.equal(pieces.length, 2);
      const block = pieces[1].split('</Component>')[0];
      assert(block.includes('(&gt;L:' + root + ',number)'));
      assert(block.includes(suffix === '_INC' ? '1 +' : '1 -'));
    }
  }
}
for (const side of ['P', 'CP']) {
  for (const field of ['_VIDEO', '_PPI_TERR', '_RADAR_RANGE', '_RANGE'])
    assert(xml.includes('(&gt;L:RR17_' + side + field + ','), side + field);
}
console.log('OFFLINE ONLY - 16 physical MFD rocker targets and two map/radar panels');
