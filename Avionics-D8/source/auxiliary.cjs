'use strict';
// Delta 4.7.0 has two clock faces and two pairs of distance windows.
// The original UVs overlap. Keep the aircraft buffer intact and generate
// a separate local copy for this model, changing only the four faces' UV0.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const screens = [
  ['Cylinder.052', 0, 0, 50, 256],
  ['Cylinder.2436', 0, 0, 50, 768],
  ['BDHI 1', 1, 990, 12, 0],
  ['BDHI 1.002', 1, 990, 12, 0],
];
const clone = (v) => JSON.parse(JSON.stringify(v));
const uri = 'RR17Cockpit.bin';
function faces(g, visit) {
  for (const [name, slot, first, count, center] of screens) {
    const node = g.nodes.find((n) => n.name === name);
    const mesh = g.meshes[node.mesh];
    assert.equal(g.nodes.filter((n) => n.mesh === node.mesh).length, 1, name);
    const face = mesh.primitives[slot],
      info = face.extras.ASOBO_primitive;
    assert.equal(info.BaseVertexIndex || 0, first);
    assert.equal(info.VertexCount, count);
    assert.equal(info.PrimitiveCount, center ? 48 : 8);
    visit(face, first, count, center);
  }
}
module.exports = function auxiliary(g, xml) {
  assert.equal(g.buffers.length, 1);
  assert(['C17int.bin', uri].includes(g.buffers[0].uri));
  g.buffers[0].uri = uri;
  const texture = '$RR17_AUX';
  let material = g.materials.findIndex((m) => m.name === texture);
  if (material < 0) {
    const m = clone(g.materials.find((m) => m.name === '$INFOGAUGES'));
    material = g.materials.push({ ...m, name: texture, doubleSided: true }) - 1;
  }
  faces(g, (p) => {
    assert(['FakeDisplay', texture].includes(g.materials[p.material].name));
    p.material = material;
  });
  // The SEL and CTRL legends are part of the housing, with no individual
  // button nodes. Put one invisible click plane over each lower corner.
  const target = 'RR17_CLOCK_TARGET';
  let mesh = g.meshes.findIndex((m) => m.name === target);
  if (mesh < 0) {
    const m = clone(g.meshes.find((m) => m.name === 'Cube.062'));
    assert.equal(m.primitives.length, 1);
    assert.equal(m.primitives[0].extras.ASOBO_primitive.PrimitiveCount, 2);
    const invis = g.materials.findIndex((m) => m.name === 'Invis');
    assert(invis >= 0 && g.materials[invis].extensions.ASOBO_material_invisible);
    m.primitives[0].material = invis;
    mesh = g.meshes.push({ ...m, name: target }) - 1;
  }
  const start = '<!-- RR17 clock controls -->',
    end = '<!-- /RR17 clock controls -->';
  const parts = [start];
  for (const [side, housing] of [
    ['P', 'CLOCK'],
    ['CP', 'CLOCK.001'],
  ]) {
    const parent = g.nodes.find((n) => n.name === housing);
    for (const key of ['SEL', 'CTRL']) {
      const name = 'RR17_CLOCK_' + side + '_' + key,
        select = key === 'SEL';
      const node = {
        name,
        mesh,
        extensions: { ASOBO_unique_id: { id: name } },
        translation: [0.082, -0.098, select ? 0.073 : -0.073],
        rotation: [-0.5, -0.5, -0.5, 0.5],
        scale: [9, 1, 18],
      };
      const at = g.nodes.findIndex((n) => n.name === name);
      if (at < 0) parent.children.push(g.nodes.push(node) - 1);
      else {
        assert.deepEqual(g.nodes[at], node);
        assert(parent.children.includes(at));
      }
      const variable = 'L:' + name + ',number';
      parts.push(
        '<Component ID="' + name + '" Node="' + name + '">',
        '<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
        '<TOOLTIPID>' +
          (select ? 'SEL - UTC / LOCAL / ELAPSED' : 'CTRL - START / STOP / RESET') +
          '</TOOLTIPID>',
        '<LEFT_SINGLE_CODE>(' +
          variable +
          ') 1 + ' +
          (select ? '3' : '65536') +
          ' % (&gt;' +
          variable +
          ')</LEFT_SINGLE_CODE>',
        '</UseTemplate></Component>'
      );
    }
  }
  parts.push(end);
  const block = parts.join('\n');
  const anchor = '<Component ID="RR17_D5_1_PPI"';
  if (xml.includes(start)) {
    assert(xml.includes(end));
    xml = xml.replace(new RegExp(start + '[\\s\\S]*?' + end), () => block);
  } else {
    assert(xml.includes(anchor));
    xml = xml.replace(anchor, () => block + '\n' + anchor);
  }
  return { g, xml };
};
module.exports.uri = uri;
module.exports.remap = function remap(g, source) {
  assert.equal(g.buffers[0].uri, uri);
  assert.equal(source.length, g.buffers[0].byteLength);
  assert.equal(
    createHash('sha256').update(source).digest('hex'),
    'e9c0aa36bfae0249f98ca443ab5a2da961c4a4759e3a1056269c005370cc6943',
    'Unexpected C17int.bin. This mapping is specific to the checked Delta 4.7.0 model.'
  );
  const out = Buffer.from(source),
    data = new DataView(out.buffer, out.byteOffset, out.length);
  assert(typeof data.setFloat16 === 'function', 'Use Node.js 24 or newer');
  const offsets = new Set();
  faces(g, (face, first, count, center) => {
    assert.equal(g.materials[face.material].name, '$RR17_AUX');
    const pos = g.accessors[face.attributes.POSITION],
      uv = g.accessors[face.attributes.TEXCOORD_0];
    assert.equal(pos.bufferView, uv.bufferView);
    const view = g.bufferViews[pos.bufferView];
    assert.equal(view.buffer, 0);
    assert.equal(view.byteStride, 36);
    assert.equal(pos.componentType, 5126);
    assert.equal(uv.componentType, 5122);
    assert.equal(uv.byteOffset - pos.byteOffset, 20);
    assert.equal(uv.count, first + count);
    for (let i = first; i < first + count; i++) {
      const at = view.byteOffset + pos.byteOffset + i * view.byteStride;
      const x = source.readFloatLE(at),
        y = source.readFloatLE(at + 4),
        z = source.readFloatLE(at + 8);
      // Clock local +Z points left and +X down. On the BDHI +X is left and +Y up.
      const u = center
        ? center - (238 * z) / 0.1039
        : (x > 0 ? 256 : 768) - (440 * (x - Math.sign(x) * 0.0155365)) / 0.028777;
      const v = center ? 256 + (238 * x) / 0.1039 : 720 - (245 * (y - 0.031262)) / 0.015996;
      assert(u > 0 && u < 1024 && v > 0 && v < 1024);
      offsets.add(at + 20);
      data.setFloat16(at + 20, u / 1024, true);
      data.setFloat16(at + 22, v / 1024, true);
    }
  });
  assert.equal(offsets.size, 124);
  return out;
};
