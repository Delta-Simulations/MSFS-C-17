'use strict';
// node paint-8k/wings-v3.cjs [D8-screen-qa] [Delta model directory]
// This offline Charleston surface pass requires Node.js and DirectXTex texconv on PATH.
// All dimensions below are in 4096 atlas space unless specifically marked 8K.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const qa=fs.realpathSync(process.argv[2]||p.resolve(__dirname,'../../../D8-screen-qa'));
const model=process.argv[3]||p.join(JSON.parse(fs.readFileSync(p.join(qa,'../D8/baseline.json'),'utf8').replace(/^\ufeff/,'')).root,'SimObjects/Airplanes/C17/model');
const g=JSON.parse(fs.readFileSync(p.join(model,'C17.gltf'))),bin=fs.readFileSync(p.join(model,'C17.bin'));
const v2=fs.realpathSync(p.join(qa,'charleston-v2/rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K'));
const stage=p.join(qa,'v3-wings'),scratch=p.join(stage,'cache'),raw=p.join(stage,'bake'),dest=p.join(stage,'out');
assert.equal(p.basename(qa),'D8-screen-qa');
assert(!stage.toLowerCase().includes('community'));
for(const dir of [scratch,raw,dest]){fs.mkdirSync(dir,{recursive:true});assert.equal(fs.realpathSync(dir),dir)}
const run=(...args)=>require('node:child_process').execFileSync('texconv.exe',['-nologo','-nogpu','-y',...args],{stdio:'inherit'});
const files=['C-17_WINGS.PNG.DDS','C17 NEW MODEL_WINGS_NORMAL.PNG.DDS','C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex').toUpperCase();

const refs=['89C74F0167FE9372353C617821A6582575305BAE370F65F05D5C99A854702DE6','28C4967CCD0115F52EF6ABC751B2FC82CC56440A8713321C4930D18C3EDFDC17','46D13CD385E735FA043139C545EC47FCC0EC86DF0FA1790B92DFA9E72231D2AF'];
const dds=files.map((file,i)=>{
  const src=p.join(v2,file),dst=p.join(scratch,file);
  assert.equal(sha(fs.readFileSync(src)),refs[i],file);
  run('-dx10','-m','1','-f',i===1?'R8G8_SNORM':'R8G8B8A8_UNORM','-o',scratch,src);
  const buf=fs.readFileSync(dst);
  assert.equal(buf.length,148+(i===1?2:4)*(i?4096:8192)**2);
  return buf;
});
const color=dds[0].subarray(148),norm=new Int8Array(dds[1].buffer,dds[1].byteOffset+148,4096*4096*2),mat=dds[2].subarray(148);

// MSFS packed UVs are binary16. Multiply by 4096 directly while decoding.

const {min,max,abs,floor,round,hypot,imul,exp,sqrt,ceil}=Math;
const unpack=(idx,n,fmt)=>{
 const a=g.accessors[idx],v=g.bufferViews[a.bufferView],start=(a.byteOffset||0)+(v.byteOffset||0),stride=v.byteStride||n*(fmt==='f'?4:2);
 const values=[];
 for(let j=0;j<a.count;j++){
  let row=[];
  for(let i=0;i<n;i++){let ptr=start+j*stride+i*(fmt==='f'?4:2);
   if(fmt==='f')row.push(bin.readFloatLE(ptr));else{const bits=bin.readUInt16LE(ptr),e=(bits>>10)&31;
    row.push(fmt==='i'?bits:(bits>>15?-1:1)*(e?1024+(bits&1023):bits&1023)*2**((e||1)-13));}
  }
  values.push(n===1?row[0]:row);
 }
 return values;
};
const parents=[];g.nodes.forEach((n,k)=>(n.children||[]).forEach(j=>parents[j]=k));
function world(i,[x,y,z]){
 const n=g.nodes[i],[a,b,c,d]=n.rotation||[0,0,0,1],[u,v,w]=n.scale||[1,1,1],[s,t,h]=n.translation||[0,0,0];
 x*=u;y*=v;z*=w;
 const rx=2*(b*z-c*y),ry=2*(c*x-a*z),rz=2*(a*y-b*x);
 const q=[x+d*rx+b*rz-c*ry+s,y+d*ry+c*rx-a*rz+t,z+d*rz+a*ry-b*rx+h];
 return parents[i]==null?q:world(parents[i],q);
}
function box(ps){let a=ps[0].map(()=>Infinity),b=ps[0].map(()=>-Infinity);for (const pt of ps)for (const [i,v] of pt.entries()){a[i]=min(a[i],v);b[i]=max(b[i],v)}return [...a,...b]}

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


