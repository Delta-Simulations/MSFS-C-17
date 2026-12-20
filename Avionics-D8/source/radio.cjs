'use strict';
const assert = require('node:assert/strict');

// Both screens sample the same part of the READOUT atlas. The model puts
// both sets of triangles under the pilot's panel, copilot screen first.
const panels = [
  { n: 1, first: 18, button: 'PushButton_Radio_PWR', down: 'Cube.442', up: 'Cube.441' },
  { n: 2, first: 0, button: 'PushButton_Radio_PWR.001', down: 'Cube.210', up: 'Cube.209' },
];

function insert(collection, item) {
  const i = collection.findIndex((e) => e.name === item.name);
  if (i < 0) return collection.push(item) - 1;
  assert.deepEqual(collection[i], item);
  return i;
}

module.exports = function radio(g, xml) {
  const root = g.nodes.find((n) => n.name === 'Radio_Disp_1');
  const source = g.meshes.find((m) => m.name === 'Cube.020');
  assert.equal(source.primitives.length, 1);
  const p = source.primitives[0];
  const meta = p.extras.ASOBO_primitive;
  const indices = g.accessors[p.indices];
  assert.equal(g.materials[p.material].name, '$INFOGAUGES');
  assert.equal(meta.VertexCount, 40);
  assert.equal(meta.PrimitiveCount, 36);
  assert.equal(meta.StartIndex || 0, 0);
  assert.equal(indices.componentType, 5123);
  assert.equal(indices.count, 108);
  if (root.mesh !== undefined) {
    assert.equal(g.meshes[root.mesh], source);
    assert(!root.children);
    delete root.mesh;
  }

  const entries = [];
  const children = panels.map(({ n, first, button, down, up }) => {
    const name = 'RR17_RADIO' + n + '_SCREEN';
    const variable = 'L:RR17_RADIO' + n + '_BRT,number';
    // Slice the original 16-bit indices only, preserving the atlas UVs.
    const index = insert(g.accessors, {
      ...indices,
      name: name + '_indices',
      byteOffset: indices.byteOffset + first * 3 * 2,
      count: 54,
    });
    const mesh = insert(g.meshes, {
      name,
      primitives: [
        { ...p, indices: index, extras: { ...p.extras, ASOBO_primitive: { ...meta, PrimitiveCount: 18 } } },
      ],
    });

    // A zero-initialized offset preserves the stock automatic brightness.
    // Hide the face at OFF so even a non-emissive atlas cannot show digits.
    entries.push(
      '<Component ID="' + name + '" Node="' + name + '">',
      '  <UseTemplate Name="ASOBO_GT_Visibility">',
      '    <VISIBILITY_CODE>(' + variable + ') -5 &gt;</VISIBILITY_CODE>',
      '  </UseTemplate>',
      '  <UseTemplate Name="ASOBO_GT_Material_Emissive_Code">',
      '    <EMISSIVE_CODE>(' +
        variable +
        ') 5 + 0 max 8 min 5 / 1 (A:GLASSCOCKPIT AUTOMATIC BRIGHTNESS, number) + *</EMISSIVE_CODE>',
      '  </UseTemplate>',
      '</Component>'
    );

    // The panel transform reverses X. Local +X is the right-hand BRT arrow.
    const rocker = g.nodes.find((node) => node.name === button);
    for (const arrow of [down, up]) {
      const brighter = arrow === up;
      const surface = rocker.children.map((i) => g.nodes[i]).find((node) => node.name === arrow);
      assert.equal(surface.extensions.ASOBO_unique_id.id, arrow);
      assert.equal(surface.translation[0] > 0, brighter);
      const event = 'RR17_RADIO' + n + (brighter ? '_INC' : '_DEC');
      const change = brighter ? '1 + 3 min' : '1 - -5 max';
      const code = '(' + variable + ') ' + change + ' (&gt;' + variable + ')';
      entries.push(
        '<Component ID="' + event + '" Node="' + arrow + '">',
        '  <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
        '    <TOOLTIPID>RADIO ' + n + (brighter ? ' BRT' : ' DIM / OFF') + '</TOOLTIPID>',
        '    <LEFT_SINGLE_CODE>' + code + '</LEFT_SINGLE_CODE>',
        '  </UseTemplate>',
        '</Component>'
      );
    }
    return insert(g.nodes, { name, mesh, extensions: { ASOBO_unique_id: { id: name } } });
  });
  if (root.children) assert.deepEqual(root.children, children);
  else root.children = children;

  const replacement = entries.join(xml.includes('\r\n') ? '\r\n' : '\n');
  const old = /<Component ID="Radio_Disp_1" Node="Radio_Disp_1">[\s\S]*?<\/Component>/g;
  if (!xml.includes(replacement)) {
    assert.equal(xml.match(old)?.length, 1);
    assert(!xml.includes('ID="RR17_RADIO1_SCREEN"'));
    xml = xml.replace(old, replacement);
  }
  return { g, xml };
};
