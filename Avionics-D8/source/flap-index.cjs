'use strict';
const assert = require('node:assert/strict');

// TO 1C-17A-1 pp. 1-392, 1-398, 1-510. The index is an independent
// selection. These controls do not move the six-detent MSFS lever.
module.exports = function flapIndex(g, xml) {
  const face = g.nodes.find(n => n.name === 'Throttle_quadrant.003');
  const parent = g.nodes.find(n => n.name === 'Throttle_quadrant.004');
  assert(parent.children.includes(g.nodes.indexOf(face)));
  assert(!face.scale && !face.rotation && !face.matrix && !face.translation?.some(Boolean));
  const rect = g.meshes.find(m => m.name === 'Cube.062');
  assert.equal(rect.primitives.length, 1);
  assert.equal(rect.primitives[0].extras.ASOBO_primitive.PrimitiveCount, 2);
  const prefix = 'RR17_FLAP_INDEX_';
  function ensure(list, item) {
    const existing = list.findIndex(x => x.name === item.name);
    if (existing < 0) return list.push(item) - 1;
    assert.deepEqual(list[existing], item, item.name);
    return existing;
  }
  function plane(id, material) {
    return ensure(g.meshes, {name: prefix + id, primitives: [{...rect.primitives[0], material}]});
  }
  function finish(id, color, glow) {
    return plane(id, ensure(g.materials, {
      name: prefix + id, doubleSided: true, emissiveFactor: glow,
      pbrMetallicRoughness: {baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.67}
    }));
  }
  const pad = finish('PAD', [0.076, 0.083, 0.09], [0, 0, 0]);
  const mark = finish('MARK', [0.84, 0.89, 0.85], [0.09, 0.13, 0.08]);
  const invisible = g.materials.findIndex(m => m.name === 'Invis' && m.extensions.ASOBO_material_invisible);
  assert(invisible >= 0);
  const hit = plane('PICK', invisible);
  const key = 'L:RR17_FLAP_INDEX,number';
  const step = op => '(' + key + ') 1 ' + op + ' 0 max 100 min (&gt;' + key + ')';
  const controls = [];
  for (const [suffix, z, op] of [['DEC', 0.0255, '-'], ['INC', 0.0375, '+']]) {
    const name = prefix + suffix;
    // Rear strip, x=52.7..67.0 mm. The original face is at y=108.7 mm.
    // Pick layer sits above both strokes so the center also receives clicks.
    function part(label, mesh, y, sx, sz) {
      const id = name + label;
      const index = ensure(g.nodes, {
        name: id, extensions: { ASOBO_unique_id: { id } }, mesh,
        translation: [0.0598, y, z], scale: [sx, 1, sz]
      });
      face.children ||= [];
      if (!face.children.includes(index)) face.children.push(index);
    }
    part('_BODY', pad, 0.1093, 1.35, 4.4);
    part('_BAR', mark, 0.10955, 0.79, 0.55);
    if (op === '+') part('_STEM', mark, 0.1096, 0.15, 2.92);
    part('', hit, 0.1098, 1.53, 5.1);
    controls.push(
      '<Component ID="' + name + '" Node="' + name + '">',
      '  <MouseRect>',
      '    <MOUSEFLAGS>LeftSingle+Wheel</MOUSEFLAGS>',
      '    <Cursor>Hand</Cursor>',
      '    <TOOLTIPID>FLAP INDEX ' + (op === '+' ? 'INCREASE' : 'DECREASE') + '</TOOLTIPID>',
      '    <CallbackCode><Code>',
      "      (M:Event) 'LeftSingle' scmi 0 == if{ " + step(op) + ' }',
      "      (M:Event) 'WheelUp' scmi 0 == if{ " + step('-') + ' }',
      "      (M:Event) 'WheelDown' scmi 0 == if{ " + step('+') + ' }',
      '    </Code></CallbackCode>',
      '  </MouseRect>',
      '</Component>'
    );
  }
  const newline = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = controls.join(newline) + newline;
  const anchor = '<Component ID="RR17_D5_1_PPI"';
  if (!xml.includes(block)) {
    assert.equal(xml.split(anchor).length, 2);
    assert(!xml.includes('ID="' + prefix));
    xml = xml.replace(anchor, () => block + anchor);
  }
  return {g, xml};
};
