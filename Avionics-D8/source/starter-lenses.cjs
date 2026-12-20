'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

// The existing cap has three disjoint islands, in face order. Each ASOBO
// primitive needs its own contiguous vertex block and local uint16 indices.
const regions = [
  ['RR17 Starter center', 32, 30, [0.94, 0.42, 0.057, 0.06], 0.045],
  ['Starter Cover Clear', 480, 896, [0.81, 0.095, 0.005, 0.24], 0.053],
  ['RR17 Starter bezel', 64, 64, [0.95, 0.295, 0.02, 0.42], 0.065],
];

// The outer cover and the lamp are separate surfaces. The private maps
// use the original lamp node. Delta powers each lamp independently
// through Korry_Emmis_DELTASIM, including circuit 65 and the common lamp test.
module.exports = function starterLenses(g, xml) {
  const ids = (list, pick) => list.flatMap((item, i) => pick(item) ? [i] : []);
  function unique(list, name) {
    const matches = ids(list, item => item.name === name || item.extensions?.ASOBO_unique_id?.id === name);
    assert.equal(matches.length, 1, 'Expected one ' + name);
    assert.equal(list[matches[0]].name, name);
    return matches[0];
  }
  const lamp = unique(g.materials, 'Starter light');
  const cover = unique(g.materials, 'Starter Cover Clear');
  const holder = unique(g.materials, 'Starter holder');
  const bulb = unique(g.meshes, 'Cylinder.041');
  const handle = unique(g.meshes, 'Cylinder.063');
  const shape = mesh => g.meshes[mesh].primitives.map(p =>
    [p.material, p.extras.ASOBO_primitive.VertexCount, p.extras.ASOBO_primitive.PrimitiveCount]);
  assert.deepEqual(shape(bulb), [[lamp, 495, 734]], 'Unexpected lamp mesh');
  const parts = g.meshes[handle].primitives;
  const built = parts.length === 4;
  const materials = regions.map(([name]) => {
    if (built || name === 'Starter Cover Clear') return unique(g.materials, name);
    assert(!g.materials.some(m => m.name === name), 'Partial starter lens patch');
    return null;
  });
  const glass = built ? regions.map(([, v, t], i) => [materials[i], v, t]) : [[cover, 576, 990]];
  assert.deepEqual(shape(handle), [...glass, [holder, 260, 244]], 'Unexpected handle mesh');
  let first = 0, base = 0;
  for (const part of parts) {
    const info = part.extras.ASOBO_primitive;
    assert.equal(part.mode, 4);
    assert.equal(part.indices, parts[0].indices);
    assert.deepEqual(part.attributes, parts[0].attributes);
    assert.equal(info.StartIndex || 0, first, 'Unexpected handle index range');
    assert.equal(info.BaseVertexIndex || 0, base, 'Unexpected handle vertex range');
    first += 3 * info.PrimitiveCount;
    base += info.VertexCount;
  }
  assert.equal(g.accessors[parts[0].attributes.POSITION].count, base);
  assert.equal(g.accessors[parts[0].indices].count, first);
  for (const [material, mesh] of [[lamp, bulb], ...materials.filter(i => i !== null).map(i => [i, handle])]) {
    assert.deepEqual(ids(g.meshes, m => m.primitives.some(p => p.material === material)),
      [mesh], 'Starter material shared with another mesh');
    assert.equal(g.nodes.filter(n => n.mesh === mesh).length, 4, 'Unexpected starter mesh instance');
  }
  const light = g.materials[lamp], cap = g.materials[cover];
  assert.equal(cap.alphaMode, 'BLEND');
  const image = g.textures[light.emissiveTexture.index].extensions.MSFT_texture_dds.source;
  const maps = ['RR17_STARTER_ALBD.PNG.DDS', 'RR17_STARTER_LM.PNG.DDS'];
  const mapped = g.images[image].uri === maps[1];
  assert(g.extensionsUsed.includes('ASOBO_material_kitty_glass'));
  if (!mapped) assert.equal(g.images[image].uri, 'KORRY_DIALS_DECAL_LM.PNG.DDS');
  for (const [i, uri] of maps.entries()) {
    const images = ids(g.images, m => m.uri === uri);
    assert.equal(images.length, mapped ? 1 : 0, 'Partial lens texture patch');
    if (mapped) {
      const tex = i ? light.emissiveTexture : light.pbrMetallicRoughness.baseColorTexture;
      assert.equal(g.textures[tex.index].extensions.MSFT_texture_dds.source, images[0]);
    }
  }
  const source = xml.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, '');
  function binding(id, template) {
    const node = '<NODE_ID>' + id + '</NODE_ID>';
    const parts = source.split(node);
    assert.equal(parts.length, 2, 'Expected one XML binding for ' + id);
    assert(parts[0].endsWith('<UseTemplateName="' + template + '">'), id);
    return parts[1].split('</UseTemplate>')[0];
  }
  for (let engine = 1; engine <= 4; engine++) {
    const name = 'switch_generator_starter' + (engine - 1), id = 'ENG' + engine + '_STARTER_LGT';
    const parent = unique(g.nodes, name), child = unique(g.nodes, id);
    for (const [index, key, mesh] of [[parent, name, handle], [child, id, bulb]]) {
      assert.equal(g.nodes[index].extensions.ASOBO_unique_id.id, key);
      assert.equal(g.nodes[index].mesh, mesh);
    }
    assert.deepEqual(g.nodes[parent].children, [child], name);
    const clip = g.animations[unique(g.animations, name)];
    assert.deepEqual(clip.channels, [{sampler: 0, target: {node: parent, path: 'translation'}}], name);
    const control = binding(name, 'ASOBO_ENGINE_Switch_Starter_Template');
    assert(control.includes('<ANIM_NAME>' + name + '</ANIM_NAME>') &&
      control.includes('<ID>' + engine + '</ID>'), name);
    assert.equal(binding(id, 'Korry_Emmis_DELTASIM'),
      '<TRUECODE>(A:GENERALENGSTARTER:' + engine + ',bool)1==</TRUECODE><INTENSITY>3</INTENSITY>', id);
  }
  // Validate the full set before changing any material. Keep the opaque
  // metal shafts and native pull interactions intact.
  const template = parts[built ? 1 : 0];
  const lenses = regions.map(([name, vertices, triangles, color, roughness], i) => {
    const material = materials[i] ?? (g.materials.push({...structuredClone(cap), name}) - 1);
    const lens = g.materials[material];
    lens.pbrMetallicRoughness = {baseColorFactor: color.slice(), metallicFactor: 0, roughnessFactor: roughness};
    lens.extensions = {ASOBO_material_kitty_glass: {}, ASOBO_material_shadow_options: {noCastShadow:true}};
    const part = {...structuredClone(template), material};
    const info = part.extras.ASOBO_primitive;
    delete info.BaseVertexIndex;
    delete info.StartIndex;
    info.VertexCount = vertices;
    info.PrimitiveCount = triangles;
    if (i) {
      info.StartIndex = regions.slice(0, i).reduce((n, region) => n + 3 * region[2], 0);
      info.BaseVertexIndex = regions.slice(0, i).reduce((n, region) => n + region[1], 0);
    }
    return part;
  });
  g.meshes[handle].primitives = [...lenses, parts.at(-1)];
  if (!mapped) {
    const [base, glow] = maps.map(uri => {
      const source = g.images.push({uri, name:uri.split('.')[0], extras:'ASOBO_image_converted_meta'}) - 1;
      return {index:g.textures.push({extensions:{MSFT_texture_dds:{source}}}) - 1};
    });
    light.pbrMetallicRoughness.baseColorTexture = base;
    light.emissiveTexture = glow;
  }
  Object.assign(light.pbrMetallicRoughness, {
    baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.23, roughnessFactor: 0.19,
  });
  light.emissiveFactor = [1, 0.92, 0.76];
  return {g, xml};
};

