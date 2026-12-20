'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const patch = require('../source/dashboard-materials.cjs');
const file = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17int.gltf');
const raw = fs.readFileSync(file, 'utf8');
const before = JSON.parse(raw);
const g = JSON.parse(raw);
const groups = patch(g);
const owners = new Map();
const expectCounts = { AFCS: 96, PILOT: 10, COPILOT: 10, OH: 7 };
for (const [key, count] of Object.entries(expectCounts)) {
  const names = groups[key];
  assert.equal(names.length, count);
  for (const name of names) {
    const face = name === 'OH DECAL TEST';
    const base = g.materials.find((m) => m.name === (face ? 'PANEL OH DECAL' : 'Panels_Text_Decals'));
    const expected = JSON.parse(JSON.stringify(base));
    delete expected.extensions.ASOBO_material_blend_gbuffer;
    expected.name = 'RR17 dashboard ' + (face ? 'OH face' : key) + ' legends';
    expected.emissiveFactor = [0.22, 1, 0.18];
    const material = g.materials.findIndex((m) => m.name === expected.name);
    assert.deepEqual(g.materials[material], expected);
    assert(!owners.has(name), name);
    owners.set(name, key);
    const node = g.nodes.find((n) => n.name === name);
    assert.equal(g.meshes[node.mesh].primitives[0].material, material, name);
  }
}
assert.deepEqual(groups.OH, ['OH DECAL TEST', 'Decal_buttons.001', 'Decal_buttons.002', 'Decal_buttons.003',
  'Decal_buttons.004', 'Decal_buttons.005', 'Decal_buttons.006']);
for (const node of g.nodes) {
  if (/^(KORRY_|WAP_Disp|OH_DISP_BACKLIGHT|ENG\d_STARTER_LGT)/i.test(node.name)) assert(!owners.has(node.name));
}
// Both HUD brightness legends, PANEL/FLOOD, CNC bezels, EPR/AFCS selector
// panel, shared main panel and the four PFD/MFD bezels.
for (const [key, ids] of Object.entries({
  PILOT: [14, 20, 22, 62], COPILOT: [19, 38, 25, 40],
  AFCS: [10, 15, 18, 21, 23, 24, 31, 37],
})) {
  for (const id of ids) assert.equal(owners.get('DecalSheetNew.0' + id), key);
}
for (const name of ['Cube.441', 'Cube.442', 'Cube.209', 'Cube.210', 'AFCS_PNL_BACKLIGHT']) {
  assert.equal(owners.get(name), 'AFCS');
}
const affected = new Set(g.nodes.filter((n) => owners.has(n.name)).map((n) => n.mesh));
for (const node of g.nodes) {
  if (affected.has(node.mesh)) assert(owners.has(node.name), node.name);
}
// Check that only the material index changed on a selected primitive.
for (const [i, mesh] of g.meshes.entries()) {
  if (affected.has(i)) before.meshes[i].primitives[0].material = mesh.primitives[0].material;
  assert.deepEqual(mesh, before.meshes[i]);
}
for (const [key, value] of Object.entries(before)) {
  if (!['meshes', 'materials', 'animations'].includes(key)) assert.deepEqual(g[key], value, key);
}
assert.deepEqual(g.materials.slice(0, before.materials.length), before.materials);
assert.equal(g.materials.filter((m) => m.name.startsWith('RR17 dashboard ')).length, 5);

// Resolve the sampler by value so renumbering a retained legacy channel
// cannot silently redirect a needle, button, or unrelated dimmer.
const counts = {
  AFCS_PNL_BACKLIGHT: 15, PILOT_PNL_BACKLIGHT: 2, CoPILOT_PNL_BACKLIGHT: 0,
  PEDESTAL_PNL_BACKLIGHT: 66, OH_PNL_BACKLIGHT: 29,
};
assert.deepEqual(g.animations.filter((a) => !(a.name in counts)), before.animations.filter((a) => !(a.name in counts)));
for (const [name, count] of Object.entries(counts)) {
  const old = before.animations.find((a) => a.name === name);
  const current = g.animations.find((a) => a.name === name);
  const kept = (old?.channels || []).filter((c) => !owners.has(g.nodes[c.target.node].name));
  assert.equal(kept.length, count, name);
  if (!count) {
    assert(!current, name);
    continue;
  }
  assert.equal(current.channels.length, count);
  current.channels.forEach((c, i) => {
    assert.deepEqual(c.target, kept[i].target);
    assert.deepEqual(current.samplers[c.sampler], old.samplers[kept[i].sampler]);
  });
}
const snapshot = JSON.stringify(g);
assert.deepEqual(patch(g), groups);
assert(JSON.stringify(g) === snapshot, 'Repeated migration changed the model');
// On pre-overhead input, replay the previous dashboard-only preview by
// restoring the original overhead clip and surfaces. Both paths must converge.
const overhead = before.animations.find((a) => a.name === 'OH_PNL_BACKLIGHT');
if (overhead.channels.length === 36) {
  const preview = JSON.parse(snapshot);
  preview.animations[preview.animations.findIndex((a) => a.name === overhead.name)] = overhead;
  preview.materials.splice(-2);
  for (const name of groups.OH) {
    const i = preview.nodes.find((n) => n.name === name).mesh;
    const originalName = name === 'OH DECAL TEST' ? 'PANEL OH DECAL' : 'Panels_Text_Decals';
    preview.meshes[i].primitives[0].material = preview.materials.findIndex((m) => m.name === originalName);
  }
  assert.deepEqual(patch(preview), groups);
  assert(JSON.stringify(preview) === snapshot, 'Overhead upgrade differs from clean generation');
}
const collision = JSON.parse(raw);
collision.nodes.push({ name: 'Other owner', mesh: collision.nodes.find((n) => n.name === 'DecalSheetNew.014').mesh });
const original = JSON.stringify(collision);
assert.throws(() => patch(collision), /Dashboard mesh also used/);
assert(JSON.stringify(collision) === original, 'Rejected model partially mutated');
console.log('OFFLINE ONLY - 116 dashboard and 7 overhead legends, preserved UVs, shared meshes, dimmers and lamp channels');
