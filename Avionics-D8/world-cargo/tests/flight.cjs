'use strict';
// Drive the compiled module with the C-17 gauge itself and asynchronous simulator events.
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const run = require('./paths.cjs').gauge, create = require('./host.cjs');
const base = require('./paths.cjs').stage;
const folder = process.argv[2] || base;
const profile = require('./motion-profile.cjs')(folder);
const plane = path.join(process.argv[3] ? path.join(process.argv[3],'deltasimulations-c17') : path.resolve(require('./paths.cjs').d8,'overlay'),'SimObjects/Airplanes/C17');
const bytes = fs.readFileSync(path.join(folder,'rr17-world-cargo/modules/rr17_cargo.wasm'));
const xml = fs.readFileSync(path.join(plane,'model/C17INT.xml'),'utf8');
const roll=profile.slowRoll, rollHz=profile.rollHz ?? (roll?12:24);
const exitAt=pair=>roll?(8+3*pair)/rollHz:1/3+.2*pair;
const debitTime=exitAt(10)+(48-38)/24, endTime=exitAt(10)+(530-38)/24;
const allOpen=rollHz===8?Math.ceil(exitAt(10)+profile.deployAt+profile.inflateTime+.16):roll?6:5;
const afterDebit=Math.ceil(debitTime)*30;
const steadyAt=rollHz===8?14:12;
const gaugeFile='Panel/SYS/C17-SYS-AIRDROP.xml';
const referenceGauge=path.join(require('./paths.cjs').d8,'overlay/SimObjects/Airplanes/C17',gaugeFile);
const gaugePath=path.join(plane,gaugeFile);
const gauge=fs.readFileSync(gaugePath,'utf8');
assert(xml.includes('RR17_RAMP_CUTOFF'));
assert.equal(gauge,fs.readFileSync(referenceGauge,'utf8'));
const flags=Array.from({length:22},(_,i)=>'RR17_WORLD_'+String(i+1).padStart(2,'0'));
const snippets=flags.map((key,i)=>{
  const node='A22_Pallet'+(i?'.'+String(i+1).padStart(3,'0'):'');
  const block=xml.split('<Component ID="'+key+'" Node="'+node+'">')[1].split('</Component>')[0];
  assert(block.includes('RR17_WORLD_ACTIVE'));
  return '<Value>'+block.match(/<VISIBILITY_CODE>(.*?)<\/VISIBILITY_CODE>/)[1]+' (&gt;L:check, number)</Value>';
}).join('');
function visible(host) {
  const state=Object.fromEntries(Object.entries(host.lvars).map(([k,v])=>['L:'+k,v]));
  const on=[];
  run(snippets,state,(key,v)=>on.push(v));
  assert.equal(on.length,22);
  return on.reduce((a,v)=>a+v,0);
}
function checkCount(h,expected) {
  const visibleWorld = [...h.objects.values()].filter(o=>o.visible).length;
  const awaiting = [...h.objects.values()].filter(o=>!o.visible && o.title==='RR17 Pallet Packed').length;
  assert.equal(h.lvars.RR17_WORLD_ACTIVE,1);
  if(profile.preload) assert.equal(visible(h)+visibleWorld,expected,'native + visible, excluding hidden preloads');
  else assert.equal(visible(h)+visibleWorld+awaiting,expected,'native + visible + awaiting first assignment');
}
function scenario() {
  const h=create(bytes);
  h.height=(lat,lon)=>500+(lat-34.4)*48000+(lon+117.1)*10000;
  h.init();
  Object.assign(h.avars,{'PLANE LATITUDE':34.4,'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':1750,
    'GROUND ALTITUDE':500,'PLANE HEADING DEGREES TRUE':5,'VELOCITY WORLD X':6,'VELOCITY WORLD Z':68,
    'AMBIENT WIND X':2.4,'AMBIENT WIND Z':-0.3});
  const v={'A:PAYLOAD STATION WEIGHT:3':12000,'A:PAYLOAD STATION WEIGHT:4':12000,
    'A:SIM ON GROUND':0,'L:C17_AD_MODE':1,'L:C17_PAYLOAD_MODE':1,'A:CIRCUIT ON:65':1,
    'L:C17_CargoDoor_POS':50,'L:C17_AD_ADS_ARMED':1,'L:C17_AD_AmberLT':1};
  let seconds=-0.5;
  h.step=(dt=1/30,release=false)=>{
    seconds+=dt;
    if(release) v['L:C17_AD_GreenLT']=1;
    v['E:SIMULATION TIME']=seconds+150;
    v['E:ZULU TIME']=(seconds+86399)%86400;
    run(gauge,v,(k,x)=>{if(k.startsWith('L:')) h.lvars[k.substring(2)]=x;});
    h.tick(dt);
  };
  h.abort=()=>{v['L:C17_AD_GreenLT']=0;};
  h.reload=()=>{
    assert(!h.lvars.RR17_AD_RUNNING);
    v['A:PAYLOAD STATION WEIGHT:3']=v['A:PAYLOAD STATION WEIGHT:4']=12000;
    v['L:C17_AD_ADS_ARMED']=v['L:C17_AD_AmberLT']=1;
    v['L:C17_AD_GreenLT']=0;
  };
  h.count=s=>[...h.objects.values()].filter(o=>o.title==='RR17 Pallet '+s).length;
  return h;
}
function departing(fps,turn) {
  const h=scenario();
  for(let i=0;i<8;++i) h.step(1/fps);
  assert.equal(h.created.length,0);
  assert.equal(visible(h),22);
  let saved;
  for(let n=0;n<=fps*113;++n) {
    const t=n/fps;
    h.avars['PLANE LATITUDE']=34.4+Math.min(debitTime,t)*68/111319.49;
    if(t>debitTime && turn) {
      // Deliberately move the parent far away and above the original release.
      Object.assign(h.avars,{'PLANE LATITUDE':34.55,'PLANE LONGITUDE':-116.9,
        'PLANE BANK DEGREES':-55,'PLANE PITCH DEGREES':-20,'PLANE HEADING DEGREES TRUE':254,
        'PLANE ALTITUDE':6200,'GROUND ALTITUDE':3800,'VELOCITY WORLD Z':-87,'AMBIENT WIND X':30});
    }
    h.step(1/fps,n===0);
    if(t<debitTime) {
      assert.equal(h.lvars.RR17_WORLD_ACTIVE,1);
      if(profile.preload) checkCount(h,22);
      else {
        assert.equal(visible(h)+h.created.filter(o=>o.title==='RR17 Pallet Packed').length,22);
        assert(visible(h)+h.count('Packed')+h.count('Chute')<=22);
      }
    }
    if(n===allOpen*fps) {
      assert.equal(visible(h),0);
      assert.equal(h.count('Chute'),22);
      assert.equal(h.lvars.RR17_WORLD_AIRBORNE,22);
    }
    // The longer roll staggers hidden terrain helpers until ~11 s. At this
    // point all helpers have been assigned, so every object must be static.
    if(n===(rollHz===8?12:allOpen)*fps) {
      assert.equal(h.count('Chute'),22);
      const before=JSON.stringify([...h.objects]);
      h.event('Pause_EX1',1);
      for(let i=0;i<15;i++)h.tick(.3);
      assert.equal(JSON.stringify([...h.objects]),before);
      h.event('Pause_EX1',0);
    }
    if(n===26*fps) {
      assert.equal(h.lvars.RR17_AD_RUNNING,0);
      assert.equal(h.lvars.RR17_WORLD_ACTIVE,0);
      assert.equal(h.count('Chute'),22,'airborne props outlive the ramp clip');
    }
    if(n===105*fps) saved=JSON.stringify([...h.objects]);
  }
  assert.equal(JSON.stringify([...h.objects]),saved);
  assert.equal(h.objects.size,22);
  assert.equal(h.count('Ground'),22);
  assert.equal(h.lvars.RR17_WORLD_LANDED,22);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  for(const item of h.objects.values()) {
    assert(item.onGround && Math.abs(item.lon+117.1)<.005);
    if(rollHz===8) {
      // The 3.75 s release train travels 255 m in this flight. The first
      // and last crates land just north of their respective exit fixes.
      const north=(item.lat-34.4)*111319.49;
      assert(north>exitAt(0)*68+5 && north<exitAt(10)*68+20);
    } else assert(Math.abs(item.lat-34.4)<.003);
    assert.equal(item.alt,h.height(item.lat,item.lon));
    assert.equal(item.heading,5);
  }
  assert.equal(new Set([...h.objects.values()].map(o=>o.alt.toFixed(1))).size>10,true);
  const result=[...h.objects.values()].map(x=>({...x}));
  if(turn) {
    const [id,original]=h.objects.entries().next().value;
    h.event('ObjectRemoved',id);
    for(let n=0;n<4*fps;++n) h.tick(1/fps);
    assert.equal(h.objects.size,21,'do not spam creation while far away');
    h.avars['PLANE LATITUDE']=34.4; h.avars['PLANE LONGITUDE']=-117.1;
    h.tick(.05);h.tick(.05);
    assert.equal(h.objects.size,22);
    assert.deepEqual([...h.objects.values()].at(-1),original);
  }
  h.event('FlightLoaded');
  assert.equal(h.objects.size,0);
  h.close();
  return result;
}
for(const fps of [6,30,90]) {
  assert.deepEqual(departing(fps,false),departing(fps,true),'parent turn changed touchdown at '+fps+' fps');
  console.log('PASS '+fps+' fps, same 22 touchdowns after moving the C-17, ground hold, pause, culling, return and flight reset');
}
{
  const h=scenario();
  for(let n=0;n<=Math.ceil((exitAt(0)+.15)*30);++n) h.step(1/30,n===0);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE,2);
  assert(h.objects.size>0);
  h.abort();h.step();h.step();
  assert.equal(h.objects.size,0);
  assert.equal(visible(h),22);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE,0);
  h.close();
}
{
  const h=scenario();
  h.reject=()=>true;
  for(let n=0;n<afterDebit;++n) h.step(1/30,n===0);
  assert.equal(visible(h),0);
  assert.equal(h.objects.size,0);
  assert(h.lvars.RR17_WORLD_ERRORS>0);
  h.close();
}
{
  const h=scenario();
  h.rejectLatch=true;
  for(let n=0;n<afterDebit;++n)h.step(1/30,n===0);
  assert.equal(h.lvars.RR17_WORLD_ACTIVE,0);
  assert.equal(visible(h),22);
  assert.equal(h.created.length,0);
  h.close();
}
console.log('PASS cancellation, failed assignments, native-only on latch failure, owned object cleanup');
{
  const h=scenario();
  h.reject=title=>title==='RR17 Pallet Ground';
  for(let i=0;i<1060;i++) h.step(.1,i===0);
  assert.equal(h.count('Packed'),22);
  assert([...h.objects.values()].every(o=>o.onGround));
  h.avars['PLANE LATITUDE']=35;
  h.tick(.1);
  h.reject=()=>false;
  h.avars['PLANE LATITUDE']=34.4;
  for(let i=0;i<5;++i) h.tick(.1);
  assert.equal(h.count('Ground'),22);
  h.close();
  assert.equal(h.objects.size,0);
}
console.log('PASS rejected ground replacements settle as crates and retry on return');

