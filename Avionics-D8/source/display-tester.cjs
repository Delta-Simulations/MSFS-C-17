'use strict';
// Dedicated local display test only. No links to aircraft systems or controls.
const assert = require('node:assert/strict');
const hash = (b) => require('node:crypto').createHash('sha256').update(b).digest('hex');
const base = 82805512,
  length = 24 * 36,
  end = base + length,
  name = 'RR17_AUX_DISPLAY';
const area = { left: 799, top: 158, width: 216, height: 140 };
const prefix = 'RR17_SCREEN_';
const key = (suffix) => 'L:' + prefix + suffix + ',number';
const get = (s) => '(' + key(s) + ')';
const put = (s) => '(&gt;' + key(s) + ')';
// Positions in mm relative to the pedestal. The key face and decal centers
// were measured independently from Cube.154 and DecalSheetNew.
const buttons = [
  ['PWR', -85.5, -287.5, 'Display power', get('PWR') + ' ! ' + put('PWR')],
  ['BRIGHT', -181.8, -283.4, 'Display brightness', get('BRIGHT') + ' 1 + 4 % ' + put('BRIGHT')],
  ['UP', -199.3, -283.4, 'Cursor up', get('Y') + ' 1 - -1 max ' + put('Y')],
  ['LEFT', -181.8, -297, 'Cursor left', get('X') + ' 1 - -2 max ' + put('X')],
  ['DOT', -199.3, -297, 'Display test', get('TEST') + ' ! ' + put('TEST')],
  ['RIGHT', -216.7, -297, 'Cursor right', get('X') + ' 1 + 2 min ' + put('X')],
  ['RESET', -181.8, -310.6, 'Center and clear', '0 ' + put('X') + ' 0 ' + put('Y') + ' 0 ' + put('TEST')],
  ['DOWN', -199.3, -310.6, 'Cursor down', get('Y') + ' 1 + 1 min ' + put('Y')],
];
function only(items, id) {
  assert.equal(items.length, 1, id);
  return items[0];
}
const node = (g, n) =>
  only(
    g.nodes.filter((a) => a.name === n),
    n,
  );
const material = (g, n) =>
  g.materials.indexOf(
    only(
      g.materials.filter((a) => a.name === n),
      n,
    ),
  );
