'use strict';
// Offline paint build for the Delta Charleston variation only. Node and DirectXTex.
// node fuselage-v3.cjs <Delta root> <v2 texture dir> <QA stage root>
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const run=(...args)=>require('node:child_process').execFileSync('texconv.exe',['-nologo','-nogpu','-y',...args],{stdio:'inherit'});
const [root,v2,stage]=process.argv.slice(2).map(x=>fs.realpathSync(x));
const dest=fs.realpathSync(p.join(stage,'rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K'));
const stock=fs.realpathSync(p.join(root,'SimObjects/Airplanes/C17/Texture'));
assert(['charleston-v3','charleston-v31','charleston-v32'].includes(p.basename(stage)));
assert(dest.startsWith(stage+p.sep)&&!stage.toLowerCase().includes('community')&&dest!==v2);
const scratch=p.join(stage,'work/encoded'),raw=p.join(stage,'work/body-bake');
for(const d of [scratch,raw]){fs.mkdirSync(d,{recursive:true});assert.equal(fs.realpathSync(d),d)}
const files=['MAIN FUSE.PNG.DDS','C17 NEW MODEL_FUSELAGE_NORMAL.PNG.DDS','C17 NEW MODEL_FUSELAGE_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex').toUpperCase();
const refs=['DE39B46E0D064D940C93E752B5F954DD3FA1A98EC8CDE97C5B097A389DE528B3','4C0A83D56F241FD8055A4AC2979598CF37C03C92A517D9291AC44BE92BCA0334','EC9B81FDE45BCA3852CF7988257A752FE4C26635698B1EA63A0E8ACB4F0B4A83'];
const dds=files.map((file,i)=>{
  const src=p.join(i?stock:v2,file),dst=p.join(scratch,file);
  assert.equal(sha(fs.readFileSync(src)),refs[i],file);
  run('-dx10','-m','1','-f',i===1?'R8G8_SNORM':'R8G8B8A8_UNORM','-o',scratch,src);
  const buf=fs.readFileSync(dst);
  assert.equal(buf.length,148+(i===1?2:4)*(i?4096:8192)**2);
  return buf;
});
const color=dds[0].subarray(148),norm=new Int8Array(dds[1].buffer,dds[1].byteOffset+148,4096*4096*2),mat=dds[2].subarray(148);
const {min,max,abs,floor,round,hypot,imul,exp}=Math;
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
const N=4096,painted=new Uint8Array(N*N),height=new Float32Array(N*N);
const v32=p.basename(stage)==='charleston-v32',v31=v32||p.basename(stage)==='charleston-v31';
const v31texture=v32?p.resolve(stage,'../charleston-v31',p.relative(stage,dest)):null;
// Weathering follows the fuselage in metres. This keeps the same paint
// variation on adjacent panels even when their UVs are far apart or flipped.
const grain=v31?new Float32Array(N*2420*3):null;