// Expose the requested pose before assignment to emulate a creation callback
// lagging the renderer by several frames. Count visible native and world meshes.
for (const fps of [6,30,60,144]) {
  const h=scenario(), created=[];
  h.height=()=>500;
  h.delay=title=>title.includes('Pallet') ? Math.floor(fps*0.09) : 0;
  h.revealPending=true;
  const dt=1/fps;
  let oldCount=0, minSpace=Infinity;
  for (let n=0;n<=fps*allOpen;n++) {
    const t=n*dt;
    h.avars['PLANE LATITUDE']=34.4+t*68/111319.49;
    h.avars['PLANE HEADING DEGREES TRUE']=0;
    h.step(dt,n===0);
    const released=profile.preload ? flags.filter(k=>h.lvars[k]===1) : h.created.filter(x=>x.title==='RR17 Pallet Packed');
    if(released.length!==oldCount) {
      assert.equal(released.length-oldCount,2,'release must be paired');
      created.push(t);
      oldCount=released.length;
    }
    const shown=[...h.objects.values()].filter(o=>o.title.includes('Pallet') && o.visible);
    checkCount(h,22);
    if(t>=allOpen-.1) assert.equal(shown.length,22);
    for (let i=0;i<shown.length;i++) for (let j=0;j<i;j++) {
      const a=shown[i],b=shown[j];
      const d=Math.hypot((a.lat-b.lat)*111319.49,(a.lon-b.lon)*92000,(a.alt-b.alt)*0.3048);
      minSpace=Math.min(minSpace,d);
    }
  }
  assert.equal(created.length,11);
  for (let i=0;i<11;i++) assert(Math.abs(created[i]-exitAt(i))<dt+1e-6);
  assert(minSpace>1.3,'world crate overlap at '+fps+' fps');
  console.log('PASS',fps,'fps, 11 paired exits, 22 loads without duplicates, closest centers',minSpace.toFixed(2),'m');
  h.close();
}
{
  const h=scenario();
  h.height=()=>500;
  h.groundRead=()=>0; // GroundVehicle's plane altitude is the valid 500 ft.
  h.avars['PLANE ALTITUDE']=1500;
  let start,rate,touchdown=0;
  for(let n=0;n<=30*81;n++) {
    h.step(1/30,n===0);
    const chutes=[...h.objects.values()].filter(o=>o.title==='RR17 Pallet Chute');
    const t=n/30;
    if(n===300) start=chutes.reduce((sum,o)=>sum+o.visualAlt,0)/22;
    if(n===600) rate=(start-chutes.reduce((sum,o)=>sum+o.visualAlt,0)/22)*0.3048/10;
    for(const o of chutes) {
      assert(!o.onGround);
      if(o.collapse==null) assert(o.visualAlt>500);
      else assert(Math.abs(o.visualAlt-500)<1e-5,'crate moved off the runway during collapse');
    }
    if(h.lvars.RR17_WORLD_LANDED>0 && !touchdown) touchdown=t;
  }
  assert(Math.abs(rate-profile.sink)<0.01);
  assert(Math.abs(touchdown-profile.first)<0.5);
  assert.equal(h.count('Ground'),22);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  console.log('PASS 1,000 ft AGL,',rate.toFixed(2),'m/s, first touchdown',touchdown.toFixed(2),'s from command, zero ground reading recovered');
  h.close();
}
for(const failure of ['immediate','async']) {
  const h=scenario(), failed=new Set();
  h.height=()=>500;
  h.avars['PLANE ALTITUDE']=625;
  h.failRemoval=(id,o)=>{
    if(o?.title!=='RR17 Pallet Chute'||failed.has(id)) return '';
    failed.add(id);return failure;
  };
  h.reject=title=>title==='RR17 Pallet Ground';
  for(let i=0;i<300;i++) h.step(.05,i===0);
  assert.equal(failed.size,22);
  assert.equal(h.objects.size,22);
  assert.equal(h.count('Packed'),22);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,0);
  h.reject=()=>false;
  for(let i=0;i<80;i++) h.step(.05);
  assert.equal(h.count('Ground'),22);
  assert.equal(h.objects.size,22);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  console.log('PASS',failure,'removal failures, 22 grounded fallbacks and fabric recovery without leaving area');
  h.close();
}
{
  const h=scenario();
  h.avars['PLANE ALTITUDE']=550;
  h.height=()=>500;
  h.delay=(title)=>title==='RR17 Pallet Chute'?90:0;
  h.revealPending=true;
  for(let n=0;n<360;n++) {
    h.step(1/30,n===0);
    for(const o of h.objects.values()) if(o.title==='RR17 Pallet Chute')
      assert(!o.visible,'late opening replaced already landed cargo');
  }
  assert.equal(h.count('Ground'),22);
  assert.equal(h.objects.size,22);
  h.close();
  console.log('PASS late open-canopy callbacks discarded on contact');
}
{
  const h=scenario();
  h.avars['PLANE ALTITUDE']=625;
  h.height=()=>500;
  let lagging=true;
  h.delay=title=>title==='RR17 Pallet Ground' && lagging ? 60 : 0;
  for(let i=0;i<18*30;i++) h.step(1/30,i===0);
  assert.equal(h.count('Chute'),0);
  assert.equal(h.count('Packed'),22);
  lagging=false;
  for(let i=0;i<8*30;i++) h.step(1/30);
  assert.equal(h.count('Ground'),22);
  assert.equal(h.objects.size,22);
  h.close();
  console.log('PASS late grounded assignments do not leave duplicate props or open chutes');
}
for(const fail of ['async','immediate','ignore','both','unknown']) {
  const h=scenario();
  h.height=()=>500;
  h.avars['PLANE ALTITUDE']=1500;
  // Hold the packed prop through three readback intervals in the stall
  // case. The earlier streamer otherwise replaces it before the third.
  if(profile.deployAt && fail==='ignore') h.delay=title=>title.endsWith('Chute')?28:0;
  h.rejectMove=(_,o)=>fail==='both'?'async':fail==='ignore'?'':fail;
  // Silent local failures should switch on movement readback alone.
  h.rejectDirect=(_,o)=> {
    if(fail==='both')return true;
    if(o.title!=='RR17 Pallet Packed')return false;
    if(fail==='ignore')return 'ignore';
    return false;
  };
  for(let n=0;n<=30*76;n++) {
    h.step(1/30,n===0);
    if(fail==='async' && n===Math.round(30*exitAt(0))+4) {
      assert.equal(h.lvars.RR17_WORLD_ERRORS,0,'local packed writes bypass queued moves');
    }
    if(n===30*10) {
      assert(h.direct>0);
      if(fail==='both'){
        assert.equal(h.lvars.RR17_WORLD_BLOCKED,22);
        assert.equal(h.count('Chute'),0);
      } else {
        const open=[...h.objects.values()].filter(o=>o.title==='RR17 Pallet Chute');
        assert.equal(open.length,22);
        const [min,max]=rollHz===8?[1218,1328]:profile.deployAt?[1160,1270]:[1200,1420];
        assert(open.every(o=>o.visible && o.alt>min && o.alt<max));
        assert(Math.abs(h.lvars.RR17_WORLD_TARGET_FT-h.lvars.RR17_WORLD_ACTUAL_FT)<2);
      }
      if(fail==='async'){
        assert.equal(h.lvars.RR17_WORLD_EXCEPTION,24);
        assert.equal(h.lvars.RR17_WORLD_PARAM,2);
        assert(h.lvars.RR17_WORLD_PACKET>0);
        assert.equal(h.lvars.RR17_WORLD_OP,2,'last packet failure is now the probe');
        assert.equal(h.objects.get(h.lvars.RR17_WORLD_ID).title,'RR17 Ground Probe');
        assert(h.lvars.RR17_WORLD_ID>5000);
      }
      if(fail==='ignore') assert(h.lvars.RR17_WORLD_DRIFTS>0);
    }
  }
  if(fail!=='ignore') assert(h.writes<=66,'repeating failed writes: '+h.writes);
  assert(h.lvars.RR17_WORLD_ERRORS<=132);
  assert.equal(h.objects.size,22);
  assert.equal(h.count('Ground'),22);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  assert.equal(h.lvars.RR17_WORLD_BLOCKED,0);
  assert([...h.objects.values()].every(o=>o.onGround && o.visible));
  console.log('PASS motion failure',fail,'errors',h.lvars.RR17_WORLD_ERRORS,'all 22 settled, no stale canopies');
  h.close();
}
for(const knots of [110,120,140,165]) {
  const h=scenario(), mps=knots*0.514444;
  h.height=()=>500;
  Object.assign(h.avars,{'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD X':0,
    'VELOCITY WORLD Z':mps,'AMBIENT WIND X':0,'AMBIENT WIND Z':0});
  let gap=Infinity;
  for(let n=0;n<10*30;n++){
    h.avars['PLANE LATITUDE']=34.4+n/30*mps/111319.49;
    h.step(1/30,n===0);
    const chutes=[...h.objects.values()].filter(o=>o.title==='RR17 Pallet Chute' && o.visible);
    const rigs=profile.rigEnvelope && chutes.map(profile.rigEnvelope);
    for(let i=0;i<chutes.length;i++) for(let j=0;j<i;j++){
      const a=chutes[i],b=chutes[j];
      const north=(a.lat-b.lat)*111319.49,east=(a.lon-b.lon)*91852;
      if(rigs && (a.reef || b.reef)){
        const r=rigs[i],s=rigs[j];
        assert(Math.hypot(north-r.aft+s.aft,east)>r.radius+s.radius,'intersecting canopies at '+knots+' kt');
      } else gap=Math.min(gap,Math.hypot(north,east));
    }
  }
  assert.equal(h.count('Chute'),22);
  console.log('Minimum open canopy center spacing at',knots,'kt:',gap.toFixed(2),'m');
  assert(Number.isFinite(gap)&&gap>9.7);
  h.close();
}
{
  const h=scenario();
  h.rejectVisible=()=>true;
  for(let n=0;n<afterDebit;n++)h.step(1/30,n===0);
  assert(h.lvars.RR17_WORLD_VIS_ERRORS>0);
  assert.equal(visible(h),0,'a failed callback must not restart falling native meshes');
  assert(![...h.objects.values()].some(o=>o.visible));
  h.close();
  console.log('PASS failed visibility registration does not reintroduce a second chute stream');
}
{
  const h=scenario();
  h.height=()=>500;
  h.reportedHeight=()=>0;
  for(let n=0;n<30*15;n++)h.step(1/30,n===0);
  assert.equal(h.count('Chute'),22);
  assert.equal(h.lvars.RR17_WORLD_DRIFTS,0);
  h.close();
  console.log('PASS unavailable altitude readback at elevated terrain leaves working canopies visible');
}
{
  const h=scenario();
  h.height=()=>80;
  h.avars['GROUND ALTITUDE']=80;
  // Reload after the last rendered key. Keep all four releases airborne.
  const cycle=Math.max(25,Math.ceil(endTime+.25));
  h.avars['PLANE ALTITUDE']=profile.deployAt?3250:profile.fast?2680:2180;
  h.delay=title=>title.includes('Pallet')?2:0;
  h.revealPending=true;
  const fps=21;
  for(let i=0;i<4;i++) {
    h.reload();
    for(let n=0;n<fps*cycle;n++) {
      h.avars['PLANE LATITUDE']=34.4+(i*420+n*68/fps)/111319.49;
      h.step(1/fps,n===0);
      if(n<fps*debitTime) {
        checkCount(h,(i+1)*22);
      }
    }
    assert.equal(h.lvars.RR17_WORLD_AIRBORNE,(i+1)*22);
  }
  assert.equal(h.count('Chute'),88);
  for(let j=0;j<fps*130;j++){
    h.step(1/fps);
    const {RR17_WORLD_AIRBORNE:air,RR17_WORLD_LANDED:down}=h.lvars;
    assert.equal(air+down,88);
    assert.equal([...h.objects.values()].filter(o=>o.visible && o.collapse==null && o.title==='RR17 Pallet Chute').length,air);
  }
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,88);
  assert.equal(h.objects.size,88);
  assert.equal(new Set([...h.objects.values()].map(o=>o.lat+','+o.lon)).size,88);
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  assert.equal(h.lvars.RR17_WORLD_DRIFTS,0);
  const writes=h.writes;
  for(let j=0;j<fps*5;j++)h.step(1/fps);
  assert.equal(h.writes,writes,'still updating landed cargo');
  h.close();
  assert.equal(h.objects.size,0);
  console.log('PASS 4 drops at 21 FPS, 88 chutes to 88 separate grounded pallets, no writes after settling');
}

