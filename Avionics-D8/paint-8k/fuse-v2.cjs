'use strict';
// Local use with the owner's Delta Simulations 4.7 C-17 and Charleston V1.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),cp=require('node:child_process');
assert(process.argv.length>=5,'node fuse-v2.cjs <Delta root> <V1 texture folder> <output folder>');
const [delta,v1,out]=process.argv.slice(2,5).map(x=>path.resolve(x));
const q=fs.realpathSync(__dirname),stock=path.join(delta,'SimObjects/Airplanes/C17'),name='MAIN FUSE.PNG.DDS';
const original=path.join(stock,'Texture',name),start=path.join(v1,name),target=path.join(out,name);
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
assert.equal(hash(original),'ABC7282CA3E61D77746DC59F45807DFC26B4DC094B20C7CC84ED815D423441F7');
const basehash=hash(start);assert.equal(basehash,'ACCEAA5D078CB7CBEF425660AEE9BD6CFD78C9ACE22BA19FC65AD5E68FEEF8FA');
const mesh=JSON.parse(fs.readFileSync(path.join(stock,'model/C17.gltf'),'utf8').replace(/^\uFEFF/,''));
assert(mesh.materials.some(m=>m.name==='C-17_body'&&(m.alphaMode||'OPAQUE')==='OPAQUE'&&mesh.images[mesh.textures[m.pbrMetallicRoughness.baseColorTexture.index].extensions.MSFT_texture_dds.source].uri===name));
assert(!/\\(Community|Official\w*)\\/i.test(out+'\\'));
assert(![delta,v1].some(root=>out.toLowerCase().startsWith(root.toLowerCase())));
if(!fs.existsSync(out))fs.mkdirSync(out);
assert.equal(fs.realpathSync(out),out);
for(const f of [target,target+'.json'])if(fs.existsSync(f))assert(fs.lstatSync(f).isFile()&&fs.statSync(f).nlink===1);
const tmp=fs.mkdtempSync(path.join(q,'bake-')),tga=path.join(tmp,'MAIN FUSE.PNG.tga');
const convert=(...args)=>cp.execFileSync('texconv.exe',['-nologo','-nogpu','-o',tmp,...args],{windowsHide:true,stdio:'inherit'});
function open(file){
 convert('-m','1','-ft','tga','-f','R8G8B8A8_UNORM',file);
 const b=fs.readFileSync(tga);fs.unlinkSync(tga);
 assert.equal(b[17],40);assert.equal(b.readUInt16LE(12),8192);assert.equal(b.readUInt16LE(14),8192);return b;
}
const S=8192,src=open(start),dest=Buffer.from(src),mask=new Uint8Array(S*5000),base=(x,y)=>18+4*(x+S*y);
const sat=x=>Math.max(0,Math.min(1,x)),clamp=x=>Math.min(255,Math.max(0,Math.round(x)));
function random(x,y){let n=Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495);n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))|0)/2147483648}
function field(x,y){
 const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v,f=a*a*(3-2*a),g=b*b*(3-2*b);
 return (1-g)*(random(u,v)*(1-f)+random(u+1,v)*f)+g*(random(u,v+1)*(1-f)+random(u+1,v+1)*f);
}
function ink(x,y,value,tint=0){
 const m=mask[x+S*y];if(!m)return;
 const p=base(x,y),c=m/255;
 dest[p]=clamp(dest[p]+(value-tint)*c);dest[p+1]=clamp(dest[p+1]+value*c);dest[p+2]=clamp(dest[p+2]+(value+tint*.72)*c);
}
// The rig uses two opposing side strips mirrored around v=2011.5.
// Ignore the cargo floor, structure, mechanical islands, painted indicators and badges.
for(let i=21;i<dest.length-26;i+=4)dest[i]=255;
for(let y=14;y<4930;y++)for(let x=16;x<8176;x++){
 const v=Math.min(y,4023-y);
 // Feather the safety margins in UV space, including where the left entry
 // door adjoins the spare colour islands in the original texture.
 let gain=sat((4930-y)/130)*sat(Math.min(x-16,8175-x,y-14)/50);
 if(x<3100)gain*=sat(Math.max(x-2960,819-v,v-1410)/110);
 if(x>5400&&y>2000)gain*=sat(Math.max(5720-x,x-6970,1278-v,v-1380)/102);
 if(x>6500&&x<7160)gain*=sat(Math.max(6660-x,x-7010,1320-v,v-1390)/86);
 if(x<2500&&y>4600)gain*=sat(Math.max(x-2250,4850-y)/160);
 if(gain<.01)continue;
 const p=base(x,y),b=src[p],g=src[p+1],r=src[p+2];
 const k=gain*sat((32-Math.abs(g-106))*.091)*sat((11-Math.abs(b-r-16))*.20)*sat((9-Math.abs(g-r-8))*.25);
 if(k<.05)continue;
 mask[x+S*y]=Math.round(k*255);
 // Local dust and oxide accumulation follow the source valleys at three radii.
 const g0=p+1;
 let ridge=0,soil=0;
 for(const h of [2,5,12]){
   const z=h*4,n=z*S;
   const valley=Math.min(src[g0-z],src[g0+z],src[g0+n],src[g0-n]);
   const shadow=sat((g-valley-3)/32);
   if(h===2)ridge=shadow;
   soil+=shadow*(h===12?.8:h===5?1.65:2.0);
 }
 const grain=field(x/110+4.1,y/64),cloud=field(x/312,y/191+12),wash=field(x/112,y/6.6);
 const stain=soil*(1.08+.31*grain+.32*wash);
 // Vary local oxidation and short, soft airflow swipes on the exterior only.
 const fade=grain*3.54+cloud*3.87+wash*(.66+1.07*Math.abs(cloud))+field(x/11.5,y/12)*1.2;
 ink(x,y,fade+ridge*2.8-stain*1.19+Math.max(-2,Math.min(2,(g-107)*.22)),.7*grain+.27*stain);
}
let fasteners=0;
function stud(x,y,strength){
 const dx=Math.floor(x),dy=Math.floor(y);if(!mask[dy*S+dx])return;
 fasteners++;
 for(let i=dx-5;i<=dx+5;i++)for(let j=dy-5;j<=dy+5;j++){
   const rx=i-x,ry=j-y,d=Math.sqrt(rx*rx+ry*ry);
   if(d>5)continue;
   const rim=sat(1-Math.abs(d-1.68)/.94),cap=sat(1.5-d);
   ink(i,j,strength*(rim*(-31+4.6*ry)+cap*(6-4*ry)-3*sat(1-d/5)));
 }
}
// Local seam, narrow edge exposure, fasteners and shallow dirt halo.
function run(x0,y0,x1,y1,strength,side=1,pitch=0,offset=6){
 const len=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/len,uy=(y1-y0)/len;
 for(let l=0;l<len;l+=1){
   const x=x0+ux*l,y=y0+uy*l,tex=1+.23*field(x*.106,y*.106)+.21*field(x*.017,y*.017);
   for(let k=-10;k<=10;k++){
     const d=k*side,t=Math.abs(k),value=-14*sat(1.4-t)+10*sat(1-Math.abs(d-2)*.7)-4*(1-t/11)*(d<0?1.35:.55);
     ink(Math.round(x-k*uy),Math.round(y+k*ux),value*tex*strength);
   }
 }
 if(!pitch)return;
 const n=Math.round(len/pitch);
 for(let i=0;i<n;i++){
   const u=(i+.5)*len/n;
   stud(x0+ux*u-uy*side*offset,y0+uy*u+ux*side*offset,.82+random(x0|0,i)*.13);
 }
}
function line(pts,strength,sgn=1,pitch=0,offs=6){
 for(let i=2;i<pts.length;i+=2)run(...pts.slice(i-2,i+2),strength,sgn,pitch,offs);
}
function panel(x,y,w,h,r,skew=0,amount=1){
 // Soft paint mismatch inside each actual service opening. No arbitrary panel grid.
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const xx=Math.round(x+i+j*skew/h),yy=y+j;
    const val=amount*(.86+.27*field(xx/22,yy/37));ink(xx,yy,val*sat(Math.min(i,j,w-i,h-j)/7));
 }
 const pts=[];
 for(let j=0;j<4;j++)for(let t=0;t<9;t++){
   const a=(j-1+t/8)*Math.PI/2,dy=(j<2?h-r:r);
   const v=(j===1||j===2?h-r:r)+r*Math.sin(a);
   pts.push(x+(j<2?w-r:r)+r*Math.cos(a)+skew*v/h,y+v);
 }
 line([...pts,...pts.slice(0,2)],1,1);
 for(const x0 of [x-6,x+w+6])run(x0,y+r,x0+skew,y+h-r,0,1,16,0);
 for(const off of [0,h])run(x+r+(off?skew:0),y+off,x+w-r+(off?skew:0),y+off,0,off?1:-1,16);
}
// Brush a tapering trail in a local direction. Its center meanders gently, and
// the denser streaks have different runout lengths. Source position is per feature.
function streak(x0,y0,dx,dy,width,power,warmth=.11){
 const len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
 for(let t=0;t<len;t++){
   const f=t/len,w=width*(.32+.88*f),shift=w*.25*field(t/86,x0*.01),opacity=power*(1-f)*(1-f)*sat((t+2)/8);
   for(let j=-Math.ceil(w);j<=w;j++){
     const x=Math.round(x0+t*ux-(j+shift)*uy),y=Math.round(y0+t*uy+(j+shift)*ux);
     const ridge=1+.46*field(j*.56,t/88)+.29*field(j*.081,t/127)+.16*field(j*.6,t/8);
     const value=1.21*opacity*sat(1-j*j/(w*w))**2*ridge;
     ink(x,y,-value,value*warmth);
   }
 }
}

