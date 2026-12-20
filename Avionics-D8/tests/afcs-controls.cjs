'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const transform = require('../source/afcs-controls.cjs');
const model = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const original = fs.readFileSync(path.join(model, 'C17INT.xml'), 'utf8');
const raw = fs.readFileSync(path.join(model, 'C17int.gltf'), 'utf8');
const before = JSON.parse(raw);
const { g, xml } = transform(JSON.parse(raw), original);

function code(text, tag) {
  const matches = [...text.matchAll(new RegExp('<' + tag + '>([^<]*)</' + tag + '>', 'g'))];
  assert.equal(matches.length, 1, tag);
  return matches[0][1].replace(/\s+/g, ' ').trim();
}
const click = (text, id) =>
  code(text.split('<NODE_ID>' + id + '</NODE_ID>')[1].split('</UseTemplate>')[0], 'LEFT_SINGLE_CODE');
assert.equal(click(xml, 'BUTTON_FD'), '1 (&gt;K:TOGGLE_FLIGHT_DIRECTOR)');
assert.equal(click(xml, 'BUTTON_FD_2'), '2 (&gt;K:TOGGLE_FLIGHT_DIRECTOR)');
assert.equal(click(xml, 'PushButton_IAS_MACH'), click(original, 'PushButton_IAS_MACH'));

const knob = xml.split('<Component ID="Knob_SPD_SEL"')[1].split('</Component>')[0];
assert.doesNotMatch(knob, /dnor|K:AP_MACH_SET|K:AP_MASTER|K:AP_SPD_HOLD/);
for (const [turn, step] of [
  ['CLOCKWISE', 'INC'],
  ['ANTICLOCKWISE', 'DEC'],
]) {
  const drag = code(knob, turn + '_CODE_DRAG_IM');
  assert.equal(drag, code(knob, turn + '_CODE_DEFAULT_IM'));
  assert.deepEqual(drag.match(/K:\w+/g), ['K:AP_MACH_VAR_' + step, 'K:AP_SPD_VAR_' + step]);
}
assert.equal(
  code(knob, 'LEFT_SINGLE_CODE'),
  '(L:C17_MACHIAS,bool) if{ (A:AIRSPEED MACH,mach) 100 * near (&gt;K:AP_MACH_VAR_SET) } els{ (A:AIRSPEED INDICATED,knots) near (&gt;K:AP_SPD_VAR_SET) }'
);

// No changes to other buttons, VS wheel events, annunciators or engagement.
const hideEdits = (s) =>
  s
    .replace(/<Component ID="Knob_SPD_SEL"[\s\S]*?<\/Component>/g, '')
    .replace(
      /(<NODE_ID>BUTTON_FD(?:_2)?<\/NODE_ID>\s*<TOOLTIPID>[^<]*<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>)[^<]*/g,
      '$1'
    );
assert.equal(hideEdits(xml), hideEdits(original));
const index = (id) => g.nodes.findIndex((n) => n.name === id);
const anim = (id) => g.animations.find((a) => a.name === id);
const button = 'PushButton_IAS_MACH';
assert(!anim(button + 'Action'));
const oldButton = before.animations.find((a) => a.name === button || a.name === button + 'Action');
assert.deepEqual(anim(button), { ...oldButton, name: button });
assert.deepEqual(anim(button).channels[0].target, { node: index(button), path: 'translation' });

const wheel = 'wheel_autopilot_vert_speed';
const frame = 'RR17_VS_WHEEL_FRAME';
const oldMount = before.nodes.find((n) => n.name === frame) || before.nodes[index(wheel)];
const mount = g.nodes[index(frame)];
assert.deepEqual(mount.translation, oldMount.translation);
assert.deepEqual(mount.rotation, oldMount.rotation);
assert.deepEqual(mount.children, [index(wheel)]);
assert(g.nodes[index('AFCSPANEL')].children.includes(index(frame)));
assert(!g.nodes[index('AFCSPANEL')].children.includes(index(wheel)));
const { translation, rotation, ...unmoved } = before.nodes[index(wheel)];
assert.deepEqual(g.nodes[index(wheel)], unmoved);
assert.deepEqual(anim(wheel).channels, [{ sampler: 0, target: { node: index(wheel), path: 'rotation' } }]);
assert.deepEqual(anim(wheel).samplers, anim('Knob_SPD_SEL').samplers);
for (const key of ['buffers', 'bufferViews', 'accessors', 'meshes']) assert.deepEqual(g[key], before[key]);

const snapshot = JSON.stringify(g);
const again = transform(g, xml);
assert.equal(again.xml, xml);
assert.equal(JSON.stringify(again.g), snapshot);
assert.throws(() => transform(g, xml.replace('<NODE_ID>BUTTON_FD</NODE_ID>', '')), /BUTTON_FD/);
assert.throws(
  () => transform({ ...g, animations: g.animations.filter((a) => a.name !== button) }, xml),
  /PushButton_IAS_MACH/
);
console.log(
  'OFFLINE ONLY | FD indexing, speed selector, IAS/Mach and V/S clips, unrelated XML and repeat generation'
);
