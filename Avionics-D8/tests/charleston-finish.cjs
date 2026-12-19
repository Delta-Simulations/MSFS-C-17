'use strict';
// Compare the decoded compressed products used in the 3D QA views.
// node tests/charleston-finish.cjs <Delta model dir> <D8-screen-qa>
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const [model,qa]=process.argv.slice(2);
const pairs=require('../paint-8k/roof-v31.cjs').pairedEdges(model);
assert.equal(pairs.length,70);
const lerp=(a,b,t)=>a+(b-a)*t;
function decode(version,name,size){
 const file=p.join(qa,'airframe-view','cache',version,name+'.PNG.tga');
 const [src,n,t]=JSON.parse(fs.readFileSync(file+'.src','utf8'));
 assert.equal(fs.realpathSync(src),fs.realpathSync(p.join(qa,'charleston-'+version,'rr17-charleston-8k','SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K',name+'.PNG.DDS')));
 const info=fs.statSync(src);
 assert.equal(n,info.size);assert.equal(t,info.mtimeMs);
 const data=fs.readFileSync(file);
 assert.equal(data.readUInt16LE(12),size);assert.equal(data[16],32);assert.equal(data[2],2);
 const scale=size/4096,top=data[17]&32;
 function read(x,y){return data[18+data[0]+4*((top?y:size-1-y)*size+x)+1]}
 return (x,y)=>{
  const a=x*scale-.5,b=y*scale-.5,u=Math.floor(a),v=Math.floor(b);
  return lerp(lerp(read(u,v),read(u+1,v),a-u),lerp(read(u,v+1),read(u+1,v+1),a-u),b-v);
 };
}
for(const [name,size] of [['MAIN FUSE',8192],['C17 NEW MODEL_FUSELAGE_OCCLUSIONROUGHNESSMETALLIC',4096]]){
 const prev=decode('v3',name,size),current=decode('v31',name,size);
 for(const zone of ['forward','aft']){
   let total=0,before=0,after=0;
   for(const {s,h} of pairs){
     if(zone==='forward'?s.a.u<2870:s.c.u>1200)continue;
     for(let x=s.a.u+.5;x<s.c.u;x++){
       const t=(x-s.a.u)/(s.c.u-s.a.u);
       const value=map=>[s,h].map(e=>map(lerp(e.a.u,e.c.u,t),lerp(e.a.v,e.c.v,t)+.5*e.sign));
       const [a,b]=value(prev),[c,d]=value(current);
       if(size===8192&&[a,b,c,d].some(y=>y<90||y>125))continue;
       total++;before+=Math.abs(a-b);after+=Math.abs(c-d);
     }
   }
   assert(total>1100);assert(after<before);
   console.log(name,zone,total,(before/total).toFixed(3),(after/total).toFixed(3));
 }
}
console.log('PASS OFFLINE ONLY: 70 mesh-edge pairs. Mean absolute 8-bit difference in decoded green and roughness fell on both joins.');