// Independent port/starboard door paths. Apertures and the rear vent strip
// follow the V1 UV coordinates instead of placing identical markings on each side.
panel(7037,861,98,219,19,0,-5.6);
line([7059,2890,7072,3000,7082,3100,7086,3195],.82,1,17,7);
line([7248,2902,7259,3000,7270,3100,7275,3194],.82,-1,17,7);
run(7081,2868,7226,2868,1,-1,17,7);
run(7110,3217,7254,3217,1,1,17,7);
for(let y=2883;y<=3205;y++)for(let i=3;i<181;i++){
  const x=7058+i+Math.round(Math.min(27,(y-2883)*.108));
  ink(x,y,-5*sat(i/22)*sat((181-i)/24)*sat((y-2883)/25)*sat((3205-y)/16));
}
for(const [x,y,d,h] of [[7032,872,1,252],[7141,866,1,191],[7059,861,1,86],[7025,897,1,255],[7120,1081,1,124],
 [7078,3210,-1,254],[7278,3195,-1,290],[7131,3219,-1,138],[7048,3115,-1,221],[7236,3199,-1,125]]){
  streak(x,y,-13,d*h,15,9);streak(x-2,y,-5,d*h*.77,5,9);
}
streak(7064,941,-100,6,33,16);streak(7137,2898,-118,-6,21,17);
for(const sign of [1,-1]){
 const Y=y=>sign===1?y:4023-y;
 const trace=(pts,s,pitch=0,d=1,off=7)=>line(pts.map((a,i)=>i%2?Y(a):a),s,d*sign,pitch,off);
 const plume=(x,y,dx,dy,w,z)=>streak(x,Y(y),dx,dy*sign,w,z);
 // Belly door hinge lines, edge wear and drains.
 trace([3910,1184,5046,1184,5046,1628,4097,1628,3910,1194+328,3910,1184],1.1,18,-1,6);
 trace([4478,1186,4478,1625],1.0);
 trace([3911,1396,5045,1396],.94);
 for(const x of [3911,4479,5045])for(const y of [1190,1397,1623]){
   plume(x,y,-225,3,20,11);plume(x+1,y,-85,0,5,17);
 }
 // Gear fairing panels and local swept grime.
 for(const x of [4178,4606]){
    trace([x,1164,x,916,x+36,726,x+141,726,x+178,916],.82,16,1,7);
    trace([x,1164,x+178,1164],.85,0,-1);
    trace([x+41,954,x+138,954],.7,13,-1,5);
    plume(x+49,961,-185,6,18,17);plume(x+69,970,-145,6,5,8);
    plume(x+24,1158,-236,-16,36,8);plume(x+26,1155,-197,0,5,10);
 }
 trace([3592,1078,3592,744,3602,724,3754,724,3785,744,3785,1078,3592,1078],.8,17,1,7);
 trace([5076,866,5148,866,5148,939,5076,939],.9,14,1,5);
 plume(5082,902,-273,-3,54,20);plume(5090,934,-193,4,13,16);
 plume(4115,1120,-203,7,25,16);plume(4989,1124,-180,-3,22,15);
 // Exact fuselage butt lines and upper lap joints.
 trace([6619,360,6619,780],.67,19,-1);
 trace([6619,710,7588,710],.68,19,-1,5);
 trace([7588,353,7588,1025],.74,19,1);
 trace([6340,800,6546,800,6555,789],.53,22,1);
 trace([2210,645,3450,645],.55,22,-1);
 trace([3454,151,3454,799],.61,21,1);
 trace([3440,581,3810,581],.54,18,-1);
 trace([3900,584,5552,584],.54,22,-1);
 for(const yy of [770,813,856]){
   plume(7470,yy,-176,8,17,11);
   plume(7472,yy,-14,129,14,6);
 }
 plume(6704,835,-344,5,62,16);plume(6711,844,-202,2,11,12);
 plume(6690,999,-372,11,59,24);plume(6700,1021,-308,-3,13,15);
 plume(6690,1010,-301,0,5,17);plume(6710,993,-184,-4,6,14);
 for(const [x,y] of [[6492,618],[6624,466],[6677,566],[6912,568],[2433,538],[2696,542],[2670,681],[5374,654],[3599,737],[3784,755],[3820,693]]){
   const l=141+random(x,sign)*45;
   plume(x,y,-9,l,12,9);plume(x-4,y+3,-7,l*.83,4,8);plume(x,y,-127,6,9,7);
 }
}
// Small clearances and access panel on the underside.
panel(3729,1940,99,144,18,0,-4);
console.log('Full resolution fastener additions:',fasteners);
fs.writeFileSync(tga,dest);
convert('-bc','q','-if','BOX','-nowic','-m','0','-f','BC7_UNORM',tga);
fs.unlinkSync(tga);
const f=path.join(tmp,name),d=fs.readFileSync(f);
assert.equal(d.length,89478660);assert.equal(d.readUInt32LE(128),98);assert.equal(d.readUInt32LE(28),14);assert.equal(d.readUInt32LE(12),8192);assert.equal(d.readUInt32LE(16),8192);
// V1 compression blocks in unchanged interior areas are kept byte for byte.
const v1Bytes=fs.readFileSync(start);
for(let y=0;y<8192;y+=4)for(let x=0;x<8192;x+=4){
 let touched=false;
 for(let r=0;r<4&&!touched;r++)for(let i=0;i<4;i++)if(mask[(y+r)*S+x+i]){touched=true;break;}
 if(!touched){const off=148+y*S+4*x;v1Bytes.copy(d,off,off,off+16);}
}
fs.writeFileSync(f,d);
const final=open(f);
let n=0,m=0,stored=0,inside=0;
for(let x=0;x<S*S;x+=2){
  const k=x*4+19,e=Math.abs(final[k]-src[k]);if(mask[x]){n++;m+=e;stored+=+(e>=6);}else if(x>5000*S)inside+=e;
}
console.log('Exterior mean G delta',m/n,'proportion >=6 levels',stored/n,'interior mean',inside/(S*(S-5000)/2));
assert(m/n>1&&m/n<12&&stored/n>.009);assert.equal(hash(start),basehash);
fs.copyFileSync(f,target);
const info=JSON.parse(fs.readFileSync(start+'.json','utf8'));
info.SourceFileDate=Number(fs.statSync(f,{bigint:true}).mtimeNs/100n+116444736000000000n);
fs.writeFileSync(target+'.json',JSON.stringify(info,null,2)+'\n');
console.log('PASS',target,hash(target));
fs.unlinkSync(f);fs.rmdirSync(tmp);
