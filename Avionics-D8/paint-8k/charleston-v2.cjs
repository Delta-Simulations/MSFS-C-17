'use strict';
// Build V2 in a clean, independent workspace. No simulator writes.
const p=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const cp=require('node:child_process'),sha=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const [base,source,target,mode]=process.argv.slice(2);
assert(base&&source&&target&&[undefined,'--finish','--verify'].includes(mode),
  'node charleston-v2.cjs <Delta root> <v1 package> <offline charleston-v2 folder> [--finish|--verify]');
const delta=fs.realpathSync(base),v1=fs.realpathSync(source),stage=p.resolve(target);
assert.equal(p.basename(stage),'charleston-v2');
assert(!stage.split(p.sep).some(x=>/^(Community|Official\w*)$/i.test(x)));
assert(!stage.startsWith(v1+p.sep)&&!stage.startsWith(delta+p.sep));
const rel='SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K',src=p.join(v1,rel);
const pkg=p.join(stage,'rr17-charleston-8k'),dest=p.join(pkg,rel),tools=p.join(stage,'paint-8k');
const info=f=>JSON.parse(fs.readFileSync(f,'utf8'));
assert.equal(info(p.join(v1,'manifest.json')).title,'Charleston 07-7187 | 8K');
assert.equal(info(p.join(v1,'manifest.json')).package_version,'1.0.0');
const run=(app,...args)=>cp.execFileSync(app,args,{stdio:'inherit',windowsHide:true});
if(!mode){
  fs.mkdirSync(stage);
  assert.equal(fs.realpathSync(stage),stage);
  fs.cpSync(v1,pkg,{recursive:true,force:false,errorOnExist:true});
}
for(const dir of [stage,pkg,dest])assert.equal(fs.realpathSync(dir),dir);
if(mode!=='--verify'){
  fs.mkdirSync(tools,{recursive:true});assert.equal(fs.realpathSync(tools),tools);
  for(const name of ['build.cjs','vector.cjs','dds.cjs','export-cowls.py']){
    const file=p.join(tools,name);
    if(fs.existsSync(file))assert(fs.lstatSync(file).isFile());
    fs.copyFileSync(p.join(__dirname,name),file);
  }
  run('python','-B',p.join(tools,'export-cowls.py'),p.join(delta,'SimObjects/Airplanes/C17/model'));
  const masks=p.join(tools,'nacelle-islands.json');
  assert.equal(sha(masks),'fa6e7d2a358cbb5fe3a2b8928dea99f7f7a104c789c15a54899fe01c9ec51d5d');
  if(!mode){
    run(process.execPath,p.join(__dirname,'nacelles.cjs'),delta,src,stage,masks);
    run(process.execPath,p.join(__dirname,'fuse-v2.cjs'),delta,src,dest);
  }
  const file=p.join(pkg,'manifest.json'),manifest=info(file);
  assert(fs.lstatSync(file).isFile());
  assert.equal(manifest.title,'Charleston 07-7187 | 8K');
  manifest.package_version='1.1.0';
  fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
  run(process.execPath,p.join(tools,'build.cjs'),delta,'--layout');
}
run(process.execPath,p.join(tools,'build.cjs'),delta,'--verify');
assert.equal(info(p.join(pkg,'manifest.json')).package_version,'1.1.0');
const listing=info(p.join(pkg,'layout.json')).content;
assert.equal(listing.length,13);
for(const name of ['C-17_Livery.png.DDS','texture.CFG','../aircraft.cfg','thumbnail.JPG']){
  assert.equal(sha(p.join(src,name)),sha(p.join(dest,name)),name);
}
for(const [name,fourcc,size,bytes] of [
  ['C-17_Livery.png.DDS','DXT5',8192,89478640],
  ['C-17_WINGS.PNG.DDS','DX10',8192,89478660],
  ['MAIN FUSE.PNG.DDS','DX10',8192,89478660],
  ['C17 NEW MODEL_WINGS_NORMAL.PNG.DDS','BC5S',4096,22369776],
  ['C17 NEW MODEL_WINGS_OCCLUSIONROUGHNESSMETALLIC.PNG.DDS','DX10',4096,22369796]
]){
  const file=p.join(dest,name),buf=fs.readFileSync(file);
  assert.equal(buf.length,bytes);
  assert.equal(buf.toString('ascii',0,4),'DDS ');
  assert.equal(buf.toString('ascii',84,88),fourcc);
  if(fourcc==='DX10')assert.equal(buf.readUInt32LE(128),98);
  assert.equal(buf.readUInt32LE(12),size);assert.equal(buf.readUInt32LE(16),size);
  assert.equal(buf.readUInt32LE(28),Math.log2(size)+1);
  const orig=p.join(size===8192?src:p.join(delta,'SimObjects/Airplanes/C17/Texture'),name);
  assert.deepEqual(info(file+'.json').Flags,info(orig+'.json').Flags);
  if(name!=='C-17_Livery.png.DDS')assert.notEqual(sha(file),sha(orig));
  if(size===4096||name.includes('WINGS')){
    const baseline=fs.readFileSync(orig),start=bytes%16===4?148:128;
    assert(baseline.subarray(start+size*size*.625,start+size*size).equals(buf.subarray(start+size*size*.625,start+size*size)));
  }
  console.log(name,sha(file));
}
console.log('Charleston 1.1.0 checks passed');
