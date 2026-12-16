'use strict';
const assert = require('node:assert/strict');

// Delta's CNCP screens use one READOUT atlas. Keep the shared receiver selection
// and each side's separate brightness. Event names and payloads follow
// https://docs.flightsimulator.com/msfs2024/retail/programming-apis/key-events/aircraft-radio-navigation-events/
const mode = '(L:C17_Nav_System_Active,enum)';
const setMode = '(&gt;L:C17_Nav_System_Active,enum)';
const event = (name, arg = 1) => arg + ' (&gt;K:' + name + ')';
const when = (n, action) =>
  mode + ' ' + n + ' ==' + (n === 1 ? ' ' + mode + ' 0 == or' : '') + ' if{ ' + action + ' }';
const select = (n) => n + ' ' + setMode;
const pair = (first) => mode + ' ' + first + ' == if{ ' + select(first + 1) + ' } els{ ' + select(first) + ' }';
function receive(n) {
  return [select(n), event('COM' + n + '_RECEIVE_SELECT'), event('COM' + (3 - n) + '_RECEIVE_SELECT', 0)].join(' ');
}

// Startup 0 behaves as COM1 for tuning, without requiring a click. Pressing
// COM explicitly starts with COM1 and keeps Delta's receiver selection behavior.
const buttons = [
  ['COM', 'COM', mode + ' 1 == if{ ' + receive(2) + ' } els{ ' + receive(1) + ' }'],
  ['Nav', 'NAV', pair(7)],
  ['UHF', 'UHF', select(3)],
  ['VHF', 'VHF', select(4)],
  ['IFF', 'IFF', select(11)],
  ['HF', 'HF', pair(5)],
  ['Tac', 'TAC', select(9)],
  ['ADF', 'ADF', select(10)],
  // Do not let a radio menu button switch GPS guidance. Unassigned keys
  // retain their physical travel without fabricating a radio function.
  ...[1, 2, 3, 4, 5, 6].map((n) => [
    'MSK_' + n,
    n === 3 ? 'COM SPACING' : 'MSK ' + n + ' NOT BUILT',
    n === 3 ? [1, 2].map((i) => when(i, event('COM_' + i + '_SPACING_MODE_SWITCH'))).join(' ') : '',
  ]),
  [
    'Xfer',
    'SWAP',
    [
      [1, 'COM1_RADIO_SWAP'], [2, 'COM2_RADIO_SWAP'],
      [7, 'NAV1_RADIO_SWAP'], [8, 'NAV2_RADIO_SWAP'],
      [9, 'TACAN1_SWAP'], [10, 'ADF1_RADIO_SWAP'],
    ].map(([n, key]) => when(n, event(key))).join(' '),
  ],
  ['Ident', 'IDENT', event('XPNDR_IDENT_ON')],
];

function com(n, outer, dir) {
  const radio = n === 1 ? 'COM' : 'COM2';
  if (outer) return event(radio + '_RADIO_WHOLE_' + dir);
  // The documented fractional carry event steps by 25 kHz. In 8.33 mode
  // step channel names, not raw carrier frequencies. Each 25 kHz block
  // contains offsets 000, 005, 010 and 015. Skip 020 in both directions.
  const khz = '(A:COM STANDBY FREQUENCY:' + n + ',Hz) 1000 / near';
  const up = dir === 'INC';
  const step =
    khz + ' d 25 % ' + (up ? '15' : '0') + ' == if{ 10 } els{ 5 } ' +
    (up ? '+' : '-') + ' 118000 - 19000 + 19000 % 118000 + 1000 *';
  return '(A:COM SPACING MODE:' + n + ',enum) 1 == if{ ' +
    khz + ' 118000 &gt;= ' + khz + ' 136990 &lt;= and if{ ' + event(radio + '_STBY_RADIO_SET_HZ', step) +
    ' } } els{ ' + event(radio + '_RADIO_FRACT_' + dir + '_CARRY') + ' }';
}

function turn(course, outer, dir) {
  if (course) {
    const obs = (n) => event('VOR' + n + '_OBI_' + (outer ? 'FAST_' : '') + dir);
    const up = dir === 'INC';
    const tac = outer
      ? event('TACAN1_STANDBY_CHANNEL_SET', '(A:TACAN STANDBY CHANNEL:1,number) ' + (up ? '127' : '125') + ' + 127 % 1 +')
      : event('TACAN1_STANDBY_MODE_SET', up ? 1 : 0);
    return [when(7, obs(1)), when(8, obs(2)), when(9, tac), outer ? when(10, event('ADF_1_' + dir)) : ''].join(' ').trim();
  }
  const nav = (n) => event('NAV' + n + '_RADIO_' + (outer ? 'WHOLE_' + dir : 'FRACT_' + dir + '_CARRY'));
  return [
    when(1, com(1, outer, dir)), when(2, com(2, outer, dir)),
    when(7, nav(1)), when(8, nav(2)),
    when(10, event((outer ? 'ADF_10_' : 'ADF1_WHOLE_') + dir)),
    when(11, event('XPNDR_' + (outer ? '100_' + dir : dir + '_CARRY'))),
  ].join(' ');
}

