'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const model = process.argv[2] || path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const transform = require('../source/weather-knobs.cjs');
const read = (name) => fs.readFileSync(path.join(model, name), 'utf8');
const { g, xml } = transform(JSON.parse(read('C17int.gltf')), read('C17INT.xml'));
const str = JSON.stringify(g);
assert.equal(transform(g, xml).xml, xml);
assert.equal(JSON.stringify(g), str);
const block = xml.split('<!-- RR17 WEATHER PANEL -->')[1].split('<!-- END RR17 WEATHER PANEL -->')[0];
const callbacks = {},
  anim = {};
for (const k of ['MODE', 'GAIN', 'TILT']) {
  const id = 'RR17_WX_' + k;
  const source = block.split('<Component ID="' + id + '" Node="')[1].split('</Component>')[0];
  const target = source.split('"')[0];
  const node = g.nodes.findIndex((n) => n.name === target);
  const pivot = g.nodes.findIndex((n) => n.name === id + '_PIVOT');
  assert.deepEqual(g.nodes[pivot].children, [node]);
  assert(g.nodes.find((n) => n.name === 'Pedestal_Empty').children.includes(pivot));
  const clip = g.animations.find((a) => a.name === id + '_ROT');
  assert.deepEqual(clip.channels[0].target, { node: pivot, path: 'rotation' });
  assert.deepEqual(clip.samplers[0], g.animations.find((a) => a.name === 'Knob_SPD_SEL').samplers[0]);
  callbacks[k] = source.split('<Code>')[1].split('</Code>')[0];
  anim[k] = source.split('<ANIM_CODE>')[1].split('</ANIM_CODE>')[0];
}
// Execute the emitted mouse and animation RPN, including power gating and unselected branches.
const vars = {};
function run(expr, event, power = 1) {
  const tokens = expr.replaceAll('&gt;', '>').match(/\([^)]+\)|\S+/g),
    s = [];
  const pop = () => {
    assert(s.length);
    return s.pop();
  };
  let i = 0;
  function step(on) {
    while (i < tokens.length) {
      const t = tokens[i++];
      if (t === '}') return;
      if (t === 'if{') {
        const take = on && !!pop();
        step(take);
        if (tokens[i] === 'els{') {
          i++;
          step(on && !take);
        }
        continue;
      }
      if (!on) continue;
      if (t === '(A:CIRCUIT GENERAL PANEL ON,Bool)') s.push(power);
      else if (t === '(M:Event)') s.push(event);
      else if (t.startsWith("'")) s.push(t.slice(1, -1));
      else if (t.startsWith('(L:')) s.push(vars[t.split(',')[0].slice(3)] || 0);
      else if (t.startsWith('(>L:')) vars[t.split(',')[0].slice(4)] = pop();
      else if (Number.isFinite(+t)) s.push(+t);
      else if (t === '!') s.push(+!pop());
      else if (t === 'd') s.push(s.at(-1));
      else {
        const b = pop(),
          a = pop(),
          op = {
            '+': () => a + b,
            '-': () => a - b,
            '*': () => a * b,
            scmi: () => +(a !== b),
            '==': () => +(a === b),
            max: () => Math.max(a, b),
            min: () => Math.min(a, b),
          }[t];
        assert(op, t);
        s.push(op());
      }
    }
  }
  step(true);
  assert.equal(s.length, event ? 0 : 1);
  return s[0];
}
const up = 'WheelUp',
  down = 'WheelDown',
  click = 'LeftSingle';
for (const k in callbacks) for (const e of [up, down, click]) run(callbacks[k], e, 0);
assert.deepEqual(vars, {});
function check(k, events, samples) {
  assert.equal(samples.length, events.length);
  events.forEach((ev, j) => {
    run(callbacks[k], ev);
    assert.equal(run(anim[k]), samples[j]);
    if (k === 'GAIN') assert.equal(vars.RR17_P_WX_GAIN, vars.RR17_CP_WX_GAIN);
  });
}
assert.equal(run(anim.MODE), 33.3333);
check(
  'MODE',
  [down, down, up, click, click, click, up, up, up, down],
  [15, 15, 33.3333, 23, 33.3333, 23, 44, 52, 52, 44],
);
check('GAIN', [down, down, up, up, up, down, down, click], [62, 62, 44, 36, 36, 44, 62, 44]);
for (let j = 1; j <= 17; j++) check('TILT', [up], [50 + Math.min(14, j) * 2.5]);
check('TILT', [click], [50]);
for (let j = 1; j <= 17; j++) check('TILT', [down], [50 - Math.min(14, j) * 2.5]);
check('TILT', [click], [50]);
assert.deepEqual(vars, {
  RR17_WX_PANEL: 3,
  RR17_WX_TEST: 0,
  RR17_P_WX_GAIN: 0,
  RR17_CP_WX_GAIN: 0,
  RR17_WX_TILT: 0,
});
console.log(
  'PASS weather panel mesh ownership, animation, power isolation, OFF / WX / MAP, test, linked gain, tilt limits and reset.',
);
