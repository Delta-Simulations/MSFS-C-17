'use strict';
const assert = require('node:assert/strict');

// Keep Delta's Cube.275 intact. The MSFS packed model uses one index
// accessor per mesh, including meshes with multiple draw ranges. The
// rocker surfaces are noncontiguous, so use separate hit targets instead.
function rockerTarget(g) {
  const name = 'RR17_Rocker_Target';
  const plane = g.meshes.find((m) => m.name === 'Cube.062');
  const hidden = g.materials.findIndex((m) => m.name === 'Invis');
  assert(hidden >= 0 && g.materials[hidden].extensions.ASOBO_material_invisible);
  assert.equal(plane.primitives.length, 1);
  assert.equal(plane.primitives[0].extras.ASOBO_primitive.PrimitiveCount, 2);
  const target = { name, primitives: [{ ...plane.primitives[0], material: hidden }] };
  const index = g.meshes.findIndex((m) => m.name === name);
  if (index < 0) return g.meshes.push(target) - 1;
  assert.deepEqual(g.meshes[index], target);
  return index;
}

module.exports = function rockers(g, xml) {
  const mesh = rockerTarget(g), controls = [];
  const halves = [['BKGND', 'INC'], ['BKGND', 'DEC'], ['BRT', 'INC'], ['BRT', 'DEC']];
  const source = g.meshes.findIndex((m) => m.name === 'Cube.275');
  assert.equal(g.meshes[source].primitives[0].extras.ASOBO_primitive.PrimitiveCount, 112);
  for (let n = 1; n <= 4; ++n) {
    const face = g.nodes.findIndex((node) => node.name === 'PFD' + n);
    const panel = g.nodes.find((node) => node.children?.includes(face));
    const body = panel.children.map((i) => g.nodes[i]).find((node) =>
      /^ControlsPFD(\.(002|004|006))?$/.test(node.name));
    assert.equal(body.mesh,source);
    body.children ||= [];
    halves.forEach(([control, direction], i) => {
      const variable = 'RR17_MFD' + n + '_' + control;
      const name = variable + '_' + direction;
      // Plane is 8.388 x 2.272 mm in XZ. Rotate onto the front of the
      // rocker (+X), with a 0.2 mm gap between the two halves.
      const target = {
        name, mesh, extensions: { ASOBO_unique_id: { id: name } },
        translation: [0.00422, direction === 'INC' ? 0.0035 : -0.0035, control === 'BRT' ? -0.0363725 : 0.000053],
        rotation: [0,0,Math.SQRT1_2,Math.SQRT1_2],
        scale: [0.81,1,2.955]
      };
      if (body.children.length === i) body.children.push(g.nodes.push(target) - 1);
      else assert.deepEqual(g.nodes[body.children[i]], target);
      const up = direction === 'INC';
      const change = up ? '1 + 4 min' : '1 - -4 max';
      const code = '(L:' + variable + ',number) ' + change + ' (&gt;L:' + variable + ',number)';
      controls.push('<Component ID="' + name + '" Node="' + name + '">\n' +
        '  <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n' +
        '    <TOOLTIPID>MFD ' + n + ' ' + control + (up ? ' INCREASE' : ' DECREASE') + '</TOOLTIPID>\n' +
        '    <LEFT_SINGLE_CODE>' + code + '</LEFT_SINGLE_CODE>\n' +
        '  </UseTemplate>\n</Component>');
    });
    assert.equal(body.children.length, 4);
  }
  const anchor = '<Component ID="RR17_D5_1_PPI"';
  assert.equal(xml.split(anchor).length, 2);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = controls.join('\n').replaceAll('\n', nl) + nl;
  if (!xml.includes(block)) {
    assert(!xml.includes('ID="RR17_MFD1_BKGND_INC"'));
    xml = xml.replace(anchor, block + anchor);
  }
  return { g, xml };
};
