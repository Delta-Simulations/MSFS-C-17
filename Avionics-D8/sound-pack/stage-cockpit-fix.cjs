'use strict';
// Offline only. Assemble a narrow repair from an installed 3.3 package pair.
// Never write into Community or a previous receipt.
const fs = require('node:fs');
const p = require('node:path');
const assert = require('node:assert/strict');
const sha = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
const readout = require('../source/readout.cjs');
const category = require('../source/category.cjs');
const zones = require('../source/zone-controls.cjs');
const [deltaDir, qaDir] = process.argv.slice(2);
const delta = fs.realpathSync(deltaDir), qa = fs.realpathSync(qaDir);
assert.equal(p.basename(delta), 'deltasimulations-c17');
assert.equal(p.basename(qa), 'D8-screen-qa');
assert(!qa.toLowerCase().includes('community'));
const community = p.dirname(delta);
const base = p.basename(delta), paint = 'rr17-charleston-8k', deck = 'rr17-c17-flightdeck';
const patch = p.join(qa, 'charleston-v33', 'cockpit-fix-3');
assert(!fs.existsSync(patch), 'Patch already exists');
const read = file => fs.readFileSync(file);
const json = file => JSON.parse(read(file).toString('utf8').replace(/^\uFEFF/, ''));
const receipt = json(p.join(qa, 'charleston-v33', 'installed-v33.json'));
assert.equal(fs.realpathSync(receipt.community), community);
const expected = json(p.join(qa, 'charleston-v33', 'private', 'verified.json')).files;
assert.equal(Object.keys(expected).length, 125);
for (const [key, hash] of Object.entries(expected)) {
  assert([deck,paint].includes(key.split('/')[0]) && !key.includes('..'));
  assert.equal(sha(read(p.join(community,key))), hash, key);
  assert.equal(hash, receipt.files[key]);
}
const model = 'SimObjects/Airplanes/C17/model/';
const xml = model+'C17INT.xml', gltf = model+'C17int.gltf';
const local = key => read(p.join(delta,key));
const built = key => read(p.join(__dirname,'../overlay',key));
assert.equal(json(p.join(delta,'manifest.json')).package_version, '4.7.0');
assert.equal(sha(local(model+'RR17Cockpit.bin')), 'd4e94c7d4b0039ab01901154a5a60fd67582d08b5db10cafac6cb9c997b2f861');
const panel = 'SimObjects/Airplanes/C17/Panel/panel.cfg';
assert(local(panel).equals(built(panel)) && local(panel).includes('C17/READOUT/RR17.html'));
const original = category(JSON.parse(local(gltf)),local(xml).toString('utf8'));
const bound = zones(original.g,original.xml);
const migrated = require('../source/starter-lenses.cjs')(bound.g,bound.xml);
assert.deepEqual(migrated.g,JSON.parse(built(gltf)));
assert.equal(migrated.xml,built(xml).toString('utf8'));
const html = readout.render(local(readout.original).toString('utf8'));
assert.equal((html.toString().match(/rrOH\.missing/g)||[]).length,1);
assert.equal((local(readout.generated).toString().match(/rrOH\.missing/g)||[]).length,17);
const jobs = new Map();
for(const key of [xml,gltf]) jobs.set(base+'/'+key,built(key));
jobs.set(base+'/'+readout.generated,html);
for(let i=1;i<=4;i++) {
  const key = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD'+i+'.js';
  assert.equal(sha(local(key)),receipt.deltaBaseline[key]);
  // Reproduce the verified FlightDeck version first, even when this checkout
  // already contains newer gauges. The terrain patch updates both copies.
  const next = read(p.join(community,deck,key));
  assert.equal(sha(next),expected[deck+'/'+key],key);
  assert(next.includes('wxMap.degrees') && next.includes('508, 29'));
  jobs.set(base+'/'+key,next);
}
const core = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D5/core.js';
assert.equal(sha(local(core)), '93d9b8353d996f2f865faa88ed835251dde53615aeb0af38318b1573df442eb5');
assert(built(core).includes('L:RR17_AUDIO_TRAFFIC') && built(core).includes('L:C17_AURAL_ACTIVE'));
jobs.set(base+'/'+core, built(core));
const sound = paint+'/SimObjects/Airplanes/RR17_Charleston_8K/sound/sound.xml';
const wave = p.posix.join(p.posix.dirname(sound), 'rr17_traffic.wav');
assert(!fs.existsSync(p.join(community, wave)));
const voiceDir = p.join(qa,'charleston-v33','work','traffic');
require('node:child_process').execFileSync('python', ['-B', '-c',
  'import speech_v33, sys; from pathlib import Path; speech_v33.render(Path(sys.argv[1]), {"traffic":"Traffic, traffic."})',
  voiceDir], { cwd: __dirname, windowsHide: true, stdio:'inherit' });