const wingNodes=[16,18,75,76,77,79,80,82,88,89,164,165,166,167,168,169,170,171,172,202,203,204,208,209,210,213,224,232,236,238,241,250,253,254,257,258,259,260,290,291,292,296,297,298,299,302,303,321,326,329,338,341,342,345,346,347];
function getFaces(i){
 const [pr]=g.meshes[g.nodes[i].mesh].primitives;assert.equal(pr.material,9);
 const uv=unpack(pr.attributes.TEXCOORD_0,2,'h'),ps=unpack(pr.attributes.POSITION,3,'f').map(q=>world(i,q));
 const idx=unpack(pr.indices,1,'i'),out=[];
 for(let j=0;j<idx.length;j+=3){
  const indices=idx.slice(j,j+3),tex=indices.map(k=>uv[k]),wp=indices.map(k=>ps[k]);
  const [[a,b],[c,d],[e,f]]=tex,ar=(c-a)*(f-b)-(e-a)*(d-b);
  if(abs(ar)<.04)continue;
  const [[x,y,z],[X,Y,Z],[u,v,w]]=wp;
  // Head toward the aft edge of the local mesh. Gradient from the actual UV Jacobian.
  const du=((Z-z)*(f-b)-(w-z)*(d-b))/ar,dv=((w-z)*(c-a)-(Z-z)*(e-a))/ar;
  out.push({tex,wp,i,du,dv,ar});
 }
 return out;
}

// Reject stretched UV slivers, joint bridge triangles and out-of-bounds wraps.

function good(f){
 const {wp,tex,ar}=f;
 for(let j=0;j<3;j++){
  const a=wp[j],b=wp[(j+1)%3],p=tex[j],q=tex[(j+1)%3],s=hypot(p[0]-q[0],p[1]-q[1])/max(.002,hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));
  if(s<36||s>155||min(...p)<0||max(...p)>4096)return false;
 }
 // Only the main airfoil on nodes containing the fan shrouds and pylons.
 if([250,338,346].includes(f.i)&&tex.some(t=>t[0]<2250))return false;
 return true;
}


const N=4096,painted=new Uint8Array(N*N),owners=new Uint16Array(N*N);
function raster(tex,tag,i=0) {
 const [[a,b],[c,d],[e,f]]=tex,x0=max(0,floor(min(a,c,e))),y0=max(0,floor(min(b,d,f))),x1=min(N,ceil(max(a,c,e))),y1=min(N,ceil(max(b,d,f)));
 const r=c-a,s=d-b,t=e-a,u=f-b,v=r*u-s*t;
 if(abs(v)<1e-5)return;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const dx=x+.5-a,dy=y+.5-b,L=(dx*u-dy*t)/v,R=(dy*r-dx*s)/v;
  if(L>=-.00001&&R>=-.00001&&L+R<=1.00001){const k=y*N+x;painted[k]=tag;owners[k]=i;}
 }
}
for(const i of wingNodes)for(const f of getFaces(i)){
 if(!good(f))continue;
 raster(f.tex,i<100?1:2,i)
}