// Replay an apparent downward displacement similar to that in the recorded
// 1.0.2 drop. Even with good writes this used to retire all 22 open canopies.
for(const fps of [24,40,50,60,90,120]) {
  const h=scenario();
  h.height=()=>500;
  h.avars['PLANE ALTITUDE']=1500;
  h.reportedHeight=o=>o.alt-(o.title==='RR17 Pallet Chute'?28.69:0);
  const prev=new Map(),previousRates=new Map();
  for(let n=0;n<fps*(fps===40?76:steadyAt+2);n++) {
    h.step(1/fps,n===0);
    if(n<fps*allOpen || n>fps*(profile.deployAt?Math.floor(profile.first-.25):profile.fast?43:52))continue;
    const chutes=[...h.objects.entries()].filter(([,o])=>o.visible&&o.collapse==null&&o.title==='RR17 Pallet Chute');
    assert.equal(chutes.length,22,'lost visible chutes on biased readback');
    for(const [id,o] of chutes){
      if(n>fps*allOpen) {
        assert(prev.has(id),'chute was respawned');
        const sink=(prev.get(id)-o.visualAlt)*0.3048*fps;
        if(profile.deployAt) {
          // The last loads decelerate from free fall. A repeated or skipped
          // movement would violate the directional or acceleration bound.
          assert(sink>profile.sink-.08 && sink<14,'irregular movement at '+n/fps);
          if(previousRates.has(id)) {
            const accel=(sink-previousRates.get(id))*fps;
            assert(accel<=.001 && accel>=-8,'unsteady braking at '+n/fps);
          }
          previousRates.set(id,sink);
          if(n>=fps*steadyAt)assert(Math.abs(sink-profile.sink)<.08,'unstable steady descent');
        } else {
          const minRate=profile.fast?6.25:5.40;
          assert(sink>minRate && sink<profile.sink+.9,'skipped, reversed or doubled frame, sink='+sink);
          if(n>=fps*(allOpen+3)) assert(Math.abs(sink-profile.sink)<.08,'unstable steady descent');
        }
      }
      prev.set(id,o.visualAlt);
    }
    assert.equal(h.lvars.RR17_WORLD_BLOCKED,0);
  }
  assert.equal(h.lvars.RR17_WORLD_DRIFTS,22,'one bias report per moving canopy');
  assert(h.direct>22*3*fps*8,'biased height must keep local updates running');
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  assert.equal(h.created.filter(o=>o.title==='RR17 Pallet Chute').length,22);
  if(fps===40)assert.equal(h.count('Ground'),22);
  h.close();
  console.log('PASS',fps,'fps, biased readback, 22 stable chute IDs, no skipped descent frames');
}
