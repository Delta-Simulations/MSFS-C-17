'use strict';
const assert = require('node:assert/strict');

// Flight manual fig. 1-182. The display controls are independent by seat.
// Reuse the installed model's geometry, index buffers, and rotary keyframes.
module.exports = function mcpExtra(g, xml) {
  const start = '<!-- RR17 MCP DISPLAY KEYS -->',
    end = '<!-- END RR17 MCP DISPLAY KEYS -->';
  const block = [start];
  const idx = (name) => {
    const i = g.nodes.findIndex((n) => n.name === name);
    assert(i >= 0, name);
    return i;
  };
  const node = (name) => g.nodes[idx(name)];
  const face = g.meshes.findIndex((m) => m.name === 'RR17_Rocker_Target');
  const mark = g.meshes.findIndex((m) => m.name === 'RR17 range index');
  assert(face >= 0 && mark >= 0);
  const push = (parent, name, options) => {
    const child = { name, extensions: { ASOBO_unique_id: { id: name } }, ...options };
    const i = g.nodes.findIndex((n) => n.name === name);
    if (i < 0) (parent.children ||= []).push(g.nodes.push(child) - 1);
    else {
      assert(parent.children.includes(i));
      assert.deepEqual(g.nodes[i], child);
    }
  };
  function split(row, base) {
    // Existing RDR occupies one key. Keep its sibling as the parent of the
    // two remaining faces, each with its own contiguous 276-triangle range.
    const src = g.meshes.findIndex((m) => m.name === base + '_RDR_ADJACENT');
    assert(src >= 0);
    const p = g.meshes[src].primitives[0],
      a = g.accessors[p.indices];
    assert.equal(a.count, 1656);
    assert.equal(a.componentType, 5123);
    assert.equal(p.extras.ASOBO_primitive.PrimitiveCount, 552);
    if (row.mesh != null) {
      assert.equal(row.mesh, src);
      delete row.mesh;
    }
    for (const [offset, key] of ['BCN', 'RZ_TAC'].entries()) {
      const name = base + '_' + key;
      const accessor = {
        ...a,
        name: name + '_indices',
        count: 828,
        byteOffset: a.byteOffset + offset * 1656,
      };
      let id = g.accessors.findIndex((v) => v.name === accessor.name);
      if (id < 0) id = g.accessors.push(accessor) - 1;
      else assert.deepEqual(g.accessors[id], accessor);
      const copy = JSON.parse(JSON.stringify(p));
      copy.extras.ASOBO_primitive.PrimitiveCount = 276;
      copy.indices = id;
      const item = { name, primitives: [copy] };
      let mesh = g.meshes.findIndex((m) => m.name === name);
      if (mesh < 0) mesh = g.meshes.push(item) - 1;
      else assert.deepEqual(g.meshes[mesh], item);
      push(row, name, { mesh });
    }
    assert.equal(row.children.length, 2);
  }
  const sweep = g.animations.find((a) => a.name === 'Knob_HDG_SEL').samplers[0];
  assert.equal(g.accessors[sweep.input].count, 101);
  assert.equal(g.accessors[sweep.output].type, 'VEC4');
  function rotary(id, part, max, caption) {
    const target = idx(part);
    const hdg = max === 2;
    // A static rotation key in the old light animation would pin the ring.
    // Keep that light driver on its original node and rotate its parent.
    let pivot = target;
    if (!hdg) {
      const name = id + '_PIVOT';
      let i = g.nodes.findIndex((n) => n.name === name);
      if (i < 0) {
        const owner = g.nodes.find((n) => n.children?.includes(target)),
          object = g.nodes[target];
        const translation = object.translation;
        delete object.translation;
        const item = { name, translation, extensions: { ASOBO_unique_id: { id: name } }, children: [target] };
        i = g.nodes.push(item) - 1;
        owner.children[owner.children.indexOf(target)] = i;
      }
      assert.deepEqual(g.nodes[i].children, [target]);
      pivot = i;
    } else {
      // The heading selector has no pointer on the original cylindrical mesh.
      push(node(part), id + '_MARK', {
        mesh: mark,
        translation: [0, 0.434, 0.31],
        rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
        scale: [58, 1, 53],
      });
    }
    const anim = {
      name: id + '_ROT',
      samplers: [{ ...sweep }],
      channels: [{ sampler: 0, target: { node: pivot, path: 'rotation' } }],
    };
    const old = g.animations.find((a) => a.name === anim.name);
    if (old) assert.deepEqual(old, anim);
    else {
      assert(
        !g.animations.some((a) =>
          a.channels.some((c) => c.target.node === pivot && c.target.path === 'rotation'),
        ),
      );
      g.animations.push(anim);
    }
    const key = 'L:' + id + ',number',
      value = '(' + key + ') 0 max ' + max + ' min';
    const code = (op) => value + ' 1 ' + op + ' (&gt;' + key + ')';
    // Frames turn clockwise by 3.6 degrees each. The ring pointer starts
    // 31.5 degrees clockwise from vertical, so rotate its pivot by -91.5 at 1.
    const frame = hdg
      ? '(' + key + ') 0 max 2 min 8.3333 * 91.6667 + 100 %'
      : '(' + key + ') 0 max 4 min 8.3333 * 74.58 + 100 %';
    block.push(
      '<Component ID="' + id + '" Node="' + part + '">',
      '<UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>' +
        anim.name +
        '</ANIM_NAME><ANIM_CODE>' +
        frame +
        '</ANIM_CODE><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_LAG>0</ANIM_LAG></UseTemplate>',
      '<UseTemplate Name="ASOBO_GT_Interaction_WheelLeftSingle_Axis"><AXIS>X</AXIS><TOOLTIPID>' +
        caption +
        '</TOOLTIPID><POSITIVE_AXIS_CODE>' +
        code('+ ' + max + ' min') +
        '</POSITIVE_AXIS_CODE><NEGATIVE_AXIS_CODE>' +
        code('- 0 max') +
        '</NEGATIVE_AXIS_CODE></UseTemplate></Component>',
    );
  }
  const oldTest =
    /<UseTemplate Name="DELTASIM_PushButton_Template">\s*<NODE_ID>Button_HUD_Test<\/NODE_ID>[\s\S]*?<\/UseTemplate>/g;
  assert.equal((xml.match(oldTest) || []).length, xml.includes(start) ? 0 : 1);
  xml = xml.replace(oldTest, '');
  const power = '(A:CIRCUIT GENERAL PANEL ON,Bool)';
  for (const [seat, side] of ['P', 'CP'].entries()) {
    const base = 'RR17_' + side;
    const v = (key, unit = 'bool') => 'L:' + base + '_' + key + ',' + unit;
    const set = (key, val, unit) => val + ' (&gt;' + v(key, unit) + ')';
    const toggle = (key) => set(key, '(' + v(key) + ') !');
    const click = (part, key, code) => {
      node(part);
      block.push(
        '<Component ID="' +
          base +
          '_MCP_' +
          key +
          '" Node="' +
          part +
          '"><UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code"><TOOLTIPID>' +
          key.replaceAll('_', ' ') +
          '</TOOLTIPID><LEFT_SINGLE_CODE>' +
          power +
          ' if{ ' +
          code +
          ' }</LEFT_SINGLE_CODE></UseTemplate></Component>',
      );
    };
    for (const [label, key] of Object.entries({
      SKIP1: 'TAC_CRS',
      SKIP2: 'PPI_PLN',
      SKIP3: 'GRP',
      SKIP4: 'TACT',
      SEC: 'SEC_PLN',
    })) {
      click(base + '_' + label, key, toggle(key));
    }
    split(node(base + '_RDR_ADJACENT'), base);
    click(base + '_BCN', 'BCN', set('BCN', '(' + v('BCN', 'number') + ') 1 + 4 %', 'number'));
    click(base + '_RZ_TAC', 'RZ_TAC', toggle('RZ_TAC'));
    // One combined non-contiguous mesh per panel. Keep the printed scale
    // outside the targets and leave a small dead zone at the rocker pivots.
    const rocker = node(seat ? 'Cube.422' : 'Cube.258');
    assert.equal(g.meshes[rocker.mesh].primitives[0].extras.ASOBO_primitive.PrimitiveCount, 572);
    for (const [key, x] of [
      ['MAP_POS', 0.043825],
      ['TFC_POS', -0.042475],
    ]) {
      for (const [dir, z, op] of [
        ['UP', 0.00735, '1 + 2 min'],
        ['DOWN', -0.00735, '1 - 0 max'],
      ]) {
        const name = base + '_' + key + '_' + dir;
        push(rocker, name, {
          mesh: face,
          translation: [x - rocker.translation[0], 0.0009, z],
          scale: [1.5, 1, 6.25],
        });
        click(name, key + '_' + dir, set(key, '(' + v(key, 'number') + ') ' + op, 'number'));
      }
    }
    const test = seat ? 'Cube.416' : 'Button_HUD_Test';
    node(test);
    const stop = set('MCP_TEST', '0');
    // A lost mouse-up (e.g. camera change) must not leave the display in test.
    block.push(
      '<Component ID="' + base + '_MCP_TEST" Node="' + test + '">',
      '<UseTemplate Name="ASOBO_GT_MouseRect"><CURSOR>Hand</CURSOR><TOOLTIPID>DISPLAY TEST</TOOLTIPID>',
      '<MOUSEFLAGS_DEFAULT_IM>LeftSingle+LeftRelease</MOUSEFLAGS_DEFAULT_IM>',
      '<CALLBACKCODE_DEFAULT_IM>',
      "(M:Event) 'LeftSingle' scmi 0 == " +
        power +
        ' and if{ (P:Absolute time,seconds) 12 + (&gt;O:RR17_TIMEOUT,seconds) ' +
        set('MCP_TEST', '1') +
        ' }',
      "(M:Event) 'LeftRelease' scmi 0 == if{ " + stop + ' }',
      '</CALLBACKCODE_DEFAULT_IM></UseTemplate>',
      '<UseTemplate Name="ASOBO_GT_Update"><FREQUENCY>5</FREQUENCY><UPDATE_CODE>(' +
        v('MCP_TEST') +
        ') (P:Absolute time,seconds) (O:RR17_TIMEOUT,seconds) &gt;= ' +
        power +
        ' ! or and if{ ' +
        stop +
        ' }</UPDATE_CODE></UseTemplate></Component>',
    );
    rotary(base + '_HDG_REF', seat ? 'Cylinder.347' : 'Cylinder.305', 2, 'HDG REF SEL');
    rotary(
      base + '_RING',
      seat ? 'Knob_Cpit_Dome_Control.003' : 'Knob_Cpit_Dome_Control.002',
      4,
      'PPI RING INTERVAL',
    );
    const apt = 'L:MFDX' + (2 + seat) + ' MAP mode,enum';
    const nv = v('NVAD_MODE', 'number');
    const actions = {
      NVAD:
        set('NVAD_MODE', '(' + v('NVAD') + ') if{ (' + nv + ') 1 + 4 % } els{ 1 }', 'number') +
        ' ' +
        set('NVAD', '(' + nv + ') 0 !='),
      DCLT:
        ['DATA', 'NVAD', 'GRP', 'TACT', 'SEC_PLN', 'DCLT'].map((key) => set(key, '0')).join(' ') +
        ' ' +
        set('NVAD_MODE', '0', 'number') +
        ' (' +
        apt +
        ') 2 &gt;= if{ 2 } els{ 0 } (&gt;' +
        apt +
        ')',
    };
    for (const [key, action] of Object.entries(actions)) {
      const event = '(&gt;H:RR17_MCP_' + (seat + 1) + '_' + key + ')';
      const line = xml.split('\n').filter((row) => row.includes(event));
      assert.equal(line.length, 1, key);
      assert(line[0].includes('<LEFT_SINGLE_CODE>'));
      xml = xml.replace(line[0], () =>
        line[0].replace(
          /<LEFT_SINGLE_CODE>.*?<\/LEFT_SINGLE_CODE>/,
          () =>
            '<LEFT_SINGLE_CODE>' +
            power +
            ' (L:MFDX' +
            (seat + 2) +
            ' on,bool) ! and if{ ' +
            action +
            ' ' +
            event +
            ' }</LEFT_SINGLE_CODE>',
        ),
      );
    }
  }
  block.push(end);
  const anchor = '<Component ID="RR17_D5_1_PPI"';
  assert.equal(xml.split(anchor).length, 2);
  const out = block.join('\n');
  if (xml.includes(start)) xml = xml.replace(new RegExp(start + '[\\s\\S]*?' + end), () => out);
  else xml = xml.replace(anchor, () => out + '\n' + anchor);
  assert.equal(xml.split(start).length, 2);
  return { g, xml };
};
