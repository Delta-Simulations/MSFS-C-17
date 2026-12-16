'use strict';
// Offline only. node exhaust-v33.cjs <D8-screen-qa> [--verify]
// Inputs: the staged 1.2.2 package and export-cowls.py's material 9 UV export.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const hash=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const [folder,mode]=process.argv.slice(2);
assert(folder&&(!mode||mode==='--verify'));
const qa=fs.realpathSync(folder),stage=p.join(qa,'charleston-v33'),cache=p.join(stage,'work');
assert.equal(p.basename(qa),'D8-screen-qa');
assert(!qa.toLowerCase().includes('community'));
const name='rr17-charleston-8k',src=p.join(qa,'charleston-v32',name),pkg=p.join(stage,name);
const tex='SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K/';
const alb='C-17_WINGS.PNG.DDS',orm='C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS';
const json=f=>JSON.parse(fs.readFileSync(f,'utf8')),save=(f,data)=>fs.writeFileSync(f,JSON.stringify(data,null,2)+'\n');
const fileTime=f=>Number(fs.statSync(f,{bigint:true}).mtimeNs/100n+116444736000000000n);
const real=d=>assert.equal(fs.realpathSync(d),d);
const manifest=json(p.join(src,'manifest.json')),layout=json(p.join(src,'layout.json'));
assert.equal(manifest.package_version,'1.2.2');
assert.equal(manifest.title,'Charleston 07-7187 | 8K');
assert.equal(layout.content.length,19);
const files=['manifest.json','layout.json',...layout.content.map(e=>e.path)].sort();
function checkTree(root){
 real(root);
 const present=[];
 for(const entry of fs.readdirSync(root,{recursive:true,withFileTypes:true})){
  assert(!entry.isSymbolicLink());
  if(!entry.isDirectory()){
   assert(entry.isFile());present.push(p.relative(root,p.join(entry.parentPath,entry.name)).split(p.sep).join('/'));
  }
 }
 assert.deepEqual(present.sort(),files);
}
checkTree(src);
const uvFile=p.join(qa,'charleston-v2/paint-8k/nacelle-islands.json');
assert.equal(hash(uvFile),'fa6e7d2a358cbb5fe3a2b8928dea99f7f7a104c789c15a54899fe01c9ec51d5d');
assert.equal(hash(p.join(src,tex,alb)),'5a80e2cba493c7a1743453f728a5c74c2847e771353903b8809be2efafa05bcc');
assert.equal(hash(p.join(src,tex,orm)),'3c0f3c502bbf3431ae67b802c5f55152adc1e5b6a98c55913d3f24499c401c14');