// A second, conservative block-level guard excludes all engine atlas regions,
// including shared reversers, fan blades, pylons and hot-section trim.
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const j=y*N+x,id=owners[j];
 if(!id)continue;
 if((y<1210&&x<2120)||(y<2410&&x<1504)||
    (y>=3000&&x>1720&&x<2110)||(id<100&&id!==82&& ![76,77,79,80].includes(id)&&x>1428)||
    (id>=100&&x<2010))painted[j]=owners[j]=0;
}
const height=new Float32Array(N*N),roughness=new Float32Array(N*N),polish=new Float32Array(N*N);
const base=new Uint8Array(N*N);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const i=16*y*N+8*x+1;
 base[y*N+x]=(color[i]+color[i+4]+color[i+32768]+color[i+32772]+2)>>2;
}
// Locate narrow pre-existing engraved lines. A cross-section has to be darker
// on both sides, so edges of lettering and changes of paint tone stay intact.
const groove=(k,d)=>min(base[k-d],base[k+d])-base[k];
const imprint=new Uint8Array(N*N);
for(let y=4;y<N-4;y++)for(let x=4;x<N-4;x++){
 const k=y*N+x;
 if(!painted[k]||base[k]<55||base[k]>124)continue;
 const d=max(groove(k,2),groove(k,2*N),groove(k,2*N+2),groove(k,2*N-2));
 if(d>5)imprint[k]=min(255,round(d*9));
}
const controls=new Set([16,18,76,77,79,80,88,89,164,165,166,167,168,169,170,171,172,202,203,204,208,209,210,213,224,236,241,253,257,258,259,260,290,291,292,296,297,298,299,302,303,329,341,345]);
const coverage={fin:0,stabilizer:0,wing:0,control:0};
for(let y=4;y<N-4;y++)for(let x=4;x<N-4;x++){
 const k=y*N+x,i=owners[k];
 if(!i)continue;
 const type=i<100?(i===75||[16,18,88,89].includes(i)?'fin':'stabilizer'):(controls.has(i)?'control':'wing');
 coverage[type]++;
 const enabled=clamp((base[k]-55)/23)*clamp((140-base[k])/22);
 if(!enabled)continue;
 const wing=i>=100,s=wing?14:25,sign=wing?1:-1;
 const root=wing&&abs(y-2054)<300,shade=noise(x/111,y/126,s),coat=noise(x/23,y/27,s+3);
 const streak=noise(x/34,y/1.39,s+6)*.8+noise(x/62,y/5,s+22)*.9;
 const grit=hash(x,y,s+8),haze=noise(x/5,y/7,s+13);
 const line=imprint[k]/255;
 const trail=(imprint[k-sign*3]+imprint[k-sign*6]+imprint[k-sign*11])/765;
 const oil=clamp((streak+.75)*.52)*trail;
 const t=enabled*(shade*2.7+coat*1.62+haze*.94+grit*.66+streak*(root?1.38:.95)-line*6.4-oil*6.2);
 height[k]=enabled*(-line*6.5+grit*.4+coat*.49+haze*.48);
 roughness[k]=enabled*(shade*7+coat*5+haze*3+streak*3.7+line*11+oil*10);
 for(let j=0;j<4;j++){
  const X=x*2+(j&1),Y=y*2+(j>>1),a=4*(Y*8192+X);
  const z=t+enabled*(hash(X,Y,s+1)*1.3+line*(color[a+1]-base[k])*.44);
  const tone=enabled*(shade*.74+streak*.32);
  color[a]=byte(color[a]+z+tone);color[a+1]=byte(color[a+1]+z);color[a+2]=byte(color[a+2]+z-tone);
 }
}
for(const n of Object.values(coverage))assert(n>50000);
console.log('Mapped original wing/empennage UVs',coverage);

