'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

// The lip and rear duct share a wing mesh with the inlet. The rear duct
// also shares the last ring of vertices. Give just the three inner rings
// their own UVs and leave the original vertices and all other faces alone.
const name = 'RR17_LINER';
const uri = name + '.PNG.DDS';
const stride = 36, vertices = 87, triangles = 112;
const vb = vertices * stride, ib = triangles * 6;
const regions = [
  // Engine, original wing node, first triangle, first vertex, original geometry signature.
  [1, 'C-17_wing_L_05', 1174, 954, 'eb3b0672847a330cfdc7523c4b65ef7e85a53ead9cbb01a946912ba2ee0f27d6'],
  [2, 'C-17_Wings_Root', 1619, 1362, '7a58a2078e4f74606da9e8cc67c66c39771edd968afda02dd626b7c663714987'],
  [3, 'C-17_Wings_Root', 3646, 3007, 'a2bae78126a0fe65f2bda8783c30b1b32c0d70be8c968b2ad820e35dea143623'],
  [4, 'C-17_wing_R_2', 1174, 954, '7acb8410e0af203589cd2c80c14989bc261c3bab635e532493cbfe193fc7cf6f'],
];
const offset = (g, a) => (g.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0);
function source(g, bin, [engine, parent, first, vertex, signature]) {
  const nodes = g.nodes.filter(n => n.name === parent);
  assert.equal(nodes.length, 1, parent);
  const node = nodes[0], mesh = g.meshes[node.mesh];
  assert.equal(mesh.primitives.length, 1, parent);
  assert.equal(g.nodes.filter(n => n.mesh === node.mesh).length, 1);
  const p = mesh.primitives[0], info = p.extras.ASOBO_primitive;
  const xyz = g.accessors[p.attributes.POSITION], uv = g.accessors[p.attributes.TEXCOORD_0];
  const idx = g.accessors[p.indices];
  assert.equal(g.materials[p.material].name, 'vray C-17_wings');
  assert.equal(g.bufferViews[xyz.bufferView].byteStride, stride);
  assert.equal(offset(g, uv) - offset(g, xyz), 20);
  assert.equal(idx.componentType, 5123);
  assert.equal(info.PrimitiveCount * 3, idx.count);
  assert(!info.StartIndex && !info.BaseVertexIndex && p.mode === 4);
  assert.equal(g.meshes.flatMap(m => m.primitives).filter(q => q.indices === p.indices).length, 1);
  const v = offset(g, xyz) + vertex * stride, i = offset(g, idx) + first * 6;
  const hash = createHash('sha256').update(bin.subarray(i, i + ib)).update(bin.subarray(v, v + vb));
  assert.equal(hash.digest('hex'), signature, 'Unexpected inlet geometry on engine ' + engine);
  return {node, p, xyz, idx, vertex, v, i, label: name + '_' + engine};
}

function unwrap(data, start) {
  // The original half-float U is axial. Sort each row by circumferential V
  // to avoid skew at the axial seams. The last vertex repeats the first.
  const rings = [[], [], []], min = [Infinity, Infinity, Infinity], max = min.map(v => -v);
  for (let k = 0; k < vertices; k++) {
    const base = start + k * stride;
    for (let j = 0; j < 3; j++) {
      const x = data.getFloat32(base + j * 4, true);
      min[j] = Math.min(min[j], x);
      max[j] = Math.max(max[j], x);
    }
    const u = data.getFloat16(base + 20, true);
    rings[u > .38 ? 0 : u < .375 ? 2 : 1].push({base, angle: data.getFloat16(base + 22, true)});
  }
  rings.forEach((ring, row) => {
    assert.equal(ring.length, 29);
    ring.sort((a,b) => a.angle - b.angle);
    ring.forEach(({base}, column) => {
      data.setFloat16(base + 20, column / 28, true);
      data.setFloat16(base + 22, [1/32, .64, 31/32][row], true);
    });
  });
  return {min, max};
}

