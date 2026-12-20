'use strict';
const assert = require('node:assert/strict');

// These are the printed surfaces, not the underlying keys, lamps or glass.
// Use Delta's unique IDs instead of material-wide selection: the same sheet
// is also used on the overhead, pedestal and elsewhere in the airframe.
const numbered = (stem, ids) => ids.map((n) => stem + '.' + String(n).padStart(3, '0'));
const decals = (...ids) => numbered('DecalSheetNew', ids);
function bezel(n) {
  const start = 5 * (n - 1);
  return [
    ...decals(21 + n), ...numbered('ControlsPFD', [2 * n - 1]),
    ...numbered('ButtonsPFD', [1, 2, 3, 4, 5].map((key) => start + key)),
  ];
}
function dashboardGroups() {
  return {
    AFCS: [
      // Selector legends, four cap markings and nineteen switch faces.
      ...decals(10, 27, 28, 29, 30, 41, 42, 43, 44, 45, 47, 48, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59),
      'AFCS_PNL_BACKLIGHT', 'AFCS_PNL_BACKLIGHT.001',
      // Left and right CNC lettering. Some key faces share meshes within a unit.
      ...decals(11, 12, 15, 16, 17, 18),
      ...numbered('Cube', [
        312, 323, 381, 346, 407, 412, 434, 420, 428, 410, 443, 449, 451,
        453, 458, 460, 390, 441, 442, 405, 16, 424,
        107, 116, 122, 120, 127, 168, 186, 1, 182, 128, 190, 191, 193,
        194, 197, 198, 124, 209, 210, 125, 176, 180,
      ]),
      // .021 spans both seats as a single mesh. Keep the common face,
      // engine rating controls, gear panel and inner bezels on the center knob.
      ...decals(21, 31, 32, 33, 34, 35, 36, 37), ...bezel(2), ...bezel(3),
    ],
    // HUD brightness, PANEL/FLOOD, instrument legends and outboard bezel.
    PILOT: [...decals(14, 20, 62), ...bezel(1)],
    COPILOT: [...decals(19, 38, 40), ...bezel(4)],
    // The overhead face has its own atlas. Only the six WAP keys are
    // separate printed legends. Korry windows are controlled by lamp state.
    OH: ['OH DECAL TEST', ...numbered('Decal_buttons', [1, 2, 3, 4, 5, 6])],
  };
}

// As in pedestal.cjs, the new per-node brightness bindings must not have a
// second writer in the old material animations. Keep the remaining samplers,
// including unrelated moving gauge parts, with their original targets.
function migrateDimmers(animations, selected, dashboardDone, overheadDone) {
  const counts = new Map([
    ['AFCS_PNL_BACKLIGHT', dashboardDone ? 0 : 73], ['PILOT_PNL_BACKLIGHT', dashboardDone ? 0 : 3],
    ['CoPILOT_PNL_BACKLIGHT', dashboardDone ? 0 : 2], ['PEDESTAL_PNL_BACKLIGHT', dashboardDone ? 0 : 38],
    ['OH_PNL_BACKLIGHT', overheadDone ? 0 : 7],
  ]);
  const removed = new Set();
  const result = [];
  for (const anim of animations) {
    if (!counts.has(anim.name)) {
      result.push(anim);
      continue;
    }
    const keep = anim.channels.filter(({ target }) => {
      if (!selected.has(target.node)) return true;
      assert.equal(target.path, 'rotation', 'Unexpected dashboard animation path');
      assert(!removed.has(target.node), 'Duplicate dashboard dimmer');
      removed.add(target.node);
      return false;
    });
    assert.equal(anim.channels.length - keep.length, counts.get(anim.name), anim.name);
    if (keep.length === anim.channels.length) result.push(anim);
    else if (keep.length) {
      const ids = [...new Set(keep.map((c) => c.sampler))];
      result.push({
        ...anim, samplers: ids.map((i) => anim.samplers[i]),
        channels: keep.map((c) => ({ ...c, sampler: ids.indexOf(c.sampler) })),
      });
    } // The old two-channel copilot clip has no other targets.
  }
  assert.equal(removed.size, [...counts.values()].reduce((n, count) => n + count, 0), 'Missing dashboard dimmer binding');
  return result;
}