// Subpixel relief in UV space. Hardware remains inside the same chart.
let screws=0,doors=0;
function mark(x,y,r,fn){
 const k=floor(y)*N+floor(x),id=owners[k];
 if(!id||base[k]<72||base[k]>133)return;
 const i0=max(0,floor(2*(x-r))),j0=max(0,floor(2*(y-r)));
 for(let j=j0;j<min(8192,2*(y+r));j++)for(let i=i0;i<min(8192,2*(x+r));i++){
  const at=(i>>1)+(j>>1)*N;
  if(owners[at]!==id||base[at]<62||base[at]>139)continue;
  const q=fn((i+.5)*.5-x,(j+.5)*.5-y);
  if(!q)continue;
  const [l,h,r,m]=q,d=4*(j*8192+i);
  for(let c=0;c<3;c++)color[d+c]=byte(color[d+c]+l);
  height[at]+=h*.25;roughness[at]+=r*.25;polish[at]+=m*.25;
 }
}
function screw(x,y,R=.81,service=false,level=1){
 const k=floor(y)*N+floor(x);
 if(!owners[k]||base[k]<82||base[k]>124)return;
 const f=hash(round(x*3),round(y*3),21),strength=level*(.91+.1*f);
 screws++;
 mark(x,y,R+1.5,(u,v)=>{
  const d=hypot(u,v);
  const outer=clamp((R+.34-d)/.62),head=clamp((R*.55+.29-d)/.61);
  const slot=service?clamp((.285-abs(v-u*f))/.24)*clamp(R*.62-abs(u)+.18):0;
  const dust=clamp((R+1.1-d)/1.3);
  return [strength*(-6*dust-42*outer+58*head-29*slot),strength*(-12*outer+16*head-6*slot),6*dust-23*head,33*head];
 });
 if(service&&f>.11){
  // Short wash downstream from a minority of service screws.
  const dir=owners[k]<100?-1:1,L=4+f*11;
  for(let j=2;j<L;j++)mark(x+dir*j,y,1.4,(u,v)=>{
   const t=clamp(1-abs(u))*clamp(1-abs(v)*.86)*(1-j/L);
   return [-7*t,0,11*t,0];
  });
 }
}
// Fastener courses follow measured V2 seams, checking each local line against
// the unaltered base. Never draw a new continuous outline on the grey paint.
function row(m,b,a,z,step,offset,mirror,options={}){
 const {R=.83,service=false,level=1}=options;
 for(const side of [1,-1]){
  const pitch=step/hypot(1,m);
  for(let v=a;v<z;v+=pitch){
   const y=side===1?v:mirror-v,x=m*v+b;
   let best=5,at=0;
   for(let j=-3;j<=3;j++){
    const k=floor(x)+j+floor(y)*N;
    const strength=max(groove(k,2),groove(k,3))-abs(j)*1.4;
    if(strength>best){best=strength;at=j}
   }
   if(best<=5)continue;
   screw(x+offset+at*.13,y,R,service,level);
  }
 }
}
for(const [slope,shift,end] of [[.3524,2131.3,2025],[.535,2185.5,2024]]){
 row(slope,shift,158,end,9.4,-4.7,4108);
 row(slope,shift,163,end,9.4,4.7,4108);
}
row(.555,2350,76,1940,12.8,-4.6,4108,{R:.9,service:true});
row(.555,2377,76,1940,12.8,4.6,4108);
row(.333,2736,76,1020,11.2,4.1,4108,{level:.82});
row(.347,2907,76,1810,10.3,-4.1,4108,{level:.86});
row(.382,1047,1232,2026,8.8,-4.4,4112);
row(.555,890,1232,2026,9.2,4.6,4112);
row(.604,930,1232,1930,10.2,4.1,4112);
row(.88,-1909,2658,3210,8.7,-5.4,6510,{R:.91});
row(.895,-1903,2700,3200,10.3,5.4,6510);
// Thin sunken rim and flush fastener set inside the original oval access covers.
// The left and right texture charts reflect in V.
for(const [x,y] of [[2457,635],[2482,712],[2509,789],[2534,864],[2558,941],
 [2584,1019],[2619,1128],[2790,1256],[2831,1376],[2872,1491],[2913,1603],
 [2949,1701],[3010,1867],[3056,2000],[3340,1507],[3370,1581],[3399,1656],
 [3431,1733],[3460,1805],[3509,1885]]){
 for(const sy of [1,-1]){
  const Y=sy===1?y:4108-y;
  const contour=t=>[18.9*Math.cos(t)+3.9*Math.sin(t),sy*25.8*Math.sin(t)];
  let match=0;
  for(let i=0;i<24;i++){
   const [u,v]=contour(i*Math.PI/12),a=floor(x+u)+floor(Y+v)*N;
   if(imprint[a]||imprint[a+1]||imprint[a-1]||imprint[a+N]||imprint[a-N])match++;
  }
  if(match<8)continue;
  doors++;
  mark(x,Y,27,(u,v)=>{
   const d=hypot((u-sy*v*3.9/25.8)/18.9,v/25.8);
   if(d>1)return;
   const rim=clamp(1-abs(d-.885)*22);
   return [1.4+rim*4.9,rim*2.5,-4-rim*6,2+rim*4];
  });
  for(let i=0;i<12;i++){
   const [u,v]=contour((i+.5)*Math.PI/6);
   screw(x+.795*u,Y+.85*v,.94,true);
  }
 }
}
// Pick both borders of each sufficiently wide moving surface directly from
// the mesh UV mask. No courses across fragment ends or unrelated charts.
const spans=new Map();
for(let y=0;y<N;y++){
 let x=0;
 while(x<N){
  const start=x,id=owners[y*N+x];x++;
  while(x<N&&owners[y*N+x]===id)x++;
  if(!controls.has(id)||x-start<37)continue;
  for(const side of [1,-1]){
   const edge=side>0?start:x,token=id*3+side;
   let track=spans.get(token);
   if(!track||y!==track.y+1||abs(edge-track.x)>2)track={count:0,len:0,x:edge,y};
   track.count++;track.len+=hypot(edge-track.x,1);track.x=edge;track.y=y;
   if(track.count>=8&&track.len>=10.6){
    const a=edge+side*5.2,k=floor(a)+N*y;
    if(owners[k+N*3]===id&&owners[k-N*3]===id&&base[k]>82)screw(a,y+.5,.82,false,.91);
    track.len=0;
   }
   spans.set(token,track);
  }
 }
}
console.log('Fasteners',screws,'original elliptical covers',doors);
assert(screws>1800);
for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
 const k=y*N+x;if(!painted[k])continue;
 const h=height[k],diff=d=>(owners[k+d]===owners[k]?height[k+d]:h)-(owners[k-d]===owners[k]?height[k-d]:h);
 norm[2*k]=round(clamp(norm[2*k]+1.45*diff(1),-127,127));
 norm[2*k+1]=round(clamp(norm[2*k+1]+1.45*diff(N),-127,127));
 mat[4*k]=byte(mat[4*k]+min(h,0)*1.13);
 mat[4*k+1]=byte(mat[4*k+1]+roughness[k]);
 mat[4*k+2]=byte(mat[4*k+2]+polish[k]);
}