// The MSFS exterior uses half-float UVs interleaved with positions and packed normals.
const model=p.join(stock,'../model'),gltf=JSON.parse(fs.readFileSync(p.join(model,'C17.gltf'))),bin=fs.readFileSync(p.join(model,'C17.bin'));
function half(v){
  const e=(v>>10)&31,m=v&1023;
  return (v&32768?-1:1)*(e?1024+m:m)*2**((e||1)-25);
}
function uvpart(node){
  const prim=gltf.meshes[gltf.nodes[node].mesh].primitives[0];
  assert.equal(prim.material,2);
  function read(j,size,fn){
    const a=gltf.accessors[j],v=gltf.bufferViews[a.bufferView],start=(a.byteOffset||0)+(v.byteOffset||0);
    return Array.from({length:a.count},(_,i)=>fn(start+i*(v.byteStride||size)));
  }
  const uv=read(prim.attributes.TEXCOORD_0,4,i=>[half(bin.readUInt16LE(i))*N,half(bin.readUInt16LE(i+2))*N]);
  const idx=read(prim.indices,2,i=>bin.readUInt16LE(i)),triangles=[];
  for(let j=0;j<idx.length;j+=3)triangles.push(idx.slice(j,j+3));
  let position;
  if(v31&&node===91){
    const n=gltf.nodes[node];
    assert(n.name.startsWith('C-17_Fuselage')&&n.scale.every(x=>Math.abs(x-.026083)<1e-6));
    position=read(prim.attributes.POSITION,12,i=>[0,4,8].map(j=>bin.readFloatLE(i+j)*n.scale[0]));
  }
  return {uv,triangles,position};
}
function mask(part,tag){
  const {uv,triangles}=part;
  for(const [a,b,c] of triangles){
    const [[ax,ay],[bx,by],[cx,cy]]=[uv[a],uv[b],uv[c]],ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay;
    const div=ux*vy-uy*vx;if(abs(div)<1e-7)continue;
    const x0=floor(min(ax,bx,cx)),y0=floor(min(ay,by,cy)),x1=max(ax,bx,cx),y1=max(ay,by,cy);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-ax,dy=y+.5-ay,l=(dx*vy-dy*vx)/div,r=(dy*ux-dx*uy)/div;
      if(x>=0&&x<N&&y>=0&&y<N&&l>=-1e-5&&r>=-1e-5&&l+r<=1.00001&&!painted[y*N+x]){
        const k=y*N+x;painted[k]=tag;
        if(part.position&&y<2420){
          const A=part.position[a],B=part.position[b],C=part.position[c];
          for(let j=0;j<3;j++)grain[k*3+j]=A[j]*(1-l-r)+B[j]*l+C[j]*r;
        }
      }
    }
  }
}

