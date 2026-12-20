'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = (f) =>
  fs.readFileSync(path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model', f), 'utf8');
const g = JSON.parse(file('C17int.gltf'));
const x = file('C17INT.xml');
const original = JSON.stringify(g);
for (const name of ['bdhi', 'lnav']) {
  assert.equal(require('../source/' + name + '.cjs')(g, x).xml, x);
  assert.equal(JSON.stringify(g), original);
}
const lnav = x.split('<NODE_ID>BUTTON_LNAV</NODE_ID>')[1].split('</UseTemplate>')[0];
for (const item of [
  'RR17_LNAV_PRESS',
  'RR17_LNAV_WANT',
  'AP_NAV1_HOLD_OFF',
  'AUTOPILOT APPROACH HOLD',
  'RR17_D1_5_STATE',
])
  assert(lnav.includes(item));
assert(!lnav.includes('K:AP_MASTER'));
const block = x.split('<!-- RR17 BDHI marker -->')[1].split('<!-- /RR17 BDHI marker -->')[0];
assert(!block.includes('K:') && !block.includes('AUTOPILOT'));
for (const [seat, dial] of [
  ['P', 'Cylinder.144'],
  ['CP', 'Cylinder.002'],
]) {
  const id = 'RR17_BDHI_' + seat;
  const index = g.nodes.findIndex((n) => n.name === id + '_POINTER');
  const needle = g.nodes[index];
  assert.equal(needle.children.length, 2);
  const holder = g.nodes.filter((n) => n.children?.includes(index));
  assert.equal(holder.length, 1);
  assert(holder[0].children.some((j) => g.nodes[j].name.startsWith('RMI_VOR_NEEDLE')));
  for (const j of needle.children) {
    const mesh = g.meshes[g.nodes[j].mesh];
    assert.equal(mesh.name, 'RR17_BDHI_MARK');
    assert.equal(g.materials[mesh.primitives[0].material].name, 'Paint_Glow');
  }
  for (const [key, name] of [
    ['_TURN', dial],
    ['_MARKER', needle.name],
  ]) {
    const anim = g.animations.filter((a) => a.name === id + key);
    assert.equal(anim.length, 1);
    assert.equal(g.nodes[anim[0].channels[0].target.node].name, name);
    assert.equal(g.accessors[anim[0].samplers[0].output].count, 361);
  }
  assert(block.includes('Node="' + dial + '"'));
  for (const op of ['+', '-'])
    assert(block.includes('(L:' + id + '_HDG,number) 1 ' + op + ' dnor (&gt;L:' + id + '_HDG,number)'));
  assert(block.includes('(L:' + id + '_HDG,number) (A:PLANE HEADING DEGREES GYRO,degrees) - dnor'));
}
console.log(
  'OFFLINE ONLY - BDHI heading markers, local wheel bindings, independent animations, LNAV selector.'
);
