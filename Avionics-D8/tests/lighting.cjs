'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const lighting = require('../source/lighting.cjs');
const model = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (file) => fs.readFileSync(path.join(model, file), 'utf8');
const xml = read('C17INT.xml');
const g = JSON.parse(read('C17int.gltf'));
const material = (name) => g.materials.find((m) => m.name === name);
const card = material('Compass'), letters = material('RR17 pedestal legends');
const fill = /<Component ID="RR17_COMPASS_INK"[\s\S]*?<\/Component>\r?\n/g;
const bare = xml.replace(fill, '');
const staged = JSON.stringify(g);
delete card.emissiveTexture;
delete card.emissiveFactor;
letters.emissiveFactor = [1, 1, 1];
const before = JSON.stringify(g);

const result = lighting(g, bare);
const generated = JSON.stringify(g);
if (!process.argv.includes('--source-only')) {
  assert.equal(result.xml, xml, 'Build the cockpit XML before running the suite');
  assert.equal(generated, staged, 'Missing lighting material update');
}
assert.equal(result.xml.replace(fill, ''), bare);
assert.equal(result.xml.match(fill).length, 1);
assert.equal(lighting(g, result.xml).xml, result.xml);
assert.equal(JSON.stringify(g), generated);
assert.deepEqual(card.emissiveTexture, card.pbrMetallicRoughness.baseColorTexture);
assert.deepEqual(card.emissiveFactor, [1, 0.4, 0.08]);
assert.deepEqual(letters.emissiveFactor, [0.48, 1, 0.86]);
const code = result.xml.match(fill)[0].match(/<EMISSIVE_CODE>([\s\S]*?)<\/EMISSIVE_CODE>/)[1].trim();
function level(light, down, power, pot) {
  const inputs = {
    '(L:C17_LIGHTS_CMPAS,bool)': light,
    '(L:C17_STBY_CMPAS_VIS,bool)': down,
    '(A:CIRCUIT ON:94,bool)': power,
    '(A:LIGHT POTENTIOMETER:21,percent)': pot,
  };
  const stack = [];
  for (const token of code.match(/\([^)]*\)|\S+/g)) {
    if (token in inputs) stack.push(inputs[token]);
    else if (Number.isFinite(Number(token))) stack.push(Number(token));
    else {
      const b = stack.pop(), a = stack.pop();
      stack.push(({ and: a && b, '*': a * b, '/': a / b, min: Math.min(a, b), max: Math.max(a, b) })[token]);
    }
  }
  assert.equal(stack.length, 1);
  return stack[0];
}
for (let bits = 0; bits < 8; bits++) {
  for (const value of [-10, 0, 25, 100, 125]) {
    assert.equal(level(bits & 1, bits >> 1 & 1, bits >> 2 & 1, value),
      bits === 7 ? Math.min(100, Math.max(0, value)) / 100 * 0.08 : 0);
  }
}
assert.throws(() => lighting(g, bare.replace('C17_LIGHTS_CMPAS', 'UNKNOWN')));
const extra = { ...g.nodes.find((n) => n.name === 'Cylinder.318'), name: 'unrelated' };
assert.throws(() => lighting({ ...g, nodes: [...g.nodes, extra] }, bare), /ownership/);
delete card.emissiveTexture;
delete card.emissiveFactor;
letters.emissiveFactor = [1, 1, 1];
assert.equal(JSON.stringify(g), before, 'Changed other materials, animations or geometry');
console.log('OFFLINE ONLY - 14 isolated green legends and 40 compass switch, circuit, fold and pot cases');
