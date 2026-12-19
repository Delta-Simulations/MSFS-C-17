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
const right = 'RR17_CAT_RIGHT';
const originalPose = [-0.11233631521463394, 0, 0, 0.9936702847480774];
const re = /<!-- RR17 approach category -->[\s\S]*?<!-- \/RR17 approach category -->\r?\n/g;
const bare = input.replace(re, '');
// Exercise clean builds and migrations even after the overlay has been rebuilt.
function withoutCategory(model) {
  const target = model.nodes.findIndex((n) => n.name === hit);
  const other = model.nodes.findIndex((n) => n.name === right);
  return JSON.stringify({
    ...model,
    animations: model.animations.filter((a) => a.name !== id),
    meshes: model.meshes.filter((m) => m.name !== hit),
    nodes: model.nodes.filter(n => ![hit,right].includes(n.name)).map(n => n.name === 'PILOT ID.002' ?
      { ...n, children: n.children.filter(i => i !== target && i !== other) } :
      n.name === id ? { ...n, rotation: originalPose } : n),
  });
}
// Keep the category nodes last in this migration fixture. New cockpit controls
// may have been appended after them, and migrations create nodes at the tail.
function moveLast(list, predicate, references) {
  const index=list.findIndex(predicate);
  assert(index>=0);
  const move=i=>i===index?list.length-1:i>index?i-1:i;
  list.push(list.splice(index,1)[0]);
  references(move);
}
for (const name of [hit,right]) moveLast(g.nodes,n=>n.name===name,move=>{
  for(const n of g.nodes)if(n.children)n.children=n.children.map(move);
  for(const a of g.animations)for(const c of a.channels)c.target.node=move(c.target.node);
  for(const s of g.scenes)if(s.nodes)s.nodes=s.nodes.map(move);
});
moveLast(g.meshes,m=>m.name===hit,move=>{
  for(const n of g.nodes)if(n.mesh!==undefined)n.mesh=move(n.mesh);
});
const before = withoutCategory(g);
const { xml } = category(g, input);
const nodeIndex = g.nodes.findIndex((n) => n.name === id);
const other = g.nodes.findIndex(n => n.name === right);
const ap = g.animations.find((a) => a.name === 'Switch_AP');
const clip = { name: id, channels: [{ sampler: 0, target: { node: nodeIndex, path: 'rotation' } }], samplers: ap.samplers };
assert(!g.animations.some(a => a.name === id || a.channels.some(c => [nodeIndex,other].includes(c.target.node))));
assert.equal(g.nodes[nodeIndex].mesh, g.nodes[other].mesh);
assert.deepEqual(g.nodes[nodeIndex].translation, g.nodes[other].translation);
for (const [i, sign] of [[nodeIndex,-1], [other,1]]) {
  assert.deepEqual(g.nodes[i].rotation, [sign * Math.sin(Math.PI/24), 0, 0, Math.cos(Math.PI/24)]);
}
assert.notEqual(ap.channels[0].target.node, nodeIndex);
assert.equal(withoutCategory(g), before);
const targetIndex = g.nodes.findIndex((n) => n.name === hit);
const target = g.nodes[targetIndex];
const mount = g.nodes.find((n) => n.name === 'PILOT ID.002');
assert.deepEqual(mount.children, [nodeIndex, targetIndex, other]);
assert.equal(target.extensions.ASOBO_unique_id.id, hit);
assert(!g.animations.some((a) => a.channels.some((c) => c.target.node === targetIndex)));
const plane = g.meshes[target.mesh].primitives[0];
assert(g.materials[plane.material].extensions.ASOBO_material_invisible);
assert.equal(plane.extras.ASOBO_primitive.PrimitiveCount, 2);
const pos = g.accessors[plane.attributes.POSITION];
const local = (v) => v.map((n, k) => n * target.scale[k] + target.translation[k]);
const low = local(pos.min), high = local(pos.max);
assert(low.every((n,k) => Math.abs(n - [-0.009, 0.0125, -0.011][k]) < 1e-7));
assert(high.every((n,k) => Math.abs(n - [0.009, 0.0125, 0.011][k]) < 1e-7));
assert(low[1] > 0.01091, 'Target must sit in front of the panel collision');
assert(xml.replace(re, '') === bare);
const rebuilt = category(JSON.parse(before), bare);
assert(rebuilt.xml === xml);
assert.deepEqual(rebuilt.g.nodes[other], g.nodes[other]);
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
// Check migration from the previous invisible, boxed click area, too.
const prior = JSON.parse(JSON.stringify(g));
const original = prior.meshes.find((m) => m.name === 'C-17_Globemaster_Lod1_obj.32510').primitives[0];
const bounds = prior.accessors[original.attributes.POSITION];
prior.meshes[target.mesh].primitives[0] = { ...original, material: plane.material };
const scale = [0.013, 0.018, 0.022].map((v, i) => v / (bounds.max[i] - bounds.min[i]));
prior.nodes[targetIndex].scale = scale;
prior.nodes[targetIndex].translation = [0, 0.020, 0].map((v,i) => v - scale[i] * (bounds.min[i] + bounds.max[i]) / 2);
const nl = xml.includes('\r\n') ? '\r\n' : '\n';
const animated = [
  '<!-- RR17 approach category -->',
  '<Component ID="RR17_CAT_LEVER" Node="' + id + '">',
  '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
  '    <ANIM_NAME>' + id + '</ANIM_NAME>',
  '    <ANIM_LENGTH>100</ANIM_LENGTH>',
  '    <ANIM_CODE>(L:RR17_CAT_II, Bool) ! 100 *</ANIM_CODE>',
  '  </UseTemplate>',
];
const proxy = animated.concat(['</Component>', '<Component ID="' + hit + '" Node="' + hit + '">',
   '  <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
   '    <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
   '    <LEFT_SINGLE_CODE>(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)</LEFT_SINGLE_CODE>',
   '  </UseTemplate>', '</Component>', '<!-- /RR17 approach category -->', '']).join(nl);