// Split Delta's paired push-button clips, reusing their original samplers.
// The copilot frequency and course knobs have the same pivots and orientations
// as the pilot knobs. Bind the corresponding rotation to their own mesh.
function bindPair(g, pilot, copilot, path) {
  const index = (name, panel) => {
    const nodes = g.nodes.filter((n) => n.name === name);
    assert.equal(nodes.length, 1, name);
    const n = nodes[0], i = g.nodes.indexOf(n);
    assert.equal(n.extensions.ASOBO_unique_id.id, name);
    assert(Number.isInteger(n.mesh) && g.meshes[n.mesh]);
    assert(g.nodes.some((p) => p.name.trim() === panel && p.children?.includes(i)), name);
    return i;
  };
  const a = index(pilot, 'Radio PNL'), b = index(copilot, 'Radio PNL .001');
  const source = g.animations.find((anim) => anim.name === pilot);
  assert(source, pilot);
  const [first, second] = source.channels;
  assert.deepEqual(first.target, { node: a, path });
  if (path === 'rotation') {
    assert.deepEqual(g.nodes[a].rotation, g.nodes[b].rotation);
    assert.deepEqual(g.nodes[a].translation, g.nodes[b].translation);
    const bounds = (i) => g.accessors[g.meshes[g.nodes[i].mesh].primitives[0].attributes.POSITION];
    assert(Math.abs(bounds(a).min[2] - bounds(b).min[2]) < 0.0001);
  }
  if (second) {
    assert.equal(path, 'translation');
    assert.equal(source.channels.length, 2);
    assert.deepEqual(second.target, { node: b, path });
    assert.deepEqual(source.samplers[second.sampler], source.samplers[first.sampler]);
    source.channels = [first];
    source.samplers = [source.samplers[first.sampler]];
    first.sampler = 0;
  }
  const copy = {
    name: copilot,
    channels: [{ sampler: 0, target: { node: b, path } }],
    samplers: [{ ...source.samplers[first.sampler] }],
  };
  const prior = g.animations.find((anim) => anim.name === copilot);
  if (prior) assert.deepEqual(prior, copy);
  else {
    assert(!g.animations.some((anim) => anim.channels.some((c) => c.target.node === b && c.target.path === path)));
    g.animations.push(copy);
  }
}

module.exports = function radioControls(g, xml) {
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  function replace(part, stock, count, lines) {
    const start = '<!-- RR17 CNCP ' + part + ' -->', end = '<!-- /RR17 CNCP ' + part + ' -->';
    const pattern = xml.includes(start) ? new RegExp(start + '[\\s\\S]*?' + end, 'g') : stock;
    const matches = [...xml.matchAll(pattern)];
    assert.equal(matches.length, xml.includes(start) ? 1 : count, 'Missing or duplicate CNCP ' + part);
    const begin = matches[0].index;
    let finish = begin;
    for (const match of matches) {
      assert.equal(xml.slice(finish, match.index).trim(), '', 'Unexpected component between CNCP controls');
      finish = match.index + match[0].length;
    }
    xml = xml.slice(0, begin) + [start, ...lines, end].join(nl) + xml.slice(finish).replace(/^[ \t]+(?=\r?\n)/, '');
  }
  const keys = [];
  for (const [key, tip, code] of buttons) {
    const name = 'PushButton_Radio_' + key;
    bindPair(g, name, name + '.001', 'translation');
    for (const node of [name, name + '.001']) {
      keys.push(
        '<UseTemplate Name="DELTASIM_PushButton_Template">',
        '  <NODE_ID>' + node + '</NODE_ID>',
        '  <TOOLTIPID>' + tip + '</TOOLTIPID>',
        '  <LEFT_SINGLE_CODE>' + code + '</LEFT_SINGLE_CODE>',
        '</UseTemplate>'
      );
    }
  }
  const knobs = [];
  for (const [name, copilot] of [
    ['Knob_Freq_Outer', 'Cylinder.160'], ['Knob_Freq_Inner', 'Cylinder.161'],
    ['Knob_CRS_Outer', 'Cylinder.154'], ['Knob_CRS_Inner', 'Cylinder.159'],
  ]) {
    const course = name.includes('CRS'), outer = name.endsWith('Outer');
    const tip = (course ? 'COURSE' : 'FREQUENCY') + (outer ? ' LARGE' : ' SMALL');
    bindPair(g, name, copilot, 'rotation');
    for (const node of [name, copilot]) {
      knobs.push(
        '<Component ID="' + node + '" Node="' + node + '">',
        '  <UseTemplate Name="ASOBO_GT_Knob_Infinite">',
        '    <NODE_ID>' + node + '</NODE_ID>',
        '    <ANIM_NAME>' + node + '</ANIM_NAME>',
        '    <CLOCKWISE_CODE>' + turn(course, outer, 'INC') + '</CLOCKWISE_CODE>',
        '    <ANTICLOCKWISE_CODE>' + turn(course, outer, 'DEC') + '</ANTICLOCKWISE_CODE>',
        '    <ANIMTIP_0>' + tip + '</ANIMTIP_0>',
        '    <ANIMTIP_1>' + tip + '</ANIMTIP_1>',
        '  </UseTemplate>',
        '</Component>'
      );
    }
  }
  replace('buttons', /<UseTemplate Name="DELTASIM_PushButton_Template">\s*<NODE_ID>PushButton_Radio_\w+<\/NODE_ID>[\s\S]*?<\/UseTemplate>/g, buttons.length, keys);
  replace('knobs', /<Component ID="Knob_(?:Freq|CRS)_(?:Inner|Outer)" Node="[^"]+">[\s\S]*?<\/Component>/g, 4, knobs);
  return { g, xml };
};
