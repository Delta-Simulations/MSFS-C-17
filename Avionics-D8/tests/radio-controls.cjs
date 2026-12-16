'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const controls = require('../source/radio-controls.cjs');

const model = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (name) => fs.readFileSync(path.join(model, name), 'utf8');
const input = read('C17INT.xml');
const { g, xml } = controls(JSON.parse(read('C17int.gltf')), input);
const snapshot = JSON.stringify(g);
const again = controls(g, xml);
assert.equal(JSON.stringify(again.g), snapshot);
assert.equal(again.xml, xml);
assert.throws(() => controls(g, ''), /Missing or duplicate/);
assert.throws(() => controls(g, input + input), /Missing or duplicate/);
const invalid = { ...g, nodes: g.nodes.map(n => n.name === 'Cylinder.161' ? { ...n, name: 'missing' } : n) };
assert.throws(() => controls(invalid, xml), /Cylinder.161/);

const generated = [...xml.matchAll(/<!-- RR17 CNCP (\w+) -->([\s\S]*?)<!-- \/RR17 CNCP \1 -->/g)];
assert.equal(generated.length, 2);
const output = generated.map((m) => m[2]).join('\n');
assert(!/TOGGLE_GPS|GPS DRIVES|K:AP_|K:AUTOPILOT|8330|C17_KHz_Tune|RR17_RADIO\d_BRT/.test(output));
assert.equal((output.match(/<LEFT_SINGLE_CODE>/g) || []).length, 32);
assert.equal((output.match(/<CLOCKWISE_CODE>/g) || []).length, 8);
for (const side of [1, 2]) {
  const key = 'RR17_RADIO' + side + '_BRT';
  const lines = (s) => s.split('\n').filter((line) => line.includes(key));
  assert(lines(input).length >= 4);
  assert.deepEqual(lines(input), lines(xml));
}

// Exercise the emitted calculator code. No simulator global or event is installed.
const modeKey = 'L:C17_Nav_System_Active,enum';
const tokens = new Map();
function evaluate(source, mode, vars = {}) {
  if (!tokens.has(source)) {
    const decoded = source.replace(/&gt;/g, '>').replace(/&lt;/g, '<');
    tokens.set(source, decoded.match(/\([^)]+\)|\S+/g) || []);
  }
  const data = { ...vars, [modeKey]: mode };
  const stack = [], writes = [], parents = [];
  let active = true, branch;
  const pop = () => {
    assert(stack.length > 0, 'Stack underflow ' + source);
    return stack.pop();
  };
  for (const word of tokens.get(source)) {
    if (word === 'if{' || word === 'els{') {
      const cond = active && (word === 'if{' ? !!pop() : !branch);
      parents.push([active, cond]);
      active = cond;
    } else if (word === '}') {
      [active, branch] = parents.pop();
    } else if (!active) continue;
    else if (word.startsWith('(>')) {
      const key = word.slice(2, -1);
      data[key] = pop();
      writes.push([key, data[key]]);
    } else if (word.startsWith('(')) {
      const key = word.slice(1, -1);
      assert(Object.hasOwn(data, key), key);
      stack.push(data[key]);
    } else if (word === 'd') stack.push(stack.at(-1));
    else if (word === 'near') stack.push(Math.round(pop()));
    else if (Number.isFinite(Number(word))) stack.push(Number(word));
    else {
      const b = pop(), a = pop();
      switch (word) {
        case '==': stack.push(a === b); break;
        case '>=': stack.push(a >= b); break;
        case '<=': stack.push(a <= b); break;
        case 'and': stack.push(a && b); break;
        case 'or': stack.push(a || b); break;
        case '+': stack.push(a + b); break;
        case '-': stack.push(a - b); break;
        case '*': stack.push(a * b); break;
        case '/': stack.push(a / b); break;
        case '%': stack.push(a % b); break;
        default: throw Error('Unexpected calculator token ' + word);
      }
    }
  }
  assert.equal(parents.length, 0);
  assert.equal(stack.length, 0);
  return writes;
}

function checkAnimation(name, type) {
  const i = g.nodes.findIndex(n => n.name === name);
  assert(i >= 0);
  const clips = g.animations.filter((anim) => anim.channels.some(c => c.target.node === i && c.target.path === type));
  assert.equal(clips.length, 1, name);
  assert.equal(clips[0].name, name);
  assert.deepEqual(clips[0].channels, [{ sampler: 0, target: { node: i, path: type } }]);
  return clips[0].samplers[0];
}
const key = (id, n = 1) => [['K:' + id, n]];
const swaps = ['COM1', 'COM1', 'COM2', '', '', '', '', 'NAV1', 'NAV2', 'TACAN1', 'ADF1', ''];
const channels = [];
for (let base = 118000; base < 137000; base += 25)
  for (const offset of [0, 5, 10, 15]) channels.push((base + offset) * 1000);

