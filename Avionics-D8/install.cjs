const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=fs.realpathSync(process.argv[2]),src=path.join(__dirname,'overlay');
const dest=p=>path.join(root,p);
function closed(){
 if(process.platform==='win32')require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-Command','if(Get-Process FlightSimulator* -ErrorAction SilentlyContinue){exit 1};exit 0'],{windowsHide:true})
}
const manifest=JSON.parse(fs.readFileSync(dest('manifest.json'),'utf8').replace(/^\uFEFF/,''));
assert.equal(manifest.package_version,'4.7.0');
assert.equal(manifest.title,'Deltasimulations-C17');
assert.equal(fs.statSync(dest('SimObjects/Airplanes/C17/model/C17int.bin')).size,82805512);
const layout=JSON.parse(fs.readFileSync(dest('layout.json'),'utf8'),(k,v,c)=>k==='date'?JSON.rawJSON(c.source):v);
const files=fs.readdirSync(src,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>path.relative(src,path.join(f.parentPath,f.name)).replaceAll('\\','/'));
assert.equal(files.length,46);
const auxiliary=require('./source/auxiliary.cjs');
const model='SimObjects/Airplanes/C17/model/';
const localBuffer=model+auxiliary.uri;
const gltf=JSON.parse(fs.readFileSync(path.join(src,model+'C17int.gltf'),'utf8'));
const panelBuffer=auxiliary.remap(gltf,fs.readFileSync(dest(model+'C17int.bin')));
files.push(localBuffer);
const payload=p=>p===localBuffer?panelBuffer:fs.readFileSync(path.join(src,p));
const mode=process.argv[3];
assert(process.argv.length<=4&&[undefined,'--check','--verify'].includes(mode),'Expected --check, --verify or no flag to install');
if(mode==='--verify'){
 const mismatches=[];
 for(const p of files){
  const expected=payload(p);
  const rows=layout.content.filter(x=>x.path.toLowerCase()===p.toLowerCase());
  if(rows.length!==1||rows[0].size!==expected.length)mismatches.push('Layout entry mismatch for '+p);
  if(!fs.existsSync(dest(p))||!fs.readFileSync(dest(p)).equals(expected))mismatches.push('File mismatch for '+p);
 }
 if(mismatches.length){console.error(mismatches.join('\n'));process.exitCode=1}
 else console.log('OFFLINE ONLY - all 47 installed files match the build and have unique layout entries with matching sizes.');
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
if(process.argv[3]==='--check'){console.log('Compatible package. 46 overlay files and 1 locally generated cockpit buffer.');process.exit()}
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
console.log('Verified 47 files and layout.');
