'use strict';
// Offline Delta 4.7.0 Charleston build. Keeps the V2 inputs read-only.
const fs=require('node:fs'),p=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
const [base,work,mode]=process.argv.slice(2);
assert(base&&work&&[undefined,'--finish','--verify'].includes(mode),
 'node charleston-v3.cjs <Delta root> <D8-screen-qa> [--finish|--verify]');
const qa=fs.realpathSync(work),delta=fs.realpathSync(base);
assert.equal(p.basename(qa),'D8-screen-qa');
assert(!qa.toLowerCase().includes('community')&&!qa.startsWith(delta+p.sep));
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\ufeff/,''));
const hash=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const rel='SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K',code='rr17-charleston-8k';
const prev=p.join(qa,'charleston-v2',code),src=p.join(prev,rel),stage=p.join(qa,'charleston-v3');
const pkg=p.join(stage,code),dest=p.join(pkg,rel),tools=p.join(stage,'paint-8k');
const stock=p.join(delta,'SimObjects/Airplanes/C17/Texture'),manifest=p.join(pkg,'manifest.json');
const run=(name,...args)=>cp.execFileSync(process.execPath,[name,...args],{stdio:'inherit',windowsHide:true});
const name='Charleston 07-7187 | 8K';
assert.equal(read(p.join(delta,'manifest.json')).package_version,'4.7.0');
assert.equal(read(p.join(prev,'manifest.json')).title,name);
assert.equal(read(p.join(prev,'manifest.json')).package_version,'1.1.0');
const wingNames=['C-17_WINGS.PNG.DDS','C17 NEW MODEL_WINGS_NORMAL.PNG.DDS','C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const bodyNames=['MAIN FUSE.PNG.DDS','C17 NEW MODEL_FUSELAGE_NORMAL.PNG.DDS','C17 NEW MODEL_FUSELAGE_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS'];
const data=f=>assert(fs.lstatSync(f).isFile(),f);
const real=d=>assert.equal(fs.realpathSync(d),d);
for(const d of [prev,src])real(d);
if(!mode){
 for(const d of ['charleston-v3','v3-lips','v3-wings'])assert(!fs.existsSync(p.join(qa,d)),'Use a clean QA parent for a new build');
 fs.mkdirSync(stage);real(stage);
 fs.cpSync(prev,pkg,{recursive:true,force:false,errorOnExist:true});
 for(const d of [pkg,dest])real(d);
 run(p.join(__dirname,'fuselage-v3.cjs'),delta,src,stage);
 run(p.join(__dirname,'wings-v3.cjs'),qa,p.join(stock,'../model'));
 run(p.join(__dirname,'lips-v3.cjs'),qa);
}
for(const d of [stage,pkg,dest])real(d);
data(manifest);
const contents=read(manifest);
const verify=mode==='--verify';
const baseModel=p.join(stock,'../model'),variant=p.dirname(dest);
const model=p.join(variant,'model.RR17CH'),cfg=p.join(variant,'aircraft.cfg');
const text=f=>fs.readFileSync(f,'utf8');
const flex=require('../source/wing-flex.cjs');
const stockXml=text(p.join(baseModel,'C17.xml')),stockModel=text(p.join(baseModel,'model.cfg'));
const vehicle=text(p.join(prev,'SimObjects/Airplanes/RR17_Charleston_8K/aircraft.cfg'));
const interior=String.raw`..\..\C17\model\C17INT.xml`,exterior=String.raw`..\..\C17\model\C17.gltf`;
const alias=stockModel.replace('exterior=C17.xml','exterior=RR17CH.xml').replace('interior=C17INT.xml','interior='+interior);
const updated=vehicle.replace('Model=""','Model="RR17CH"');
const xml=flex(stockXml).replace('ModelFile="C17.gltf"','ModelFile="'+exterior+'"');
assert.equal(flex(xml),xml);
assert(updated!==vehicle&&xml.includes(exterior)&&alias.includes(interior)&&alias.includes('exterior=RR17CH.xml'));
assert(!text(p.join(stock,'../aircraft.cfg')).includes('RR17CH'));
if(!verify)fs.mkdirSync(model,{recursive:true});
real(model);data(cfg);
const assets=[[p.join(model,'model.cfg'),alias],[p.join(model,'RR17CH.xml'),xml],[cfg,updated]];
for(const [file,body] of assets){
 if(fs.existsSync(file))data(file);
 if(!verify&&(!fs.existsSync(file)||text(file)!==body)){
  if(file===cfg)assert.equal(text(file),vehicle);
  fs.writeFileSync(file,body);
 }
 assert.equal(text(file),body);
}
for(const ref of [interior,exterior]){
 const resolved=p.resolve(model,ref).replace(p.join(pkg,'SimObjects/Airplanes'),p.join(delta,'SimObjects/Airplanes'));
 data(resolved);assert.equal(p.dirname(resolved),baseModel);
}
const gltf=read(p.join(baseModel,'C17.gltf'));
for(const side of ['l','r'])assert(gltf.animations.some(a=>a.name===side+'_wing_flex'));
for(const file of gltf.buffers)data(p.join(baseModel,file.uri));
run(p.join(__dirname,'../tests/wing-flex.cjs'),p.join(model,'RR17CH.xml'));
assert.equal(contents.title,name);
assert.equal(contents.content_type,'LIVERY');
assert(['1.1.0','1.2.0'].includes(contents.package_version));
if(mode!=='--verify'){
 const lips=p.join(qa,'v3-lips/out');real(lips);
 for(const map of wingNames)for(const ext of ['','.json']){
  const input=p.join(lips,map+ext),out=p.join(dest,map+ext);data(input);data(out);
  fs.copyFileSync(input,out);assert.equal(hash(input),hash(out));
 }
 fs.mkdirSync(tools,{recursive:true});real(tools);
 for(const s of ['dds.cjs','build.cjs','vector.cjs']){
  const out=p.join(tools,s);
  if(fs.existsSync(out))data(out);
  fs.copyFileSync(p.join(__dirname,s),out);
 }
 contents.package_version='1.2.0';
 fs.writeFileSync(manifest,JSON.stringify(contents,null,2)+'\n');
 run(p.join(tools,'build.cjs'),delta,'--layout','--charleston-flex');
}
assert.equal(read(manifest).package_version,'1.2.0');
run(p.join(tools,'build.cjs'),delta,'--verify','--charleston-flex');
const entries=read(p.join(pkg,'layout.json')).content;
assert.equal(entries.length,19);
for(const map of [...wingNames,...bodyNames,'C-17_Livery.png.DDS']){
 const file=p.join(dest,map);data(file);data(file+'.json');
 const v2=fs.existsSync(p.join(src,map))?p.join(src,map):p.join(stock,map);
 const d=fs.readFileSync(file),norm=map.includes('_NORMAL.'),logo=map==='C-17_Livery.png.DDS';
 const n=map.startsWith('C17 NEW MODEL')?4096:8192,offset=norm||logo?128:148;
 assert.equal(d.toString('ascii',0,4),'DDS ');
 assert.equal(d.toString('ascii',84,88),norm?'BC5S':logo?'DXT5':'DX10');
 if(offset===148)assert.equal(d.readUInt32LE(128),98);
 assert.equal(d.readUInt32LE(12),n);assert.equal(d.readUInt32LE(16),n);
 assert.equal(d.readUInt32LE(28),1+Math.log2(n));
 let size=offset;
 for(let side=n;side>=1;side>>=1)size+=Math.max(4,side)**2;
 assert.equal(d.length,size,map);
 assert.deepEqual(read(file+'.json').Flags,read(v2+'.json').Flags);
 assert.equal(hash(file)===hash(v2),logo,map);
 if(wingNames.includes(map)){
  const raw=p.join(qa,'v3-wings/out',map);
  assert.equal(hash(file),hash(p.join(qa,'v3-lips/out',map)));
  assert.notEqual(hash(raw),hash(file),'Polished inlets absent');
  assert.notEqual(hash(raw),hash(v2),'Wing work absent');
 }
 if(bodyNames.includes(map)){
  // Mechanical islands in the lower atlas remain untouched at full resolution.
  const original=fs.readFileSync(v2);
  assert(d.subarray(offset+n*n*.625,offset+n*n).equals(original.subarray(offset+n*n*.625,offset+n*n)));
  for(const y of [315,1471]){
   const line=n/4096,index=(x,v)=>offset+Math.floor(v*line/4)*n*4+Math.floor(x*line/4)*16;
   let changed=0;
   for(let v=y;v<y+224;v+=4)for(let x=1792;x<1964;x+=4){
    const k=index(x,v);
    if(!d.subarray(k,k+16).equals(original.subarray(k,k+16)))changed++;
   }
   assert(changed>150,'Missing door map '+map);console.log('Door blocks sampled',y,changed);
  }
 }
 console.log(map,hash(file));
}
console.log('Charleston V3 / 1.2.0 OFFLINE ONLY checks passed');
