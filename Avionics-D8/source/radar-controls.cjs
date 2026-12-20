'use strict';
const assert = require('node:assert/strict');

// Model 4.7.0. All geometry and keyframes use the package's existing buffer.
module.exports = function radarControls(g, xml) {
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const named = (name) => ({ name, extensions: { ASOBO_unique_id: { id: name } } });
  const node = (name) => {
    const index = g.nodes.findIndex((n) => n.name === name);
    assert(index >= 0, 'Missing MCP node ' + name);
    return index;
  };
  const pushNode = (parent, item) => {
    assert(!g.nodes.some((n) => n.name === item.name));
    (parent.children ||= []).push(g.nodes.push(item) - 1);
  };
  // The RDR face is the leftmost 276 triangles in each three-key strip.
  // Split the index accessor rather than duplicating vertices or stealing hits
  // from the adjacent keys. Preserve all original material and vertex data.
  function separateRdr(parent, name) {
    if (parent.mesh === undefined) {
      assert.equal(parent.children.length, 2);
      assert.equal(parent.children[0], node(name));
      return;
    }
    const source = g.meshes[parent.mesh];
    assert.equal(source.primitives.length, 1);
    const original = source.primitives[0];
    const indices = g.accessors[original.indices];
    assert.equal(indices.componentType, 5123);
    assert.equal(indices.count, 828 * 3);
    assert.equal(original.extras.ASOBO_primitive.PrimitiveCount, 828);
    assert(!original.extras.ASOBO_primitive.StartIndex);
    for (const [label, first, count] of [
      [name, 0, 276],
      [name + '_ADJACENT', 276, 552],
    ]) {
      const p = clone(original);
      const subset = {
        ...indices,
        name: label + '_indices',
        byteOffset: (indices.byteOffset || 0) + first * 3 * 2,
        count: count * 3,
      };
      p.indices = g.accessors.push(subset) - 1;
      p.extras.ASOBO_primitive.PrimitiveCount = count;
      const mesh = g.meshes.push({ name: label, primitives: [p] }) - 1;
      pushNode(parent, { ...named(label), mesh });
    }
    delete parent.mesh;
  }
  // Reuse only the 101-sample Y rotation data. The range controls have their
  // own channels, nodes, names and state. No steering inputs are connected.
  const sweep = g.animations.find((a) => a.name === 'CP_TILLER').samplers[0];
  assert.equal(g.accessors[sweep.input].count, 101);
  assert.equal(g.accessors[sweep.output].type, 'VEC4');
  const markName = 'RR17 range index';
  let mark = g.meshes.findIndex((m) => m.name === markName);
  if (mark < 0) {
    // Reuse a flat, centered 8.388 x 2.272 mm rectangle with a plain finish.
    const m = clone(g.meshes.find((a) => a.name === 'Cube.062'));
    assert.equal(m.primitives[0].extras.ASOBO_primitive.PrimitiveCount, 2);
    m.name = markName;
    m.primitives[0].material =
      g.materials.push({
        name: markName,
        doubleSided: true,
        emissiveFactor: [0.13, 0.16, 0.08],
        pbrMetallicRoughness: {
          baseColorFactor: [0.87, 0.88, 0.79, 1],
          metallicFactor: 0,
          roughnessFactor: 0.75,
        },
      }) - 1;
    mark = g.meshes.push(m) - 1;
  }
  function rotary(side, cylinder, inner) {
    const name = 'RR17_' + side + (inner ? '_RADAR_RANGE' : '_RANGE');
    const id = inner ? 'RR17_RADAR_RANGE_' + side : 'RR17_RANGE_' + side;
    const n = node(cylinder);
    const owner = g.nodes[n];
    const animName = name + '_ROT';
    const anim = {
      name: animName,
      samplers: [clone(sweep)],
      channels: [{ sampler: 0, target: { node: n, path: 'rotation' } }],
    };
    const existing = g.animations.find((a) => a.name === animName);
    if (!existing) {
      g.animations.push(anim);
      // At key 50 the pointer should be straight up. Offset the strip by
      // the inverse neutral angle and size it in the knob's local coordinates.
      const angle = -0.9170560145487969;
      const r = inner ? 0.31 : 0.00718;
      const half = (angle + Math.PI / 2) / 2;
      pushNode(owner, {
        ...named(name + '_MARK'),
        mesh: mark,
        translation: [r * Math.sin(angle), inner ? 0.434 : 0.0088, r * Math.cos(angle)],
        rotation: [0, Math.sin(half), 0, Math.cos(half)],
        scale: inner ? [58, 1, 53] : [0.23, 1, 0.44],
      });
    } else {
      assert.deepEqual(existing, anim);
      assert(owner.children.includes(node(name + '_MARK')));
    }
    const key = 'L:' + name + ',enum';
    const step = (op) =>
      '(A:CIRCUIT GENERAL PANEL ON,Bool) if{ (' + key + ') 1 ' + op + ' (&gt;' + key + ') }';
    return (
      '<Component ID="' +
      id +
      '" Node="' +
      cylinder +
      '">\n' +
      '  <UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>' +
      animName +
      '</ANIM_NAME><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_LAG>160</ANIM_LAG><ANIM_CODE>(' +
      key +
      ') 0 max 6 min 100 * 6 /</ANIM_CODE></UseTemplate>\n' +
      '  <UseTemplate Name="ASOBO_GT_Interaction_WheelLeftSingle_Axis"><AXIS>X</AXIS><TOOLTIPID>' +
      (inner ? 'RADAR' : 'MAP') +
      ' RANGE</TOOLTIPID><POSITIVE_AXIS_CODE>' +
      step('+ 6 min') +
      '</POSITIVE_AXIS_CODE><NEGATIVE_AXIS_CODE>' +
      step('- 0 max') +
      '</NEGATIVE_AXIS_CODE></UseTemplate>\n' +
      '</Component>'
    );
  }
  for (const [side, strip, outer, inner] of [
    ['P', 'Cube.259', 'Cylinder.307', 'Cylinder.306'],
    ['CP', 'Cube.423', 'Cylinder.349', 'Cylinder.348'],
  ]) {
    const rdr = 'RR17_' + side + '_RDR';
    separateRdr(g.nodes[node(strip)], rdr);
    const map = 'L:RR17_' + side + '_VIDEO,number';
    const ppi = 'L:RR17_' + side + '_PPI_TERR,bool';
    const action =
      '(A:CIRCUIT GENERAL PANEL ON,Bool) if{ (' +
      map +
      ') 1 + 3 % (&gt;' +
      map +
      ') (' +
      ppi +
      ') ! (&gt;' +
      ppi +
      ') }';
    const start = '<!-- RR17 RDR ' + side + ' -->';
    const end = '<!-- END RR17 RDR ' + side + ' -->';
    const block = [
      start,
      '<Component ID="' +
        rdr +
        '" Node="' +
        rdr +
        '"><UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code"><TOOLTIPID>RDR / TERR</TOOLTIPID><LEFT_SINGLE_CODE>' +
        action +
        '</LEFT_SINGLE_CODE></UseTemplate></Component>',
      rotary(side, outer, false),
      rotary(side, inner, true),
      end,
    ].join('\n');
    const old = xml.includes(start)
      ? new RegExp(start + '[\\s\\S]*?' + end)
      : new RegExp('<Component ID="RR17_RANGE_' + side + '" Node="Cylinder\\.\\d+">[\\s\\S]*?</Component>');
    assert(old.test(xml), 'Missing range behavior ' + side);
    xml = xml.replace(old, () => block);
  }
  return { g, xml };
};
