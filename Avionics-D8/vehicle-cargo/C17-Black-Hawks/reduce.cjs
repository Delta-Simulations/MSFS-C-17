// Select source vertices at the distant LOD. Leave glazing and decal boundaries intact.
const fs=require("node:fs"),{MeshoptSimplifier:S}=require("meshoptimizer");
const input=fs.readFileSync(0);
let p=0;
function take(ctor,n){const a=new ctor(input.buffer,input.byteOffset+p,n);p+=n*4;return a;}
(async()=>{
 await S.ready;
 const result=[];
 while(p<input.length){
   const [n,k]=take(Uint32Array,2);
   const pos=take(Float32Array,n*3), attrs=take(Float32Array,n*5), tri=take(Uint32Array,k*3);
   // Retain every tire's contact patch when switching between levels.
   const locked=new Uint8Array(n);
   for(let i=0;i<n;++i)if(pos[3*i+1]<.008)locked[i]=1;
   const [out]=S.simplifyWithAttributes(tri,pos,3,attrs,5,[.12,.12,.12,.5,.5],locked,
      3*Math.max(6,Math.floor(.35*k)),.016,["Prune"]);
   const kept=out.length?out:tri;
   result.push(Buffer.from(new Uint32Array([kept.length/3]).buffer),Buffer.from(kept.buffer,kept.byteOffset,kept.byteLength));
 }
 process.stdout.write(Buffer.concat(result));
})().catch(e=>{console.error(e);process.exitCode=1});
