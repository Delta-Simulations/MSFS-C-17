'use strict';
const assert = require('node:assert/strict');

// Delta already ships one rotation clip for each temperature selector.
// A zero-initialized signed setting puts the knob upright at frame 50.
// The environmental model maps five units of travel to one degree F.
module.exports = function model(g, xml) {
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const anchor = /<Component ID="KORRY_LIGHTS"\s*>/g;
  assert.equal(xml.match(anchor)?.length, 1, 'Expected one Korry panel anchor');
  const lines = ['<Component ID="RR17_ZONE_CONTROLS">'];
  for (const [zone, label] of [
    ['FLTCOMP', 'FLIGHT COMPARTMENT'],
    ['CREWREST', 'CREW REST'],
    ['CARGO', 'CARGO COMPARTMENT'],
  ]) {
    const id = 'DIAL_' + zone + '_TEMP';
    const nodes = g.nodes.filter((n) => n.name === id || n.extensions?.ASOBO_unique_id?.id === id);
    assert.equal(nodes.length, 1, id);
    const [node] = nodes;
    assert(node.name === id && node.extensions?.ASOBO_unique_id?.id === id && g.meshes[node.mesh], id);
    const index = g.nodes.indexOf(node);
    const clips = g.animations.filter((a) => a.name === id || a.channels.some((c) => c.target.node === index));
    assert.equal(clips.length, 1, id);
    const [clip] = clips;
    assert.equal(clip.name, id);
    assert.deepEqual(clip.channels, [{ sampler: 0, target: { node: index, path: 'rotation' } }]);
    const output = g.accessors[clip.samplers[0].output];
    assert(output.type === 'VEC4' && output.count === 101, id);

    const setting = 'L:RR17_' + zone + '_TEMP, number';
    const bounded = '(' + setting + ') -50 max 50 min';
    const step = (op) => bounded + ' 5 ' + op + ' -50 max 50 min (&gt;' + setting + ')';
    lines.push(
      '  <UseTemplate Name="DELTASIM_Finite_Knob_Template">',
      '    <NODE_ID>' + id + '</NODE_ID>',
      '    <ANIM_CODE>' + bounded + ' 50 +</ANIM_CODE>',
      '    <CLOCKWISE_CODE>' + step('+') + '</CLOCKWISE_CODE>',
      '    <ANTICLOCKWISE_CODE>' + step('-') + '</ANTICLOCKWISE_CODE>',
      '    <CW_ANIMTIP>' + label + ' TEMP</CW_ANIMTIP>',
      '    <CCW_ANIMTIP>' + label + ' TEMP</CCW_ANIMTIP>',
      '  </UseTemplate>'
    );
  }
  lines.push('</Component>', '');
  const block = lines.join(nl);
  const rest = xml.replace(block, '');
  assert(!/RR17_ZONE_CONTROLS|(?:DIAL|RR17)_(?:FLTCOMP|CREWREST|CARGO)_TEMP/i.test(rest),
    'Conflicting zone temperature controls');
  if (xml === rest) xml = xml.replace(anchor, (match) => block + match);
  return { g, xml };
};
