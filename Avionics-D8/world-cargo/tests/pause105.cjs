'use strict';
const releaseClock=require('./release-clock.cjs');
// Exercise the compiled WASM with separate Frame and physics delivery.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const create=require('./host.cjs');
const folder=process.argv[2]||require('./paths.cjs').stage;
const profile=require('./motion-profile.cjs')(folder);
const bytes=fs.readFileSync(path.join(folder,'rr17-world-cargo/modules/rr17_cargo.wasm'));
const mLat=111319.49,base=34.4,lon=-117.1,floor=520.59;
function drop(seconds=profile.rollHz===8?14:10,agl=890,options={}) {
  const h=create(bytes);
  h.init();
  h.height=()=>floor;
  Object.assign(h.avars,{'PLANE LATITUDE':base,'PLANE LONGITUDE':lon,'PLANE ALTITUDE':floor+agl,
    'GROUND ALTITUDE':floor,'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD Z':68,
    'AMBIENT WIND X':2.0,'AMBIENT WIND Z':1});
  h.of=type=>[...h.objects.values()].filter(o=>o.title==='RR17 Pallet '+type&&o.visible);
  Object.assign(h,options);
  for(let i=0;i<seconds*40;i++) {
    const t=i/40;
    h.avars['PLANE LATITUDE']=base+t*68/mLat;
    Object.assign(h.lvars,releaseClock(t,profile.slowRoll));
    h.tick(1/40);
    h.visual(40);
  }
  return h;
}
function advance(h,seconds,fps=40) {
  for(let i=0;i<seconds*fps;i++)h.visual(fps);
}
function sample(h) { return JSON.stringify([...h.objects]); }
function checkSink(before,after,seconds) {
  const rate=(before-after)*.3048/seconds;
  assert(Math.abs(rate-profile.sink)<.09,'unexpected sink '+rate+' m/s');
}
{
  const h=drop(45,profile.deployAt?1350:profile.fast?1100:890);
  assert.equal(h.of('Chute').length,22);
  const frozen=sample(h);
  for(const flag of [1,2,5,8,12,16]) {
    h.event('Pause_EX1',flag);
    for(let j=0;j<40;j++){ h.tick(.15); h.visual(35); }
    assert.equal(sample(h),frozen);
  }
  h.event('Pause_EX1',4);
  for(const fps of [0,-2,NaN,Infinity])h.visual(fps);
  h.tick(.75);
  assert.equal(sample(h),frozen);
  assert.equal(h.lvars.RR17_WORLD_PAUSE_MASK,4);
  const check=h.of('Chute')[0],alt=check.visualAlt;
  advance(h,1,42);
  checkSink(alt,check.visualAlt,1);
  assert(h.lvars.RR17_WORLD_ACTIVE_TICKS>0);
  advance(h,36,32);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE,0);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  assert.equal(h.of('Ground').length,22);
  assert.equal(h.objects.size,22);
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  assert.equal(h.lvars.RR17_WORLD_CULLS,0);
  assert.equal(h.created.filter(o=>o.title.endsWith('Chute')).length,22);
  h.close();
  console.log('PASS 45 s + 37 s Active Pause, 22/22 settled on folded cloth, full/menu pauses freeze');
}
{
  const h=drop(profile.rollHz===8 ? 1.25 : 1);
  const count=h.lvars.RR17_WORLD_AIRBORNE;
  assert(count>0&&count<22);
  h.event('Pause_EX1',4);
  h.lvars.RR17_AD_FRAME=38;
  advance(h,10);
  assert.equal(h.of('Chute').length,count);
  assert.equal(h.lvars.RR17_WORLD_AIRBORNE,count);
  h.event('FlightLoaded');
  advance(h,1);
  assert.equal(h.objects.size,0);
  assert.equal(h.lvars.RR17_WORLD_PAUSE_MASK,0);
  h.close();
  console.log('PASS no new ramp exits on visual clock, unload clears detached objects');
}
{
  const h=drop();
  const c=h.of('Chute')[0];
  for(const flag of [4,0,4,0]) {
    h.event('Pause_EX1',flag);
    const alt=c.visualAlt;
    for(let i=0;i<90;i++){ h.tick(1/30); h.visual(30); }
    checkSink(alt,c.visualAlt,3);
  }
  assert.equal(h.lvars.RR17_WORLD_CULLS,0);
  h.close();
  console.log('PASS both clocks present, no double motion or resume jump');
}
for(const camera of [false,true]) {
  const h=drop();
  h.avars['PLANE LATITUDE']=base+(camera?25000:8500)/mLat;
  h.event('Pause_EX1',4);
  const [id,item]=[...h.objects].find(([,o])=>o.title.endsWith('Chute'));
  const alt=item.visualAlt;
  h.event('ObjectRemoved',id);
  if(camera) {
    h.camera={lat:base,lon,reference:1};
    advance(h,1);
    h.camera={lat:NaN,lon};
    advance(h,1);
    assert.equal(h.of('Chute').length,21);
    h.camera={lat:base,lon};
  }
  advance(h,.4);
  assert.equal(h.of('Chute').length,22);
  checkSink(alt,h.of('Chute').at(-1).visualAlt,camera?2.4:.4);
  advance(h,49);
  const [groundId,ground]=[...h.objects][0];
  assert.equal(h.of('Ground').length,22);
  h.event('ObjectRemoved',groundId);
  advance(h,.4);
  assert.equal(h.of('Ground').length,22);
  assert.deepEqual(h.of('Ground').at(-1),ground);
  assert.equal(h.lvars.RR17_WORLD_CULLS,2);
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  assert.equal(h.objects.size,22);
  h.close();
  console.log('PASS cull and restore at current position, chute and folded cloth, '+(camera?'camera near and aircraft 25 km away':'aircraft 8.5 km away'));
}
{
  const h=drop(),c=h.of('Chute')[0];
  const alt=c.visualAlt;
  const direct=h.direct;
  h.tick(.35);
  assert((alt-c.visualAlt)*.3048<.46,'large jump on 350 ms stall');
  assert.equal(h.direct-direct,22*3);
  for(let i=0;i<100;i++)h.tick(.02);
  checkSink(alt,c.visualAlt,2.35);
  let total=0;
  const before=c.visualAlt;
  for(let i=0;i<600;i++){
    const dt=.025+.018*Math.sin(i*2);
    const last=c.visualAlt;
    h.tick(dt);
    if(profile.preload) assert(c.visualAlt<last && (last-c.visualAlt)*.3048<.28,'irregular frame held, reversed or jumped');
    else checkSink(last,c.visualAlt,dt);
    total+=dt;
  }
  checkSink(before,c.visualAlt,total);
  h.close();
  console.log('PASS isolated 350 ms hitch under 0.46 m, catch-up and 600 irregular ticks');
}
{
  const h=drop(14,890,{rejectDirect:(_,obj)=>obj.title.endsWith('Chute')});
  const c=h.of('Chute')[0],alt=c.visualAlt;
  assert.equal(h.lvars.RR17_WORLD_WRITE_ERRORS,22);
  const direct=h.direct;
  assert(direct>22);
  for(let i=0;i<100;i++)h.tick(.02);
  checkSink(alt,c.visualAlt,2);
  assert.equal(h.of('Chute').length,22);
  assert.equal(h.lvars.RR17_WORLD_BLOCKED,0);
  assert.equal(h.direct,direct);
  h.close();
  console.log('PASS rejected direct positions fall back to packets once per canopy');
}

{
  const h=drop(10,890,{reportedHeight:o=>o.alt-(o.title.endsWith('Chute')?32:0)});
  const c=h.of('Chute')[0],alt=c.visualAlt;
  h.rejectDirect=(_,o)=>o===c?'ignore':false;
  for(let i=0;i<100;i++)h.tick(.025);
  checkSink(alt,c.visualAlt,2.5);
  assert.equal(h.of('Chute').length,22);
  assert.equal(h.lvars.RR17_WORLD_BLOCKED,0);
  h.close();
  console.log('PASS moving with fixed offset, then silent local stall, recovered on alternate path');
}
{
  const h=drop();
  const initial=h.created.length;
  for(let i=0;i<400;i++) {
    const all=[...h.objects].filter(([,o])=>o.title.endsWith('Chute'));
    if(all.length===22)h.event('ObjectRemoved',all.at(-1)[0]);
    h.tick(.025);
  }
  assert(h.created.length-initial<=6,'repeated simulator culls must not cause churn');
  for(let i=0;i<180;i++)h.tick(.025);
  assert.equal(h.of('Chute').length,22);
  assert(h.lvars.RR17_WORLD_CULLS>=4);
  h.close();
  console.log('PASS repeated removal backs off and recovers without duplicates');
}