const {min,max,floor,round,abs}=Math,N=4096;
const tags=['','cone','core','strake1','shield'],uv=json(uvFile).engines,mask=new Uint8Array(N*N);
// Same local coordinate system and side panel boundaries as nacelles.cjs.
// Only the bare triangular side shields, excluding the surrounding painted skin.
function shield(e,inside,x,y){
 const outer=e===1||e===4;
 const u=e===2?x:(outer?1511.3:1513.8)-x;
 if(u<192||u>449.5)return false;
 const v=outer?1995.5+(y-(inside?2155.6:2315.05))*(inside?-1:1)*1.126:inside?3789.55-y:y;
 const a=u<=270?2001.8-(u-192)*17.1/78:u<=332?1984.7-(u-270)*15.5/62:
   u<=398?1969.2-(u-332)*14.9/66:1954.3-(u-398)*18.8/51;
 const b=u<=281?2003+(u-192)*5.1/89:u<=338?2008.1+(u-281)*15/57:
   u<=398?2023.1+(u-338)*17.5/60:2040.6;
 return v>=a&&v<=b;
}
// Each engine is checked, but its shared UVs are only painted once.
function raster(e,key,id){
 const {uv:points,triangles}=uv[e].parts[key];
 let n=0;
 for(const tri of triangles){
  const [[x0,y0],[x1,y1],[x2,y2]]=tri.map(i=>points[i]);
  const ux=x1-x0,uy=y1-y0,vx=x2-x0,vy=y2-y0,D=ux*vy-uy*vx;
  if(abs(D)<1e-8)continue;
  for(let y=floor(min(y0,y1,y2));y<max(y0,y1,y2);++y)
   for(let x=floor(min(x0,x1,x2));x<max(x0,x1,x2);++x){
    const dx=x+.5-x0,dy=y+.5-y0,l=(dx*vy-dy*vx)/D,r=(dy*ux-dx*uy)/D;
    if(l<-.00001||r<-.00001||l+r>1.00001)continue;
    if(id===4&&!shield(e,key==='pylonIn',x+.5,y+.5))continue;
    const at=N*y+x;
    assert(!mask[at]||mask[at]===id,key);
    mask[at]=id;n++;
   }
 }
 assert(n>8000,key+' coverage '+n);
}
for(let e=1;e<=4;e++){
 for(let id=1;id<4;id++)raster(e,tags[id],id);
 for(const key of ['pylonIn','pylonOut'])raster(e,key,4);
}
// Only whole BC7 blocks inside one surface may change, at every mip level.
// Tile coordinates are in 4096 UV units and are aligned through 64-texel blocks.
const tiles=[[1536,640,512,512],[0,1536,1024,256],[128,1792,512,512],[1024,1664,512,1024]];
function surface(x,y,width){
 const id=mask[N*y+x];
 if(!id)return 0;
 for(let v=y;v<y+width;v++)for(let u=x;u<x+width;u++)if(mask[N*v+u]!==id)return 0;
 return id;
}
const byte=x=>round(max(0,min(255,x)));
const mix=(a,b,t)=>a+(b-a)*t;
// Keep the original heat staining, joint etching and cover detail as luminance.
// More polish on the hot section, broader highlights on the supporting sheets.
function finish(buf,i,id,x,y,isColor){
 const r=buf[i],g=buf[i+1],b=buf[i+2];
 const hot=id<=2,cone=id===1,strip=id===3;
 const along=cone?(x<1645?x-1550:x-1655):0;
 const lip=cone?Math.exp(-max(0,along)/11):0;
 const brush=hot?Math.sin(4.6*x+.002*y)+Math.sin(2.04*x+.008*y):Math.sin(3.93*y+.004*x)+Math.sin(1.82*y+.012*x);
 if(isColor){
  const lum=.22*r+.68*g+.10*b;
  const base=cone?187:hot?195:strip?163:182,mid=cone?131:hot?153:strip?87:153;
  const gain=strip?.55:hot?.60:.85;
  const tone=base+gain*(lum-mid)-10*lip+brush*(hot?1.45:1.9);
  // Keep small black access covers and fastener recesses distinct.
  const t=strip?min(1,lum/36):min(1,lum/75);
  const tint=(hot?3.5:2.1)-lip*2;
  buf[i]=byte(mix(r,tone-tint,t));
  buf[i+1]=byte(mix(g,tone,t));
  buf[i+2]=byte(mix(b,tone+tint,t));
 }else{
  // Preserve ambient occlusion. Lower the roughness of polished bands without
  // turning the recessed fittings into mirror metal.
  const rough=(cone?72:hot?64:strip?102:106)+(g-(strip?128:hot?120:115))*.59+10*lip+brush*2.5;
  const metal=(hot?249:strip?228:222)+(b-(hot?255:strip?210:216))*(strip?.30:.74);
  const t=strip?1:min(1,b/140);
  buf[i+1]=byte(mix(g,rough,t));buf[i+2]=byte(mix(b,metal,t));
 }
}
const convert=(...args)=>execFileSync('texconv.exe',['-nologo','-nogpu','-y','-dx10',...args],{stdio:'inherit',windowsHide:true});
function bake(file){
 const color=file===alb,scale=color?2:1,n=N*scale,input=p.join(src,tex,file),dest=p.join(pkg,tex,file);
 convert('-f','R8G8B8A8_UNORM','-m','1','-o',cache,input);
 const rgb=fs.readFileSync(p.join(cache,file)),result=fs.readFileSync(input);
 assert.equal(rgb.length,148+n*n*4);
 assert.equal(rgb.readUInt32LE(128),28);
 for(const [x0,y0,w,h] of tiles){
  const width=w*scale,height=h*scale,stride=width*4;
  const tile=Buffer.alloc(148+stride*height);
  rgb.copy(tile,0,0,148);
  tile.writeUInt32LE(width,16);tile.writeUInt32LE(height,12);tile.writeUInt32LE(stride,20);
  for(let y=0;y<height;y++){
   const from=148+4*((y+y0*scale)*n+x0*scale);
   rgb.copy(tile,148+y*stride,from,from+stride);
   for(let x=0;x<width;x++){
    const u=x0+(x+.5)/scale,v=y0+(y+.5)/scale,id=mask[N*floor(v)+floor(u)];
    if(id)finish(tile,148+y*stride+4*x,id,u,v,color);
   }
  }
  const raw=p.join(cache,'tile.dds');
  fs.writeFileSync(raw,tile);
  convert('-f','BC7_UNORM','-bc','q','-m','0','-if','BOX','-nowic','-o',p.join(cache,'encoded'),raw);
  const encoded=fs.readFileSync(p.join(cache,'encoded','tile.dds'));
  assert.equal(encoded.readUInt32LE(128),98);
  assert.equal(encoded.readUInt32LE(16),width);
  assert.equal(encoded.readUInt32LE(12),height);
  let from=148,to=148;
  for(let span=4/scale;span<=64;span*=2){
   const row=N/span;
   for(let y=0;y<h;y+=span)for(let x=0;x<w;x+=span){
    if(!surface(x+x0,y+y0,span))continue;
    const offset=from+16*((y/span)*(w/span)+x/span);
    const at=to+16*(((y+y0)/span)*row+(x+x0)/span);
    assert.equal(encoded.copy(result,at,offset,offset+16),16);
   }
   from+=16*(w/span)*(h/span);to+=16*row*row;
  }
 }
 fs.writeFileSync(dest,result);
 const meta=json(input+'.json');
 meta.SourceFileDate=fileTime(dest);
 fs.writeFileSync(dest+'.json',JSON.stringify(meta)+'\n');
}

