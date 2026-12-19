'use strict';
const assert = require('node:assert/strict');

// The heading marker is a local reminder on the bearing indicator. Each seat
// has its own wheel. Reuse Delta's flat decal geometry and existing rotations.
module.exports = function bdhi(g, xml) {
  const start = '<!-- RR17 BDHI marker -->',
    end = '<!-- /RR17 BDHI marker -->';
  const lines = [start];
  const meshName = 'RR17_BDHI_MARK';
  const original = g.meshes.find((m) => m.name === 'Plane.166');
  assert.equal(original.primitives.length, 1);
  const mark = JSON.parse(JSON.stringify(original));
  mark.name = meshName;
  mark.primitives[0].material = g.materials.findIndex((m) => m.name === 'Paint_Glow');
  assert(mark.primitives[0].material >= 0);
  assert.equal(g.accessors[mark.primitives[0].indices].count, 6);
  let m = g.meshes.findIndex((z) => z.name === meshName);
  if (m < 0) m = g.meshes.push(mark) - 1;
  else assert.deepEqual(g.meshes[m], mark);
  function node(name, props) {
    const n = { name, extensions: { ASOBO_unique_id: { id: name } }, ...props };
    const i = g.nodes.findIndex((z) => z.name === name);
    if (i === -1) return g.nodes.push(n) - 1;
    assert.deepEqual(g.nodes[i], n);
    return i;
  }
  function spin(name, idx, source, code) {
    const sampler = g.animations.find((a) => a.name === source).samplers[0];
    assert.equal(g.accessors[sampler.output].count, 361);
    const anim = {
      name,
      samplers: [{ ...sampler }],
      channels: [{ sampler: 0, target: { node: idx, path: 'rotation' } }],
    };
    const old = g.animations.find((a) => a.name === name);
    if (old) assert.deepEqual(old, anim);
    else g.animations.push(anim);
    return (
      '<UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>' +
      name +
      '</ANIM_NAME><ANIM_LENGTH>360</ANIM_LENGTH><ANIM_CODE>' +
      code +
      '</ANIM_CODE></UseTemplate>'
    );
  }
  for (const [side, knob, pivot] of [
    ['P', 'Cylinder.144', 'Cylinder.207'],
    ['CP', 'Cylinder.002', 'Cylinder.045'],
  ]) {
    const root = g.nodes.find((n) => n.name === pivot);
    const wheel = g.nodes.findIndex((n) => n.name === knob);
    assert(wheel >= 0 && root.children.some((j) => g.nodes[j].name.startsWith('RMI_VOR_NEEDLE')));
    const id = 'RR17_BDHI_' + side;
    const children = [-1, 1].map((sign) =>
      node(id + (sign < 0 ? '_R' : '_L'), {
        mesh: m,
        translation: [sign * 0.00136, 0.02605, -0.00312],
        scale: [0.68, 0.193, 1],
        rotation: [0, 0, sign * Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)],
      })
    );
    const idx = node(id + '_POINTER', { rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], children });
    if (!root.children.includes(idx)) root.children.push(idx);
    const variable = 'L:' + id + '_HDG,number';
    const value = '(' + variable + ')';
    const delta = (op) => value + ' 1 ' + op + ' dnor (&gt;' + variable + ')';
    lines.push(
      '<Component ID="' + id + '_SET" Node="' + knob + '">',
      spin(id + '_TURN', wheel, 'RMI_INTERIOR', '360 ' + value + ' - dnor'),
      '<UseTemplate Name="ASOBO_GT_Interaction_WheelLeftSingle_Axis">',
      '<AXIS>X</AXIS><TOOLTIPID>BDHI HEADING MARKER</TOOLTIPID>',
      '<POSITIVE_AXIS_CODE>' + delta('+') + '</POSITIVE_AXIS_CODE>',
      '<NEGATIVE_AXIS_CODE>' + delta('-') + '</NEGATIVE_AXIS_CODE>',
      '</UseTemplate></Component>',
      '<Component ID="' + id + '_INDEX" Node="' + id + '_POINTER">',
      spin(id + '_MARKER', idx, 'RMI_VOR_NEEDLE', value + ' (A:PLANE HEADING DEGREES GYRO,degrees) - dnor'),
      '</Component>'
    );
  }
  lines.push(end);
  const group = lines.join('\n');
  const anchor = '<!-- RR17 clock controls -->';
  assert(xml.includes(anchor));
  if (xml.includes(start)) {
    assert(xml.includes(end));
    xml = xml.replace(new RegExp(start + '[\\s\\S]*?' + end), () => group);
  } else xml = xml.replace(anchor, () => group + '\n' + anchor);
  return { g, xml };
};