for(const j of [91,30,31,34,38,41,43,62,63,64,65,102,103,104,105,353,355,397,402,406,409,410,416,417,441,595])mask(uvpart(j),1);
const body=painted.slice();painted.fill(0);
const idx=(x,y)=>4*(y*8192+x);
function doors(x,y){return x>=1784&&x<=1988&&(y>=307&&y<=548||y>=1463&&y<=1704)}
function skin(x,y){
  const v=min(y,2011.5-y);
  if(doors(x,y)||y>2415||x<326||x>=4088||y<5)return false;
  if(y<1940&&x<1520&&v>345&&v<752)return false;
  if(y>1940&&(x<504||y>2339&&x<820))return false;
  if(x>3080&&y>1218&&y<1418||x>3250&&x<3620&&y>622&&y<760)return false;
  return true;
}
function tone(j){
 const r=color[j],g=color[j+1],b=color[j+2];
 return g>55&&g<144&&b-r>=6&&b-r<29&&g-r<18&&g>=r;
}
// Resolve the original fine joints from opposing tangent-space slopes.
// Keep position continuous between texel centres on sloping skins.
const lane=new Float32Array(N*N),axis=new Uint8Array(N*N);
function valley(i,d){
 const a=-norm[i];if(a<2||a>41)return 0;
 let b=norm[i+2*d],span=1;
 if(b<2&&abs(b)<a*.9){b=norm[i+4*d];span=2}
 if(b<2||b>41||max(a,b)>min(a,b)*4)return 0;
 return span*a/(a+b);
}
let count=0,laps=0;
for(let y=5;y<2416;y++)for(let x=326;x<4088;x++){
 const k=y*N+x;
 if(!body[k]||!skin(x,y))continue;
 const j=idx(x*2,y*2);
 if(!tone(j)||mat[4*k+2]>80)continue;
 painted[k]=1;count++;
 const x0=valley(2*k,1),y0=valley(2*k+1,N);
 if(!x0&&!y0)continue;
 const horizontal=y0&&(!x0||abs(norm[2*k])<=abs(norm[2*k+1]));
 lane[k]=horizontal?y0:x0;axis[k]=horizontal?2:1;laps++;
}
console.log('Skin mask, joint samples',count,laps);assert(count>1300000&&laps>8000);
// BC5 blocks occasionally erase the trough for a few samples. Interpolate
// only between two continuing joints with matching orientation. Do not
// extend a line across an island boundary or into a perpendicular junction.
let restored=0;
for(let y=9;y<2410;y++)for(let x=333;x<4078;x++){
 const k=y*N+x,d=axis[k];if(!d)continue;
 const a=d===1?N:1,s=d===1?1:N;
 if(axis[k-a]!==d||axis[k+a]||axis[k+a-s]===d||axis[k+a+s]===d)continue;
 for(let gap=2;gap<=7;gap++){
  const h=k+gap*a;if(!painted[h])break;
  const off=axis[h]===d?0:axis[h-s]===d?-1:axis[h+s]===d?1:null;
  if(off===null){if(axis[h])break;continue}
  const end=h+off*s;
  if(axis[end+a]!==d||abs(lane[end]+off-lane[k])>1.3)break;
  for(let t=1;t<gap;t++){
   const r=mix(lane[k],lane[end]+off,t/gap),move=floor(r),mid=k+t*a+move*s;
   if(axis[mid]||!painted[mid])continue;
   lane[mid]=r-move;axis[mid]=d;restored++;
  }
  break;
 }
}
console.log('Recovered joint samples',restored);
const shade=new Float32Array(N*2*4840),patina=new Float32Array(N*N);
function groove(k,x,y,d){
 const sign=d===1?1:N,off=lane[k],strength=abs(norm[2*k+d-1]);
 const w=clamp(.72+.043*strength,.74,1.31),travel=d===1?N:1;
 function tangent(t){
  if(axis[k+t]===d)return lane[k+t];
  if(axis[k+t-sign]===d)return lane[k+t-sign]-1;
  if(axis[k+t+sign]===d)return lane[k+t+sign]+1;
  return off;
 }
 const slope=clamp(.5*(tangent(travel)-tangent(-travel)),-1,1),scale=1/Math.sqrt(1+slope*slope);
 for(let a=-3;a<5;a++){
  const z=k+a*sign;if(!painted[z])continue;
  const dist=abs(a-off)*scale;
  const depth=clamp(1.1-dist*.57);
  height[z]-=w*4.2*depth;
  patina[z]=max(patina[z],clamp(1-dist*.29));
  for(let b=0;b<4;b++){
   const dx=(b&1)*.5-.25,dy=(b>>1)*.5-.25;
   const r=(a-off+(d===1?dx-dy*slope:dy-dx*slope))*scale;
   const t=abs(r);
   const ink=-(27*clamp((.77-t)/.56)+3.8*clamp((3.15-t)/2.6))+8*clamp(1-abs(r+.84)/.58);
   const h=(x*2+(b&1)+(d===1?a*2:0))+(y*2+(b>>1)+(d===1?0:a*2))*8192;
   if(abs(ink*w)>abs(shade[h]))shade[h]=ink*w;
  }
 }
}
for(let y=5;y<2416;y++)for(let x=326;x<4088;x++){
 const k=y*N+x;
 if(axis[k])groove(k,x,y,axis[k]);
}
// Follow sufficiently long continuous lap joints. Skip existing fastener rows,
// the narrow paired edges of lap seams and make no arbitrary panel grid.
const rivets=[],busy=new Uint8Array(N*N);
function rowSupport(k,d,t){
 for(let i=-1;i<=1;i++)if(axis[k+t+(d===1?i:N*i)]===d)return true;
 return false;
}
for(let y=9;y<2408;y++)for(let x=339;x<4076;x++){
 const k=y*N+x,d=axis[k];if(!d)continue;
 const across=d===1?1:N,along=d===1?N:1;
 if(d===1?(y+6)%12:(x+3)%12)continue;
 if(!rowSupport(k,d,-5*along)||!rowSupport(k,d,5*along)||!rowSupport(k,d,-2*along)||!rowSupport(k,d,2*along))continue;
 const sign=y<1006||y>1910?-1:1;
 if(busy[k]||abs(norm[2*k+d-1])<3)continue;
 const v=min(y,2012-y);
 if((x>=1100&&x<=1760&&abs(v-322)<9)||(abs(x-1727)<7&&v>=75&&v<=400)||
    (x>=1700&&x<2790&&abs(v-291)<9)||(abs(x-3310)<7&&v<392)||
    (x>=3308&&v>347&&v<362)||(abs(x-3794)<7&&v<520)||
    (x>=1950&&x<2528&&v>=588&&v<=825)||(x>2070&&x<2410&&v>352&&v<=590))continue;
 if(x>1630&&x<1730&&y>1960||x>3370&&x<3450&&y>1960)continue;
 let gap=true;
 for(let i=2;i<8;i++)if(!painted[k+sign*i*across]||axis[k+sign*i*across])gap=false;
 if(!gap)continue;
 const pos=lane[k]+sign*3.25;
 const u=x+.5+(d===1?pos:0),v0=y+.5+(d===2?pos:0);
 if(patina[floor(v0)*N+floor(u)]>.24)continue;
 rivets.push([u,v0,.77+.1*hash(x,y,4)]);
 for(let i=-7;i<=7;i++)for(let j=-4;j<=4;j++)busy[k+i*across+j*along]=1;
}
console.log('Additional lap-joint fasteners',rivets.length);
// Low frequency variation across the coating and subtle directional wear.
for(let y=5;y<2416;y++)for(let x=326;x<4088;x++){
 const k=y*N+x;if(!painted[k])continue;
 const v=y<1910?min(y,2011-y):y;
 const world=v31&&(grain[k*3]||grain[k*3+1]||grain[k*3+2]);
 const u=world?grain[k*3]*89:x,w=world?grain[k*3+1]*89:0,t=world?grain[k*3+2]*89:v;
 const dust=noise((u+.17*w)/86,(t+.37*w)/10,12),fade=noise((u-.35*w)/67,(world?t+.73*w:y)/115,32);
 const drip=noise((u+.19*w)/3.15,(t-.54*w)/32,47),fleck=noise(x/3.65,y/3.9,13),joint=patina[k];
 const z=1.85*dust+3.6*fade+1.6*drip+.97*fleck-1.6*joint+joint*1.25*drip;
 const sheen=10*dust+8.5*drip+5.5*fleck+9*fade+14*joint;
 height[k]+=.79*fleck+.64*drip+.72*dust+.38*hash(x,y,12);
 for(let b=0;b<4;b++){
  const u=2*x+(b&1),w=2*y+(b>>1),i=w*8192+u,j=i*4;
  if(!tone(j))continue;
  const ink=shade[i],z0=z*(v31 ? .43 : 1)+ink*(v31 ? .36 : 1)+hash(u,w,53)*(v31 ? .72+joint*.6 : 1.38+joint*2.7);
  const m=clamp((color[j+1]-56)/34)*clamp((145-color[j+1])/12);
  color[j]=byte(color[j]+(z0+.78*fade)*m);color[j+1]=byte(color[j+1]+z0*m);color[j+2]=byte(color[j+2]+(z0-.73*fade)*m);
 }
 mat[k*4]=byte(mat[k*4]-(v31?4:11)*joint);
 mat[k*4+1]=byte(mat[k*4+1]+sheen*(v31 ? .43 : 1));
 for(let i=0;i<2;i++){
  const n=norm[2*k+i];if(abs(n)>1&&abs(n)<22)norm[2*k+i]=round(n*(1+joint*(v31 ? .22 : 1.03)));
 }
}
// Hand-drawn flush fittings on an 8K sample grid with 4K PBR.
function details(w,h,left,top){
  const W=w*2,H=h*2;
  const ink=new Float32Array(W*H),relief=new Float32Array(W*H),rough=new Float32Array(W*H),metal=new Float32Array(W*H);
  function stamp(x0,y0,x1,y1,fn){
    const u=max(0,floor(2*(x0-left))),v=max(0,floor(2*(y0-top))),a=min(W,Math.ceil(2*(x1-left))),b=min(H,Math.ceil(2*(y1-top)));
    for(let j=v;j<b;j++)for(let i=u;i<a;i++)fn(left+(i+.5)/2,top+(j+.5)/2,i+j*W);
  }
  function shade(i,k,c,d=0,r=0,m=0){
    ink[i]+=k*c;relief[i]+=k*d;rough[i]+=k*r;metal[i]+=k*m;
  }
  function line(x0,y0,x1,y1,width,c,d=0,r=0,m=0){
    const a=x1-x0,b=y1-y0,q=max(.000001,a*a+b*b),pad=width/2+.45;
    stamp(min(x0,x1)-pad,min(y0,y1)-pad,max(x0,x1)+pad,max(y0,y1)+pad,(x,y,i)=>{
      const t=clamp(((x-x0)*a+(y-y0)*b)/q),k=clamp((pad-hypot(x-x0-t*a,y-y0-t*b))/.72);
      if(k)shade(i,k,c,d,r,m);
    });
  }
  function seam(x,y,X,Y,wide=1){
    line(x,y,X,Y,5*wide,-6,-3,13);line(x,y,X,Y,1.9*wide,12,6,-19,12);
    line(x,y,X,Y,.85*wide,-39,-28,12,-18);
  }
  function fastener(x,y,R=1.15,slot=false){
    const seed=hash(x*8,y*8),k=.93+.2*seed;
    stamp(x-R-1.6,y-R-1.6,x+R+1.6,y+R+1.6,(u,v,i)=>{
      const r=hypot(u-x,v-y);
      shade(i,clamp((R+1.25-r)/1.35),-10,-2,8);
      shade(i,clamp((R+.29-r)/.60),-49*k,-19,-12,34);
      shade(i,clamp((R*.62+.25-r)/.56),60*k,22,-32,60);
    });
    if(slot)line(x-R*.47,y-R*.45*seed,x+R*.47,y+R*.45*seed,.72,-53,-10,16);
    if(seed>.2){
      const len=4+14*seed;
      stamp(x,y-1.5,x+len,y+1.5,(u,v,i)=>shade(i,clamp(1-abs(v-y)/1.5)*clamp(1-(u-x)/len),-10*seed,0,12));
    }
  }
  function row(x,y,X,Y,step,R=1.05,slot=false){
    const count=max(1,round(hypot(X-x,Y-y)/step));
    for(let i=0;i<=count;i++)fastener(mix(x,X,i/count),mix(y,Y,i/count),R,slot);
  }
  function hatch(x,y,dx,dy,R,fill=0){
    const a=dx*.5,b=dy*.5;
    stamp(x-a-4,y-b-4,x+a+4,y+b+4,(u,v,i)=>{
      const q=abs(u-x)-a+R,t=abs(v-y)-b+R;
      const sd=min(max(q,t),0)+hypot(max(q,0),max(t,0))-R;
      shade(i,clamp(-sd),fill,3,-12,12);
      shade(i,clamp((3.3-abs(sd))/2.9),-9,-3,18);
      shade(i,clamp((1.3-abs(sd+.85))/.84),16,9,-24,48);
      shade(i,clamp((.87-abs(sd))/.62),-55,-27,12,-45);
    });
  }
  function latch(x,y){
    hatch(x,y,12,6.7,1.5,-9);
    line(x-3,y,x+2.8,y,2.4,-29,-10,2,48);line(x-1.8,y,x+2.5,y,1.12,52,14,-25,76);
  }
  function port(x,y,r,button){
    hatch(x,y,2*r,2*r,r,button?-6:5);
    for(let t=0;t<6;t++)fastener(x+(r-2.1)*Math.cos(t*Math.PI/3),y+(r-2.1)*Math.sin(t*Math.PI/3),.76);
    if(button){hatch(x,y,6,4,1.8,-24);line(x-1,y,x+1,y,.9,-41,-6,12)}
  }
  function sample(x,y){
    const i=floor((x-left)*2),j=floor((y-top)*2);
    return i<0||j<0||i>=W||j>=H?-1:i+j*W;
  }
  return {line,seam,fastener,row,hatch,latch,port,ink,relief,rough,metal,sample};
}

