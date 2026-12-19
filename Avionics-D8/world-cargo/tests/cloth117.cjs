'use strict';
// Run the real SimObject creation, swap, and fallback logic in the WASM.
// Faults affect only the animation echo. Never create a second visible load.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const create=require('./host.cjs'), clock=require('./release-clock.cjs');
const dir=path.join(process.argv[2],'rr17-world-cargo');
const wasm=fs.readFileSync(path.join(dir,'modules/rr17_cargo.wasm'));
const xml=fs.readFileSync(path.join(dir,'SimObjects/Misc/RR17_Pallet_Chute/model/RR17_Pallet_Chute.xml'),'utf8');
const rpn=require('./paths.cjs').gauge;
const expr=xml.match(/<Animation Name="RR17_Cloth116"[\s\S]*?<Code>([\s\S]*?)<\/Code>/)[1];
function evaluate(o) {
  const s={'L:1:RR17_CARGO_VISIBLE':+o.visible,'L:1:RR17_CARGO_REEF':o.reef,
    'L:1:RR17_CARGO_COLLAPSE':o.collapse};
  rpn('<Value>'+expr+' (&gt;L:KEY, number)</Value>',s);
  return [s['L:1:RR17_CARGO_REEF_ECHO'],s['L:KEY']];
}
for (const mode of ['normal','missing','noFeedbackFrozen','transient','stuck','persistent','failedSwap']) {
  const h=create(wasm);h.init();
  const echoes=new Map(), first=new Set(), lost=new Set(), retried=new Set();
  h.revealPending=true;
  h.height=()=>500;
  Object.assign(h.avars,{'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':1500,'GROUND ALTITUDE':500,
    'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD Z':68});
  h.reefEcho=o=>['missing','noFeedbackFrozen'].includes(mode)?null:echoes.get(o);
  h.delay=(title,obj)=>{
    if(title.endsWith('Chute') && obj.alt<1400 && !obj.onGround)return 5;
    return 0;
  };
  h.rejectVisible=(id,v)=>mode==='failedSwap' && v && retried.has(h.objects.get(id));
  const stale=['stuck','persistent','failedSwap'].includes(mode);
  const fps=30;
  for(let n=0;n<fps*15;n++){
    const t=n/fps;
    h.avars['PLANE LATITUDE']=34.4+t*68/111319.49;
    Object.assign(h.lvars,clock(t,8));
    h.tick(1/fps);h.visual(fps);
    const loads=[...h.objects.values()].filter(o=>o.title.includes('Pallet') && o.visible);
    assert.equal(loads.length,t<1 ? 0 : Math.min(22,2*(1+Math.floor((t-1)/.375+1e-6))),mode+' '+t);
    for(const o of h.objects.values()){
      if(!o.title.endsWith('Chute'))continue;
      if(!first.has(o) && !retried.has(o)){
        if(o.alt<1400)retried.add(o);else first.add(o);
      }
      // Simulate cloth that reads the very first reef value forever.
      const freeze=mode==='noFeedbackFrozen';
      if(freeze && o.visible && o.lockedReef===undefined)o.lockedReef=o.reef;
      const [echo,key]=evaluate(freeze && o.visible?{...o,reef:o.lockedReef}:o);
      if(freeze && o.visible && t>=11)assert.equal(key,37,'actual visible canopy must be at full size');
      if(!o.visible) {assert.equal(echo,0);assert.equal(key,0);continue;}
      assert(key>=1 && key<=37 && echo===1+(freeze?o.lockedReef:o.reef));
      if(!freeze && o.reef===0)assert.equal(key,37);
      if(o.reef>0 && o.reef<80)lost.add(o);
      const frozen=mode==='persistent'||(stale && lost.has(o))||
        (mode==='transient' && o.reef===0 && (o.count=(o.count??0)+1)<14);
      echoes.set(o,frozen?71:echo);
    }
    if(t>=11)assert(loads.every(o=>o.reef===0 && o.title.endsWith('Chute')));
  }
  const v=h.lvars;
  assert.equal(first.size,22,mode);
  assert.equal(lost.size,22,mode);
  assert.equal(retried.size,(stale||mode==='missing'||mode==='noFeedbackFrozen')?22:0,mode);
  assert.equal(v.RR17_WORLD_CLOTH_UNKNOWN,['missing','noFeedbackFrozen'].includes(mode)?22:0,mode);
  assert.equal(v.RR17_WORLD_CLOTH_OPEN,['normal','transient','stuck'].includes(mode)?22:0,mode);
  assert.equal(v.RR17_WORLD_CLOTH_STALE,!stale?0:mode==='stuck'?22:44,mode);
  if(mode!=='failedSwap')assert.equal(v.RR17_WORLD_ERRORS,0);
  console.log('PASS',mode,'22 continuous visible loads,',retried.size,'hidden replacement attempts');
  h.event('FlightLoaded');
  for(const tag of ['OPEN','STALE','UNKNOWN'])assert.equal(v['RR17_WORLD_CLOTH_'+tag],0);
  h.close();
}
