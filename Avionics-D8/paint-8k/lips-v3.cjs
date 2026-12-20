'use strict';
// node paint-8k/lips-v3.cjs [D8-screen-qa] [--chrome]
// Offline Node + DirectXTex. Reads V3 wings and the V2 nacelle triangle export.
// Only the four metal leading rings, in a new output tree. All UVs in 4K units.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const qa=fs.realpathSync(process.argv[2]||p.resolve(__dirname,'../../../D8-screen-qa'));

const srcDir=fs.realpathSync(p.join(qa,'v3-wings/out'));
const uvFile=p.join(qa,'charleston-v2/paint-8k/nacelle-islands.json');
const chrome=process.argv.includes('--chrome');
const stage=p.join(qa,chrome?'v3-chrome':'v3-lips'),scratch=p.join(stage,'cache'),raw=p.join(stage,'bake'),dest=p.join(stage,'out');
assert.equal(p.basename(qa),'D8-screen-qa');
assert(!stage.toLowerCase().includes('community'));
for(const dir of [scratch,raw,dest]){fs.mkdirSync(dir,{recursive:true});assert.equal(fs.realpathSync(dir),dir)}
const run=(...args)=>require('node:child_process').execFileSync('texconv.exe',['-nologo','-nogpu','-y',...args],{stdio:'inherit'});
const files=['C-17_WINGS.PNG.DDS','C17 NEW MODEL_WINGS_NORMAL.PNG.DDS','C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex').toUpperCase();


const refs=['A75CE615A1FF5E97E73E6C09F45947720F9151054321F6AAD29EC2751A0864CB','C0411ADF790A0D078050F531863C324E58E1B2F72668DA7775A777CCB79A7CC7','2EFA85D0C717768849AF5E81947EC958FC17AA0187710B7371EB32D5A2758391'];
const N=4096,start=512,width=256,height=2048;
const {min,max,abs,exp,round,floor,hypot,imul}=Math;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,byte=v=>round(clamp(v,0,255)),mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,y,s=0)=>{
  let n=imul(x,1973)^imul(y,9277)^imul(s+11,26699);
  n=imul(n^(n>>>16),0x7feb352d); n=imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/2147483648-1;
};
const noise=(x,y,s)=>{
  const a=floor(x),b=floor(y),dx=x-a,dy=y-b,u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
  return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v);
};



const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const gauss=t=>exp(-t*t);
const painted=new Uint8Array(N*N);
const uv=JSON.parse(fs.readFileSync(uvFile,'utf8')).engines;
function mask(part,tag){
  const {uv,triangles}=part;
  for(const [a,b,c] of triangles){
    const [[ax,ay],[bx,by],[cx,cy]]=[uv[a],uv[b],uv[c]],ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay;
    const div=ux*vy-uy*vx;if(abs(div)<1e-7)continue;
    const x0=floor(min(ax,bx,cx)),y0=floor(min(ay,by,cy)),x1=max(ax,bx,cx),y1=max(ay,by,cy);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-ax,dy=y+.5-ay,l=(dx*vy-dy*vx)/div,r=(dy*ux-dx*uy)/div;
      if(l>=-1e-5&&r>=-1e-5&&l+r<=1.00001&&!painted[y*N+x])painted[y*N+x]=tag;
    }
  }
}

