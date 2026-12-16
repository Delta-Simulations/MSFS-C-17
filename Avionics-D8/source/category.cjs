'use strict';
const assert = require('node:assert/strict');

const hit = 'RR17_CAT_SELECTOR';

// Fixed sibling of the lever. The exposed sweep is +/-9.5 mm laterally
// and extends 27.8 mm from the mount. The panel collision ends at 10.91 mm.
// Reuse an existing closed box so Delta's packed vertex/index buffers stay intact.
function clickArea(g, mount, lever) {
  const box = g.meshes.find((m) => m.name === 'C-17_Globemaster_Lod1_obj.32510');
  assert.equal(box?.primitives.length, 1, 'Expected CAT target box');
  const p = box.primitives[0];
  const a = g.accessors[p.attributes.POSITION];
  assert.equal(p.extras.ASOBO_primitive.PrimitiveCount, 12);
  assert.equal(a.count, 24);
  const hidden = g.materials.findIndex((m) => m.name === 'Invis');
  assert(g.materials[hidden]?.extensions.ASOBO_material_invisible);
  const mesh = { name: hit, primitives: [{ ...p, material: hidden }] };
  const scale = [0.013, 0.018, 0.022].map((length, k) => length / (a.max[k] - a.min[k]));
  assert(scale.every((s) => Number.isFinite(s) && s > 0));
  const translation = [0, 0.020, 0].map((v, k) => v - scale[k] * (a.max[k] + a.min[k]) / 2);
  const meshes = g.meshes.filter((m) => m.name === hit);
  const targets = g.nodes.filter((n) => n.name === hit || n.extensions?.ASOBO_unique_id?.id === hit);
  const target = {
    name: hit, mesh: meshes.length ? g.meshes.indexOf(meshes[0]) : g.meshes.length,
    extensions: { ASOBO_unique_id: { id: hit } }, scale, translation,
  };
  if (meshes.length || targets.length) {
    assert.deepEqual(meshes, [mesh], 'Existing CAT target mesh');
    assert.deepEqual(targets, [target], 'Existing CAT target node');
    const index = g.nodes.indexOf(targets[0]);
    assert.deepEqual(mount.children, [lever, index]);
    assert.deepEqual(g.nodes.filter((n) => n.children?.includes(index)), [mount]);
    assert(!g.animations.some((anim) => anim.channels.some((c) => c.target.node === index)));
    return;
  }
  assert.deepEqual(mount.children, [lever]);
  g.meshes.push(mesh);
  mount.children.push(g.nodes.push(target) - 1);
}

// The CAT lever is a separately mounted copy of the AP toggle. Delta named
// it after the original mesh, but its parent, position and axis identify it.
module.exports = function category(g, xml) {
  function one(list, name) {
    assert.equal(list.length, 1, 'Expected one ' + name);
    return list[0];
  }
  const node = (name) => one(g.nodes.filter((n) => n.name === name), name);
  const id = 'Switch_CPIT_EPC_FLOOD.016';
  const mount = node('PILOT ID.002');
  const index = g.nodes.indexOf(node(id));
  assert.equal(g.nodes[index].extensions.ASOBO_unique_id.id, id);
  assert(node('UPPER FRONT PANEL').children.includes(g.nodes.indexOf(mount)));
  const panel = node('AFCSPANEL');
  // Panel-local +Z is upper-front-panel +Y. APPR PATH is above the
  // switch and A/D and EPR are its left and right neighbors.
  const [x, y] = mount.translation.map((v, i) => v - panel.translation[i]);
  assert(Math.abs(x - node('Knob_API_SEL').translation[0]) < 0.002);
  assert(Math.abs(y - node('BUTTON_AD').translation[2]) < 0.002);
  assert(node('BUTTON_EPR').translation[0] < x && x < node('BUTTON_AD').translation[0]);
  assert(mount.rotation.every((v, i) => Math.abs(v - [-0.5, -0.5, 0.5, 0.5][i]) < 0.00001));

  const shape = (n) => {
    const p = one(g.meshes[n.mesh].primitives, n.name + ' primitive');
    const a = g.accessors[p.attributes.POSITION];
    return [a.min, a.max, p.material, p.extras.ASOBO_primitive.VertexCount];
  };
  assert.deepEqual(shape(g.nodes[index]), shape(node('Switch_AP')));
  const source = one(g.animations.filter((a) => a.name === 'Switch_AP'), 'AP lever animation');
  const channel = one(source.channels, 'AP lever channel');
  assert.deepEqual(channel.target, { node: g.nodes.indexOf(node('Switch_AP')), path: 'rotation' });
  const sampler = source.samplers[channel.sampler];
  assert.equal(g.accessors[sampler.output].type, 'VEC4');
  assert.equal(g.accessors[sampler.output].count, 101);
  const clip = {
    name: id,
    channels: [{ sampler: 0, target: { node: index, path: 'rotation' } }],
    samplers: [{ ...sampler }],
  };
  const bound = g.animations.filter((a) => a.name === id || a.channels.some((c) => c.target.node === index));
  if (bound.length) assert.deepEqual(bound, [clip]);

  // The mount turns positive local X rotation toward the right (CAT II).
  // The shared clip runs from +15 to -15 degrees, so CAT I starts at 100.
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const previous = [
    '<!-- RR17 approach category -->',
    '<UseTemplate Name="GENERIC_Toggle_Switch_Template">',
    '  <ANIM>(L:RR17_CAT_II, Bool) ! 100 *</ANIM>',
    '  <NODE_ID>' + id + '</NODE_ID>',
    '  <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
    '  <INTERACT_CODE>(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)</INTERACT_CODE>',
    '</UseTemplate>',
    '<!-- /RR17 approach category -->',
  ].join(nl);
  // The SDK routes LeftSingle (Legacy) and Lock through the same action.
  // Keep animation separate so the click area never moves with the lever.
  const block = [
    '<!-- RR17 approach category -->',
    '<Component ID="RR17_CAT_LEVER" Node="' + id + '">',
    '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
    '    <ANIM_NAME>' + id + '</ANIM_NAME>',
    '    <ANIM_LENGTH>100</ANIM_LENGTH>',
    '    <ANIM_CODE>(L:RR17_CAT_II, Bool) ! 100 *</ANIM_CODE>',
    '  </UseTemplate>',
    '</Component>',
    '<Component ID="' + hit + '" Node="' + hit + '">',
    '  <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
    '    <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
    '    <LEFT_SINGLE_CODE>(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)</LEFT_SINGLE_CODE>',
    '  </UseTemplate>',
    '</Component>',
    '<!-- /RR17 approach category -->',
  ].join(nl);
  const anchor = /<UseTemplate Name="GENERIC_Toggle_Switch_Template">\s*<ANIM>[^<]*<\/ANIM>\s*<NODE_ID>Switch_Pilot_ID<\/NODE_ID>/g;
  one(xml.match(anchor) || [], 'pilot selector anchor');
  // Migrate only the exact earlier binding. Fail closed on an edited or
  // duplicate handler instead of installing a second toggle.
  xml = xml.replace(previous, block);
  const rest = xml.replace(block, '');
  assert(![id, hit, 'RR17_CAT_LEVER', 'RR17 approach category'].some((s) => rest.includes(s)) &&
    !/(?:&gt;|>)L:RR17_CAT_II\b/i.test(rest), 'Existing CAT binding');
  if (!xml.includes(block)) xml = xml.replace(anchor, (text) => block + nl + text);
  clickArea(g, mount, index);
  if (!bound.length) g.animations.push(clip);
  return { g, xml };
};