// Mutates the in-memory model only. Returns the exact node names for the
// four sets of per-node emissive components in the model behavior generator.
module.exports = function dashboardMaterials(g) {
  const groups = dashboardGroups();
  const materialIndex = (name) => g.materials.findIndex((m) => m.name === name);
  const uri = (tex) => g.images[g.textures[tex.index].extensions.MSFT_texture_dds.source].uri;
  const selected = new Set(), assignments = new Map(), add = [];
  const byName = new Map();
  for (const [i, node] of g.nodes.entries()) {
    byName.set(node.name, byName.has(node.name) ? -1 : i);
  }
  const materialName = (group) => 'RR17 dashboard ' + group + ' legends';
  // A dashboard-only preview can be upgraded without re-patching its dimmers.
  const dashboardDone = materialIndex(materialName('AFCS')) >= 0;
  const overheadDone = materialIndex(materialName('OH')) >= 0;
  const surfaces = { ...groups, OH: groups.OH.slice(1), 'OH face': [groups.OH[0]] };
  for (const [key, names] of Object.entries(surfaces)) {
    const patched = key.startsWith('OH') ? overheadDone : dashboardDone;
    const face = key === 'OH face';
    const base = materialIndex(face ? 'PANEL OH DECAL' : 'Panels_Text_Decals');
    const sheet = g.materials[base];
    assert.equal(uri(sheet.emissiveTexture), face ? 'OVERHEAD ONE_LM.PNG.DDS' : 'PANELDECALSHEETEMISS.PNG.DDS');
    assert.equal(uri(sheet.pbrMetallicRoughness.baseColorTexture), face ? 'OVERHEAD ONE.PNG.DDS' : 'PANELDECALSHEET.PNG.DDS');
    const name = materialName(key);
    const existing = materialIndex(name);
    assert.equal(g.materials.filter((m) => m.name === name).length, patched ? 1 : 0, name);
    const dest = patched ? existing : g.materials.length + add.length;
    // Match the pedestal's transparent pass. Keep the DDS, UVs, draw order
    // and unlit base color unchanged; tint only the night emission.
    const copy = JSON.parse(JSON.stringify(sheet));
    delete copy.extensions.ASOBO_material_blend_gbuffer;
    copy.name = name;
    copy.alphaMode = 'BLEND';
    copy.emissiveFactor = [0.22, 1, 0.18];
    if (patched) assert.deepEqual(g.materials[dest], copy, name);
    else add.push(copy);

    for (const id of names) {
      const index = byName.get(id);
      assert(index >= 0, 'Expected one ' + id);
      const node = g.nodes[index];
      assert.equal(node.extensions?.ASOBO_unique_id?.id, node.name);
      assert(!selected.has(index), 'Overlapping dashboard groups');
      selected.add(index);
      const mesh = g.meshes[node.mesh];
      assert.equal(mesh?.primitives.length, 1, node.name);
      const [primitive] = mesh.primitives;
      assert.equal(primitive.material, patched ? dest : base, node.name);
      assert(g.accessors[primitive.attributes.TEXCOORD_0]?.type === 'VEC2', node.name);
      assert(!assignments.has(node.mesh) || assignments.get(node.mesh) === dest, node.name);
      assignments.set(node.mesh, dest);
    }
  }
  for (const [index, node] of g.nodes.entries()) {
    if (!assignments.has(node.mesh)) continue;
    assert(selected.has(index), 'Dashboard mesh also used by ' + node.name);
  }
  if (dashboardDone || overheadDone) {
    const owned = new Set(assignments.values());
    for (const [id, mesh] of g.meshes.entries()) {
      for (const p of mesh.primitives) {
        if (owned.has(p.material)) assert.equal(assignments.get(id), p.material, 'Unexpected dashboard material user');
      }
    }
  }
  const animations = migrateDimmers(g.animations, selected, dashboardDone, overheadDone);
  if (add.length) {
    g.materials.push(...add);
    for (const [id, material] of assignments) g.meshes[id].primitives[0].material = material;
    g.animations = animations;
  }
  return groups;
};
