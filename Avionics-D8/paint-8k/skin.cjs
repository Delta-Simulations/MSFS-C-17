'use strict';
// Run after build.cjs. Only the two named atlases in our local variation change.
const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]), stock=path.join(root,'SimObjects/Airplanes/C17');
const q=fs.realpathSync(__dirname),out=path.resolve(q,'../rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K');
assert(!q.split(path.sep).some(x=>/^Community$|^Official/i.test(x)));
assert.equal(fs.realpathSync(out),out);
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
const jobs=[
 ['MAIN FUSE.PNG','ABC7282CA3E61D77746DC59F45807DFC26B4DC094B20C7CC84ED815D423441F7'],
 ['C-17_WINGS.PNG','006E4F046BEB48D345971CC8C2C17DEE43C089EF93E07AA81697A7D7D7122249']
];
const glide=x=>Math.min(1,Math.max(0,x)),clip=x=>Math.min(255,Math.max(0,x+.5))|0;
function paint(src,wing){
 const buf=Buffer.alloc(18+8192*8192*4);
 src.copy(buf,0,0,18);buf.writeUInt16LE(8192,12);buf.writeUInt16LE(8192,14);
 const shade=new Float32Array(4096**2);
 // Material mask limits the finish to the blue-gray exterior. Preserve badges,
 // hatch cutouts, mechanical islands, the entire cargo floor and interior.
 for(let y=8;y<(wing?4088:2460);y++)for(let x=8;x<4088;x++){
   if(wing?(x>1100&&x<2070&&y<1180||x<1570&&y>1490||x>3660):
    (x<1480&&y>344&&y<763||x<1650&&y>1220&&y<1640||x>2790&&y>1200&&y<1500))continue;
   const p=y*4096+x,i=p*4+18,g=src[i+1],b=src[i],r=src[i+2];
   const mask=glide((21-Math.abs(g-107))*.12)*glide((10-Math.abs(b-r-16))*.20)*glide((7-Math.abs(g-r-8))*.27);
   if(!mask)continue;
   // Use actual panel valleys and fastener edges for accumulated deposits.
   const dark=107-g;
   let seams=0,edge=0;
   for(let j=1;j<=7;j+=2){
     const step=4*j;
     const m=Math.min(src[i+1-step],src[i+1+step],src[i+1+4096*step],src[i+1-4096*step]);
     seams+=glide((g-m-3)/30)*(8-j)*.4;
     if(j===1)edge=glide((g-m-4)/31);
   }
   const v=wing?x+Math.abs(y-2054)*.35:y;
   const u=wing?y:x;
   // Directional paint fade with clustered wash only along relief.
   const wash=Math.sin(.013*u+.017*v)+.7*Math.sin(.007*u-.034*v)+.52*Math.sin(.127*v+.016*u);
   shade[p]=mask*((wash*.86-.23)-seams*(.86+.23*Math.sin(v*.34))+.85*edge-.11*dark);
 }
 // Catmull-Rom reconstruction at half texel phases, clamped at material borders.
 const tmp=new Float32Array(4096*8192*3);
 for(let y=0;y<4096;y++)for(let x=0;x<8192;x++){
   const k=(x-1)>>1,f=x&1;
   const s=18+4*y*4096,a=s+4*Math.max(0,k-1),b=s+4*Math.max(0,k),c=s+4*Math.min(4095,k+1),d=s+4*Math.min(4095,k+2),o=3*(y*8192+x);
   for(let j=0;j<3;j++)tmp[o+j]=f?(-9*src[a+j]+111*src[b+j]+29*src[c+j]-3*src[d+j])/128:(-3*src[a+j]+29*src[b+j]+111*src[c+j]-9*src[d+j])/128;
 }
 let affected=0;
 for(let y=0;y<8192;y++){
   const k=(y-1)>>1,f=y&1;
   let a=Math.max(0,k-1)*24576,b=Math.max(0,k)*24576,c=Math.min(4095,k+1)*24576,d=Math.min(4095,k+2)*24576;
   for(let x=0;x<8192;x++,a+=3,b+=3,c+=3,d+=3){
     const o=18+(y*8192+x)*4,p=(y>>1)*4096+(x>>1),delta=shade[p];
     const s=p*4+18;
     if(delta===0){buf[o]=src[s];buf[o+1]=src[s+1];buf[o+2]=src[s+2];}
     else{
       affected++;
       for(let j=0;j<3;j++){
         const v=f?(-9*tmp[a+j]+111*tmp[b+j]+29*tmp[c+j]-3*tmp[d+j])/128:(-3*tmp[a+j]+29*tmp[b+j]+111*tmp[c+j]-9*tmp[d+j])/128;
         buf[o+j]=clip(src[s+j]+Math.max(-6,Math.min(6,v-src[s+j]))+delta*(1.06-.06*j));
       }
     }
     buf[o+3]=255;
   }
 }
 // Paired flush-fastener rows placed by hand along existing door, access
 // panel and hinge UVs. Each is drawn at full 8192 resolution.
 let dots=0;
 function row(x1,y1,x2,y2,pitch=9){
   const n=Math.round(Math.hypot(x2-x1,y2-y1)/pitch);
   for(let j=0;j<n;j++){
     const u=(j+.5)/n,cx=2*(x1+(x2-x1)*u)+.5,cy=2*(y1+(y2-y1)*u)+.5;
     if(!shade[(cy>>1)*4096+(cx>>1)])continue;
     dots++;
     for(let y=Math.floor(cy)-4;y<=cy+4;y++)for(let x=Math.floor(cx)-4;x<=cx+4;x++){
       const p=18+4*(8192*y+x),dx=x-cx,dy=y-cy,r=Math.sqrt(dx*dx+dy*dy);
       const val=-16*glide(1-Math.abs(r-1.34)) + 4.7*glide(1-r)-2.4*glide(1-r/4);
       for(let i=0;i<3;i++)buf[p+i]=clip(buf[p+i]+val);
     }
   }
 }
 if(wing){
   for(const offs of [-6,6]){
     for(const [x1,x2] of [[2202,2801],[2293,3202]]){
       row(x1+offs,200,x2+offs,1900,10);
       row(x1+offs,3910,x2+offs,2210,10);
     }
   }
 }else{
   for(const [a,b,c,d] of [[1959,597,2519,597],[1959,694,2519,694],[1959,703,2519,703],[2050,810,2519,810],
     [1959,598,1959,758],[1959,758,2050,810],[2519,598,2519,809],[2235,597,2235,810],[2243,597,2243,810],
     [2094,459,2094,577],[2308,459,2308,577],[2388,459,2388,577],[2094,577,2175,577],[2308,577,2388,577]]){
     row(a,b,c,d);row(a,2011-b,c,2011-d);
   }
 }
 console.log({affected,dots});assert(affected>5000000&&dots>400);
 return buf;
}

