'use strict';
const assert = require('node:assert/strict');

// The four displays share one pair of solid rockers. Split the body, leaving
// the arrow decals and their independent backlight animations untouched.
// Contiguous triangle runs in Delta 4.7.0 mesh Cube.275, grouped by centroid
// (local Y positive is up, Z below -0.02 is the right-hand BRT rocker).
const halves = [
  ['BKGND', 'INC', [[0, 13], [26, 33], [41, 47], [48, 49]]],
  ['BKGND', 'DEC', [[13, 26], [33, 41], [47, 48], [49, 56]]],
  ['BRT', 'INC', [[56, 63], [71, 84], [97, 103], [104, 105]]],
  ['BRT', 'DEC', [[63, 71], [84, 97], [103, 104], [105, 112]]],
];

function splitBody(g) {
  const source = g.meshes.find(m => m.name === 'Cube.275');
  assert.equal(source.primitives.length, 1);
  const part = source.primitives[0], indices = g.accessors[part.indices];
  assert.equal(indices.count, 336);
  assert.equal(indices.componentType, 5123);
  assert.equal(part.extras.ASOBO_primitive.PrimitiveCount, 112);
  assert.equal(part.extras.ASOBO_primitive.VertexCount, 120);
  assert.equal(part.extras.ASOBO_primitive.StartIndex || 0, 0);
  return halves.map(([control, direction, runs]) => {
    const name = 'RR17_Rocker_' + control + '_' + direction;
    const primitives = runs.map(([first, end]) => {
      // A sliced index accessor serves both standard glTF and MSFS. StartIndex
      // stays zero within the slice. No vertices or binary files are changed.
      const length = end - first;
      const index = { ...indices, name: name + '_' + first,
        byteOffset: indices.byteOffset + first * 3 * 2, count: length * 3 };
      const accessor = g.accessors.findIndex(a => a.name === index.name);
      if (accessor >= 0) assert.deepEqual(g.accessors[accessor], index);
      const meta = { ...part.extras.ASOBO_primitive, PrimitiveCount: length };
      return { ...part, indices: accessor >= 0 ? accessor : g.accessors.push(index) - 1,
        extras: { ...part.extras, ASOBO_primitive: meta } };
    });
    const mesh = { name, primitives };
    const existing = g.meshes.findIndex(m => m.name === name);
    if (existing >= 0) assert.deepEqual(g.meshes[existing], mesh);
    return existing >= 0 ? existing : g.meshes.push(mesh) - 1;
  });
}

module.exports = function rockers(g, xml) {
  const mesh = splitBody(g), controls = [];
  for (let n = 1; n <= 4; ++n) {
    const face = g.nodes.findIndex(node => node.name === 'PFD' + n);
    const panel = g.nodes.find(node => node.children?.includes(face));
    const body = panel.children.map(i => g.nodes[i]).find(node =>
      /^ControlsPFD(\.(002|004|006))?$/.test(node.name));
    if (body.mesh !== undefined) {
      assert.equal(g.meshes[body.mesh].name, 'Cube.275');
      assert(!body.children);
      delete body.mesh;
      body.children = [];
    }
    halves.forEach(([control, direction], i) => {
      const variable = 'RR17_MFD' + n + '_' + control;
      const name = variable + '_' + direction;
      const target = { name, mesh: mesh[i], extensions: { ASOBO_unique_id: { id: name } } };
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