function apply(a,x,y,w,h,base,hard=false){
 for(let iy=y;iy<y+h;iy++)for(let ix=x;ix<x+w;ix++){
  const k=iy*N+ix;
  if(doors(ix,iy)||(!hard&&!painted[k]))continue;
  let dp=0,dr=0,dm=0,replace=0;
  for(let b=0;b<4;b++){
   const u=ix*2+(b&1),v=iy*2+(b>>1),i=a.sample((u+.5)/2,(v+.5)/2),j=idx(u,v);
   const t=base?base((u+.5)/2,(v+.5)/2):0;
   if(!t&&!a.ink[i]&&!a.relief[i])continue;
   const g0=106+noise(ix/8,iy/9,7)*2.5+hash(u,v,67)*1.3;
   for(let c=0;c<3;c++)color[j+c]=byte(mix(color[j+c],g0+(c-1)*8,t)+a.ink[i]);
   dp+=a.relief[i]*.25;dr+=a.rough[i]*.25;dm+=a.metal[i]*.25;replace+=t*.25;
   painted[k]=1;
  }
  if(replace){
    height[k]*=1-replace;
    norm[k*2]=round(norm[k*2]*(1-replace));norm[k*2+1]=round(norm[k*2+1]*(1-replace));
  }
  height[k]+=dp;
  mat[k*4]=byte(mix(mat[k*4],251,replace)+min(dp,0)*1.2);
  mat[k*4+1]=byte(mix(mat[k*4+1],141,replace)+dr);
  mat[k*4+2]=byte(mix(mat[k*4+2],2,replace)+dm);
 }
}
for(const [x,y,r] of rivets){
 const u=floor(x)-3,v=floor(y)-3,a=details(7,7,u,v);
 a.fastener(x,y,r);
 if(v31)for(const plane of [a.ink,a.rough,a.relief,a.metal])for(let j=0;j<plane.length;j++)plane[j]*=.34;
 apply(a,u,v,7,7);
}
const sd=(u,v,a,b,r)=>min(max(abs(u)-a+r,abs(v)-b+r),0)+hypot(max(abs(u)-a+r,0),max(abs(v)-b+r,0))-r;
// Four dorsal inspection plates. Erase the dashed outlines from the source
// around their perimeters while retaining the interior and stencil layer.
for(const x of [1681.5,3411.5])for(const y of [2026.5,2326.5]){
 const u=floor(x)-32,v=floor(y)-51,a=details(65,103,u,v);
 a.hatch(x,y,46.5,82,8,-2.4);
 for(const s of [-1,1]){
  a.row(x+19*s,y-32,x+19*s,y+32,8,.96,true);
  a.row(x-12,y+36.9*s,x+12,y+36.9*s,8,.96,true);
 }
 apply(a,u,v,65,103,(i,j)=>clamp((7.4-abs(sd(i-x,j-y,23.5,41.5,8)))/2.3),true);
}
// Both banks of nose fittings. Use the centre of each non-mirrored UV island.
for(const [x,y] of [[3738.4,385.5],[3737.55,407],[3737.55,428.5],[3737.55,1583.5],[3737.55,1604.75],[3738.4,1626.4]]){
 const u=floor(x)-11,v=floor(y)-11,a=details(23,23,u,v);
 a.hatch(x,y,16.2,16.2,8.1,-18);
 a.hatch(x,y,9,9,4.5,49);
 a.hatch(x,y,4.2,4.2,2.1,-74);
 for(let j=0;j<6;j++)a.fastener(x+6.5*Math.cos(j*Math.PI/3),y+6.5*Math.sin(j*Math.PI/3),.67);
 apply(a,u,v,23,23,(i,j)=>clamp((10.6-hypot(i-x,j-y))/1.45),true);
}
// Forward access covers follow two different UV layouts.
for(const [y,sign] of [[488,1],[1513,-1]]){
 const x=3851.5,u=3807,v=y-54,a=details(90,108,u,v),cy=y+sign*27;
 a.hatch(x,y,67.8,85.5,7.6,-2.8);
 a.line(x+3,cy-sign*13,x-3,cy+sign*13,4.3,-47,-22,12,16);
 a.line(x+3,cy-sign*12,x-3,cy+sign*12,2.2,30,10,-37,54);
 for(let i=-2;i<=2;i++)a.fastener(x-1.14*i,cy+i*5*sign,.83,true);
 for(const s of [-1,1]){
   a.row(x+30.2*s,y-32,x+30.2*s,y+32,10.7,.81);
   a.row(x-22,y+39*s,x+22,y+39*s,11,.81);
 }
 apply(a,u,v,90,108,(i,j)=>max(clamp((6.25-abs(sd(i-x,j-y,34,43,8)))/2),clamp((8-abs(i-x))/2)*clamp((18-abs(j-cy))/2)),true);
}
for(let y=1;y<2420;y++)for(let x=1;x<4095;x++){
 const k=y*N+x;if(!painted[k])continue;
 const h=height[k],diff=d=>(painted[k+d]?height[k+d]:h)-(painted[k-d]?height[k-d]:h);
 norm[2*k]=round(clamp(norm[2*k]+1.18*diff(1),-118,118));
 norm[2*k+1]=round(clamp(norm[2*k+1]+1.18*diff(N),-118,118));
}
require('./doors-v3.cjs')({color,norm,mat});
if(v31){
 require('./aft-v31.cjs')({color,norm,mat,painted,model});
 require('./roof-v31.cjs')({color,norm,mat,painted,model});
 require('./finish-v31.cjs')({color,norm,mat,painted});
 require('./nose-v31.cjs')({color,norm,mat,painted,noise,hash,uvpart});
}
for(let y=307;y<=1704;y++)if(doors(1800,y))painted.fill(1,y*N+1784,y*N+1989);
if(v32){
  // Use a fresh change mask so the rest of every mip retains V3.1 BC blocks.
  const changed=require('./smooth-v32.cjs')({color,mat,norm,grain,painted,patina});
  painted.set(changed);
  fs.writeFileSync(p.join(raw,'skin-mask.bin'),changed);
}
function isolate(buf,source,i){
  let n=4096,mask=painted,side=i?4096:8192,off=i===1?128:148;
  assert.equal(buf.length,source.length);
  for(;side>=1;side>>=1){
    const step=side>n?2:4;
    for(let y=0;y<n;y+=step){
      let start=off;
      for(let x=0;x<n;x+=step){
        let touched=false;
        for(let j=0;!touched&&j<min(n,step);j++){
          for(let k=0;k<min(n,step);k++)if(mask[(y+j)*n+x+k]){touched=true;break;}
        }
        if(touched){if(off>start)source.copy(buf,start,start,off);start=off+16;}
        off+=16;
      }
      if(off>start)source.copy(buf,start,start,off);
    }
    if(side===n&&n>1){
      const half=n>>1,next=new Uint8Array(half*half);
      for(let j=0;j<n;j+=2)for(let k=0;k<n;k+=2){
        const a=j*n+k;next[(j>>1)*half+(k>>1)]=mask[a]|mask[a+1]|mask[a+n]|mask[a+n+1];
      }
      n=half;mask=next;
    }
  }
  assert.equal(off,buf.length);
  return buf;
}
for(let i=0;i<3;i++){
  const file=files[i],input=p.join(raw,file),output=p.join(dest,file);
  if(v32&&i===1)continue; // preserve the entire V3.1 relief map and metadata
  fs.writeFileSync(input,dds[i]);
  run('-dx10','-m','0','-if','BOX','-nowic','-f',i===1?'BC5_SNORM':'BC7_UNORM',...(i===1?[]:['-bc','q']),'-o',scratch,input);
  let buf=fs.readFileSync(p.join(scratch,file));
  assert.equal(buf.readUInt32LE(128),i===1?84:98);
  assert.equal(buf.readUInt32LE(28),i?13:14);
  assert.equal(buf.readUInt32LE(12),i?4096:8192);
  assert.equal(buf.readUInt32LE(16),i?4096:8192);
  const source=fs.readFileSync(p.join(v32?v31texture:(i?stock:v2),file));
  if(i===1){
    assert.equal(source.toString('ascii',84,88),'BC5S');
    buf=Buffer.concat([source.subarray(0,128),buf.subarray(148)]);
  }
  isolate(buf,source,i);
  const meta=JSON.parse(fs.readFileSync(p.join(i?stock:v2,file+'.json'),'utf8'));
  meta.SourceFileDate=Number(fs.statSync(input,{bigint:true}).mtimeNs/100n+116444736000000000n);
  fs.writeFileSync(output,buf);fs.writeFileSync(output+'.json',JSON.stringify(meta)+'\n');
  console.log('Verified',file,buf.length,sha(buf));
}