// Start with the original stream. Replace only BC blocks completely inside
// the wing or tail mask, including at every successive mip resolution.
// This leaves untouched and mixed blocks byte-identical, even on smaller mips.
function isolate(buf,source,i){
 assert.equal(buf.length,source.length);
 let mask=painted,n=N,off=i===1?128:148,changed=0,kept=0;
 source.copy(buf,0,0,off);
 for(let side=i?4096:8192;side>=1;side>>=1){
  const step=min(n,side>n?2:4);
  for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step){
   let inside=true;
   for(let j=0;j<step&&inside;j++)for(let k=0;k<step;k++){
    if(!mask[(y+j)*n+x+k]){inside=false;break}
   }
   if(inside)changed++;
   else{
    source.copy(buf,off,off,off+16);
    kept++;
   }
   off+=16;
  }
  if(side===n&&n>1){
   const half=n>>1,next=new Uint8Array(half*half);
   for(let j=0;j<n;j+=2)for(let k=0;k<n;k+=2){
    const a=j*n+k;
    next[(j>>1)*half+(k>>1)]=mask[a]&&mask[a+1]&&mask[a+n]&&mask[a+n+1]?1:0;
   }
   n=half;mask=next;
  }
 }
 assert.equal(off,buf.length);
 assert(changed>100000&&kept>100000);
 console.log('Blocks inside',changed,'untouched or mixed',kept);
}
for(let i=0;i<3;i++){
  const file=files[i],input=p.join(raw,file),output=p.join(dest,file);
  fs.writeFileSync(input,dds[i]);
  run('-dx10','-m','0','-if','BOX','-nowic','-f',i===1?'BC5_SNORM':'BC7_UNORM',...(i===1?[]:['-bc','q']),'-o',scratch,input);
  let buf=fs.readFileSync(p.join(scratch,file));
  assert.equal(buf.readUInt32LE(128),i===1?84:98);
  assert.equal(buf.readUInt32LE(28),i?13:14);
  assert.equal(buf.readUInt32LE(12),i?4096:8192);
  assert.equal(buf.readUInt32LE(16),i?4096:8192);
  const source=fs.readFileSync(p.join(v2,file));
  if(i===1){
    assert.equal(source.toString('ascii',84,88),'BC5S');
    buf=Buffer.concat([source.subarray(0,128),buf.subarray(148)]);
  }
  isolate(buf,source,i);
  const meta=JSON.parse(fs.readFileSync(p.join(v2,file+'.json'),'utf8'));
  meta.SourceFileDate=Number(fs.statSync(input,{bigint:true}).mtimeNs/100n+116444736000000000n);
  fs.writeFileSync(output,buf);fs.writeFileSync(output+'.json',JSON.stringify(meta)+'\n');
  console.log('Verified',file,buf.length,sha(buf));
}