function model(g, xml) {
  const parent = node(g, 'Pedestal_Empty'),
    screen = node(g, 'Cube.113');
  assert(parent.children.includes(g.nodes.indexOf(screen)));
  const m = g.meshes[screen.mesh],
    p = only(m.primitives, 'screen face');
  assert.equal(m.name, 'Cube.342');
  assert.equal(g.nodes.filter((a) => a.mesh === screen.mesh).length, 1);
  assert.equal(p.extras.ASOBO_primitive.PrimitiveCount, 22);
  const exists = g.bufferViews.some((v) => v.name === name);
  if (!exists) {
    assert.equal(g.buffers[0].byteLength, base, 'Auxiliary screen must be the first binary extension');
    assert.equal(p.material, material(g, 'FakeDisplay'));
    const source = g.accessors[p.attributes.POSITION];
    const view = g.bufferViews[source.bufferView];
    assert.equal(view.byteOffset + source.byteOffset, 23067412);
    assert.equal(view.byteStride, 36);
    const idx =
      g.bufferViews.push({
        buffer: 0,
        byteLength: length,
        byteOffset: base,
        byteStride: 36,
        target: 34962,
        name,
      }) - 1;
    g.buffers[0].byteLength = end;
    for (const [k, v] of Object.entries(p.attributes)) {
      const a = g.accessors[v];
      assert.equal(a.count, 24);
      p.attributes[k] =
        g.accessors.push({
          ...a,
          name: name + '_' + k,
          bufferView: idx,
          byteOffset: a.byteOffset - source.byteOffset,
        }) - 1;
    }
    p.material = material(g, '$INFOGAUGES');
  }
  assert.equal(p.material, material(g, '$INFOGAUGES'));
  assert.equal(g.bufferViews[g.accessors[p.attributes.POSITION].bufferView].byteOffset, base);
  const shape = only(
    g.meshes.filter((a) => a.name === 'Cube.062'),
    'hit plane',
  ).primitives[0];
  const plane = g.accessors[shape.attributes.POSITION];
  assert.equal(plane.count, 4);
  assert(plane.max[1] < 1e-7);
  const meshName = name + '_KEY',
    mesh = { name: meshName, primitives: [{ ...shape, material: material(g, 'Invis') }] };
  if (!exists) g.meshes.push(mesh);
  const found = only(
    g.meshes.filter((a) => a.name === meshName),
    'aux targets',
  );
  assert.deepEqual(found, mesh);
  const ctrl = buttons.map(([k, x, z, title, code]) => {
    const id = prefix + k;
    const target = {
      name: id,
      mesh: g.meshes.indexOf(found),
      extensions: { ASOBO_unique_id: { id } },
      translation: [x / 1000, 0.1592, z / 1000],
      scale: [(k === 'PWR' ? 0.0057 : 0.0072) / plane.max[0], 1, 0.00565 / plane.max[2]],
    };
    if (!exists) parent.children.push(g.nodes.push(target) - 1);
    assert.deepEqual(node(g, id), target);
    assert(parent.children.includes(g.nodes.indexOf(node(g, id))));
    const command =
      '(A:CIRCUIT ON:65,bool) ' + (k === 'PWR' ? '' : get('PWR') + ' and ') + 'if{ ' + code + ' }';
    return (
      '<Component ID="' +
      id +
      '" Node="' +
      id +
      '"><UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code"><TOOLTIPID>' +
      title +
      '</TOOLTIPID><CURSOR>Hand</CURSOR><LEFT_SINGLE_CODE>' +
      command +
      '</LEFT_SINGLE_CODE></UseTemplate></Component>'
    );
  });
  const block = [
    '<!-- RR17 local display tester -->',
    '<Component ID="' +
      name +
      '" Node="Cube.113"><UseTemplate Name="ASOBO_GT_Material_Emissive_Code"><EMISSIVE_CODE>(A:CIRCUIT ON:65,bool) ' +
      get('PWR') +
      ' and 1 (A:GLASSCOCKPIT AUTOMATIC BRIGHTNESS,number) + *</EMISSIVE_CODE></UseTemplate></Component>',
    ...ctrl,
    '<!-- End RR17 local display tester -->',
  ].join('\n');
  const anchor = '<Component ID="Pedestal_Display" Node="Pedestal_Display">';
  if (!xml.includes(block)) {
    assert(!xml.includes('RR17 local display tester'));
    assert.equal(xml.split(anchor).length, 2);
    xml = xml.replace(anchor, () => block + '\n' + anchor);
  }
  return { g, xml };
}
function buffer(g, cockpitBytes) {
  assert(cockpitBytes.length >= base);
  const p = g.meshes[node(g, 'Cube.113').mesh].primitives[0],
    pos = g.accessors[p.attributes.POSITION];
  assert.equal(g.bufferViews[pos.bufferView].byteOffset, base);
  const data = Buffer.from(cockpitBytes.subarray(23067412, 23067412 + length));
  assert.equal(hash(data), 'e64a4d6f0405ddf5ca8f07a04877c3a85a71430010e482e9c4cad8e6e6dae082');
  const fraction = (i, k) => (pos.max[k] - data.readFloatLE(i + k * 4)) / (pos.max[k] - pos.min[k]);
  // MSFS packs half float texture coordinates in its optimized VTX format.
  for (let i = 0; i < length; i += 36) {
    const u = (area.left + fraction(i, 0) * area.width) / 1024,
      v = (area.top + fraction(i, 2) * area.height) / 1024;
    for (const j of [20, 24]) {
      // Exact binary16 for a normalized coordinate in [1/8,1).
      for (const [offset, t] of [
        [j, u],
        [j + 2, v],
      ]) {
        assert(t >= 0.125 && t < 1);
        const exp = Math.floor(Math.log2(t));
        data.writeUInt16LE((exp + 14) * 1024 + Math.round((t * 1024) / 2 ** exp), i + offset);
      }
    }
  }
  if (cockpitBytes.length === base) return Buffer.concat([cockpitBytes, data]);
  assert.deepEqual(cockpitBytes.subarray(base, end), data);
  return cockpitBytes;
}
function displayTester() {
  const read = (k) => useSimVar('L:RR17_SCREEN_' + k, 'number')[0] || 0;
  const power = read('PWR'),
    bright = read('BRIGHT'),
    x = read('X'),
    y = read('Y'),
    test = read('TEST');
  if (!power) return null;
  const item = (tag, props, id) => jsxRuntime.jsx(tag, props, id);
  const ink = '#99ffbd',
    controls = [];
  const text = (x, y, children, size) =>
    controls.push(
      item(
        'text',
        { x, y, children, fill: ink, textAnchor: 'middle', fontFamily: 'Consolas,monospace', fontSize: size },
        controls.length,
      ),
    );
  const rect = (x, y, width, height, fill, stroke = 'none') =>
    controls.push(item('rect', { x, y, width, height, fill, stroke, strokeWidth: 1.5 }, controls.length));
  rect(0, 0, 216, 140, '#06120f');
  text(108, 22, test ? 'DISPLAY TEST' : 'KEY TEST', 18);
  for (let row = -1; row <= 1; row++)
    for (let col = -2; col <= 2; col++) {
      const selected = col === x && row === y;
      const level = 55 + (row + 1) * 40 + (col + 2) * 30;
      const color = test ? 'rgb(' + level + ',' + level + ',' + level + ')' : '#15342c';
      rect(92 + col * 37, 34 + (row + 1) * 26, 32, 21, selected ? ink : color, selected ? '#fff' : '#366650');
      if (selected) rect(104 + col * 37, 41 + (row + 1) * 26, 8, 7, '#06120f');
    }
  const b = [1, 0.7, 0.45, 0.25][bright] || 1;
  text(108, 129, 'BRT ' + Math.round(b * 100) + '%   ' + (test ? 'END' : 'TEST') + ' : DOT', 14);
  return jsxRuntime.jsxs('g', { transform: 'translate(799 158)', opacity: b, children: controls });
}
function readout(html) {
  const anchor = 'const Electricity = _ref => {',
    mount = 'jsxRuntime.jsx(IRCMPanel, {})';
  if (!html.includes('function displayTester()')) {
    assert.equal(html.split(anchor).length, 2);
    assert.equal(html.split(mount).length, 2);
    html = html
      .replace(anchor, () => displayTester.toString() + '\n' + anchor)
      .replace(mount, () => mount + ', jsxRuntime.jsx(displayTester, {})');
  }
  assert.equal(html.split('jsxRuntime.jsx(displayTester, {})').length, 2);
  return html;
}
module.exports = { model, buffer, readout };
