'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const starterLenses = require('../source/starter-lenses.cjs');
const dir = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
const g = JSON.parse(read('C17int.gltf'));
const xml = read('C17INT.xml');
// Exercise a stock-to-patched transition even if the overlay is already rebuilt.
assert.equal(g.materials[74].name, 'Starter Cover Clear');
assert.equal(g.materials[72].name, 'Starter light');
g.materials[74].pbrMetallicRoughness.baseColorFactor = [0.8, 0.1315, 0, 0.8126];
g.materials[72].pbrMetallicRoughness.baseColorFactor = [0.2883, 0.01097, 0.00872, 1];
g.materials[72].emissiveFactor = [1, 0.09365, 0];
const expected = structuredClone(g);
const cap = expected.materials[74], light = expected.materials[72];
Object.assign(cap.pbrMetallicRoughness, {
  baseColorFactor: [0.85, 0.89, 0.94, 0.18], metallicFactor: 0, roughnessFactor: 0.15,
});
Object.assign(light.pbrMetallicRoughness, {
  baseColorFactor: [0.22, 0.24, 0.25, 1], metallicFactor: 0, roughnessFactor: 0.39,
});
light.emissiveFactor = [1, 0.8, 0.5];
for (let pass = 0; pass < 2; pass++) {
  const result = starterLenses(g, xml);
  assert.equal(result.xml, xml);
  assert.equal(result.g, g);
  assert.deepEqual(g, expected);
}
assert.equal(cap.alphaMode, 'BLEND');
assert.equal(light.emissiveTexture.index, 42);
for (let n = 1; n <= 4; n++) {
  const id = 'ENG' + n + '_STARTER_LGT';
  const signal = '(A:GENERAL ENG STARTER:' + n + ', bool)';
  const wrong = xml.replace(signal, '(A:GENERAL ENG STARTER:' + (n % 4 + 1) + ', bool)');
  assert.notEqual(wrong, xml);
  assert.throws(() => starterLenses(g, wrong), new RegExp(id));
  assert.throws(() => starterLenses(g, xml + '<NODE_ID>' + id + '</NODE_ID>'), /one XML binding/);
}
const shared = {...g, meshes: [...g.meshes, {name: 'other', primitives: [{material: 74}]}]};
assert.throws(() => starterLenses(shared, xml), /shared/);
const renamed = {...g, nodes: [...g.nodes, {name: 'ENG2_STARTER_LGT'}]};
assert.throws(() => starterLenses(renamed, xml), /Expected one ENG2/);
const changed = structuredClone(g);
changed.meshes[680].primitives.reverse();
assert.throws(() => starterLenses(changed, xml), /Unexpected handle mesh/);
const crossed = structuredClone(g);
crossed.nodes[1555].children = [1577];
crossed.materials[74].pbrMetallicRoughness.baseColorFactor[3] = 0.8;
assert.throws(() => starterLenses(crossed, xml), /switch_generator_starter0/);
assert.equal(crossed.materials[74].pbrMetallicRoughness.baseColorFactor[3], 0.8);
console.log('OFFLINE ONLY - four clear starter covers, neutral diffusers, original amber map and independent starter bindings');
