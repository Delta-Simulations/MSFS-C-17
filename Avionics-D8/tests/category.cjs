'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const category = require('../source/category.cjs');
const model = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (name) => fs.readFileSync(path.join(model, name), 'utf8');
const g = JSON.parse(read('C17int.gltf'));
const input = read('C17INT.xml');
const id = 'Switch_CPIT_EPC_FLOOD.016';
const re = /<!-- RR17 approach category -->[\s\S]*?<!-- \/RR17 approach category -->\r?\n/g;
const bare = input.replace(re, '');
const before = JSON.stringify({ ...g, animations: g.animations.filter((a) => a.name !== id) });
const { xml } = category(g, input);
const nodeIndex = g.nodes.findIndex((n) => n.name === id);
const clip = g.animations.find((a) => a.name === id);
assert.deepEqual(clip.channels, [{ sampler: 0, target: { node: nodeIndex, path: 'rotation' } }]);
assert.deepEqual(clip.samplers, g.animations.find((a) => a.name === 'Switch_AP').samplers);
assert.equal(JSON.stringify({ ...g, animations: g.animations.filter((a) => a.name !== id) }), before);
assert.equal(xml.replace(re, ''), bare);
const rebuilt = category(JSON.parse(before), bare);
assert.equal(rebuilt.xml, xml);
assert.deepEqual(rebuilt.g.animations.find((a) => a.name === id), clip);
assert.equal(JSON.stringify({ ...rebuilt.g, animations: rebuilt.g.animations.filter((a) => a.name !== id) }), before);
const snapshot = JSON.stringify(g);
assert.equal(category(g, xml).xml, xml);
assert.equal(JSON.stringify(g), snapshot);
assert.throws(() => category(g, bare + bare), /anchor/);
assert.throws(() => category(g, xml.replace('CAT I / CAT II', 'UNRELATED')), /Existing CAT binding/);
const wrong = JSON.parse(before);
wrong.nodes.find((n) => n.name === 'PILOT ID.002').translation[0] += 0.1;
assert.throws(() => category(wrong, bare));
const collision = JSON.parse(before);
collision.animations.push({ ...clip, name: 'Other animation' });
assert.throws(() => category(collision, bare));

const [block] = xml.match(re);
assert(block.includes('<NODE_ID>' + id + '</NODE_ID>'));
assert(!block.includes('K:') && !block.includes('H:'));
const control = block.match(/<INTERACT_CODE>(.*?)<\/INTERACT_CODE>/)[1];
const animation = block.match(/<ANIM>(.*?)<\/ANIM>/)[1];
assert.equal(control, '(L:RR17_CAT_II, Bool) ! (&gt;L:RR17_CAT_II, Bool)');
assert.equal(animation, '(L:RR17_CAT_II, Bool) ! 100 *');

// Optional read-only orientation check against the owner's Delta cockpit buffer.
if (process.argv[2]) {
  const data = fs.readFileSync(process.argv[2]);
  const a = g.accessors[clip.samplers[0].output];
  const view = g.bufferViews[a.bufferView];
  const mount = g.nodes.find((n) => n.name === 'PILOT ID.002');
  const [x, y, z, w] = mount.rotation;
  const baseX = g.nodes.find((n) => n.name === 'BUTTON_AD').translation[0];
  assert(baseX > g.nodes.find((n) => n.name === 'BUTTON_EPR').translation[0]);
  // Rotate the local +Y lever axis about X and project it through the mount.
  let previous = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const start = (view.byteOffset || 0) + (a.byteOffset || 0) + i * (view.byteStride || 16);
    const [qx, qy, qz, qw] = [0, 4, 8, 12].map((off) => data.readFloatLE(start + off));
    assert(Math.abs(qy) + Math.abs(qz) < 1e-5);
    const axisX = 2 * (x * y - z * w) * (1 - 2 * qx * qx) + 2 * (x * z + y * w) * 2 * qx * qw;
    if (i === 0) assert(axisX < -0.25, 'CAT II points right');
    if (i === 100) assert(axisX > 0.25, 'CAT I points left');
    assert(axisX > previous);
    previous = axisX;
  }
  console.log('OFFLINE ONLY - verified physical CAT I left and CAT II right across 101 animation samples');
}
console.log('OFFLINE ONLY - AFCS category selector, isolated local signal and repeat generation');
