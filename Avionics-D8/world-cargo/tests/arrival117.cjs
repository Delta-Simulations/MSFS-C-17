'use strict';
// Drive the staged XML animation expressions through the offline gauge evaluator.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const create=require('./host.cjs'), clock=require('./release-clock.cjs');
const rpn=require('./paths.cjs').gauge;
const candidate=path.join(process.argv[2]||require('./paths.cjs').stage,'rr17-world-cargo');
const xml=fs.readFileSync(path.join(candidate,'SimObjects/Misc/RR17_Pallet_Chute/model/RR17_Pallet_Chute.xml'),'utf8');
assert(xml.includes('RR17_Cloth116'));
const controls=[...xml.matchAll(/<Animation Name="([^"]+)"[^>]*>[\s\S]*?<Code>([\s\S]*?)<\/Code>/g)]
  .map(([,name,expr])=>'<Value>'+expr+' (&gt;L:'+name+', number)</Value>').join('\n');
const exact=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,'expected '+b+' got '+a);
function evaluate(o) {
  const s={'L:1:RR17_CARGO_VISIBLE':+o.visible,'L:1:RR17_CARGO_REEF':o.reef,
    'L:1:RR17_CARGO_DROP_M':o.dropM,'L:1:RR17_CARGO_COLLAPSE':o.collapse};
  rpn(controls,s);
  const key=s['L:RR17_Cloth116']-Number(o.visible);
  const progress=Math.max(o.collapse??0,-(o.reef??0));
  if (progress>0) exact(s['L:1:RR17_CARGO_FOLD_ECHO'],1+progress);
  exact(key,!o.visible ? 0 : o.collapse!=null ? 36+.48*progress : .36*(100-o.reef));
  return {key,alt:o.alt,echo:s['L:1:RR17_CARGO_FOLD_ECHO']};
}
const speed=140*.514444, floor=500;
function replay(dir,fps,mode) {
  const h=create(fs.readFileSync(path.join(dir,'modules/rr17_cargo.wasm')));
  h.init();
  h.height=()=>floor;
  Object.assign(h.avars,{'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':1500,'GROUND ALTITUDE':floor,
    'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD Z':speed,'AMBIENT WIND X':1.8});
  const landing=mode==='delay', active=mode==='active';
  const records=new Map(), touchdowns=[];
  let frozen=false, time=0, pinnedMax=0, switching=0, foldsSeen=0, atRest=false;
  const duration=2.4, slow=mode==='distant', observed=new Map();
  // Use actual XML readback at 5 Hz instead of the host echo. Offset the
  // samples from contact to cover a delayed evaluation of the final key.
  if(slow)h.foldEcho=o=>observed.get(o);
  // Pending callbacks are pumped both by tick() and by visual().
  h.delay=name=>name.endsWith('Ground') && landing ? 2*Math.floor(.4*fps) : 0;
  if(mode==='missing')h.foldEcho=()=>null;
  if(mode==='frozen')h.foldEcho=()=>1;
  if(mode==='reject') h.rejectCollapse=(_,o,v)=>v>0;
  if(mode==='noFold') h.rejectCollapse=(_,o,v)=>v>40;
  if(mode==='ignored') h.rejectCollapse=(_,o,v)=>v>0?'ignore':false;
  if(mode==='noMirror') h.rejectReef=(_,o,v)=>v<0;
  if(mode==='gravity') {
    const polls=new Set();
    h.velocityY=o=>{
      if(polls.has(o))return o.velocityY??-21;
      polls.add(o);return null; // unavailable during assignment
    };
  }
  if(mode==='drift')h.reportedHeight=o=>o.alt-(o.dropM??0)*.6;
  if(mode==='groundRetry') {
    h.delay=name=>name.endsWith('Packed') ? 2 : 0;
    h.reject=name=>name.endsWith('Ground') && time<42*fps;
  }
  if(mode==='noise') h.reportedHeight=o=>o.alt-(time%2?28:43);
  for(let i=0;i<fps*50;i++) {
    time=i;
    const t=i/fps;
    h.avars['PLANE LATITUDE']=34.4+t*speed/111319.49;
    if(active && i===fps*16) h.event('Pause_EX1',4);
    if(!active || t<16) Object.assign(h.lvars,clock(t,8));
    h.tick(1/fps); h.visual(fps);
    const v=h.lvars;
    const air=v.RR17_WORLD_AIRBORNE, down=v.RR17_WORLD_LANDED;
    assert.equal(air+down,t<1 ? 0 : Math.min(22,2*(1+Math.floor((t-1)/.375+1e-6))));
    while(touchdowns.length<down) touchdowns.push(i);
    pinnedMax=Math.max(pinnedMax,v.RR17_WORLD_ANCHORED);
    const props=[...h.objects.values()].filter(o=>o.visible && o.title.includes('Pallet'));
    if(t>=5) {
      assert.equal(props.length,22,'gap or overlap at '+mode+' '+t);
    }
    const aloft=[];
    for(const o of props) {
      if(o.onGround)continue;
      if(!o.title.endsWith('Chute')) { aloft.push([o.lat,o.lon,o.alt]); continue; }
      const {key,alt,echo}=evaluate(o);
      if(slow && (i%Math.round(fps/5)===3))observed.set(o,echo);
      assert.equal(o.dropM??0,0);assert.equal(o.alt,alt);
      const r=records.get(o)??{key:0, alt:Infinity, stable:0};
      records.set(o,r);
      assert.equal(h.dropWrites,0);
      assert(key>=r.key-1e-8,'reversed cloth progression');
      if(o.collapse==null) {
        assert(key<=36 && key-r.key<=36/2.1/fps+.0001,'skipped deployment');
        assert(alt<r.alt && alt>floor,'held or reversed load');
        aloft.push([o.lat,o.lon,alt]);
        if((o.dropM??0)>0 && ['normal','delay','active','noise','gravity'].includes(mode)) {
          if(r.anchor==null){ r.anchor=o.alt; ++switching; }
          assert.equal(o.alt,r.anchor,'world height changed on final');
          ++r.stable;
        }
      } else {
        if(r.contact==null) {
          r.contact=i; ++foldsSeen;
          exact(key,36);
          r.x=o.lat;r.z=o.lon;
        }
        exact(alt,floor);exact(o.lat,r.x);exact(o.lon,r.z);
        exact(key,36+48*Math.min(1,(i-r.contact)/(fps*duration)),.0001);
        if(key===84) r.end??=i;
        if(mode==='delay' && key>53 && !frozen) {
          const before=JSON.stringify([...h.objects]);
          h.event('Pause_EX1',5);
          for(let k=0;k<10;k++){h.tick(.1);h.visual(30);}
          assert.equal(JSON.stringify([...h.objects]),before);
          h.event('Pause_EX1',0); frozen=true;
        }
      }
      r.key=key;r.alt=alt;r.last=i;
    }
    assert.equal(aloft.length,air);
    if(down===22 && v.RR17_WORLD_GROUNDED_CLOTH===22) {
      assert.equal(h.objects.size,22);
      for(const o of h.objects.values()) {
        assert(o.onGround && o.visible && o.title.endsWith('Ground'));
      }
      atRest=true;break;
    }
  }
  assert(atRest);assert.equal(touchdowns.length,22);
  const v=h.lvars;
  {
    assert.equal(foldsSeen,22); assert.equal(v.RR17_WORLD_FOLD_STARTS,22);
    assert.equal(v.RR17_WORLD_ANCHORED,0);assert.equal(v.RR17_WORLD_FOLDING,0);
    assert.equal(v.RR17_WORLD_TRACE_TARGET_RISES,0);
    assert.equal(v.RR17_WORLD_RIG_FALLBACKS,['noFold','reject'].includes(mode)?22:0);
    const stale=['frozen','missing'].includes(mode);
    assert.equal(v.RR17_WORLD_FOLD_CONFIRMED,stale?0:22);
    assert.equal(v.RR17_WORLD_FOLD_UNCONFIRMED,stale?22:0);
    if(mode==='gravity')assert.equal(h.verticalWrites,44);
    assert.equal(v.RR17_WORLD_ANCHOR_USES,0);
    assert.equal(h.dropWrites,0);
    if(['normal','active','delay','noise','gravity'].includes(mode)){
      assert.equal(switching,0);assert.equal(pinnedMax,0);
      for(const r of records.values())assert.equal(r.stable,0);
    }
    for(const r of records.values()){
      exact(r.key,84);
      if(slow)assert(r.last>=r.end);
      assert(Math.abs((r.end-r.contact)/fps-duration)<1.01/fps);
      if(landing)assert(r.last-r.end>=Math.floor(.4*fps));
    }
    if(slow) {
      const readings=[...observed.values()];
      assert.equal(readings.length,22);
      assert(readings.every(x=>x>=100.99),'early handoff before evaluated final key');
      assert([...records.values()].some(r=>r.last-r.end>2));
    }
    if(landing)assert(frozen);
    assert.equal(v.RR17_WORLD_CULLS,0);
    if(mode==='groundRetry')assert(v.RR17_WORLD_ERRORS>=1 && v.RR17_WORLD_ERRORS<=22);
    else assert.equal(v.RR17_WORLD_ERRORS,0);
    h.event('FlightLoaded');
    for(const field of ['FOLD_STARTS','FOLD_CONFIRMED','FOLD_UNCONFIRMED','RIG_FALLBACKS','ANCHOR_USES','VY_RESETS'])
      assert.equal(v['RR17_WORLD_'+field],0);
  }
  h.close();
  console.log('PASS',mode,fps+' Hz, 22 landed, no altitude offsets');
}
for(const [fps,mode] of [[18,'normal'],[60,'normal'],[30,'active'],[30,'delay'],[30,'reject'],
   [60,'distant'],[30,'ignored'],[30,'noMirror'],[30,'missing'],[30,'noFold'],[30,'frozen'],[30,'noise'],[30,'gravity'],[30,'drift'],[30,'groundRetry']]) replay(candidate,fps,mode);
