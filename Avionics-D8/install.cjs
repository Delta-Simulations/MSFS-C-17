const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {parseArgs,resolveRoot,profileBytes,targets}=require('./source/profile.cjs');
const args=process.argv.slice(2);
const options=parseArgs(args.filter(arg=>arg!=='--exterior-audio')),{sim,mode}=options;
const root=resolveRoot(options),src=path.join(__dirname,'overlay');
console.log('MSFS '+sim+' target '+root);
const dest=p=>path.join(root,p);
function closed(){
 if(process.platform==='win32')require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-Command','if(Get-Process FlightSimulator* -ErrorAction SilentlyContinue){exit 1};exit 0'],{windowsHide:true})
}
assert.equal(fs.statSync(dest('SimObjects/Airplanes/C17/model/C17int.bin')).size,82805512);
const layout=JSON.parse(fs.readFileSync(dest('layout.json'),'utf8'),(k,v,c)=>k==='date'?JSON.rawJSON(c.source):v);
const files=fs.readdirSync(src,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>path.relative(src,path.join(f.parentPath,f.name)).replaceAll('\\','/'));
assert.equal(files.length,47);
assert(files.includes('SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-AIRDROP.xml'));
assert(targets.every(p=>files.includes(p)),'Missing simulator profile gauges');
const auxiliary=require('./source/auxiliary.cjs');
const model='SimObjects/Airplanes/C17/model/';
const localBuffer=model+auxiliary.uri;
const gltf=JSON.parse(fs.readFileSync(path.join(src,model+'C17int.gltf'),'utf8'));
const stock=fs.readFileSync(dest(model+'C17int.bin'));
const native={...gltf,buffers:[{...gltf.buffers[0],byteLength:stock.length}]};
const displayBuffer=require('./source/display-tester.cjs').buffer(gltf,auxiliary.remap(native,stock));
const panelBuffer=require('./source/starter-lenses.cjs').buffer(gltf,displayBuffer);
assert.equal(panelBuffer.length,gltf.buffers[0].byteLength);
const readout=require('./source/readout.cjs');
const localReadout=readout.render(fs.readFileSync(dest(readout.original),'utf8'));
assert(fs.readFileSync(path.join(src,'SimObjects/Airplanes/C17/Panel/panel.cfg'),'utf8').includes('C17/READOUT/RR17.html,'));
const local=new Map([[localBuffer,panelBuffer],[readout.generated,localReadout],
 ...require('./source/starter-lenses.cjs').textures()]);
// C17INT.xml also references the lower detail interior. Keep its pallet and
// chute cutoff in sync when MSFS changes model during a release.
const secondary=model+'C17int_LOD01.gltf';
local.set(secondary,require('./world-cargo/stage-native103.cjs').secondary(
 JSON.parse(fs.readFileSync(dest(secondary),'utf8').replace(/^\uFEFF/,'')),
 fs.readFileSync(dest(model+'C17int_LOD01.bin')),
 fs.readFileSync(path.join(src,model+'C17INT.xml'),'utf8')
));
if (options.obstacles) {
  const { target, readObstacles } = require('./source/obstacle-file.cjs');
  local.set(target, readObstacles(options.obstacles));
  console.log('GRP obstacle data included, FAA 11/22/26, simulation only.');
}
require('./source/exterior.cjs')(root,local);
const audio=require('./source/exterior-audio.cjs')(root,local,args.includes('--exterior-audio'));
files.push(...local.keys());
assert.equal(new Set(files.map(p=>p.toLowerCase())).size,files.length);
const payload=p=>local.get(p) || profileBytes(sim,p,fs.readFileSync(path.join(src,p)));
if(mode==='--verify'){
 const mismatches=[];
 for(const p of files){
  const expected=payload(p);
  const rows=layout.content.filter(x=>x.path.toLowerCase()===p.toLowerCase());
  if(rows.length!==1||rows[0].size!==expected.length)mismatches.push('Layout entry mismatch for '+p);
  if(!fs.existsSync(dest(p))||!fs.readFileSync(dest(p)).equals(expected))mismatches.push('File mismatch for '+p);
 }
 if(mismatches.length){console.error(mismatches.join('\n'));process.exitCode=1}
 else console.log('OFFLINE ONLY - all '+files.length+' installed files match the MSFS '+sim+' build and have unique layout entries with matching sizes.');
 return;
}
const jobs=files.map(p=>{
 const rows=layout.content.filter(x=>x.path.toLowerCase()===p.toLowerCase());
 assert(rows.length<=1);
 const row=rows[0]||{path:p};
 if(!rows.length)layout.content.push(row);
 const buf=payload(p);
 row.size=buf.length;
 row.date=JSON.rawJSON(String(BigInt(Date.now())*10000n+116444736000000000n));
 return [p,buf]
});
jobs.push(['layout.json',Buffer.from(JSON.stringify(layout))]);
if(mode==='--check'){console.log('Compatible package. '+files.length+' files including cockpit, readout and exterior. Additional exterior sound '+(audio?'enabled.':'disabled.'));process.exit()}
closed();
const backup=fs.mkdtempSync(path.join(require('node:os').homedir(),'C17-before-D8-'));
const existed=new Set(),touched=[];
for(const [p] of jobs){
 if(!fs.existsSync(dest(p)))continue;
 existed.add(p);
 const b=path.join(backup,p);
 fs.mkdirSync(path.dirname(b),{recursive:true});
 fs.copyFileSync(dest(p),b);
 assert(fs.readFileSync(b).equals(fs.readFileSync(dest(p))));
}
fs.writeFileSync(path.join(backup,'added.json'),JSON.stringify(jobs.map(j=>j[0]).filter(p=>!existed.has(p))));
console.log('Backup',backup);
closed();
try{
 for(const [p,buf] of jobs){
  fs.mkdirSync(path.dirname(dest(p)),{recursive:true});
  touched.push(p);
  fs.writeFileSync(dest(p),buf);
  assert(fs.readFileSync(dest(p)).equals(buf));
 }
}catch(err){
 for(const p of touched.reverse())if(existed.has(p))fs.copyFileSync(path.join(backup,p),dest(p));else fs.rmSync(dest(p),{force:true});
 throw err;
}
console.log('Verified '+files.length+' files and layout.');