function validateDDS(file){
 const a=fs.readFileSync(p.join(src,file)),b=fs.readFileSync(p.join(pkg,file));
 const top=b.readUInt32LE(16),mips=b.readUInt32LE(28),target=file===tex+alb||file===tex+orm;
 const fmt=b.toString('ascii',84,88);
 let offset=fmt==='DX10'?148:128;
 assert.equal(b.toString('ascii',0,4),'DDS ');
 assert(['DX10','BC5S','DXT5'].includes(fmt));
 if(fmt==='DX10')assert.equal(b.readUInt32LE(128),98);
 assert(a.subarray(0,offset).equals(b.subarray(0,offset)));
 assert.equal(top,b.readUInt32LE(12));assert.equal(mips,1+Math.log2(top));
 const counts=[];
 for(let n=top;n>0;n>>=1){
  const row=max(1,n>>2),span=4*N/n,count=[0,0,0,0,0];
  if(target){
   // Read back every compressed block, including blocks outside the bake tiles.
   const words=row*row*4,aa=new Uint32Array(a.buffer,a.byteOffset+offset,words);
   const bb=new Uint32Array(b.buffer,b.byteOffset+offset,words);
   for(let i=0;i<words;i+=4){
    if(aa[i]===bb[i]&&aa[i+1]===bb[i+1]&&aa[i+2]===bb[i+2]&&aa[i+3]===bb[i+3])continue;
    assert(span<=64,'Changed a coarse mip');
    const x=((i/4)%row)*span,y=floor((i/4)/row)*span;
    const id=surface(x,y,span);assert(id,'Outside mask at '+[n,x,y]);count[id]++;
   }
   if(span<=16)for(let id=1;id<=4;id++)assert(count[id]*span**2>[0,44000,64000,15000,25000][id],tags[id]+' '+count[id]+' blocks at '+n);
   counts.push(count.slice(1));
  }
  offset+=16*row*row;
 }
 assert.equal(offset,b.length);assert.equal(offset,a.length);
 console.log(p.basename(file),top,mips+' mips',target?JSON.stringify(counts):'unchanged');
}
manifest.package_version='1.2.3';
if(!mode){
 if(!fs.existsSync(stage))fs.mkdirSync(stage);
 real(stage);
 if(!fs.existsSync(pkg))fs.cpSync(src,pkg,{recursive:true,errorOnExist:true,force:false});
 checkTree(pkg);
 for(const d of [cache,p.join(cache,'encoded')]){
  if(!fs.existsSync(d))fs.mkdirSync(d);
  real(d);
 }
 for(const file of [alb,orm])bake(file);
 save(p.join(pkg,'manifest.json'),manifest);
}
checkTree(pkg);
assert.deepEqual(json(p.join(pkg,'manifest.json')),manifest);
for(const entry of layout.content){
 const file=entry.path,f=p.join(pkg,file),source=p.join(src,file);
 entry.date=fileTime(f);entry.size=fs.statSync(f).size;
 if(file.endsWith('.DDS'))validateDDS(file);
 if([tex+alb,tex+orm].includes(file))continue;
 if([tex+alb+'.json',tex+orm+'.json'].includes(file)){
  const expected=json(source);expected.SourceFileDate=fileTime(f.slice(0,-5));
  assert.deepEqual(json(f),expected);
 }else assert.equal(hash(f),hash(source),file);
}
if(!mode)save(p.join(pkg,'layout.json'),layout);
assert.deepEqual(json(p.join(pkg,'layout.json')),layout);
console.log('OFFLINE ONLY 1.2.3. All 21 files verified, 7 complete DDS mip chains. Changes confined to BC7 cone/core/strake1/shield blocks and metadata.');
