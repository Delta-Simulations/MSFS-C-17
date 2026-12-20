'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fan = require('../source/fan.cjs');
const exterior = require('../source/exterior.cjs');
const root = process.argv[2];
const rel = 'SimObjects/Airplanes/C17/model/';
const read = f => fs.readFileSync(path.join(root,rel+f));
const maps = new Map();
exterior.art(maps);
assert.equal(maps.size,4);
const texture=fan.texture();
assert.deepEqual([texture.width,texture.height,texture.pixels.length],[2048,2048,16777216]);
const red=(x,y)=>texture.pixels[(y*2048+x)*4];
assert(red(980,600)>red(400,600)+25 && red(400,1800)<red(400,600));

function fixture() {
  const bin=Buffer.alloc(4*4212*36);
  const model={nodes:[],meshes:[],buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteStride:36,byteOffset:0}],
    materials:[{name:'vray C-17_wings'}],accessors:[],images:[],textures:[]};
  for (let i=0;i<4;i++) {
    model.nodes.push({name:'FanBlade_'+(i+1),mesh:i});
    model.meshes.push({primitives:[{attributes:{POSITION:i*2,TEXCOORD_0:i*2+1},material:0,extras:{ASOBO_primitive:{VertexVersion:2}}}]});
    const start=i*4212*36;
    model.accessors.push({bufferView:0,byteOffset:start,componentType:5126,type:'VEC3',count:4212},
      {bufferView:0,byteOffset:start+20,componentType:5122,type:'VEC2',count:4212});
    for(let j=0;j<4212;j++) {
      const at=start+j*36, t=(j%13)/12;
      const r=[.226,.318,.455,.54,.65,.72,.76,.805,.97][Math.floor(j%117/13)];
      const a=Math.floor(j/117)*Math.PI/18+(.015+t*.08)/r;
      bin.writeFloatLE(-r*Math.sin(a),at);
      bin.writeFloatLE(r*Math.cos(a),at+4);
      bin.writeFloatLE(t*.12-.06,at+8);
    }
  }
  return {model,bin};
}

const {model,bin}=root?{model:JSON.parse(read('C17.gltf')),bin:read('C17.bin')}:fixture();
const old=Buffer.from(bin);
const copy=structuredClone(model);
const view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
fan(model,bin);
assert.deepEqual(model.nodes,copy.nodes);
assert.deepEqual(model.animations,copy.animations);
assert.deepEqual(model.accessors,copy.accessors);
for(const node of model.nodes.filter(n=>/^FanBlade_[1-4]$/.test(n.name))) {
  const p=model.meshes[node.mesh].primitives[0];
  assert.equal(model.materials[p.material].name,'RR17_FAN');
  const a=model.accessors[p.attributes.TEXCOORD_0];
  const base=model.bufferViews[a.bufferView].byteOffset+a.byteOffset;
  for(let i=0;i<36;i++){
    const us=[],vs=[];
    for(let j=0;j<117;j++) {
      const offset=base+(i*117+j)*36;
      const u=view.getFloat16(offset,true), v=view.getFloat16(offset+2,true);
      assert(u>.01 && u<.99 && v>.02 && v<.98);
      us.push(u); vs.push(v);
      bin.copy(old,offset,offset,offset+4);
    }
    assert(Math.max(...us)-Math.min(...us)>.45 && Math.max(...us)-Math.min(...us)<.48);
    assert(Math.max(...vs)-Math.min(...vs)>.94);
  }
}
assert(old.equals(bin),'Only UV0 may change');
fan(model,bin);
assert(old.equals(bin));
assert.equal(model.materials.length,copy.materials.length+1);
assert.throws(()=>fan(copy,bin.subarray(1)));
if(root){
  const payload=new Map();
  exterior(root,payload);
  assert.equal(payload.size,7);
  const xml=payload.get(rel+'C17.xml').toString();
  const g=JSON.parse(payload.get(rel+'RR17Exterior.gltf'));
  assert.equal(g.buffers[0].uri,'RR17Exterior.bin');
  assert.equal(g.buffers[0].byteLength,payload.get(rel+'RR17Exterior.bin').length);
  assert.equal(xml.match(/ModelFile="RR17Exterior.gltf"/g)?.length,1);
  assert(!/RR17_INLET_|intake condensation|Charleston inlet FX/.test(xml));
  assert.equal(xml.match(/<!-- RR17 N1 fans -->/g)?.length,1);
  assert.equal(g.nodes.filter(n=>n.name?.startsWith('RR17_INLET_')).length,0);
  assert.equal(g.nodes.filter(n=>n.name?.startsWith('RR17_LINER_')).length,4);
  // A second installation uses the updated XML alongside stock model files.
  const fresh=JSON.parse(read('C17.gltf')), freshBin=read('C17.bin');
  fan(fresh,freshBin);
  require('../source/fan-stages.cjs').addStages(fresh);
  assert.equal(require('../source/fan-animation.cjs')(xml),xml);
  assert(require('../source/liner.cjs')(fresh,freshBin).bin.equals(payload.get(rel+'RR17Exterior.bin')));
  assert.equal(g.nodes.filter(n=>n.name?.startsWith('RR17_FAN_SWEEP_')).length,12);
}
console.log('OFFLINE ONLY - 144 blades, 16,848 UVs, unchanged mesh and animation, both DDS mip chains'+(root?', repeated integrated exterior assembly':''));
