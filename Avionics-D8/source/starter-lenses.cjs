'use strict';
const assert = require('node:assert/strict');

// The outer cover and the lamp are separate surfaces. The map under the
// lamp already contains amber artwork. Delta powers each lamp independently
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
  assert.deepEqual(shape(handle), [[cover, 576, 990], [holder, 260, 244]], 'Unexpected handle mesh');
  for (const [material, mesh] of [[lamp, bulb], [cover, handle]]) {
    assert.deepEqual(ids(g.meshes, m => m.primitives.some(p => p.material === material)),
      [mesh], 'Starter material shared with another mesh');
    assert.equal(g.nodes.filter(n => n.mesh === mesh).length, 4, 'Unexpected starter mesh instance');
  }
  const light = g.materials[lamp], cap = g.materials[cover];
  assert.equal(cap.alphaMode, 'BLEND');
  const image = g.textures[light.emissiveTexture.index].extensions.MSFT_texture_dds.source;
  assert.equal(g.images[image].uri, 'KORRY_DIALS_DECAL_LM.PNG.DDS');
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
  Object.assign(cap.pbrMetallicRoughness, {
    baseColorFactor: [0.85, 0.89, 0.94, 0.18], metallicFactor: 0, roughnessFactor: 0.15,
  });
  Object.assign(light.pbrMetallicRoughness, {
    baseColorFactor: [0.22, 0.24, 0.25, 1], metallicFactor: 0, roughnessFactor: 0.39,
  });
  light.emissiveFactor = [1, 0.8, 0.5];
  return {g, xml};
};