prior.nodes.pop();
prior.nodes[g.nodes.indexOf(mount)].children.pop();
prior.nodes[nodeIndex].rotation = originalPose;
prior.animations.push(clip);
assert.equal(category(prior, xml.replace(re, proxy)).xml, xml);
assert.deepEqual(prior.nodes[targetIndex], target);
assert.deepEqual(prior.meshes[target.mesh], g.meshes[target.mesh]);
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
assert(block.includes('<Component ID="RR17_CAT_LEVER_I" Node="' + id + '">'));
assert(block.includes('<Component ID="RR17_CAT_LEVER_II" Node="' + right + '">'));
assert(!block.includes('<ANIM_'));
assert(block.includes('<Component ID="' + hit + '" Node="' + hit + '">'));
assert(block.includes('<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">'));
assert.equal(block.match(/&gt;L:RR17_CAT_II/g).length, 3);
assert(!block.includes('M:Event') && !block.includes('GENERIC_Toggle') && !block.includes('Switch_AP'));
assert(!block.includes('K:') && !block.includes('H:'));
const controls = Array.from(block.matchAll(/<Component ID="([^"]+)" Node="([^"]+)">([\s\S]*?)<\/Component>/g));
assert.deepEqual(controls.map((c) => c[2]), [id, right, hit]);
const poseCodes = controls.slice(0,2).map(c => c[3].match(/<VISIBILITY_CODE>(.*?)<\/VISIBILITY_CODE>/)[1]);
assert.deepEqual(poseCodes, ['(L:RR17_CAT_II, Bool) !', '(L:RR17_CAT_II, Bool)']);
for (const [i, interaction] of controls.entries()) {
  const code = interaction[3];
  assert.equal(code.match(/<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">/g)?.length, 1);
  assert(code.includes('<TOOLTIP_TITLE>CAT I / CAT II</TOOLTIP_TITLE>'));
  assert(code.includes('<HIGHLIGHT_NODE_ID>' + interaction[2] + '</HIGHLIGHT_NODE_ID>'));
  const lines = code.match(/<LEFT_SINGLE_CODE>([\s\S]*?)<\/LEFT_SINGLE_CODE>/)[1].trim().split(/\s*\r?\n\s*/);
  assert.deepEqual(lines, [
    ['1', '0', '(L:RR17_CAT_II, Bool) !'][i] + ' (&gt;L:RR17_CAT_II, Bool)',
    [1,3,2][i] + ' (&gt;L:RR17_CAT_TARGET, number)',
    '(L:RR17_CAT_CLICKS, number) 1 + 65536 % (&gt;L:RR17_CAT_CLICKS, number)',
  ]);
}
const oldLever = JSON.parse(JSON.stringify(g));
oldLever.nodes.pop();
oldLever.nodes[g.nodes.indexOf(mount)].children.pop();
oldLever.nodes[nodeIndex].rotation = originalPose;
oldLever.animations.push(clip);
const oldHandler = controls[2][3].trimEnd().replace(/^\s+/, '  ').replace(hit,id);
const oldCode = animated.concat([oldHandler.replace('2 (&gt;L:RR17_CAT_TARGET','1 (&gt;L:RR17_CAT_TARGET'),
  '</Component>', '<Component ID="' + hit + '" Node="' + hit + '">', oldHandler, '</Component>',
  '<!-- /RR17 approach category -->','']).join(nl);
assert.equal(category(oldLever, xml.replace(re,oldCode)).xml, xml);
assert.deepEqual(oldLever,g);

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
  const corners = vertices(plane).map(local);
  assert.equal(new Set(corners.map((p) => p.join(','))).size, 4);
  assert(corners.every((p) => p.every((v,k) => Math.min(Math.abs(v-low[k]), Math.abs(v-high[k])) < 1e-7)));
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
    if (i === 0 || i === 100) {
      const pose = g.nodes[i === 0 ? other : nodeIndex].rotation;
      assert(Math.abs(qx - pose[0]) + Math.abs(qw - pose[3]) < 1e-5, 'Detent must match clip endpoint');
    }
    const axisX = 2 * (x * y - z * w) * (1 - 2 * qx * qx) + 2 * (x * z + y * w) * 2 * qx * qw;
    if (i === 0) assert(axisX < -0.25, 'CAT II points right');
    if (i === 100) assert(axisX > 0.25, 'CAT I points left');
    assert(axisX > previous);
    previous = axisX;
    const cos = 1 - 2 * qx * qx, sin = 2 * qx * qw;
    let covered = 0;
    for (const [px, py, pz] of pts) {
      const vertex = [tx + px, ty + py * cos - pz * sin, tz + py * sin + pz * cos];
      if (vertex[1] <= high[1]) continue; // Behind the flat secondary target.
      assert([0,2].every((k) => vertex[k] >= low[k] && vertex[k] <= high[k]), 'Lever footprint at frame ' + i);
      covered++;
    }
    assert(covered > 0);
  }
  console.log('OFFLINE ONLY - CAT I left and CAT II right, lever ahead of backing in all 101 frames');
}
console.log('OFFLINE ONLY - SDK Lock/Legacy template, isolated local signal, migration and repeat generation');
