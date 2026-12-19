'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const starterLenses = require('../source/starter-lenses.cjs');
const dir = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
const g = JSON.parse(read('C17int.gltf'));
const xml = read('C17INT.xml');
// Exercise both the stock and the earlier neutral lens migration, then
// verify that subsequent overlay builds preserve the complete model.
const expected = structuredClone(g);
const parts = g.meshes[680].primitives;
assert.deepEqual(parts.map(p=>p.extras.ASOBO_primitive.VertexCount),[32,480,64,260]);
assert.deepEqual(parts.map(p=>p.extras.ASOBO_primitive.StartIndex||0),[0,90,2778,2970]);
assert.deepEqual(parts.map(p=>p.extras.ASOBO_primitive.BaseVertexIndex||0),[0,32,512,576]);
assert.equal(g.materials[74].name, 'Starter Cover Clear');
assert.equal(g.materials[72].name, 'Starter light');
assert.equal(g.images[g.textures[42].extensions.MSFT_texture_dds.source].uri,'KORRY_DIALS_DECAL_LM.PNG.DDS');
for(const [i,part] of parts.slice(0,-1).entries()) {
  const mat=g.materials[part.material];
  assert.equal(mat.alphaMode,'BLEND');
  assert(mat.extensions.ASOBO_material_kitty_glass);
  assert(mat.pbrMetallicRoughness.roughnessFactor <= 0.065);
  assert.equal(mat.pbrMetallicRoughness.baseColorFactor[3],[0.06,0.24,0.42][i]);
}
const files=starterLenses.textures();
assert.equal(files.size,4);
for(const [file,bytes] of files) {
  if(file.endsWith('.json')) {
    assert.deepEqual(JSON.parse(bytes).Flags,['FL_BITMAP_COMPRESSION','FL_BITMAP_MIPMAP']);
    continue;
  }
  assert.equal(bytes.toString('ascii',0,4),'DDS ');
  assert.equal(bytes.toString('ascii',84,88),'DXT1');
  assert.equal(bytes.length,43832);
  assert.equal(bytes.readUInt32LE(12),256);
  assert.equal(bytes.readUInt32LE(16),256);
  assert.equal(bytes.readUInt32LE(28),9);
}
assert.deepEqual(g.images.slice(-2).map(i=>i.uri),['RR17_STARTER_ALBD.PNG.DDS','RR17_STARTER_LM.PNG.DDS']);
for(const stock of [true,false]) {
  const base=structuredClone(expected);
  const [center,main,bevel,holder]=base.meshes[680].primitives;
  assert.deepEqual([center.material,bevel.material],[base.materials.length-2,base.materials.length-1]);
  const info=main.extras.ASOBO_primitive;
  info.VertexCount=576;
  info.PrimitiveCount=990;
  delete info.StartIndex;
  delete info.BaseVertexIndex;
  base.meshes[680].primitives=[main,holder];
  base.materials.splice(-2);
  base.images.splice(-2);
  base.textures.splice(-2);
  const cap=base.materials[74],light=base.materials[72];
  delete cap.extensions;
  delete light.pbrMetallicRoughness.baseColorTexture;
  light.emissiveTexture.index=42;
  cap.pbrMetallicRoughness.baseColorFactor=stock?[0.8,0.1315,0,0.8126]:[0.85,0.89,0.94,0.18];
  light.pbrMetallicRoughness.baseColorFactor=stock?[0.2883,0.01097,0.00872,1]:[0.22,0.24,0.25,1];
  light.emissiveFactor=stock?[1,0.09365,0]:[1,0.8,0.5];
  for(let pass=0;pass<2;pass++) {
    const result=starterLenses(base,xml);
    assert.equal(result.xml,xml);
    assert.equal(result.g,base);
    assert.deepEqual(base,expected);
  }
}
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
const gap=structuredClone(g);
gap.meshes[680].primitives[1].extras.ASOBO_primitive.StartIndex++;
assert.throws(()=>starterLenses(gap,xml),/index range/);
console.log('OFFLINE ONLY - starter glass, reflector maps, four independent bindings and repeat builds passed');
