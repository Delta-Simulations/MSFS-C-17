'use strict';
// Build a private, optional livery from an owner's Delta 4.7.0 install.
// No Community writes. The only build dependency is Microsoft's texconv.exe.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {Atlas}=require('./vector.cjs'), {open}=require('./dds.cjs');
const root=process.argv[2];
assert(root,'Pass the path to the installed deltasimulations-c17 package');
const stock=path.resolve(root,'SimObjects','Airplanes','C17');
const source=path.join(stock,'texture.CHARLESTON_77187');
const src=path.join(source,'C-17_LIVERY.PNG.DDS');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const expected='6f95666a09e79e74be5a9c4eb72c0cafdA0f808250050290349681e195e6aad8'.toLowerCase();
const fromFile=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const baseManifest=fromFile(path.resolve(root,'manifest.json'));
assert.equal(baseManifest.package_version,'4.7.0');
assert.equal(hash(src),expected,'This generator targets the Delta 4.7.0 CH7187 atlas');
const q=fs.realpathSync(__dirname);
const out=path.resolve(q,'..','rr17-charleston-8k');
assert(!q.split(path.sep).some(part=>/^(Community|Official|Official2020|Official2024)$/i.test(part)));
const model='RR17_Charleston_8K', texture='CH7187_8K', tag='C-17_Livery.png';
const packageDir=path.join(out,'SimObjects','Airplanes',model);
const paintDir=path.join(packageDir,'texture.'+texture);
const cfg=path.join(packageDir,'aircraft.cfg'),fallback=path.join(paintDir,'texture.CFG');
const atlasPath=path.join(paintDir,tag+'.DDS'), preview=path.join(paintDir,'thumbnail.JPG');
const jsonFile=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n');
const files=[cfg,fallback,atlasPath,atlasPath+'.json',preview];
const variantFlex=process.argv.includes('--charleston-flex');
if(variantFlex){
  assert(process.argv.includes('--layout')||process.argv.includes('--verify'));
  assert(['charleston-v3','charleston-v31','charleston-v32'].includes(path.basename(path.dirname(q))));
  const names=['model.cfg','RR17CH.xml'];
  if(path.basename(path.dirname(q))!=='charleston-v3')names.push('RR17CH.gltf','RR17CH.bin');
  for(const name of names){
    const file=path.join(packageDir,'model.RR17CH',name);
    assert(fs.lstatSync(file).isFile());
    files.push(file);
  }
}
// Preserve any supplemental exterior textures in this optional local package.
if(fs.existsSync(paintDir)){
  for(const name of fs.readdirSync(paintDir).sort()){
    const file=path.join(paintDir,name);
    if(/\.dds(?:\.json)?$/i.test(name)&&!files.some(f=>f.toLowerCase()===file.toLowerCase())){
      assert(fs.lstatSync(file).isFile());
      files.push(file);
    }
  }
}
const manifest=path.join(out,'manifest.json'),layout=path.join(out,'layout.json');
const variant='Boeing C17 USAF Charleston 07-7187 RR17 8K';
const fileTime=file=>Number(fs.statSync(file,{bigint:true}).mtimeNs/100n+116444736000000000n);
const relative=f=>path.relative(out,f).split(path.sep).join('/');
const content=()=>files.map(file=>({path:relative(file),size:fs.statSync(file).size,date:fileTime(file)}));
const stockCfg=fs.readFileSync(path.join(stock,'aircraft.cfg'),'utf8');
const baseTitle='Boeing C17 USAF CH7187';
const [original]=stockCfg.match(/^\[FLTSIM\.16\]\s*[\s\S]*?(?=^\[FLTSIM\.17\])/im)||[];
assert(original&&original.includes(baseTitle)&&!stockCfg.includes(variant));
const lines=text=>text.trim().replace(/\r?\n/g,'\r\n')+'\r\n';
const variantCfg=lines(String.raw`[VERSION]
major = 1
minor = 0

[VARIATION]
base_container = "..\C17"

[FLTSIM.0]
Title="Boeing C17 USAF Charleston 07-7187 RR17 8K"
Model="${variantFlex?'RR17CH':''}"
Panel=""
Sound=""
Texture="CH7187_8K"
description="Charleston 07-7187 with 8K vector markings and detailed fuselage and wing finishes. Uses Delta Simulations C-17 flight systems and geometry."
ui_manufacturer="Boeing"
ui_type="C-17"
ui_variation="Charleston 07-7187 | 8K"
ui_typerole="Military Cargo"
ui_createdby="RR17"
ui_thumbnailfile=""
atc_id="CH7187"
icao_airline="RCH"
atc_id_enable=1
atc_airline="Bronze"
atc_flight_number="187"
atc_heavy=1
atc_id_color="0x00000000"
atc_id_font=""
isAirTraffic=0
isUserSelectable=1
isFlyable=1
canBeUsedByAITraffic=0
atc_parking_types="RAMP,CARGO,MIL_CARGO"
atc_parking_codes="RCH"
`);
const fallbackCfg=lines(String.raw`[fltsim]
fallback.1=..\..\C17\texture.USA_BASE
fallback.2=..\..\C17\texture`);
const refresh=process.argv.includes('--layout');
const check=process.argv.includes('--verify')||refresh;
if(!check){
  // Each build is scoped to these two sibling folders, never a live add-on.
  for(const x of [out,path.join(out,'SimObjects'),path.join(out,'SimObjects','Airplanes'),packageDir,paintDir]){
    if(!fs.existsSync(x))fs.mkdirSync(x);
    assert.equal(fs.realpathSync(x),x,'Unexpected package symlink');
  }
  if(fs.existsSync(manifest))assert.equal(fromFile(manifest).title,'Charleston 07-7187 | 8K');
  const stage=fs.mkdtempSync(path.join(q,'work-')),tga=path.join(stage,tag+'.TGA');
  const ref=open(src);
  assert.equal(ref.side,4096);
  console.time('Vector raster');
  const atlas=new Atlas();
  require('./markings.cjs')(atlas,ref);
  require('./tail.cjs')(atlas);
  atlas.writeTGA(tga);
  console.timeEnd('Vector raster');
  console.time('BC3 conversion');
  cp.execFileSync('texconv.exe',['-nologo','-nogpu','-if','BOX','-nowic','-dx9','-m','0','-f','BC3_UNORM','-o',stage,tga],{windowsHide:true,stdio:'inherit'});
  console.timeEnd('BC3 conversion');
  const binary=path.join(stage,tag+'.DDS');
  const base=open(binary,3);
  assert.equal(base.side,1024);assert.equal(base.mips,14);
  fs.copyFileSync(binary,atlasPath);
  const metadata=fromFile(src+'.json');
  metadata.SourceFileDate=fileTime(tga);
  jsonFile(atlasPath+'.json',metadata);
  fs.copyFileSync(path.join(source,'thumbnail.JPG'),preview);
  fs.writeFileSync(cfg,variantCfg);
  fs.writeFileSync(fallback,fallbackCfg);
  jsonFile(manifest,{dependencies:[{name:'deltasimulations-c17',package_version:'4.7.0'}],
    content_type:'LIVERY', title:'Charleston 07-7187 | 8K',manufacturer:'Boeing',
    creator:'RR17',package_version:'1.0.0',minimum_game_version:baseManifest.minimum_game_version});
  jsonFile(layout,{content:content()});
  // Remove only scratch outputs just created in this build's private folder.
  fs.unlinkSync(tga);fs.unlinkSync(binary);fs.rmdirSync(stage);
}
assert.equal(hash(src),expected);
assert.equal(fs.readFileSync(cfg,'utf8'),variantCfg);
assert.equal(fs.readFileSync(fallback,'utf8'),fallbackCfg);
if(refresh){
  assert.equal(fs.realpathSync(paintDir),paintDir,'Unexpected package symlink');
  assert(fs.lstatSync(layout).isFile());
  jsonFile(layout,{content:content()});
}
assert.deepEqual(fromFile(layout).content,content());
assert.equal(fromFile(manifest).dependencies[0].name,'deltasimulations-c17');
assert.equal(fromFile(atlasPath+'.json').HasTransp,true);
assert.equal(hash(preview),hash(path.join(source,'thumbnail.JPG')));
const listing=fs.readdirSync(out,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>path.join(x.parentPath,x.name)).sort();
assert.deepEqual(listing,[...files,manifest,layout].sort());
const resolveVfs=(from,rel)=>path.resolve(from,rel).replace(path.join(out,'SimObjects','Airplanes'),path.resolve(root,'SimObjects','Airplanes'));
const base=resolveVfs(packageDir,variantCfg.match(/base_container\s*=\s*"([^"]+)"/)[1]);
assert.equal(base,stock);
for(const match of fallbackCfg.matchAll(/fallback\.\d+=([^\r\n]+)/g)){
  assert(fs.statSync(resolveVfs(paintDir,match[1])).isDirectory());
}
const d=open(atlasPath),s=open(src);
assert.equal(d.side,8192);assert.equal(d.mips,14);
let smooth=0,covered=0;
for(let i=3;i<d.rgba.length;i+=4){
  if(d.rgba[i]>127)covered++;
  if(d.rgba[i]>5&&d.rgba[i]<250)smooth++;
}
console.log('Coverage',covered,'antialiased edge samples',smooth);
assert(smooth>90000&&covered>13e6&&covered<16e6);
const zones=[[0,0,4096,505],[0,510,4096,1000],[120,1400,3270,1790],[3480,1480,4050,1940],[500,1960,1850,2670],[2930,2030,4070,2560],[2480,2630,3210,3160],[210,2890,2200,3650],[3500,3300,4090,3590]];
for(const [x0,y0,x1,y1] of zones){
  let total=0,overlap=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const k=(2*y*d.side+2*x)*4+3;
    const v=(d.rgba[k]+d.rgba[k+4]+d.rgba[k+d.side*4]+d.rgba[k+4+d.side*4])>=510;
    const old=s.rgba[(y*s.side+x)*4+3]>127;
    if(v||old)total++;
    if(v&&old)overlap++;
  }
  console.log('Ink intersection / union at',x0,y0,(overlap/total).toFixed(4));
  assert(overlap/total>.90);
}
console.log('PASS',out,'BC3',fs.statSync(atlasPath).size,'bytes,',d.mips,'mips. SHA256',hash(atlasPath));