for (const cp of [false, true]) {
  function button(id) {
    const base = 'PushButton_Radio_' + id, name = base + (cp ? '.001' : '');
    const tag = '<NODE_ID>' + name + '</NODE_ID>';
    assert.equal(xml.split(tag).length, 2, name);
    assert.deepEqual(checkAnimation(name, 'translation'), checkAnimation(base, 'translation'));
    return output.split(tag)[1].split('</UseTemplate>')[0].split('<LEFT_SINGLE_CODE>')[1].split('</')[0];
  }
  for (let mode = 0; mode <= 11; mode++) {
    const com = mode === 1 ? 2 : 1;
    assert.deepEqual(evaluate(button('COM'), mode), [
      [modeKey, com], ['K:COM' + com + '_RECEIVE_SELECT', 1], ['K:COM' + (3 - com) + '_RECEIVE_SELECT', 0],
    ]);
    for (const [id, next] of Object.entries({
      Nav: mode === 7 ? 8 : 7, UHF: 3, VHF: 4, HF: mode === 5 ? 6 : 5, Tac: 9, ADF: 10, IFF: 11,
    })) assert.deepEqual(evaluate(button(id), mode), [[modeKey, next]]);
    const target = swaps[mode];
    const swap = target === 'TACAN1' ? 'TACAN1_SWAP' : target + '_RADIO_SWAP';
    assert.deepEqual(evaluate(button('Xfer'), mode), target ? key(swap) : []);
    assert.deepEqual(evaluate(button('Ident'), mode), key('XPNDR_IDENT_ON'));
    for (let i = 1; i <= 6; i++) {
      const effect = i === 3 && mode <= 2 ? key('COM_' + (mode || 1) + '_SPACING_MODE_SWITCH') : [];
      assert.deepEqual(evaluate(button('MSK_' + i), mode), effect);
    }
  }
  for (const dir of ['INC', 'DEC']) {
    const up = dir === 'INC';
    function knob(base, paired) {
      const name = cp ? paired : base;
      assert.deepEqual(checkAnimation(name, 'rotation'), checkAnimation(base, 'rotation'));
      const tag = '<Component ID="' + name + '" Node="' + name + '">';
      assert.equal(xml.split(tag).length, 2, name);
      const part = output.split(tag)[1].split('</Component>')[0];
      assert(part.includes('<ANIM_NAME>' + name + '</ANIM_NAME>'));
      return part.split(up ? '<CLOCKWISE_CODE>' : '<ANTICLOCKWISE_CODE>')[1].split('</')[0];
    }
    const coarse = knob('Knob_Freq_Outer', 'Cylinder.160');
    const fine = knob('Knob_Freq_Inner', 'Cylinder.161');
    const big = knob('Knob_CRS_Outer', 'Cylinder.154');
    const small = knob('Knob_CRS_Inner', 'Cylinder.159');
    for (const mode of [0, 1, 2]) {
      const prefix = mode === 2 ? 'COM2' : 'COM';
      const spacing = 'A:COM SPACING MODE:' + (mode || 1) + ',enum';
      const hz = 'A:COM STANDBY FREQUENCY:' + (mode || 1) + ',Hz';
      assert.deepEqual(evaluate(coarse, mode), key(prefix + '_RADIO_WHOLE_' + dir));
      assert.deepEqual(evaluate(fine, mode, { [spacing]: 0 }), key(prefix + '_RADIO_FRACT_' + dir + '_CARRY'));
      for (const i of mode === 0 ? [0, 1, 3, 4, channels.length - 1] : channels.keys()) {
        const to = channels[(i + (up ? 1 : -1) + channels.length) % channels.length];
        const action = evaluate(fine, mode, { [spacing]: 1, [hz]: channels[i] });
        assert.deepEqual(action, key(prefix + '_STBY_RADIO_SET_HZ', to));
      }
      assert.deepEqual(evaluate(fine, mode, { [spacing]: 1, [hz]: 0 }), []);
    }
    for (const i of [1, 2]) {
      assert.deepEqual(evaluate(coarse, 6 + i), key('NAV' + i + '_RADIO_WHOLE_' + dir));
      assert.deepEqual(evaluate(fine, 6 + i), key('NAV' + i + '_RADIO_FRACT_' + dir + '_CARRY'));
      assert.deepEqual(evaluate(big, 6 + i), key('VOR' + i + '_OBI_FAST_' + dir));
      assert.deepEqual(evaluate(small, 6 + i), key('VOR' + i + '_OBI_' + dir));
    }
    for (const mode of [3, 4, 5, 6]) {
      for (const code of [fine, coarse, small, big]) assert.deepEqual(evaluate(code, mode), []);
    }
    assert.deepEqual(evaluate(coarse, 10), key('ADF_10_' + dir));
    assert.deepEqual(evaluate(fine, 10), key('ADF1_WHOLE_' + dir));
    assert.deepEqual(evaluate(coarse, 11), key('XPNDR_100_' + dir));
    assert.deepEqual(evaluate(fine, 11), key('XPNDR_' + dir + '_CARRY'));
    assert.deepEqual(evaluate(big, 9, { 'A:TACAN STANDBY CHANNEL:1,number': up ? 127 : 1 }),
      key('TACAN1_STANDBY_CHANNEL_SET', up ? 1 : 127));
    assert.deepEqual(evaluate(small, 9), key('TACAN1_STANDBY_MODE_SET', up ? 1 : 0));
  }
}
console.log('OFFLINE ONLY - CNCP both seats, native controls, 3040 COM channels, animation and repeat generation');
