'use strict';
// Simulate a reduced animation rate. Optionally compare with an archived module.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const create=require('./host.cjs'), clock=require('./release-clock.cjs');
const base=process.argv[3] && fs.readFileSync(process.argv[3]);
const next=fs.readFileSync(path.join(process.argv[2]||require('./paths.cjs').stage,'rr17-world-cargo/modules/rr17_cargo.wasm'));
function replay(bytes,period,{ticks=[1/60],fault='',active=false}={}) {
  const h=create(bytes), speed=140*.514444, floor=500;
  h.init();
  h.height=()=>floor;
  Object.assign(h.avars,{'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':floor+1000,'GROUND ALTITUDE':floor,
      'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD Z':speed});
  h.poseEcho=o=>1+(o.renderOffset||0);
  let t=0, frame=0, updateAt=0, cycle=0, count=0, holds=0, max=0, first, last;
  let firstClosed=false;
  const records=new Map(), touchdown=[], profiles=[], poses=[];
  if(fault==='local')h.rejectDirect=(_,o)=>o.title.endsWith('Chute')&&t>=22;
  if(fault==='stale')h.reportedHeight=o=>o.title.endsWith('Chute')&&t>=22?800:o.alt;
  if(fault==='ignore')h.rejectDirect=(_,o)=>o.title.endsWith('Chute')&&t>=22?'ignore':false;
  if(fault==='noise')h.reportedHeight=o=>o.alt-(frame%2?28:43);
  while(t<50) {
    const dt=ticks[frame%ticks.length];
    h.avars['PLANE LATITUDE']=34.4+speed*t/111319.49;
    if(active&&!firstClosed&&t>20){h.event('Pause_EX1',4);firstClosed=true;}
    Object.assign(h.lvars,clock(t,8));
    h.tick(dt); h.visual(1/dt);
    const draw=frame===updateAt;
    if(draw)updateAt+=period[cycle++%period.length];
    const l=h.lvars;
    while(touchdown.length<l.RR17_WORLD_LANDED)touchdown.push(frame);
    if(touchdown.length===22)last??=t;
    if(touchdown.length)first??=t;
    if(t>=5&&t<=41)assert.equal([...h.objects.values()].filter(o=>o.visible&&o.title.includes('Pallet')).length,22);
    for(const [id,o] of h.objects) {
      if(!o.visible||!o.title.endsWith('Chute'))continue;
      if(draw)o.renderOffset=o.dropM||0;
      const reported=(o.alt-floor)*.3048-(o.renderOffset||0);
      const cmd=(o.visualAlt-floor)*.3048;
      const r=records.get(id)||{};
      if(o.collapse!=null) {
        assert(Math.abs(cmd)<1e-5,'non-ground command at contact');
        if(bytes===next)assert(Math.abs(reported)<1e-5,'contact error');
        continue;
      }
      if(cmd<=80&&cmd>=10) {
        if(r.time!==undefined) {
          const d=r.prev-reported;
          assert(d>=-1e-5, 'unexpected reversal');
          count++;
          if(d<.001)holds++;
          max=Math.max(max,d);
        } else {r.time=t;r.initial=cmd;}
        r.end=t;r.final=cmd;r.prev=reported;
      }
      poses.push(o.lat,o.lon,cmd);
      if(t>=29&&t<37)profiles.push(cmd);
      records.set(id,r);
    }
    if(l.RR17_WORLD_GROUNDED_CLOTH===22)break;
    frame++;t+=dt;
  }
  assert.equal(records.size,22);
  assert.equal(touchdown.length,22);
  assert.equal(h.objects.size,22);
  assert(h.objects.size>0&&[...h.objects.values()].every(o=>o.visible&&o.onGround&&o.title.endsWith('Ground')));
  const v=h.lvars;
  if(bytes===next){
    assert.equal(h.dropWrites,0);assert.equal(v.RR17_WORLD_ANCHOR_USES,0);
    assert.equal(v.RR17_WORLD_ANCHORED,0);assert.equal(v.RR17_WORLD_RIG_FALLBACKS,0);
    if(['local','ignore','stale'].includes(fault))assert.equal(v.RR17_WORLD_PACKET_MODELS,22);
    if(['stale','ignore'].includes(fault))assert.equal(v.RR17_WORLD_STALL_SWITCHES,22);
    if(fault==='local')assert.equal(v.RR17_WORLD_WRITE_ERRORS,22);
    if(fault!=='local')assert.equal(v.RR17_WORLD_ERRORS,0);
    assert.equal(holds,0);
  } else if(!fault)assert.equal(v.RR17_WORLD_ANCHOR_USES,22);
  const sink=[...records.values()].reduce((a,r)=>a+(r.initial-r.final)/(r.end-r.time),0)/22;
  assert(Math.abs(sink-8)<.03,'mean sink '+sink);
  const final=[...h.objects.values()].map(o=>[o.lat,o.lon,o.alt]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const result={touchdown,profiles,first,last,sink,count,holds,max,final,poses};
  h.close();return result;
}
function compare(a,b){
  assert.deepEqual(a.touchdown,b.touchdown);
  // 1.0.15 rounded its geographic positions differently. Limit the discrepancy to a micrometre.
  if (process.argv[3] && !a.final.every((p,i)=>p.every((v,j)=>v===b.final[i][j]))) {
    assert.equal(a.final.length,b.final.length);
    assert(a.final.every((p,i)=>Math.hypot(...p.map((v,j)=>(v-b.final[i][j])*(j===2?.3048:111320)))<1e-6));
  } else assert.deepEqual(a.final,b.final);
  assert.equal(a.profiles.length,b.profiles.length);
  assert(a.profiles.every((v,i)=>Math.abs(v-b.profiles[i])<1e-5),'target trajectory changed');
}
let reference;
for(const [name,period,opts] of [
  ['60 Hz',[1]],['30 Hz draws',[1],{ticks:[1/30]}],['15 Hz',[4]],['10 Hz',[6]],['5 Hz',[12]],
  ['uneven 1/2/6/3/5/2 frames',[1,2,6,3,5,2],{ticks:[.010,.025,.016,.033,.011,.021]}],
  ['active pause 15 Hz',[4],{active:true}]
]){
  const b=replay(next,period,opts);
  reference??=b;
  assert(b.max<(name==='30 Hz draws'?.27:.185));
  if(base) {
    const a=replay(base,period,opts);
    compare(a,b);
    assert.equal(a.poses.length,b.poses.length);
    assert(a.poses.every((v,i)=>Math.abs(v-b.poses[i])<1e-9),'commanded path changed');
    if(period[0]>=4)assert(a.holds>a.count*.70);
    console.log('BASE',name,'held %',(a.holds*100/a.count).toFixed(1),'max step m',
      a.max.toFixed(3),'same 22 contact frames');
  }
  console.log('PASS',name,'held frames',b.holds,'max step m',b.max.toFixed(3),
     'sink m/s',b.sink.toFixed(3),'first/last s',b.first.toFixed(3),b.last.toFixed(3));
}
for(const fault of ['noise','local','stale','ignore']){
  const b=replay(next,[4],{fault});
  compare(reference,b);
  console.log('PASS',fault,'fallback test, same final positions and 22 contact frames');
}