module.exports = function liner(g, bin) {
  assert.equal(g.buffers[0].byteLength, bin.length);
  const prior = g.nodes.filter(n => n.name?.startsWith(name));
  if (prior.length || g.materials.some(m => m.name === name) || g.images.some(i => i.uri === uri)) {
    assert.deepEqual(prior.map(n => n.name), regions.map(r => name + '_' + r[0]));
    for (const n of prior) {
      const p = g.meshes[n.mesh].primitives[0], mat = g.materials[p.material];
      assert.equal(mat.name, name);
      assert.equal(g.accessors[p.indices].count, triangles * 3);
      const tex = g.textures[mat.pbrMetallicRoughness.baseColorTexture.index];
      assert.equal(g.images[tex.extensions.MSFT_texture_dds.source].uri, uri);
    }
    return {g, bin};
  }
  const walls = regions.map(r => source(g, bin, r));
  const start = Math.ceil(bin.length / 4) * 4, indexStart = start + vb * walls.length;
  const out = Buffer.alloc(indexStart + ib * walls.length);
  bin.copy(out);
  const data = new DataView(out.buffer, out.byteOffset, out.length);
  const image = g.images.push({name, uri, extras: 'ASOBO_image_converted_meta'}) - 1;
  const tex = g.textures.push({extensions: {MSFT_texture_dds: {source: image}}}) - 1;
  const material = g.materials.push({name, pbrMetallicRoughness: {
    baseColorTexture: {index: tex}, metallicFactor: .12, roughnessFactor: .74,
  }}) - 1;
  const vview = g.bufferViews.push({buffer: 0, name: name + '_vertices', byteOffset: start,
    byteLength: vb * walls.length, byteStride: stride, target: 34962}) - 1;
  const iview = g.bufferViews.push({buffer: 0, name: name + '_indices', byteOffset: indexStart,
    byteLength: ib * walls.length, target: 34963}) - 1;
  walls.forEach(({node, p, xyz, idx, vertex, v, i, label}, j) => {
    const base = start + j * vb;
    bin.copy(out, base, v, v + vb);
    const bounds = unwrap(data, base);
    for (let k = 0; k < ib; k += 2) {
      const local = bin.readUInt16LE(i + k) - vertex;
      assert(local >= 0 && local < vertices);
      out.writeUInt16LE(local, indexStart + j * ib + k);
    }
    const attributes = {};
    for (const [key, id] of Object.entries(p.attributes)) {
      const a = g.accessors[id];
      attributes[key] = g.accessors.push({...a, bufferView: vview, count: vertices,
        byteOffset: j * vb + offset(g, a) - offset(g, xyz), name: label + '_vertices#0_' + key,
        ...(key === 'POSITION' ? bounds : {})}) - 1;
    }
    const indices = g.accessors.push({...idx, bufferView: iview, byteOffset: j * ib,
      count: triangles * 3, name: label + '_indices#0'}) - 1;
    const mesh = g.meshes.push({name: label, primitives: [{
      attributes, indices, mode: 4, material,
      extras: {ASOBO_primitive: {PrimitiveCount: triangles, VertexType: 'VTX', VertexVersion: 2}},
    }]}) - 1;
    node.children.push(g.nodes.push({name: label, mesh, extensions: {ASOBO_unique_id: {id: label}}}) - 1);
  });
  // Remove the old faces exactly once. Descending order preserves both
  // offsets on the common inboard parent. Keep all buffer offsets stable.
  for (const {idx, p, i} of walls.sort((a,b) => b.i - a.i)) {
    const end = offset(g, idx) + idx.count * 2;
    out.copyWithin(i, i + ib, end);
    // Retain the owner's bytes in the unused tail, including when this
    // list has already been compacted once for the other inboard engine.
    bin.copy(out, end - ib, end - ib, end);
    idx.count -= triangles * 3;
    p.extras.ASOBO_primitive.PrimitiveCount -= triangles;
  }
  g.buffers[0].byteLength = out.length;
  return {g, bin: out};
};

// One wrap of the acoustic liner, front to back. Opaque paint throughout.
// The perforations are printed into the albedo, so distant mip levels
// average them out without alpha flicker or extra geometry.
module.exports.texture = function texture() {
  const width = 4096, height = 512, pixels = Buffer.alloc(width * height * 4);
  const sector = [1, -1, 2, 0, -2, 1, 0, -1];
  let seed = 1271;
  const grain = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - .5) * 5;
  };
  for (let y = 0; y < height; y++) {
    const lip = y < 52 || y >= 461;
    const band = y >= 298 && y < 317;
    const joint = Math.min(...[52, 298, 317, 461].map(k => Math.abs(y - k)));
    const base = lip ? 143 : band ? 128 : 128 - 18 * (y / height);
    const warm = lip ? 1 : band ? 3 : 9;
    for (let x = 0; x < width; x++) {
      const panel = x >> 9, edge = Math.min(x % 512, 512 - x % 512);
      let tone = base + grain() + (lip ? 0 : sector[panel]);
      if (!lip && edge < 6) tone += edge < 2 ? -29 : edge === 2 ? 9 : 3;
      if (joint < 5) tone += joint < 2 ? -28 : joint === 2 ? 10 : 2;
      if (!lip && !band && joint >= 8 && edge >= 10) {
        const dx = ((x + ((y >> 2) & 1) * 2) % 4) - 1.5, dy = (y % 4) - 1.5;
        if (dx * dx + dy * dy < 1) tone -= dy < 0 ? 34 : 25;
      }
      const at = (y * width + x) * 4;
      pixels[at] = Math.round(tone + warm);
      pixels[at+1] = Math.round(tone);
      pixels[at+2] = Math.round(tone - warm * 1.35);
      pixels[at+3] = 255;
    }
  }
  return {name, width, height, pixels};
};