// Operate on the locally generated RR17 buffer, never the stock file.
// Preserve every complete VTX2 record and triangle, including UVs and normals.
module.exports.buffer = function buffer(g, bytes) {
  const parts = g.meshes.find(m => m.name === 'Cylinder.063').primitives;
  assert.deepEqual(parts.slice(0, -1).map(p => g.materials[p.material].name), regions.map(r => r[0]));
  const pos = g.accessors[parts[0].attributes.POSITION], idx = g.accessors[parts[0].indices];
  const view = g.bufferViews[pos.bufferView], stride = view.byteStride;
  assert.equal(stride, 36);
  assert.equal(idx.componentType, 5123);
  const start = view.byteOffset + pos.byteOffset;
  const offset = g.bufferViews[idx.bufferView].byteOffset + idx.byteOffset;
  const vertices = bytes.subarray(start, start + 576 * stride);
  const indices = bytes.subarray(offset, offset + 990 * 6);
  const sha = b => createHash('sha256').update(b).digest('hex');
  assert.equal(sha(vertices), 'c6c189c4587ef30168ee59db7204b700ebc55375c1ff203b0e4be8e9843f642c');
  assert.equal(sha(indices), '513e637c837dabf3b01d8ad72b3ee120723d3ebfb9fb5d950e5db17baf7c3592');
  const out = Buffer.from(bytes), used = new Set();
  for (const p of parts.slice(0, -1)) {
    const info = p.extras.ASOBO_primitive, local = new Map();
    for (let n = 0; n < info.PrimitiveCount * 3; ++n) {
      const at = 2 * ((info.StartIndex || 0) + n);
      const old = indices.readUInt16LE(at);
      if (!local.has(old)) {
        assert(old < 576 && !used.has(old), 'Overlapping starter regions');
        const dest = (info.BaseVertexIndex || 0) + local.size;
        vertices.copy(out, start + dest * stride, old * stride, (old + 1) * stride);
        used.add(old);
        local.set(old, local.size);
      }
      out.writeUInt16LE(local.get(old), offset + at);
    }
    assert.equal(local.size, info.VertexCount);
  }
  assert.equal(used.size, 576);
  const bulb = g.meshes.find(m => m.name === 'Cylinder.041').primitives[0];
  const xyz = g.accessors[bulb.attributes.POSITION], uv = g.accessors[bulb.attributes.TEXCOORD_0];
  const viewBulb = g.bufferViews[xyz.bufferView];
  assert.equal(xyz.count, 495);
  assert.equal(viewBulb.byteStride, stride);
  assert.equal(uv.bufferView, xyz.bufferView);
  assert.equal(uv.byteOffset - xyz.byteOffset, 20);
  const at = viewBulb.byteOffset + xyz.byteOffset;
  assert.equal(sha(bytes.subarray(at, at + 495*stride)), 'e2c8cae3cc6477cb0d6e212b59256ea0a50c52fd34595a713851a381a8445f6f');
  // Project the front of the reflector onto a private 24 mm disc.
  const dv = new DataView(out.buffer, out.byteOffset, out.length);
  for (let i=at; i<at+495*stride; i+=stride) {
    dv.setFloat16(i+20, 0.5 + bytes.readFloatLE(i)/0.024, true);
    dv.setFloat16(i+22, 0.5 - bytes.readFloatLE(i+8)/0.024, true);
  }
  return out;
};

module.exports.textures = function textures() {
  const files = new Map();
  for (const kind of ['ALBD','LM']) {
    const name = 'RR17_STARTER_' + kind + '.PNG.DDS';
    for (const part of [name, name+'.json']) {
      const data = require('node:fs').readFileSync(require('node:path').join(__dirname,'starter-glass',part));
      files.set('SimObjects/Airplanes/C17/Texture/'+part, data);
    }
  }
  return files;
};
