'use strict';
const assert = require('node:assert/strict');

const hit = 'RR17_CAT_SELECTOR';
const right = 'RR17_CAT_RIGHT';

// Both lever poses are primary targets. Give the area immediately
// behind it a flat target just in front of the 10.91 mm panel collision.
// Reuse the rocker plane's centered vertices and existing packed buffers.
function clickArea(g, mount, lever) {
  const plane = g.meshes.find((m) => m.name === 'Cube.062');
  assert.equal(plane?.primitives.length, 1, 'Expected rocker plane');
  const p = plane.primitives[0];
  const a = g.accessors[p.attributes.POSITION];
  assert.equal(p.extras.ASOBO_primitive.PrimitiveCount, 2);
  assert.equal(a.count, 4);
  assert(a.min.every((v, k) => Math.abs(v + a.max[k]) < 1e-7));
  assert(a.max[1] < 1e-7);
  const hidden = g.materials.findIndex((m) => m.name === 'Invis');
  assert(g.materials[hidden]?.extensions.ASOBO_material_invisible);
  const mesh = { name: hit, primitives: [{ ...p, material: hidden }] };
  const scale = [0.009 / a.max[0], 1, 0.011 / a.max[2]];
  assert(scale.every((s) => Number.isFinite(s) && s > 0));
  const translation = [0, 0.0125, 0];
  const meshes = g.meshes.filter((m) => m.name === hit);
  const targets = g.nodes.filter((n) => n.name === hit || n.extensions?.ASOBO_unique_id?.id === hit);
  const target = {
    name: hit, mesh: meshes.length ? g.meshes.indexOf(meshes[0]) : g.meshes.length,
    extensions: { ASOBO_unique_id: { id: hit } }, scale, translation,
  };
  if (meshes.length || targets.length) {
    // Upgrade only the exact 515c072 box. Keep the original indices so
    // every unrelated node, animation and mesh still points to the same data.
    const upgrade = meshes[0]?.primitives[0].extras.ASOBO_primitive.PrimitiveCount === 12;
    if (upgrade) {
      const box = g.meshes.find((m) => m.name === 'C-17_Globemaster_Lod1_obj.32510').primitives[0];
      const bounds = g.accessors[box.attributes.POSITION];
      const scale = [0.013, 0.018, 0.022].map((width, i) => width / (bounds.max[i] - bounds.min[i]));
      const translation = [0, 0.020, 0].map((v, i) => v - scale[i] * (bounds.max[i] + bounds.min[i]) / 2);
      assert.deepEqual(meshes, [{ name: hit, primitives: [{ ...box, material: hidden }] }], 'Existing CAT target mesh');
      assert.deepEqual(targets, [{ ...target, scale, translation }], 'Existing CAT target node');
    } else {
      assert.deepEqual(meshes, [mesh], 'Existing CAT target mesh');
      assert.deepEqual(targets, [target], 'Existing CAT target node');
    }
    const index = g.nodes.indexOf(targets[0]);
    const other = g.nodes.findIndex(n => n.name === right);
    assert.deepEqual(mount.children, other < 0 ? [lever, index] : [lever, index, other]);
    assert.deepEqual(g.nodes.filter((n) => n.children?.includes(index)), [mount]);
    assert(!g.animations.some((anim) => anim.channels.some((c) => c.target.node === index)));
    assert.deepEqual(g.nodes.filter((n) => n.mesh === target.mesh), targets);
    if (upgrade) {
      g.meshes[target.mesh] = mesh;
      g.nodes[index] = target;
    }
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

  // Use the two verified endpoints directly. Visibility and click handling
  // share the actual category bit. No additional animation clock or AP input.
  const lever = g.nodes[index];
  const sin = Math.sin(Math.PI / 24), cos = Math.cos(Math.PI / 24);
  const leftPose = [-sin, 0, 0, cos];
  const rightNode = { ...lever, name: right, extensions: { ASOBO_unique_id: { id: right } },
    rotation: [sin, 0, 0, cos] };
  const copies = g.nodes.filter(n => n.name === right || n.extensions?.ASOBO_unique_id?.id === right);
  if (copies.length) {
    assert.deepEqual(copies, [rightNode], 'Existing CAT II lever');
    assert.deepEqual(lever.rotation, leftPose);
    const second = g.nodes.indexOf(copies[0]);
    assert.deepEqual(g.nodes.filter(n => n.children?.includes(second)), [mount]);
    assert(!bound.length && !g.animations.some(a => a.channels.some(c => c.target.node === second)));
  } else {
    assert.deepEqual(lever.rotation, [-0.11233631521463394, 0, 0, 0.9936702847480774], 'Stock CAT pose');
  }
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
  const proxyOnly = [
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
  const interaction = (surface, highlight = id, command = '(L:RR17_CAT_II, Bool) !') => [
    '  <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
    '    <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
    '    <TOOLTIP_TITLE>CAT I / CAT II</TOOLTIP_TITLE>',
    '    <HIGHLIGHT_NODE_ID>' + highlight + '</HIGHLIGHT_NODE_ID>',
    '    <CURSOR>Hand</CURSOR>',
    '    <LEFT_SINGLE_CODE>',
    '      ' + command + ' (&gt;L:RR17_CAT_II, Bool)',
    '      ' + surface + ' (&gt;L:RR17_CAT_TARGET, number)',
    '      (L:RR17_CAT_CLICKS, number) 1 + 65536 % (&gt;L:RR17_CAT_CLICKS, number)',
    '    </LEFT_SINGLE_CODE>',
    '  </UseTemplate>',
  ];
  const animated = [
    '<!-- RR17 approach category -->',
    '<Component ID="RR17_CAT_LEVER" Node="' + id + '">',
    '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
    '    <ANIM_NAME>' + id + '</ANIM_NAME>',
    '    <ANIM_LENGTH>100</ANIM_LENGTH>',
    '    <ANIM_CODE>(L:RR17_CAT_II, Bool) ! 100 *</ANIM_CODE>',
    '  </UseTemplate>',
    ...interaction(1),
    '</Component>',
    '<Component ID="' + hit + '" Node="' + hit + '">',
    ...interaction(2),
    '</Component>',
    '<!-- /RR17 approach category -->',
  ].join(nl);
  // Selecting the opposite detent is idempotent for repeated events on one
  // mesh. The fixed backing is reachable on either side of the handle.
  const detent = (name, active, target) => [
    '<Component ID="RR17_CAT_LEVER_' + (active ? 'II' : 'I') + '" Node="' + name + '">',
    '  <UseTemplate Name="ASOBO_GT_Visibility">',
    '    <VISIBILITY_CODE>(L:RR17_CAT_II, Bool)' + (active ? '' : ' !') + '</VISIBILITY_CODE>',
    '  </UseTemplate>',
    ...interaction(target, name, active ? '0' : '1'),
    '</Component>',
  ];
  const block = [
    '<!-- RR17 approach category -->',
    ...detent(id, false, 1),
    ...detent(right, true, 3),
    '<Component ID="' + hit + '" Node="' + hit + '">',
    ...interaction(2, hit),
    '</Component>',
    '<!-- /RR17 approach category -->',
  ].join(nl);
  const anchor = /<UseTemplate Name="GENERIC_Toggle_Switch_Template">\s*<ANIM>[^<]*<\/ANIM>\s*<NODE_ID>Switch_Pilot_ID<\/NODE_ID>/g;
  one(xml.match(anchor) || [], 'pilot selector anchor');
  // Migrate only the exact earlier binding. Fail closed on an edited or
  // duplicate handler instead of installing a second toggle.
  xml = xml.replace(previous, block).replace(proxyOnly, block).replace(animated, block);
  const rest = xml.replace(block, '');
  assert(![id, right, hit, 'RR17_CAT_LEVER', 'RR17 approach category'].some((s) => rest.includes(s)) &&
    !/(?:&gt;|>)L:RR17_CAT_II\b/i.test(rest), 'Existing CAT binding');
  if (!xml.includes(block)) xml = xml.replace(anchor, (text) => block + nl + text);
  clickArea(g, mount, index);
  if (!copies.length) {
    if (bound.length) g.animations.splice(g.animations.indexOf(bound[0]), 1);
    lever.rotation = leftPose;
    mount.children.push(g.nodes.push(rightNode) - 1);
  }
  return { g, xml };
};
