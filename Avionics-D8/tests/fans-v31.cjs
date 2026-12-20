'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const stem=process.argv[2].replace(/\.xml$/i,'');
const read=ext=>fs.readFileSync(stem+ext);
const xml=read('.xml').toString(),g=JSON.parse(read('.gltf')),b=read('.bin');
const upgrade=require('../paint-8k/fans-v31.cjs');
assert(!/RR17_INLET_|intake condensation|Charleston inlet FX/.test(xml+JSON.stringify(g)));
assert.equal(g.buffers[0].uri,'RR17CH.bin');
assert.equal(g.buffers[0].byteLength,b.length);
assert.equal(upgrade(xml,structuredClone(g)),xml);
const again=structuredClone(g);
upgrade(xml,again);assert.deepEqual(again,g);
assert.equal(xml.match(/<ANIM_NAME>Turbine_Blade_/g).length,4);
assert.equal(xml.match(/Node="RR17_FAN_SWEEP_/g).length,12);
for(const v of g.bufferViews)assert((v.byteOffset||0)+v.byteLength<=b.length);
for(let i=1;i<=4;i++){
 const rotor=g.nodes.find(x=>x.name==='Turbine_Blade_'+i);
 const children=rotor.children.map(j=>g.nodes[j]);
 const disk=children.find(n=>n.name==='Blur_Eng_Node_'+i);
 const source=g.meshes[disk.mesh].primitives[0];
 const a=g.accessors[source.attributes.POSITION],v=g.bufferViews[a.bufferView];
 let prior=0;
 for(let j=0;j<3;j++){
  const node=children.find(n=>n.name==='RR17_FAN_SWEEP_'+j+'_'+i);
  const p=g.meshes[node.mesh].primitives[0],idx=g.accessors[p.indices],view=g.bufferViews[idx.bufferView];
  assert.deepEqual(p.attributes,source.attributes);
  assert.equal(idx.count,216);
  const alpha=g.materials[p.material].pbrMetallicRoughness.baseColorFactor[3];
  assert(alpha>prior&&alpha<1);prior=alpha;
  assert.equal(xml.split('Node="'+node.name+'"').length,2);
  for(let k=0;k<idx.count;k++){
    const id=b.readUInt16LE(view.byteOffset+idx.byteOffset+k*2);
    assert(id<a.count);
    const pos=v.byteOffset+a.byteOffset+id*v.byteStride;
    const radius=Math.hypot(b.readFloatLE(pos),b.readFloatLE(pos+4));
    assert(radius>.33 && radius<1.04,'Unexpected spinner or hub overlap');
  }
 }
}
console.log('PASS Charleston: four rotors, three increasing blur levels, no hub overlap, no vapor geometry or controls');