for(let engine=1;engine<=4;engine++){
 const lip=uv[engine].parts.lip;
 assert.equal(lip.triangles.length,532);
 const [x,y,X,Y]=lip.box;
 assert(x>=start&&X<start+width&&y>=0&&Y<height);
 mask(lip,engine);
}
// Work in a block-aligned power-of-two tile. The untouched V3 bitstream is the
// destination, so a round-trip through BC7/BC5 cannot dull the other parts.
function tile(i){
 const src=p.join(srcDir,files[i]);
 assert.equal(sha(fs.readFileSync(src)),refs[i]);
 run('-dx10','-m','1','-f',i===1?'R8G8_SNORM':'R8G8B8A8_UNORM','-o',scratch,src);
 const data=fs.readFileSync(p.join(scratch,files[i]));
 const scale=i?1:2,bytes=i===1?2:4,full=N*scale*bytes,w=width*scale,h=height*scale,pitch=w*bytes;
 assert.equal(data.length,148+full*N*scale);
 const result=Buffer.alloc(148+pitch*h);
 data.copy(result,0,0,148);
 result.writeUInt32LE(h,12);result.writeUInt32LE(w,16);result.writeUInt32LE(pitch,20);
 for(let y=0;y<h;y++){
  const from=148+y*full+start*scale*bytes;
  data.copy(result,148+y*pitch,from,from+pitch);
 }
 return result;
}
const dds=files.map((_,i)=>tile(i));
const color=dds[0].subarray(148),mat=dds[2].subarray(148);
const norm=new Int8Array(dds[1].buffer,dds[1].byteOffset+148,width*height*2);
const count=[0,0,0,0,0],before=[0,0,0],after=[0,0,0];
for(let y=0;y<height;y++)for(let x=start;x<start+width;x++){
 const engine=painted[y*N+x];
 if(!engine)continue;
 const i=y*width+x-start,k=4*i,dir=engine<=2?1:-1;
 // The frontmost roll sits at U 631.5-632 on the port lip and 578 starboard.
 // Preserve the inner gasket, panel breaks and existing joint normal relief.
 const u=dir===1?x+.5:1209.5-(x+.5),v=y+.5,seed=engine*97;
 const blend=chrome?smooth((u-611)/3.1)*smooth((668-u)/5.3)*smooth((mat[k+2]-102)/48):
   smooth((u-613.5)/3.9)*smooth((666.4-u)/6.5)*smooth((mat[k+2]-128)/46);
 if(blend===0)continue;
 const joint=clamp((hypot(norm[2*i],norm[2*i+1])-2.5)/6);
 const roll=gauss((u-631.75)/4.1),inner=smooth((u-633)/24);
 const broad=noise(u/11,v/97,seed),grain=noise(u/.87,v/53,seed+1);
 // Polished silver steel along the rolled edge, satin toward the intake wall.
 // The chrome roll reflects the environment. The recessed joints retain their softer response.
 const rough=chrome?17-5*roll+11*inner+grain*1.1+broad*1.6+joint*34:
   54-17*roll+37*inner+grain*3+broad*2+joint*21;
 const metal=chrome?255-2*inner-joint*6:248+roll*4-inner*11+grain*1.5-joint*6;
 count[engine]++;before[1]+=mat[k+1];before[2]+=mat[k+2];
 mat[k+1]=byte(mix(mat[k+1],rough,blend));
 mat[k+2]=byte(mix(mat[k+2],metal,blend));
 after[1]+=mat[k+1];after[2]+=mat[k+2];
 // A light circumferential grain for highlights. Keep the signed stock tangent
 // direction across panel edges and mirror only the added relief.
 const bend=dir*(noise(u+.42,v/57,seed+4)-noise(u-.42,v/57,seed+4));
 if(chrome){
  for(let c=0;c<2;c++)norm[2*i+c]=round(norm[2*i+c]*(1-.94*blend*(1-joint)));
 }else norm[2*i]=round(clamp(norm[2*i]*(1-.43*blend*(1-joint))+blend*(1-joint)*bend*.75,-127,127));
 for(let j=0;j<4;j++){
  const xx=x*2+(j&1),yy=y*2+(j>>1),a=4*(yy*width*2+xx-2*start);
  const U=u+dir*((j&1)-.5)*.5,V=v+((j>>1)-.5)*.5;
  const brush=noise(U/.59,V/42,seed+8)*1.65+noise(U/1.8,V/116,seed+9)*1.5;
  const sheen=gauss((U-631.7)/2.1)*10+gauss((U-631.4)/8.2)*7;
  const tone=chrome?201-inner*5+broad*.8+brush*.25:198+sheen-inner*24+1.75*broad+brush+hash(xx,yy,seed)*.53;
  const original=color[a+1],detail=clamp(original-161,-36,19)*((chrome?.025:.14)+.72*joint);
  const amt=blend*smooth((original-78)/48);
  before[0]+=original*.25;
  for(let c=0;c<3;c++){
   const base=tone+detail+(chrome?[0,.5,1.6][c]:(c===0?-2.0:c===2?3.2:0));
   color[a+c]=byte(mix(color[a+c],base,amt));
  }
  after[0]+=color[a+1]*.25;
 }
}
for(const n of count.slice(1))assert(n>31000&&n<39000);
const avg=a=>a.map(n=>round(n/count.reduce((s,t)=>s+t,0)));
console.log('Covered lip texels',count.slice(1),'green, roughness, metallic',avg(before),'=>',avg(after));
// A compressed 4x4 block is indivisible. Keep every block touching any other
// surface as is. Coarse mips outside the tile or crossing its edge remain V3.
function merge(i,encoded){
 const full=fs.readFileSync(p.join(srcDir,files[i])),output=Buffer.from(full);
 let off=i===1?128:148,at=148,changed=0;
 const scale=i?1:2;
 for(let n=N*scale,w=width*scale,h=height*scale;n>0;n>>=1,w>>=1,h>>=1){
  const footprint=4*N/n,row=max(1,n>>2);
  if(footprint<=64){
   const x0=start/footprint;
   for(let by=0;by<h/4;by++)for(let bx=0;bx<w/4;bx++){
    const x=start+bx*footprint,y=by*footprint,id=painted[y*N+x];
    if(!id)continue;
    let inside=true;
    for(let sy=0;inside&&sy<footprint;sy++)for(let sx=0;sx<footprint;sx++){
     if(painted[(y+sy)*N+x+sx]!==id){inside=false;break}
    }
    if(!inside)continue;
    const from=at+(by*w/4+bx)*16,to=off+(by*row+bx+x0)*16;
    assert.equal(encoded.copy(output,to,from,from+16),16);
    changed++;
   }
  }
  at+=16*max(1,w>>2)*max(1,h>>2);off+=16*row*row;
 }
 assert.equal(off,full.length);
 assert(changed>(i?9700:41500));
 console.log('Replaced blocks',changed,'of',(full.length-(i===1?128:148))/16);
 return output;
}
for(let i=0;i<files.length;i++){
 const file=files[i],input=p.join(raw,file),output=p.join(dest,file);
 fs.writeFileSync(input,dds[i]);
 run('-dx10','-m','0','-if','BOX','-nowic','-f',i===1?'BC5_SNORM':'BC7_UNORM',...(i===1?[]:['-bc','q']),'-o',scratch,input);
 const encoded=fs.readFileSync(p.join(scratch,file));
 assert.equal(encoded.readUInt32LE(128),i===1?84:98);
 assert.equal(encoded.readUInt32LE(12),height*(i?1:2));
 assert.equal(encoded.readUInt32LE(16),width*(i?1:2));
 const result=merge(i,encoded);
 const metadata=JSON.parse(fs.readFileSync(p.join(srcDir,file+'.json'),'utf8'));
 metadata.SourceFileDate=Number(fs.statSync(input,{bigint:true}).mtimeNs/100n+116444736000000000n);
 fs.writeFileSync(output,result);
 fs.writeFileSync(output+'.json',JSON.stringify(metadata)+'\n');
 console.log('Verified',file,result.length,sha(result));
}
