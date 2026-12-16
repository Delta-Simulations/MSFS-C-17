'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const category = require('../source/category.cjs');
const model = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (name) => fs.readFileSync(path.join(model, name), 'utf8');
const g = JSON.parse(read('C17int.gltf'));
const input = read('C17INT.xml');
const id = 'Switch_CPIT_EPC_FLOOD.016';
const hit = 'RR17_CAT_SELECTOR';
const re = /<!-- RR17 approach category -->[\s\S]*?<!-- \/RR17 approach category -->\r?\n/g;
const bare = input.replace(re, '');
// Exercise clean builds and migrations even after the overlay has been rebuilt.
function withoutCategory(model) {
  const target = model.nodes.findIndex((n) => n.name === hit);
  return JSON.stringify({
    ...model,
    animations: model.animations.filter((a) => a.name !== id),
    meshes: model.meshes.filter((m) => m.name !== hit),
    nodes: model.nodes.filter((n) => n.name !== hit).map((n) => n.name === 'PILOT ID.002' ?
      { ...n, children: n.children.filter((i) => i !== target) } : n),
  });
}
const before = withoutCategory(g);
const { xml } = category(g, input);
const nodeIndex = g.nodes.findIndex((n) => n.name === id);
const clip = g.animations.find((a) => a.name === id);
assert.deepEqual(clip.channels, [{ sampler: 0, target: { node: nodeIndex, path: 'rotation' } }]);
const ap = g.animations.find((a) => a.name === 'Switch_AP');
assert.deepEqual(clip.samplers, ap.samplers);
assert.notEqual(ap.channels[0].target.node, nodeIndex);
assert.equal(withoutCategory(g), before);
const targetIndex = g.nodes.findIndex((n) => n.name === hit);
const target = g.nodes[targetIndex];
const mount = g.nodes.find((n) => n.name === 'PILOT ID.002');
assert.deepEqual(mount.children, [nodeIndex, targetIndex]);
assert.equal(target.extensions.ASOBO_unique_id.id, hit);
assert(!g.animations.some((a) => a.channels.some((c) => c.target.node === targetIndex)));
const box = g.meshes[target.mesh].primitives[0];
assert(g.materials[box.material].extensions.ASOBO_material_invisible);
const pos = g.accessors[box.attributes.POSITION];
const local = (v) => v.map((n, k) => n * target.scale[k] + target.translation[k]);
const low = local(pos.min), high = local(pos.max);
assert(low.every((n,k) => Math.abs(n - [-0.0065, 0.011, -0.011][k]) < 1e-7));
assert(high.every((n,k) => Math.abs(n - [0.0065, 0.029, 0.011][k]) < 1e-7));
assert(xml.replace(re, '') === bare);
const rebuilt = category(JSON.parse(before), bare);
assert(rebuilt.xml === xml);
assert.deepEqual(rebuilt.g.animations.find((a) => a.name === id), clip);
assert(withoutCategory(rebuilt.g) === before);
const legacy = [
  '<!-- RR17 approach category -->',
  '<UseTemplate Name="GENERIC_Toggle_Switch_Template">',
  '  <ANIM>(L:RR17_CAT_II, Bool) ! 100 *</ANIM>',
  '  <NODE_ID>' + id + '</NODE_ID>',
  '  <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
  '  <INTERACT_CODE>(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)</INTERACT_CODE>',
  '</UseTemplate>',
  '<!-- /RR17 approach category -->', '',
].join(xml.includes('\r\n') ? '\r\n' : '\n');
const old = JSON.parse(before);
old.animations.push(clip);
const migrated = category(old, xml.replace(re, legacy));
assert(migrated.xml === xml && JSON.stringify(old) === JSON.stringify(rebuilt.g));
const snapshot = JSON.stringify(g);
assert(category(g, xml).xml === xml);
assert(JSON.stringify(g) === snapshot);
assert.throws(() => category(g, bare + bare), /anchor/);
assert.throws(() => category(g, xml.replace('CAT I / CAT II', 'UNRELATED')), /Existing CAT binding/);
assert.throws(() => category(g, xml + legacy), /Existing CAT binding/);
const foreign = JSON.parse(snapshot);
foreign.nodes[targetIndex].translation[2] += 0.01;
assert.throws(() => category(foreign, xml), /Existing CAT target node/);
const wrong = JSON.parse(before);
wrong.nodes.find((n) => n.name === 'PILOT ID.002').translation[0] += 0.1;
assert.throws(() => category(wrong, bare));
const collision = JSON.parse(before);
collision.animations.push({ ...clip, name: 'Other animation' });
assert.throws(() => category(collision, bare));