const speech = read(p.join(voiceDir,'rr17_traffic.wav'));
assert.equal(speech.toString('ascii',0,4), 'RIFF');
assert.equal(speech.readUInt16LE(20), 1);
assert.equal(speech.readUInt16LE(22), 1);
assert.equal(speech.readUInt32LE(24), 48000);
assert.equal(speech.readUInt16LE(34), 16);
assert(speech.length > 48000 && speech.length < 192000);
jobs.set(wave, speech);
const src = read(p.join(community,sound)).toString('utf8');
const tgt = src.replace(/^    <Sound (?=[^>]*FileName="rr17_tick")(?=[^>]*LocalVar="C17_Cpit_Cmpas_Pwr")[^>]*>\r?\n      <Range LowerBound="1\.0" \/>\r?\n    <\/Sound>\r?\n/m,'');
assert.equal((tgt.match(/<Sound /g)||[]).length,107);
assert(!tgt.includes('rr17_tick') && !tgt.includes('WwisePackages'));
const cue = [
  '    <Sound WwiseData="false" WwiseEvent="custom_warning_cockpit_sound_11" FileName="rr17_traffic" ViewPoint="Inside" LocalVar="RR17_AUDIO_TRAFFIC" Continuous="false" BreakOnStop="true">',
  '      <Range LowerBound="1" />',
  '    </Sound>',
  '  </SimVarSounds>'
].join(tgt.includes('\r\n') ? '\r\n' : '\n');
const repaired = tgt.replace('  </SimVarSounds>', cue);
assert.equal((repaired.match(/<Sound /g)||[]).length,108);
assert.equal((repaired.match(/LocalVar="RR17_AUDIO_TRAFFIC"/g)||[]).length,1);
jobs.set(sound,Buffer.from(repaired));
// Keep FILETIMEs lossless, including all unaffected Delta files.
for(const pkg of [base,paint]){
  const name = pkg+'/layout.json';
  const layout = JSON.parse(read(p.join(community,name)).toString('utf8'),
      (key,v,ctx)=>key==='date'?JSON.rawJSON(ctx.source):v);
  for(const [key,buf] of jobs) if(key.startsWith(pkg+'/')){
    const rows = layout.content.filter(x=>pkg+'/'+x.path===key);
    assert.equal(rows.length,key===wave?0:1,key);
    const row=rows[0] || {path:key.slice(pkg.length+1)};
    if (key===wave) layout.content.push(row);
    else assert.equal(row.size,fs.statSync(p.join(community,key)).size);
    row.size=buf.length;
    row.date=JSON.rawJSON(String(BigInt(Date.now())*10000n+116444736000000000n));
  }
  jobs.set(name,Buffer.from(JSON.stringify(layout)));
}
assert.equal(jobs.size,12);
assert(!fs.existsSync(patch),'Choose a new QA directory rather than replacing the existing staging tree');
assert.equal(fs.realpathSync(p.dirname(patch)),p.dirname(patch));
fs.mkdirSync(patch);
const files = {};
for (const [key,bytes] of jobs) {
  const dest=p.join(patch,key);
  assert(dest.startsWith(patch+p.sep));
  const before=key===wave?null:sha(read(p.join(community,key)));
  fs.mkdirSync(p.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,bytes,{flag:'wx'});
  assert(read(dest).equals(bytes));
  files[key]={before,after:sha(bytes)};
}
fs.writeFileSync(p.join(patch,'changes.json'), JSON.stringify(files,null,2)+'\n',{flag:'wx'});
console.log('OFFLINE ONLY. Three cockpit files, four MFDs, D5 traffic, voice, sound definition, two layouts. No installation.');
