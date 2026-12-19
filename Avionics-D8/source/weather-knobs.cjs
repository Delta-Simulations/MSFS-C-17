'use strict';
const assert = require('node:assert/strict');

// The pedestal legend and three pointers were measured in the installed glTF.
// All three meshes rotate around their own local origin. A parent pivot lets
// us reuse an existing linear 360-degree clip without changing its other users.
module.exports = function weatherKnobs(g, xml) {
  function one(array, name) {
    assert.equal(array.length, 1, 'Missing or ambiguous ' + name);
    return array[0];
  }
  const node = (name) =>
    one(
      g.nodes.filter((n) => n.name === name),
      name,
    );
  const owner = node('Pedestal_Empty');
  const sweep = one(
    g.animations.filter((a) => a.name === 'Knob_SPD_SEL'),
    'weather sweep',
  ).samplers[0];
  assert.equal(g.accessors[sweep.output].count, 101);
  assert.equal(g.accessors[sweep.output].type, 'VEC4');
  assert.equal(g.accessors[sweep.input].count, 101);
  const start = '<!-- RR17 WEATHER PANEL -->',
    end = '<!-- END RR17 WEATHER PANEL -->';
  const lines = [start];
  function knob(id, name, rotation, label, value, up, down, click) {
    const n = node(name),
      i = g.nodes.indexOf(n);
    assert.equal(n.extensions.ASOBO_unique_id.id, name);
    assert(Number.isInteger(n.mesh));
    const key = 'RR17_WX_' + id,
      pivotName = key + '_PIVOT';
    if (!g.nodes.some((v) => v.name === pivotName)) {
      const index = owner.children.indexOf(i);
      assert(index >= 0 && n.translation && !n.matrix, name);
      const pivot = {
        name: pivotName,
        translation: n.translation,
        children: [i],
        extensions: { ASOBO_unique_id: { id: pivotName } },
      };
      n.translation = [0, 0, 0];
      n.rotation = rotation;
      owner.children[index] = g.nodes.push(pivot) - 1;
    }
    const pivot = node(pivotName),
      pi = g.nodes.indexOf(pivot);
    assert(owner.children.includes(pi) && !owner.children.includes(i));
    assert.deepEqual(pivot.children, [i]);
    assert.deepEqual(n.translation, [0, 0, 0]);
    assert.deepEqual(n.rotation, rotation);
    const animation = {
      name: key + '_ROT',
      samplers: [{ ...sweep }],
      channels: [{ sampler: 0, target: { node: pi, path: 'rotation' } }],
    };
    if (!g.animations.some((a) => a.name === animation.name)) g.animations.push(animation);
    assert.deepEqual(
      one(
        g.animations.filter((a) => a.name === animation.name),
        key,
      ),
      animation,
    );
    lines.push(
      '<Component ID="' + key + '" Node="' + name + '">',
      '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
      '    <ANIM_NAME>' +
        animation.name +
        '</ANIM_NAME><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_LAG>140</ANIM_LAG>',
      '    <ANIM_CODE>' + value + '</ANIM_CODE>',
      '  </UseTemplate>',
      '  <MouseRect>',
      '    <MOUSEFLAGS>LeftSingle+Wheel</MOUSEFLAGS><Cursor>Hand</Cursor>',
      '    <TOOLTIPID>' + label + '</TOOLTIPID>',
      '    <CallbackCode><Code>',
      '      (A:CIRCUIT GENERAL PANEL ON,Bool) if{',
      "        (M:Event) 'WheelUp' scmi 0 == if{ " + up + ' }',
      "        (M:Event) 'WheelDown' scmi 0 == if{ " + down + ' }',
      "        (M:Event) 'LeftSingle' scmi 0 == if{ " + click + ' }',
      '      }',
      '    </Code></CallbackCode>',
      '  </MouseRect>',
      '</Component>',
    );
  }
  const mode = 'L:RR17_WX_PANEL,number',
    test = 'L:RR17_WX_TEST,bool',
    tilt = 'L:RR17_WX_TILT,number';
  // Zero means no knob movement yet. Start aligned to WX without writing a mode on load.
  const current = '(' + mode + ') 0 == if{ 2 } els{ (' + mode + ') }';
  const step = (op) => current + ' 1 ' + op + ' 1 max 4 min (&gt;' + mode + ') 0 (&gt;' + test + ')';
  knob(
    'MODE',
    'HANDLING_Switch_Wipers.005',
    [0, Math.sqrt(3) / 2, 0, 0.5],
    'RADAR MODE - Scroll / Click TEST',
    '(' +
      test +
      ') if{ 23 } els{ (' +
      mode +
      ') 1 == if{ 15 } els{ (' +
      mode +
      ') 3 == if{ 44 } els{ (' +
      mode +
      ') 4 == if{ 52 } els{ 33.3333 } } } }',
    step('+'),
    step('-'),
    '(' + test + ') ! (&gt;' + test + ')',
  );
  const pilot = 'L:RR17_P_WX_GAIN,number',
    copilot = 'L:RR17_CP_WX_GAIN,number';
  const gain = (v) => v + ' d (&gt;' + pilot + ') (&gt;' + copilot + ')';
  knob(
    'GAIN',
    'Knob_Wiper_PWR.002',
    [0, 1, 0, 0],
    'RADAR GAIN - Scroll / Click AUTO',
    '(' + pilot + ') 2 == if{ 62 } els{ (' + pilot + ') 1 == if{ 36 } els{ 44 } }',
    gain('(' + pilot + ') 2 == if{ 0 } els{ 1 }'),
    gain('(' + pilot + ') 1 == if{ 0 } els{ 2 }'),
    gain('0'),
  );
  const elevation = (op) => '(' + tilt + ') 1 ' + op + ' -14 max 14 min (&gt;' + tilt + ')';
  knob(
    'TILT',
    'Knob_Center_P.002',
    [Math.SQRT1_2, 0, -Math.SQRT1_2, 0],
    'RADAR TILT - Scroll / Click LEVEL',
    '(' + tilt + ') -14 max 14 min 2.5 * 50 +',
    elevation('+'),
    elevation('-'),
    '0 (&gt;' + tilt + ')',
  );
  lines.push(end);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = lines.join(nl);
  if (xml.includes(start)) {
    const region = new RegExp(start + '[\\s\\S]*?' + end, 'g');
    one(xml.match(region) || [], start);
    xml = xml.replace(region, () => block);
  } else {
    const anchor = '<!-- RR17 RDR P -->';
    assert.equal(xml.split(anchor).length, 2);
    xml = xml.replace(anchor, () => block + nl + anchor);
  }
  return { g, xml };
};
