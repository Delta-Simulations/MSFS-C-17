'use strict';
// Standalone patch on the previously verified 1.2.0 build. Never installs.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
// --smooth builds an isolated V3.2 variant of the finished V3.1 package.
const [folder,work,...flags]=process.argv.slice(2);
const smooth=flags.includes('--smooth'),modes=flags.filter(f=>f!=='--smooth');
assert(modes.length<=1&&new Set(flags).size===flags.length);
const [mode]=modes,version=smooth?'1.2.2':'1.2.1';
assert(folder&&work&&[undefined,'--verify','--model','--finish'].includes(mode));
const verify=mode==='--verify',root=fs.realpathSync(folder),qa=fs.realpathSync(work);
assert(!qa.toLowerCase().includes('community')&&p.basename(qa)==='D8-screen-qa');
const run=(file,...args)=>cp.execFileSync(process.execPath,[file,...args],{stdio:'inherit',windowsHide:true});
const load=f=>JSON.parse(fs.readFileSync(f,'utf8')),sha=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const code='rr17-charleston-8k',prev=p.join(qa,smooth?'charleston-v31':'charleston-v3',code);
const stage=p.join(qa,smooth?'charleston-v32':'charleston-v31'),pkg=p.join(stage,code);
const variant='SimObjects/Airplanes/RR17_Charleston_8K/',tex=variant+'texture.CH7187_8K/',exterior=variant+'model.RR17CH/RR17CH.xml';
const model=p.join(root,'SimObjects/Airplanes/C17/model'),tools=p.join(stage,'paint-8k');
assert.equal(load(p.join(prev,'manifest.json')).package_version,smooth?'1.2.1':'1.2.0');
const real=x=>assert.equal(fs.realpathSync(x),x);
real(prev);
if(!verify&&!fs.existsSync(stage)){
 fs.mkdirSync(stage);real(stage);fs.cpSync(prev,pkg,{recursive:true,force:false,errorOnExist:true});
}
for(const f of [stage,pkg,p.join(pkg,tex),p.dirname(p.join(pkg,exterior))])real(p.resolve(f));
const before=fs.readFileSync(p.join(prev,exterior),'utf8'),gltf=load(p.join(model,'C17.gltf'));
const upgrade=require('./fans-v31.cjs'),next=upgrade(before,gltf);
assert.equal(upgrade(next,gltf),next);
assert.equal(next.match(/<ANIM_NAME>Turbine_Blade_[1-4]<\/ANIM_NAME>/g).length,4);
const geom=p.join(p.dirname(p.join(pkg,exterior)),'RR17CH');
const binary=fs.readFileSync(p.join(model,'C17.bin'));
assert.equal(gltf.buffers[0].byteLength,binary.length);
const desired=load(p.join(prev,'manifest.json'));desired.package_version=version;
const outXml=p.join(pkg,exterior);
if(!verify){
 fs.mkdirSync(tools,{recursive:true});real(tools);
 for(const name of ['build.cjs','dds.cjs','vector.cjs'])fs.copyFileSync(p.join(__dirname,name),p.join(tools,name));
 for(const f of [outXml,p.join(pkg,'manifest.json')])assert(fs.lstatSync(f).isFile());
 fs.writeFileSync(geom+'.gltf',JSON.stringify(gltf));
 fs.writeFileSync(geom+'.bin',binary);
 fs.writeFileSync(outXml,next);fs.writeFileSync(p.join(pkg,'manifest.json'),JSON.stringify(desired,null,2)+'\n');
}
assert.deepEqual(load(geom+'.gltf'),gltf);
assert(fs.readFileSync(geom+'.bin').equals(binary));
assert.equal(fs.readFileSync(outXml,'utf8'),next);
assert.deepEqual(load(p.join(pkg,'manifest.json')),desired);
for(const test of ['wing-flex','fans-v31'])run(p.join(__dirname,'../tests',test+'.cjs'),outXml);
if(mode==='--model')process.exit(0);
if(!mode)run(p.join(__dirname,'fuselage-v3.cjs'),root,p.join(qa,'charleston-v2',code,tex),stage);
if(!verify)run(p.join(tools,'build.cjs'),root,'--layout','--charleston-flex');
run(p.join(tools,'build.cjs'),root,'--verify','--charleston-flex');
const layout=load(p.join(pkg,'layout.json')).content;
assert.equal(layout.length,21);
for(const entry of layout){
 const x=entry.path,old=p.join(prev,x),file=p.join(pkg,x);
 if([exterior,exterior.replace('.xml','.gltf'),exterior.replace('.xml','.bin')].includes(x))continue;
 if(!/(MAIN FUSE|MODEL_FUSELAGE_.*)\.PNG\.DDS(\.json)?$/i.test(x)||(smooth&&x.includes('FUSELAGE_NORMAL'))){
  assert.equal(sha(file),sha(old),x);continue;
 }
 if(x.endsWith('.json')){assert.deepEqual(load(file).Flags,load(old).Flags);continue}
 const a=fs.readFileSync(file),b=fs.readFileSync(old),header=x.includes('NORMAL')?128:148;
 assert.equal(a.length,b.length);assert(a.subarray(0,header).equals(b.subarray(0,header)));
 assert(!a.equals(b),x);
 const size=a.readUInt32LE(12);
 assert(a.subarray(header+size*size*.625,header+size*size).equals(b.subarray(header+size*size*.625,header+size*size)));
}
if(smooth)run(p.join(__dirname,'check-smooth-v32.cjs'),stage);
console.log('OFFLINE ONLY '+version+'. V3 wing, intake finish, markings, and model references verified');
