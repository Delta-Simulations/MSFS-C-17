// Choose cache order independently per opaque material. Return the original
// indices in their new triangle order. Vertex fetch remapping is done in Python.
const {MeshoptEncoder:E} = require('meshoptimizer');
const data = require('fs').readFileSync(0);
(async()=>{
 await E.ready;
 const result=[];
 for(let k=0;k<data.length;){
  const n=data.readUInt32LE(k); k+=4;
  const f=new Uint32Array(data.buffer,data.byteOffset+k,n).slice(); k+=n*4;
  const [map,size]=E.reorderMesh(f,true,false);
  const inv=new Uint32Array(size);
  for(let j=0;j<map.length;j++) if(map[j]<size) inv[map[j]]=j;
  for(let j=0;j<f.length;j++) f[j]=inv[f[j]];
  result.push(Buffer.from(f.buffer));
 }
 process.stdout.write(Buffer.concat(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
