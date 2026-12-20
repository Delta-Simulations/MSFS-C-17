'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const liner = require('../source/liner.cjs');

const {name, width, height, pixels} = liner.texture();
assert.equal(name, 'RR17_LINER');
assert.equal(width, 4096);
assert.equal(height, 512);
assert.equal(pixels.length, width * height * 4);
assert(pixels.equals(liner.texture().pixels));
let sum = 0, low = 255, high = 0;
for (let i = 0; i < pixels.length; i += 4) {
  assert.equal(pixels[i + 3], 255);
  sum += pixels[i + 1];
  low = Math.min(low, pixels[i + 1]);
  high = Math.max(high, pixels[i + 1]);
}
const average = sum / (width * height);
assert(average > 100 && average < 125 && low > 35 && high < 180);
const sample = (x, y) => pixels[4 * (y * width + x) + 1];
assert(sample(257, 121) < sample(256, 121) - 20, 'Perforation contrast');
assert(sample(512, 163) < sample(514, 163) - 26, 'Panel seam');
assert(sample(128, 52) < sample(128, 54) - 20, 'Lip seam');
assert.throws(() => liner({buffers: [{byteLength: 4}]}, Buffer.alloc(3)));
console.log('OFFLINE ONLY - repeatable opaque liner texture, seams, perforation bands and tone');

function verify(stock, bytes) {
  const raw = Buffer.from(bytes), g = structuredClone(stock);
  const before = bytes.length;
  const result = liner(g, bytes);
  assert.equal(result.g, g);
  assert(raw.equals(bytes), 'Input buffer changed');
  assert.equal(result.bin.length, Math.ceil(before / 4) * 4 + 4 * (87 * 36 + 336 * 2));
  assert.equal(g.buffers[0].byteLength, result.bin.length);
  assert.equal(g.nodes.length, stock.nodes.length + 4);
  assert.equal(g.meshes.length, stock.meshes.length + 4);
  assert.equal(g.materials.length, stock.materials.length + 1);
  assert.equal(g.images.at(-1).uri, 'RR17_LINER.PNG.DDS');
  assert.deepEqual(g.animations, stock.animations);
  const lookup = (model, id) => {
    const a = model.accessors[id], v = model.bufferViews[a.bufferView];
    return (v.byteOffset || 0) + (a.byteOffset || 0);
  };
  const list = (model, buf, p) => {
    const start = lookup(model, p.indices);
    assert.equal(model.accessors[p.indices].count, p.extras.ASOBO_primitive.PrimitiveCount * 3);
    return Array.from({length: model.accessors[p.indices].count}, (_, i) => buf.readUInt16LE(start + i * 2));
  };
  const compact = new Map();
  for (const [engine, parent, first, vertex] of [
    [1, 'C-17_wing_L_05', 1174, 954], [2, 'C-17_Wings_Root', 1619, 1362],
    [3, 'C-17_Wings_Root', 3646, 3007], [4, 'C-17_wing_R_2', 1174, 954],
  ]) {
    const mount = g.nodes.find(n => n.name === parent);
    const index = g.nodes.findIndex(n => n.name === name + '_' + engine);
    assert(mount.children.includes(index), 'Must move with the original wing section');
    const node = g.nodes[index];
    assert(!node.translation && !node.scale && !node.rotation && !node.matrix);
    const p = g.meshes[node.mesh].primitives[0], old = stock.meshes[mount.mesh].primitives[0];
    assert.equal(g.materials[p.material].name, name);
    const original = list(stock, bytes, old), local = list(g, result.bin, p);
    assert.deepEqual(local.map(n => n + vertex), original.slice(first * 3, first * 3 + 336));
    assert.equal(new Set(local).size, 87);
    if (!compact.has(mount.mesh)) compact.set(mount.mesh, original);
    compact.get(mount.mesh).fill(-1, first * 3, first * 3 + 336);
    const from = lookup(stock, old.attributes.POSITION) + vertex * 36;
    const to = lookup(g, p.attributes.POSITION);
    const view = new DataView(result.bin.buffer, result.bin.byteOffset, result.bin.length);
    const coords = [];
    for (let j = 0; j < 87; j++) {
      const source = bytes.subarray(from + 36*j, from + 36*j + 36);
      const dest = result.bin.subarray(to + 36*j, to + 36*j + 36);
      assert(source.subarray(0, 20).equals(dest.subarray(0, 20)), 'Position or normal changed');
      assert(source.subarray(24).equals(dest.subarray(24)), 'Secondary UV or color changed');
      coords.push([20,22].map(k => view.getFloat16(to + j * 36 + k, true)));
    }
    assert.equal(new Set(coords.map(x => x.join(','))).size, 87);
    assert.equal(new Set(coords.map(x => x[1])).size, 3);
    for (let i = 0; i < local.length; i += 3) {
      const u = local.slice(i, i + 3).map(v => coords[v][0]);
      assert(Math.abs(Math.max(...u) - Math.min(...u) - 1/28) < .001, 'UV seam crossed');
    }
  }
  for (const [mesh, original] of compact) {
    const p = g.meshes[mesh].primitives[0];
    assert.deepEqual(list(g, result.bin, p), original.filter(i => i !== -1));
    const off = lookup(g, p.indices), end = off + g.accessors[p.indices].count * 2;
    result.bin.copy(raw, off, off, end);
  }
  assert(raw.equals(result.bin.subarray(0, before)), 'Changed existing geometry outside inlet draw lists');
  const snapshot = JSON.stringify(g);
  assert.equal(liner(g, result.bin).bin, result.bin);
  assert.equal(JSON.stringify(g), snapshot);
  const damaged = Buffer.from(bytes);
  const root = stock.nodes.find(n => n.name === 'C-17_Wings_Root');
  damaged[lookup(stock, stock.meshes[root.mesh].primitives[0].indices) + 3646 * 6] ^= 1;
  assert.throws(() => liner(structuredClone(stock), damaged), /Unexpected inlet geometry/);
}
if (process.argv[2]) {
  const stock = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const bin = fs.readFileSync(process.argv[3] || path.join(path.dirname(process.argv[2]), stock.buffers[0].uri));
  verify(stock, bin);
  const withExtra = Buffer.concat([bin, Buffer.alloc(193, 17)]);
  stock.buffers[0].byteLength = withExtra.length;
  verify(stock, withExtra);
  console.log('OFFLINE ONLY - 448 original wall faces, UV continuity, unchanged cowl and rear duct, four flex parents');
}
