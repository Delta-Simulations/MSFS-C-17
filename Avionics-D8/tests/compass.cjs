'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const compass = require('../source/compass.cjs');
const model = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const g = JSON.parse(fs.readFileSync(path.join(model, 'C17int.gltf'), 'utf8'));
const installed = fs.readFileSync(path.join(model, 'C17INT.xml'), 'utf8');
const name = 'RR17_STBY_COMPASS';
const xmlPattern = /<Component ID="RR17_STBY_COMPASS"[\s\S]*?<\/Component>\r?\n/g;
const gyro = g.animations.find((a) => a.name === 'RMI_INTERIOR');
const card = g.nodes.findIndex((n) => n.name === 'Cylinder.318');
const split = g.animations.findIndex((a) => a.name === name);
const xml = installed.replace(xmlPattern, '');

// Always exercise the initial split, even after the overlay has been generated.
if (split >= 0) {
  const [separate] = g.animations.splice(split, 1);
  assert.equal(separate.channels.length, 1);
  assert.equal(separate.samplers.length, 1);
  gyro.channels.push({ ...separate.channels[0], sampler: 2 });
  gyro.samplers.push(separate.samplers[0]);
}
assert.equal(gyro.channels.length, 3);
const original = JSON.stringify(g);
const oldSampler = { ...gyro.samplers[2] };
const output = compass(g, xml);
const independent = g.animations.find((a) => a.name === name);
assert.deepEqual(independent.channels, [{ sampler: 0, target: { node: card, path: 'rotation' } }]);
assert.deepEqual(independent.samplers, [oldSampler]);
assert.deepEqual(gyro.channels.map((c) => g.nodes[c.target.node].name), ['RMI_INTERIOR', 'RMI_INTERIOR.001']);
assert.equal(gyro.samplers.length, 2);
const expected = JSON.parse(original);
const old = expected.animations.find((a) => a.name === 'RMI_INTERIOR');
old.channels.pop();
old.samplers.pop();
expected.animations.push(independent);
assert.equal(JSON.stringify(g), JSON.stringify(expected), 'Changed unrelated geometry, data or animation');

const [block] = output.xml.match(xmlPattern);
assert.equal(output.xml.replace(xmlPattern, ''), xml, 'Other behavior changed');
assert.equal(output.xml.match(xmlPattern).length, 1);
assert(block.includes('Node="Cylinder.318"'));
assert(block.includes('<ANIM_NAME>' + name + '</ANIM_NAME>'));
assert(block.includes('<ANIM_LENGTH>360</ANIM_LENGTH>'));
assert(block.includes('<ANIM_WRAP>True</ANIM_WRAP>'));
assert(block.includes('<ANIM_CODE>(A:MAGNETIC COMPASS,degrees) dnor</ANIM_CODE>'));
assert(!/GYRO|K:|AUTOPILOT/.test(block));
assert.match(output.xml, /<Name>RMI_INTERIOR<\/Name>[\s\S]*?\(A:Plane heading degrees gyro,degrees\)/i);
assert(output.xml.includes('<SIMVAR>C17_LIGHTS_CMPAS</SIMVAR>'));
assert(output.xml.includes('<NODE_ID>Stby_Compass_Drop</NODE_ID>'));
assert.equal(compass(g, output.xml).xml, output.xml);
assert.equal(JSON.stringify(g), JSON.stringify(expected));
// Remove actual switch bindings regardless of additional reads in the lighting code.
assert.equal(compass(g, installed).xml, installed, 'Staged compass must be current');
for (const [variable, id, expectedError] of [
  ['C17_STBY_CMPAS_VIS', 'Stby_Compass_Drop', /fold control/],
  ['C17_LIGHTS_CMPAS', 'Switch_CPIT_CMPAS_LGT', /light control/],
]) {
  const binding = '<SIMVAR>' + variable + '</SIMVAR>';
  const node = '<NODE_ID>' + id + '</NODE_ID>';
  const extra = '<EMISSIVE_CODE>(L:' + variable + ',bool)</EMISSIVE_CODE>';
  const fixture = xml.replace('<Behaviors>', '<Behaviors>' + extra);
  assert(fixture.includes(extra));
  assert.equal(compass(g, fixture).xml.replace(xmlPattern, ''), fixture);
  const missing = fixture.replace(binding, '');
  assert(missing.includes(extra));
  assert.throws(() => compass(g, missing), expectedError);
  assert.throws(() => compass(g, fixture.replace(node, '')), expectedError);
  assert.throws(() => compass(g, fixture.replace(binding, binding + binding)), expectedError);
  assert.throws(() => compass(g, fixture.replace(node, '<!-- ' + node + ' -->')), expectedError);
}
console.log('OFFLINE ONLY - magnetic compass card isolated, both RMIs, fold and light unchanged');