const [block] = xml.match(re);
assert(block.includes('<Component ID="RR17_CAT_LEVER" Node="' + id + '">'));
assert(block.includes('<ANIM_NAME>' + id + '</ANIM_NAME>'));
assert(block.includes('<Component ID="' + hit + '" Node="' + hit + '">'));
assert(block.includes('<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">'));
assert.equal(block.match(/&gt;L:RR17_CAT_II/g).length, 1);
assert(!block.includes('M:Event') && !block.includes('GENERIC_Toggle') && !block.includes('Switch_AP'));
assert(!block.includes('K:') && !block.includes('H:'));
const control = block.match(/<LEFT_SINGLE_CODE>(.*?)<\/LEFT_SINGLE_CODE>/)[1];
const animation = block.match(/<ANIM_CODE>(.*?)<\/ANIM_CODE>/)[1];
assert.equal(control, '(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)');
assert.equal(animation, '(L:RR17_CAT_II, Bool) ! 100 *');

// Optional read-only orientation check against the owner's Delta cockpit buffer.
if (process.argv[2]) {
  const data = fs.readFileSync(process.argv[2]);
  const a = g.accessors[clip.samplers[0].output];
  const view = g.bufferViews[a.bufferView];
  function vertices(geometry) {
    const positions = g.accessors[geometry.attributes.POSITION];
    const v = g.bufferViews[positions.bufferView];
    return Array.from({ length: positions.count }, (_, i) => {
      const base = (v.byteOffset || 0) + (positions.byteOffset || 0) + i * (v.byteStride || 12);
      return [0, 4, 8].map((offset) => data.readFloatLE(base + offset));
    });
  }
  const corners = vertices(box).map(local);
  assert.equal(new Set(corners.map((p) => p.join(','))).size, 8);
  assert(corners.every((p) => p.every((v,k) => v === low[k] || v === high[k])));
  const lever = g.nodes[nodeIndex];
  const pts = vertices(g.meshes[lever.mesh].primitives[0]);
  const [tx, ty, tz] = lever.translation;
  const [x, y, z, w] = mount.rotation;
  const baseX = g.nodes.find((n) => n.name === 'BUTTON_AD').translation[0];
  assert(baseX > g.nodes.find((n) => n.name === 'BUTTON_EPR').translation[0]);
  // Rotate the local +Y lever axis about X and project it through the mount.
  let previous = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const start = (view.byteOffset || 0) + (a.byteOffset || 0) + i * (view.byteStride || 16);
    const [qx, qy, qz, qw] = [0, 4, 8, 12].map((off) => data.readFloatLE(start + off));
    assert(Math.abs(qy) + Math.abs(qz) < 1e-5);
    const axisX = 2 * (x * y - z * w) * (1 - 2 * qx * qx) + 2 * (x * z + y * w) * 2 * qx * qw;
    if (i === 0) assert(axisX < -0.25, 'CAT II points right');
    if (i === 100) assert(axisX > 0.25, 'CAT I points left');
    assert(axisX > previous);
    previous = axisX;
    const cos = 1 - 2 * qx * qx, sin = 2 * qx * qw;
    let covered = 0;
    for (const [px, py, pz] of pts) {
      const vertex = [tx + px, ty + py * cos - pz * sin, tz + py * sin + pz * cos];
      if (vertex[1] < 0.011) continue; // inside the mount
      assert(vertex.every((v,k) => v >= low[k] && v <= high[k]), 'Exposed lever at frame ' + i);
      covered++;
    }
    assert(covered > 0);
  }
  console.log('OFFLINE ONLY - CAT I left and CAT II right with click coverage across 101 animation samples');
}
console.log('OFFLINE ONLY - SDK Lock/Legacy template, isolated local signal, migration and repeat generation');
