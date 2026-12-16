'use strict';
const assert = require('node:assert/strict');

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
  assert.deepEqual(mount.children, [index]);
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
  const block = [
    '<!-- RR17 approach category -->',
    '<UseTemplate Name="GENERIC_Toggle_Switch_Template">',
    '  <ANIM>(L:RR17_CAT_II, Bool) ! 100 *</ANIM>',
    '  <NODE_ID>' + id + '</NODE_ID>',
    '  <TOOLTIPID>CAT I / CAT II</TOOLTIPID>',
    '  <INTERACT_CODE>(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)</INTERACT_CODE>',
    '</UseTemplate>',
    '<!-- /RR17 approach category -->',
  ].join(nl);
  const anchor = /<UseTemplate Name="GENERIC_Toggle_Switch_Template">\s*<ANIM>[^<]*<\/ANIM>\s*<NODE_ID>Switch_Pilot_ID<\/NODE_ID>/g;
  one(xml.match(anchor) || [], 'pilot selector anchor');
  if (!xml.includes(block)) {
    assert(!xml.includes(id) && !xml.includes('<!-- RR17 approach category -->'), 'Existing CAT binding');
    xml = xml.replace(anchor, (text) => block + nl + text);
  }
  assert.equal(xml.split(id).length, 2, 'Duplicate CAT binding');
  if (!bound.length) g.animations.push(clip);
  return { g, xml };
};
