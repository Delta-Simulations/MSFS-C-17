'use strict';
// Offline timing at 60 fps, 140 kt, level flight over flat ground in still air.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const create=require('./host.cjs'), releaseClock=require('./release-clock.cjs');
const folder=process.argv[2]||require('./paths.cjs').stage;
const {slowRoll,deployAt,rollHz=12,sink,first:firstAt1000}=require('./motion-profile.cjs')(folder);
const bytes=fs.readFileSync(path.join(folder,'rr17-world-cargo/modules/rr17_cargo.wasm'));
const fps=60, speed=140*0.514444, bundles=22;

function measure(agl) {
  const h=create(bytes);
  h.init();
  h.height=()=>500;
  Object.assign(h.avars,{'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':500+agl,'GROUND ALTITUDE':500,
    'PLANE HEADING DEGREES TRUE':0,'PLANE PITCH DEGREES':0,'VELOCITY WORLD Z':speed,
    'VELOCITY WORLD X':0,'VELOCITY WORLD Y':0,'AMBIENT WIND X':0,'AMBIENT WIND Z':0});
  let first, last, released=0, airFrames=0, canopyFrames=0;
  const opened=new Set();
  let finalExit, at23;
  for(let i=0;i<fps*80;i++) {
    const t=i/fps;
    h.avars['PLANE LATITUDE']=34.4+t*speed/111319.49;
    Object.assign(h.lvars,releaseClock(t,slowRoll));
    h.tick(1/fps);
    const air=h.lvars.RR17_WORLD_AIRBORNE, down=h.lvars.RR17_WORLD_LANDED;
    if(air+down!==released) {
      assert.equal(air+down,released+2);
      assert(Math.abs(t-((8+released/2*3)/rollHz))<1/fps+1e-6);
      released+=2;
      if(released===bundles) finalExit=i;
    }
    let chutes=0;
    for(const [id,o] of h.objects) if(o.visible && !o.onGround && o.collapse==null && o.title==='RR17 Pallet Chute') {
      opened.add(id);
      chutes++;
    }
    assert(chutes<=air);
    if(t>=38/rollHz+(deployAt||2.20)+.17) assert.equal(chutes,air,'Missing open canopy at '+t+' s');
    // Integrate counts over [t, t+dt). Each bundle contributes from its own
    // exit or first visible canopy until contact, excluding ground model latency.
    airFrames+=air;
    canopyFrames+=chutes;
    if(down>0) first??=t;
    if(i===finalExit+23*fps){
      // Aft-facing reference video 559o4KFbG5A, approximately 5:14 to 5:37.
      // The real release height is unknown. Test the sim only.
      const heights=[...h.objects.values()].filter(o=>o.visible && !o.onGround && o.collapse==null &&
        o.title==='RR17 Pallet Chute').map(o=>o.visualAlt-500);
      at23=heights.length;
      if(rollHz===8 && agl===750) {
        assert.equal(at23,22);
        assert(Math.min(...heights)<5 && Math.max(...heights)>105 && Math.max(...heights)<115);
      } else if(deployAt && agl===750) {
        assert.equal(at23,21);
        assert(Math.min(...heights)<5 && Math.max(...heights)>70 && Math.max(...heights)<80);
      } else assert.equal(at23,agl===500?0:bundles);
      assert.equal(at23+down,bundles);
      assert(heights.every(ft=>ft>0 && ft<agl));
      console.log(agl+' ft release, 23 s past last exit, '+at23+' open'+
        (at23?' at '+Math.round(Math.min(...heights))+' to '+Math.round(Math.max(...heights))+' ft AGL':''));
    }
    if(down===bundles) last??=t;
    if(last && at23!==undefined) break;
  }
  assert.equal(released,bundles);
  assert.notEqual(at23,undefined);
  assert.equal(opened.size,bundles);
  assert(first>0 && last>first,'Incomplete touchdown sequence at '+agl+' ft AGL');
  assert.equal(h.lvars.RR17_WORLD_ERRORS,0);
  h.close();
  return {first,last,air:airFrames/(fps*bundles),canopy:canopyFrames/(fps*bundles)};
}

for(const agl of [500,750,1000]) {
  const {first,last,air,canopy}=measure(agl);
  if(deployAt) {
    // Once all bundles reach steady state, changing height changes the
    // first landing by the height difference divided by the sink rate.
    const expected=firstAt1000+(agl-1000)*.3048/sink;
    const priorFirst={500:22.40,750:33.82,1000:45.25}[agl];
    assert(Math.abs(first-expected)<.50 && first<(rollHz===8 ? .83 : .85)*priorFirst, 'first touchdown '+first+'s at '+agl+'ft');
    assert(last-first>30/rollHz-.25 && last-first<30/rollHz+1, 'unexpected touchdown spacing at '+agl+'ft');
    assert(Math.abs(air-canopy-deployAt-.08)<.03, 'unexpected deployment age');
  }
  console.log('PASS '+agl+' ft AGL, '+bundles+' bundles, first/last touchdown after JUMP/REL '+
    first.toFixed(2)+'/'+last.toFixed(2)+' s, mean exit to touchdown '+air.toFixed(2)+
    ' s, mean visible time under canopy '+canopy.toFixed(2)+' s');
}
