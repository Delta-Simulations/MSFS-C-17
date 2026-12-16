'use strict';
// Offline paint build for the Delta Charleston variation only. Node and DirectXTex.
// node nacelles.cjs <Delta root> <v1 texture dir> <QA stage root> <UV export>
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const run=(...args)=>require('node:child_process').execFileSync('texconv.exe',['-nologo','-nogpu','-y',...args],{stdio:'inherit'});
const [root,v1,stage,uvFile]=process.argv.slice(2).map(x=>fs.realpathSync(x));
const dest=fs.realpathSync(p.join(stage,'rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K'));
const stock=fs.realpathSync(p.join(root,'SimObjects/Airplanes/C17/Texture'));
assert.equal(p.basename(stage),'charleston-v2');
assert(dest.startsWith(stage+p.sep)&&!stage.toLowerCase().includes('community')&&dest!==v1);
const scratch=p.join(stage,'work/maps'),raw=p.join(stage,'work/bake');
for(const d of [scratch,raw]){fs.mkdirSync(d,{recursive:true});assert.equal(fs.realpathSync(d),d)}
const uv=JSON.parse(fs.readFileSync(uvFile,'utf8')).engines;
const files=['C-17_WINGS.PNG.DDS','C17 NEW MODEL_WINGS_NORMAL.PNG.DDS','C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex').toUpperCase();
const refs=['72D6D6A2707E437FAD9F728B8C1573116E833502FC4271A6E69CC20A01D928E2','68BF14792FC223077A7ADA1612CA4B809A61CDB018A352A7F89E49BD4C2EEDDA','962177EF097B64267102909BBD9541169B68643B3E7359000A4D8E96D4BFBD31'];
const dds=files.map((file,i)=>{
  const src=p.join(i?stock:v1,file),dst=p.join(scratch,file);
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
const layers=['front','rearIn','rearOut','rearBottom','lip','pylonIn','pylonOut','cone','core','nozzle','strake1','strake2','rearLowerStrake','intakeWall'];
// Select by UV triangles, not broad rectangles. Repeated islands (outer pylons, nozzles) get one pass.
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
for(const e of [2,3,1,4])layers.forEach((name,j)=>{if(uv[e].parts[name])mask(uv[e].parts[name],e*16+j)});
// Work in local 4096 UV units. Lines and fasteners are sampled at native 8192 colour resolution.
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
// Existing joins on the fan cowl and reverser halves. Leave inlet strakes, vents,
// drain and the existing service door unobstructed. Rivet spacing is illustrative.
const fan=details(490,744,600,0),pylon=details(755,210,0,1860);
{
  const {line,seam,hatch,row,latch,fastener}=fan;
  for(const [x,end] of [[776.8,722],[881.9,720],[952.3,716],[991.7,721]]){
    for(const [a,b] of [[20,428],[500,end]]) {
      seam(x,a,x,b,x===881.9?1.26:.86);
      row(x+(x===952.3?-4.1:4.2),a+3,x+(x===952.3?-4.1:4.2),b-3,10.9,1.05);
      if(x===881.9)row(x-4.1,a+6,x-4.1,b-6,17.7,1.24,true);
    }
  }
  for(const sign of [-1,1]){
    const y=465.5+sign*195.5;
    seam(716.7,y,776.5,y,.87);
    row(723,y+sign*4,770,y+sign*4,9.4,1);
    // Cowl overlap near the chin. The ring changes diameter here.
    seam(721,465+sign*19,716,465+sign*195,.95);
    seam(716,465+sign*195,713,465+sign*259,.92);
    row(725.8,465+sign*15,720.6,465+sign*190,10.2,.9);
    for(const x of [745,793,849,967,1017])latch(x,465.5+sign*9.2);
    row(786,465+sign*18,871,465+sign*18,9,.94);
    row(960,465+sign*19,1041,465+sign*19,10,.91);
    for(const x of [794,805,853,864,970,981])fastener(x,465+sign*27,1.1,true);
  }
  // Thin joints and service hardware. No large fictitious decals or mirrored letters.
  for(const [cx,cy] of [[827,38.5],[803,494.5]]){
    hatch(cx,cy,13.4,13.7,1.25,-4);
    fastener(cx-3.7,cy-4,.8);fastener(cx-3.7,cy+4,.8);
  }
  hatch(709.7,291.4,15.5,26.7,3.2,5);
  hatch(709.5,635.7,15.4,26.6,3.2,5);
  for(const y of [282.5,299.5,627,645])fastener(706.5,y,1.1,true);
  for(const y of [131,382,550,703]){
    row(783.5,y,874,y,11.3,.84);
    line(782,y+1.3,875,y+1.3,.95,-7,-4,5);
  }
  for(const y of [329,600]){
    hatch(836.1,y,23.5,18.5,3.6,4);
    for(const dx of [-8,8])for(const dy of [-5.8,5.8])fastener(836.1+dx,y+dy,1.07,true);
    latch(836.1,y+1.9);
    // Restrained graphite service stripe and witness marks next to the door.
    for(let j=0;j<3;j++)line(854,y-5+1.65*j,865-(j%2)*4,y-5+1.65*j,.7,-40,-1,-5);
    line(830,y-12,842,y-12,.92,23,0,-6);
  }
  for(const y of [217,713]){
    hatch(967.6,y,14.6,9.4,2.1,-4);latch(967.6,y);
  }
  for(const [x,a,b] of [[663,34,716],[698,51,704],[1042,35,713]]){
    row(x,a,x,b,8.8,.84);
  }
  seam(662,33,662,714,.66);
  for(const y of [110,286,464,642])seam(618,y,665,y,.55);
  for(const y of [209,721]){
    line(731,y,766,y,.9,-20,0,5);
    line(742,y+2.3,757,y+2.3,.9,-24,0,5);
  }
}
{
  const {line,seam,hatch,row,latch,fastener,port}=pylon;
  // Inner engine heat shields, in the same UV orientation on the two pylon faces.
  const edge=[[192,2001.8],[270,1984.7],[332,1969.2],[398,1954.3],[449,1935.5]];
  for(let j=1;j<edge.length;j++){
    const [x,y]=edge[j-1],[a,b]=edge[j];seam(x,y,a,b,.84);
    row(x+(j===1?15:4),y+3,a-4,b+5.5,7,.81);
  }
  for(const x of [112.5,174.7,269.5,449.8]){
    let a=x===449.8?1937:1905,b=x===449.8?2042:x===269.5?1983:2003;
    seam(x,a,x,b,.84);row(x+4,a+4,x+4,b-3,9.1,.93);
  }
  seam(445,1940,445,2038,.77);
  row(441,1945,441,2035,7.4,1.22,true);
  row(237,2003.5,303,2006.5,7.5,.87);
  row(325,2020.5,434,2037.3,7.3,.94);
  for(const x of [130.9,158.1]){
    hatch(x,1985.5,19.1,16.6,3.25,4);
    for(const dx of [-6,6])for(const dy of [-5,5])fastener(x+dx,1985.5+dy,.87);
    line(x-2,1990,x+2,1990,1.4,-41,-14,24);
  }
  for(const x of [286,354,428]){
    const Y=panelTop(x);
    line(x,Y+7,x+2,Y+15,.9,-9,-4,4);
  }
  port(415.8,1995.5,11.1,true);port(352.6,2005.6,11.7,false);
  port(465,2009.2,10.5,true);port(516,2005.8,9.4,false);
  seam(113,1967,174,1964,.8);
  for(const [x,y,X,Y] of [[477,2021,603,2044],[603,2044,705,2007],[476,1937,563,1923]]){
    row(x,y,X,Y,10.5,.85);
  }
}
// A small deterministic grain, broad clouding, airflow and runoff. Split material response
// by paint / metal, keeping the original neutral base and the engine-specific UV details.

// Rebuild the plate boundary and the metal behind its two inspection caps. The
// stock 4K DXT1 patch has several baked-in blocks and an off-centre dark mark.
function panelTop(x){
  if(x<=270)return 2001.8-(x-192)*17.1/78;
  if(x<=332)return 1984.7-(x-270)*15.5/62;
  if(x<=398)return 1969.2-(x-332)*14.9/66;
  return 1954.3-(x-398)*18.8/51;
}
function panelBottom(x){
  if(x<=281)return 2003+(x-192)*5.1/89;
  if(x<=338)return 2008.1+(x-281)*15/57;
  if(x<=398)return 2023.1+(x-338)*17.5/60;
  return 2040.6;
}
// Only replace the BC blocks that contain a touched texel. Restrict each mip
// separately to avoid recompressing the rest of the wing after a round trip.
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
let coverage={};
for(let y=0;y<2420;y++)for(let x=0;x<2150;x++){
  const k=y*N+x,tag=painted[k];if(!tag)continue;
  const eng=tag>>4,id=tag&15,body=id<5,shield=id===5||id===6,hot=id>=7&&id<=9,inner=id===13;
  coverage[layers[id]]=(coverage[layers[id]]||0)+1;
  const side=eng>=3?-1:1,outer=eng===1||eng===4;
  let u=x+.5,v=y+.5,sx=1,sy=1,yscale=1;
  if(body){
    sx=side;u=sx===1?u:1210-u;v-=outer?743.65:0;
  }else if(shield){
    sx=eng===2?1:-1;u=sx===1?u:(outer?1511.3:1513.8)-u;
    sy=id===5?-1:1;yscale=outer?1.126:1;
    v=outer?1995.5+(v-(id===5?2155.6:2315.05))*sy*yscale:sy===1?v:3789.55-v;
  }
  const s=eng*23,cm=4*k,metal0=mat[cm+2],rough0=mat[cm+1],bare=hot||metal0>108||id===4;
  const patch=noise(u/44,v/31,s),micro=noise(u/7,v/6,s+1),sweep=noise(u/49,v/1.43,s+2),runoff=noise(u/2.35,v/23,s+3);
  const dust=hash(x,y,s+6),tint=patch*5.5+micro*2.8+sweep*1.9+runoff*1.32+dust*1.5;
  let gain=0,rough=0,metal=0,warm=0;
  if(body&&!bare){
    const bay=u<717?2:u<777?-5:u<882?3:u<952?-6:u<992?2:-3;
    gain=tint+bay+2*hash(eng,bay)+2.7*noise(u/19,v/14,s+5);
    const gap=min(abs(u-777),abs(u-882),abs(u-952),abs(u-992),abs(u-716));
    const soot=clamp(1-gap/12);gain-=soot*(5.5+3*micro-4*runoff);
    const flow=clamp(1-abs(v-326)/23)+clamp(1-abs(v-595)/18);
    gain-=clamp((u-844)/13)*clamp((974-u)/135)*flow*(6+5*sweep);
    rough=27+patch*12+micro*7+runoff*5+sweep*6+bay*1.28+soot*13;
    warm=1.5+patch+soot;
  }else if(shield&&!bare){
    gain=tint*1.25+(u<113?-3:u<175?1:u<270?-5:u<450?1:-6);
    rough=24+patch*14+micro*9+runoff*9;warm=2+micro;
  }else if(hot||bare||inner){
    const band=noise(u/6,v/58,s+8),brush=noise(u/1.27,v/74,s+9);
    const ox=hot?clamp(1-(u-(id===9?1997:id===8?1753:outer?1550:1655))/81):.24;
    gain=patch*5+micro*4+brush*4+band*5+sweep*2.7+runoff*2.5+dust*2.5;
    if(hot)gain-=13*ox;
    if(shield)gain-=13;
    if(id===4)gain-=14;
    if(inner)gain-=6;
    rough=band*14+brush*8+patch*12+micro*6+(hot?13:12);
    metal=hot?9:shield?-10:8;warm=(hot?4:-1.7)*patch-ox*4;
  }else{gain=tint;rough=13*patch+14;}
  const sheet=body?fan:shield?pylon:null;
  let h=0,r=0,m=0;
  for(let j=0;j<4;j++){
    const X=2*x+(j&1),Y=2*y+(j>>1),at=4*(Y*8192+X);
    const idx=sheet?sheet.sample(u+sx*((j&1)-.5)*.5,v+sy*((j>>1)-.5)*.5*yscale):-1;
    const d=idx<0?0:sheet.ink[idx];
    if(idx>=0){h+=sheet.relief[idx]*.25;r+=sheet.rough[idx]*.25;m+=sheet.metal[idx]*.25;}
    const z=gain+d+hash(X,Y,s+16)*(bare?3:2.5);
    color[at]=byte(color[at]+z+warm);color[at+1]=byte(color[at+1]+z);color[at+2]=byte(color[at+2]+z-warm);
    const du=u+sx*((j&1)-.5)*.5, dv=v+sy*((j>>1)-.5)*.5*yscale;
    if(shield&&du>181&&du<450.5){
      const a=panelTop(du),b=panelBottom(du),sd=min(du-192,449.5-du,dv-a,b-dv);
      const alpha=clamp(sd+6.5)*clamp(449.5-du);
      if(alpha>0){
        const k=clamp(sd+.5),scorch=clamp(1-(b-dv)/16)*clamp((du-265)/94);
        const grime=clamp(1-abs(sd)/6)*(10+5*micro);
        const brushed=noise(du/44,dv*1.9,s+21)*4.4+noise(du/19,dv/8,s+13)*7;
        const shade=patch*6+micro*3+dust*1.6+d+hash(X,Y,s+16)*3-grime;
        const bloom=brushed-scorch*(24+8*sweep)+3.5*noise(du/3,dv/36,s+4);
        const seam=clamp(1.3-abs(sd))*(dv>(a+b)/2?32:10);
        const adjacent=du<270?0:4;
        color[at]=byte(mix(color[at],mix(99-adjacent,164+bloom,k)+shade-seam,alpha));
        color[at+1]=byte(mix(color[at+1],mix(107-adjacent,156+bloom-4*scorch,k)+shade-seam,alpha));
        color[at+2]=byte(mix(color[at+2],mix(114-adjacent,143+bloom-6*scorch,k)+shade-seam,alpha));
        r+=alpha*(mix(162,111+brushed*2+scorch*20,k)-rough0-rough)*.25;
        m+=alpha*(mix(4,216+brushed,k)-metal0-metal)*.25;
        h-=alpha*seam*.14;
      }
    }
    // Recover continuous sheet under the pairs of small pylon covers.
    if(shield&&((du>117&&du<170&&dv>1971&&dv<1999)||(du>451&&du<530&&dv>1990&&dv<2024))){
      const dx=du<170?min(du-117,170-du):min(du-451,530-du);
      const dy=du<170?min(dv-1971,1999-dv):min(dv-1990,2024-dv);
      const blend=clamp(min(dx,dy)/3);
      color[at]=byte(mix(color[at],99+z+warm,blend));
      color[at+1]=byte(mix(color[at+1],107+z,blend));
      color[at+2]=byte(mix(color[at+2],114+z-warm,blend));
    }
  }
  height[k]=h+.72*micro+.44*runoff+.57*dust;
  mat[cm]=byte(mat[cm]+min(h,0)*1.2);
  mat[cm+1]=byte(rough0+rough+r);
  mat[cm+2]=byte(metal0+metal+m);
}
console.log(coverage);
for(const id of layers)assert(coverage[id]>400,id);
for(let y=1;y<2420;y++)for(let x=1;x<2150;x++){
  const k=y*N+x;if(!painted[k])continue;
  // Signed tangent-space channels, aligned with the stock DDS.
  const h=height[k],diff=d=>(painted[k+d]?height[k+d]:h)-(painted[k-d]?height[k-d]:h);
  norm[2*k]=round(clamp(norm[2*k]+1.27*diff(1),-109,109));
  norm[2*k+1]=round(clamp(norm[2*k+1]+1.27*diff(N),-109,109));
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
  const source=fs.readFileSync(p.join(i?stock:v1,file));
  if(i===1){
    assert.equal(source.toString('ascii',84,88),'BC5S');
    buf=Buffer.concat([source.subarray(0,128),buf.subarray(148)]);
  }
  isolate(buf,source,i);
  const meta=JSON.parse(fs.readFileSync(p.join(i?stock:v1,file+'.json'),'utf8'));
  meta.SourceFileDate=Number(fs.statSync(input,{bigint:true}).mtimeNs/100n+116444736000000000n);
  fs.writeFileSync(output,buf);fs.writeFileSync(output+'.json',JSON.stringify(meta)+'\n');
  console.log('Verified',file,buf.length,sha(buf));
}
