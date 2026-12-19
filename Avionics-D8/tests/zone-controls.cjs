'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bind = require('../source/zone-controls.cjs');
const dir = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
const g = JSON.parse(read('C17int.gltf'));
const input = read('C17INT.xml');
const re = /<Component ID="RR17_ZONE_CONTROLS">[\s\S]*?<\/Component>\r?\n/g;
const bare = input.replace(re, '');
const before = JSON.stringify(g);
const { xml } = bind(g, bare);
assert.equal(xml.replace(re, ''), bare);
assert.equal(bind(g, xml).xml, xml);
assert.equal(JSON.stringify(g), before);
if (input !== bare) assert.equal(input, xml);

const [block] = xml.match(re);
const knobs = [...block.matchAll(/<UseTemplate Name="DELTASIM_Finite_Knob_Template">([\s\S]*?)<\/UseTemplate>/g)];
assert.equal(knobs.length, 3);
for (const [i, zone] of ['FLTCOMP', 'CREWREST', 'CARGO'].entries()) {
  const knob = knobs[i][1];
  const variable = 'L:RR17_' + zone + '_TEMP, number';
  const get = (tag) => knob.match(new RegExp('<' + tag + '>(.*?)</' + tag + '>'))[1];
  assert.equal(get('NODE_ID'), 'DIAL_' + zone + '_TEMP');
  // Evaluate the actual expression from each template, permitting only this dial's variable.
  function run(tag, value) {
    let code = get(tag);
    if (tag !== 'ANIM_CODE') {
      const write = ' (&gt;' + variable + ')';
      assert(code.endsWith(write));
      code = code.slice(0, -write.length);
    }
    const stack = [];
    for (const token of code.replace('(' + variable + ')', String(value)).split(' ')) {
      if (/^-?\d+$/.test(token)) stack.push(Number(token));
      else {
        const b = stack.pop(), a = stack.pop();
        const fn = { max: Math.max, min: Math.min, '+': (x, y) => x + y, '-': (x, y) => x - y }[token];
        assert(fn && Number.isFinite(a) && Number.isFinite(b), token);
        stack.push(fn(a, b));
      }
    }
    assert.equal(stack.length, 1);
    return stack[0];
  }
  for (let value = -50; value <= 50; value += 5) {
    assert.equal(run('ANIM_CODE', value), value + 50);
    assert.equal(run('CLOCKWISE_CODE', value), Math.min(50, value + 5));
    assert.equal(run('ANTICLOCKWISE_CODE', value), Math.max(-50, value - 5));
  }
  assert.equal(run('ANIM_CODE', -99), 0);
  assert.equal(run('ANIM_CODE', 99), 100);
}
assert.throws(() => bind(g, bare + bare), /anchor/);
assert.throws(() => bind(g, xml + block), /Conflicting/);
assert.throws(() => bind(g, bare + '<NODE_ID>DIAL_CREWREST_TEMP</NODE_ID>'), /Conflicting/);
const clip = g.animations.find((a) => a.name === 'DIAL_CARGO_TEMP');
assert.throws(() => bind({ ...g, animations: g.animations.filter((a) => a !== clip) }, bare));
assert.throws(() => bind({ ...g, animations: g.animations.concat(clip) }, bare));
console.log('OFFLINE ONLY - three independent overhead AUTO temperature selectors, limits and center');