const scene=JSON.parse(fs.readFileSync(path.join(stock,'model/C17.gltf'),'utf8').replace(/^\uFEFF/,''));
for(let i=0;i<2;i++){
 const [tag,sha]=jobs[i],src=path.join(stock,'Texture',tag+'.DDS'),dest=path.join(out,tag+'.DDS');
 assert(scene.images.some(t=>t.uri===tag+'.DDS'));assert.equal(hash(src),sha);
 const stage=fs.mkdtempSync(path.join(q,'skin-')),raw=path.join(stage,tag+'.tga');
 const tex=(...args)=>cp.execFileSync('texconv.exe',['-nologo','-nogpu','-o',stage,...args],{windowsHide:true,stdio:'inherit'});
 tex('-m','1','-ft','tga','-f','R8G8B8A8_UNORM',src);
 const base=fs.readFileSync(raw);assert.equal(base[17],40);assert.equal(base.readUInt16LE(12),4096);
 fs.writeFileSync(raw,paint(base,i));
 tex('-bc','q','-if','BOX','-nowic','-m','0','-f','BC7_UNORM',raw);
 const file=path.join(stage,tag+'.dds'),d=fs.readFileSync(file);
 assert.equal(d.readUInt32LE(12),8192);assert.equal(d.readUInt32LE(16),8192);assert.equal(d.readUInt32LE(28),14);assert.equal(d.readUInt32LE(128),98);assert.equal(d.length,89478660);
 fs.copyFileSync(file,dest);const data=JSON.parse(fs.readFileSync(src+'.json','utf8'));
 data.SourceFileDate=Number(fs.statSync(raw,{bigint:true}).mtimeNs/100n+116444736000000000n);
 fs.writeFileSync(dest+'.json',JSON.stringify(data,null,2)+'\n');
 console.log(tag,d.length,hash(dest));assert.equal(hash(src),sha);
 fs.unlinkSync(raw);fs.unlinkSync(file);fs.rmdirSync(stage);
}
cp.execFileSync(process.execPath,[path.join(q,'build.cjs'),root,'--layout'],{stdio:'inherit',windowsHide:true});
