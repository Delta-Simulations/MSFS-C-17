'use strict';
// Test the compressed files. Protect the previous edition's BC7 blocks
// outside the clean side mask, including bleed into each smaller mip.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const stage=fs.realpathSync(process.argv[2]);
assert.equal(p.basename(stage),'charleston-v32');
assert.equal(p.basename(p.dirname(stage)),'D8-screen-qa');
assert(!stage.toLowerCase().includes('community'));
const work=p.join(stage,'work');
assert.equal(fs.realpathSync(work),work);
const side=4096,mask=fs.readFileSync(p.join(work,'body-bake/skin-mask.bin'));
assert.equal(mask.length,side**2);
const tex='rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K';
const dirs=[p.resolve(stage,'../charleston-v31',tex),p.join(stage,tex)];
const maps=['MAIN FUSE.PNG.DDS','C17 NEW MODEL_FUSELAGE_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
for(let k=0;k<mask.length;k++)if(mask[k]){
 const x=k%side,v=Math.min(k>>12,2010-(k>>12));
 assert(v>170&&v<646&&x>360&&x<3790);
 assert(x<1776||x>=1998||v<295||v>560);
}
for(const file of maps){
 const [a,b]=dirs.map(d=>fs.readFileSync(p.join(d,file)));
 const width=a.readUInt32LE(12);
 assert([8192,4096].includes(width));assert.equal(a.length,b.length);
 assert(a.subarray(0,148).equals(b.subarray(0,148)));
 let n=side,level=mask,off=148,diffs=0,checked=0;
 for(let size=width;size>=1;size>>=1){
  const step=Math.min(n,size>n?2:4);
  for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step){
   const stop=off+16;
   if(b.compare(a,off,stop,off,stop)!==0){
    let ok=false;
    for(let j=y;j<y+step&&!ok;j++)for(let i=x;i<x+step;i++)if(level[j*n+i]){ok=true;break}
    assert(ok,file+' changed outside side mask, mip width '+size+' at '+x+','+y);
    diffs++;
   }
   off=stop;checked++;
  }
  if(size===n&&n>1){
   const h=n>>1,next=new Uint8Array(h*h);
   for(let j=0;j<n;j+=2)for(let i=0;i<n;i+=2){
    const u=j*n+i;next[(j>>1)*h+(i>>1)]=level[u]|level[u+1]|level[u+n]|level[u+n+1];
   }
   level=next;n=h;
  }
 }
 assert.equal(off,b.length);assert(diffs>0&&diffs<checked*.25);
 console.log('PASS V3.2',file,diffs,'of',checked,'blocks changed, all overlap clean side mask');
}

// Measure the two decoded maps on matching 16x16 clear-paint tiles. Avoid
// the feathered shoulder and the service panel belt below the lettering.
const exec=require('node:child_process').execFileSync;
const decode=(dir,i)=>{
 const out=p.join(work,'validation-'+i);
 fs.mkdirSync(out,{recursive:true});assert.equal(fs.realpathSync(out),out);
 return maps.map((file,j)=>{
  exec('texconv.exe',['-nologo','-ft','tga','-f','R8G8B8A8_UNORM','-m','1','-y','-o',out,p.join(dir,file)],{windowsHide:true});
  const b=fs.readFileSync(p.join(out,file.slice(0,-4)+'.tga')),n=j?4096:8192;
  assert.equal(b.readUInt16LE(12),n);assert.equal(b.readUInt16LE(14),n);
  assert.equal(b[16],32);assert.equal(b[2],2);
  const start=18+b[0],flip=!(b[17]&32);
  const g=(x,y)=>b[start+4*((flip?n-1-y:y)*n+x)+1];
  return j?g:(x,y)=>.25*(g(2*x,2*y)+g(2*x+1,2*y)+g(2*x,2*y+1)+g(2*x+1,2*y+1));
 });
};
function stats(){
 let n=0,sum=0,square=0;
 return {add(v){n++;sum+=v;square+=v*v},mean(){return sum/n},sd(){return Math.sqrt(square/n-this.mean()**2)}};
}
const decoded=dirs.map(decode);
const numbers=decoded.map(()=>maps.map(()=>({plate:stats(),column:stats(),pixel:stats()})));
let tiles=0;
for(const [left,right] of [[3328,3776],[2032,2896],[640,1408]])for(const top of [224,1678]){
 for(let y=top;y<top+112;y+=16)next:for(let x=left;x<right;x+=16){
  for(let v=y;v<y+16;v++)for(let u=x;u<x+16;u++){
   const g=decoded[0][0](u,v),r=decoded[0][1](u,v);
   if(g<=94||g>=122||r<=118||r>=164)continue next;
  }
  tiles++;
  for(let i=0;i<2;i++)for(let m=0;m<2;m++){
   const {plate,column,pixel}=numbers[i][m],c=new Float64Array(16);
   let sum=0;
   for(let v=y;v<y+16;v++)for(let u=x;u<x+16;u++){
    const q=decoded[i][m](u,v);
    sum+=q;c[u-x]+=q;pixel.add(q);
   }
   const avg=sum/256;plate.add(avg);
   for(const t of c)column.add(t/16-avg);
  }
 }
}
assert(tiles>=900);
for(let m=0;m<2;m++){
 const [a,b]=numbers.map(record=>record[m]);
 const report={tiles};
 for(const stat of ['plate','column','pixel']){
  const old=a[stat].sd(),now=b[stat].sd();
  report[stat]=[old,now].map(v=>+v.toFixed(3));
 }
 console.log('Decoded V3.1/V3.2 standard deviations',m?'roughness':'green',JSON.stringify(report));
 assert(Math.abs(a.pixel.mean()-b.pixel.mean())<1);
 assert(b.pixel.sd()<a.pixel.sd()*.86);
 assert(b.plate.sd()>a.plate.sd()*.50);
 assert(b.column.sd()<a.column.sd()*.87);
}
