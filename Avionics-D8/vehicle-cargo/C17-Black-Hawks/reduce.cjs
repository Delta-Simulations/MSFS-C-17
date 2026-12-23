const fs=require("node:fs"),{MeshoptSimplifier:S}=require("meshoptimizer");
const input=fs.readFileSync(0);
let p=0;
function take(ctor,n){const a=new ctor(input.buffer,input.byteOffset+p,n);p+=n*4;return a;}
(async()=>{
 await S.ready;
 const result=[];
 while(p<input.length){
   const [n,k,m]=take(Uint32Array,3);
   const pos=take(Float32Array,n*3), attrs=take(Float32Array,n*5), tri=take(Uint32Array,k*3);
   // Retain tire contact patches, scissored tail blades and the two boom eyes.
   const locked=new Uint8Array(n);
   for(let i=0;i<n;++i){
      const x=Math.abs(pos[3*i]),y=pos[3*i+1],z=pos[3*i+2];
      if(y<.008 || (m===0&&z< -8.20&&y>3.16) || (x>.45&&x<.511&&y>.79&&y<.914&&z>-3.68&&z<-3.605))locked[i]=1;
   }
   let goal=.075, epsilon=.032;
   if(m===36 || m===39){goal=.15;epsilon=.019;}
   else if(m===0){goal=.068;epsilon=.020;}
   else if(m>=220){goal=.25;epsilon=.009;}
   else if(m===42||m===43||m===37){goal=.33;epsilon=.012;}
   else if(m===97||m===98){goal=.035;epsilon=.044;}
   // Guard UV seams on body panels, glazing and the folded main rotor.
   const preserve=[36,39,37,42,43].includes(m) || (m===0 && pos.some((q,i)=> i%3===1 && q>2.25 && pos[i+1]<-3 && pos[i+1]>-8));
   const [out]=S.simplifyWithAttributes(tri,pos,3,attrs,5,[.002,.002,.002,.009,.009],locked,
      3*Math.max(5,Math.floor(goal*k)),epsilon,preserve?["Prune","ErrorAbsolute"]:["Prune","ErrorAbsolute","Permissive"]);
   const kept=out.length?out:tri;
   result.push(Buffer.from(new Uint32Array([kept.length/3]).buffer),Buffer.from(kept.buffer,kept.byteOffset,kept.byteLength));
 }
 process.stdout.write(Buffer.concat(result));
})().catch(e=>{console.error(e);process.exitCode=1});
