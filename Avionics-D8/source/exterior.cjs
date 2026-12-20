'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = 'SimObjects/Airplanes/C17/';
const model = base+'model/';
const stem = 'RR17Exterior';
const textures = [['RR17_FAN',2048,2048],['RR17_LINER',4096,512]];

function art(local) {
  for (const [name,width,height] of textures) {
    const file = name + '.PNG.DDS';
    const bytes = fs.readFileSync(path.join(__dirname, '../assets', file));
    assert.equal(bytes.toString('ascii',0,4),'DDS ');
    assert.equal(bytes.toString('ascii',84,88),'DXT1');
    assert.equal(bytes.readUInt32LE(12),height);
    assert.equal(bytes.readUInt32LE(16),width);
    const count = Math.log2(Math.max(width,height))+1;
    assert.equal(bytes.readUInt32LE(28),count);
    let size=128;
    for(let level=0;level<count;level++) {
      size+=8*Math.max(1,Math.ceil((width>>level)/4))*Math.max(1,Math.ceil((height>>level)/4));
    }
    assert.equal(bytes.length,size);
    const target = base+'Texture/'+file;
    local.set(target, bytes);
    local.set(target+'.json', Buffer.from(JSON.stringify({
      Version:2, SourceFileDate:134418528000000000, Flags:['FL_BITMAP_COMPRESSION','FL_BITMAP_MIPMAP']
    })));
  }
}

// Assemble locally from the user's stock binary. Keep both Delta model files
// available for a byte-identical rebuild or a rollback to the original LOD.
function exterior(root, local) {
  const file = name => path.join(root,model+name);
  const g = JSON.parse(fs.readFileSync(file('C17.gltf'),'utf8'));
  assert.deepEqual(g.buffers,[{uri:'C17.bin',byteLength:12769418}]);
  const bin = fs.readFileSync(file('C17.bin'));
  let xml = fs.readFileSync(file('C17.xml'),'utf8');
  const lod = /ModelFile="(?:C17|RR17Exterior)\.gltf"/g;
  assert.equal(xml.match(lod)?.length,1,'Unrecognized C-17 exterior LOD');
  xml=xml.replace(lod,'ModelFile="'+stem+'.gltf"');
  xml=require('./wing-flex.cjs')(xml);
  xml=require('./fan-animation.cjs')(xml);
  require('./fan.cjs')(g,bin);
  require('./fan-stages.cjs').addStages(g);
  xml = require('./clean-inlets.cjs')(xml);
  const result = require('./liner.cjs')(g,bin);
  assert.equal(g.buffers[0].byteLength,result.bin.length);
  for (const v of g.bufferViews) {
    assert(v.buffer===0 && (v.byteOffset||0)+v.byteLength<=result.bin.length,'Exterior buffer bounds');
  }
  g.buffers[0].uri = stem+'.bin';
  art(local);
  local.set(model+stem+'.gltf',Buffer.from(JSON.stringify(g)));
  local.set(model+stem+'.bin',result.bin);
  local.set(model+'C17.xml',Buffer.from(xml));
}
module.exports = exterior;
module.exports.art = art;
