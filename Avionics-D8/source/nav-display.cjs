'use strict';

const assert = require('node:assert/strict');

// The six marks on each glareshield are spaced 35 degrees apart.
// TAC, ETAC, SKE, MSN, VOR/ILS 1, VOR/ILS 2 map to -3..2. Zero starts on MSN.
// These are display selectors only. Do not change receivers or autopilot modes.
module.exports = function navDisplay(g, xml) {
  const panel = g.nodes.find((n) => n.name === 'UPPER FRONT PANEL');
  // The existing compass card keyframes rotate about the same local axis.
  // Frame 270 points up, and each frame subtracts one degree. Share only
  // the sampler data, leaving the compass and its animation alone.
  const sweep = g.animations.find((a) => a.name === 'RMI_INTERIOR').samplers[0];
  assert.equal(g.accessors[sweep.input].count, 361);
  assert.equal(g.accessors[sweep.output].type, 'VEC4');
  const start = '<!-- RR17 NAV DISPLAY -->';
  const end = '<!-- END RR17 NAV DISPLAY -->';
  const components = [start];
  for (const [side, name, pointer] of [
    ['P', 'Cylinder.138', 'Cylinder.145'],
    ['CP', 'Cylinder.146', 'Cylinder.148'],
  ]) {
    const index = g.nodes.findIndex((n) => n.name === name);
    assert(panel.children.includes(index), 'Missing glareshield selector ' + name);
    const n = g.nodes[index];
    assert.equal(g.nodes[n.children[0]].name, pointer);
    assert.equal(Math.sign(n.translation[0]), side === 'P' ? 1 : -1);
    const id = 'RR17_' + side + '_NAV_DISPLAY';
    const anim = {
      name: id + '_ROT',
      samplers: [{ ...sweep }],
      channels: [{ sampler: 0, target: { node: index, path: 'rotation' } }],
    };
    const current = g.animations.find((a) => a.name === anim.name);
    if (current) assert.deepEqual(current, anim);
    else {
      assert(
        !g.animations.some((a) =>
          a.channels.some((c) => c.target.node === index && c.target.path === 'rotation')
        )
      );
      g.animations.push(anim);
    }

    const variable = 'L:' + id + ',number';
    const value = '(' + variable + ') -3 max 2 min';
    const step = (code) => value + ' 1 ' + code + ' (&gt;' + variable + ') 1 (&gt;L:' + id + '_SET,bool)';
    components.push(
      '<Component ID="' + id + '" Node="' + name + '">',
      '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
      '    <ANIM_NAME>' + anim.name + '</ANIM_NAME>',
      '    <ANIM_LENGTH>360</ANIM_LENGTH>',
      '    <ANIM_LAG>350</ANIM_LAG>',
      '    <ANIM_CODE>270 ' + value + ' 0.5 + 35 * -</ANIM_CODE>',
      '  </UseTemplate>',
      '  <UseTemplate Name="ASOBO_GT_Interaction_WheelLeftSingle_Axis">',
      '    <AXIS>X</AXIS>',
      '    <TOOLTIPID>NAV DISPLAY</TOOLTIPID>',
      '    <POSITIVE_AXIS_CODE>' + step('+ 2 min') + '</POSITIVE_AXIS_CODE>',
      '    <NEGATIVE_AXIS_CODE>' + step('- -3 max') + '</NEGATIVE_AXIS_CODE>',
      '  </UseTemplate>',
      '</Component>'
    );
  }
  components.push(end);
  const block = components.join('\n');
  const anchor = '<Component ID="RR17_D5_1_PPI"';
  if (xml.includes(start)) {
    const region = new RegExp(start + '[\\s\\S]*?' + end);
    assert(region.test(xml));
    xml = xml.replace(region, () => block);
  } else {
    assert(xml.includes(anchor));
    xml = xml.replace(anchor, () => block + '\n' + anchor);
  }
  return { g, xml };
};
