'use strict';
// Stress a scheduling boundary in the offline WASM host. Read the scene once
// per tick. Vary which side of a late update the simulated camera consumes.
// This is a regression test for publishing order, not a measurement of MSFS.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const create=require('./host.cjs'), clock=require('./release-clock.cjs');

function sample(root,early) {
  const bytes=fs.readFileSync(path.join(root,'rr17-world-cargo/modules/rr17_cargo.wasm'));
  const callbacks=WebAssembly.Module.exports(new WebAssembly.Module(bytes))
      .map(x=>x.name).filter(s=>/^module_.*update$/.test(s));
  assert.deepEqual(callbacks,[early?'module_pre_sim_physics_update':'module_late_update']);
  const h=create(bytes), speed=140*.514444, floor=500, history=new Map();
  h.init();
  h.height=()=>floor;
  Object.assign(h.avars,{'PLANE LONGITUDE':-117.1,'PLANE ALTITUDE':floor+1000,
    'GROUND ALTITUDE':floor,'PLANE HEADING DEGREES TRUE':0,'VELOCITY WORLD Z':speed});
  let held=0, max=0, count=0, before, frame;
  const read=()=>{
    for(const [id,o] of h.objects) {
      if(!o.visible||!o.title.endsWith('Chute'))continue;
      const altitude=(o.alt-floor)*.3048;
      if(altitude<10||altitude>80)continue;
      const prev=history.get(id);
      if(prev) {
        assert.equal(frame,prev.frame+1,'missing sample');
        const step=prev.altitude-altitude;
        assert(step>=0,'reversed direction');
        if(step<.001)held++;
        max=Math.max(max,step);count++;
        if(early)assert(Math.abs(step-8/60)<.002,'uneven pose publication');
      }
      history.set(id,{frame,altitude});
    }
  };
  h.sampleScene=()=>{if(before)read();};
  for(frame=0;frame<60*45;++frame) {
    const time=frame/60;
    before=[true,true,false,true,false,false,false,true][frame%8];
    h.avars['PLANE LATITUDE']=34.4+speed*time/111319.49;
    Object.assign(h.lvars,clock(time,8));
    h.tick(1/60);
    if(!before)read();
    h.visual(60);
  }
  assert.equal(history.size,22);assert(count>11000);
  assert.equal(h.lvars.RR17_WORLD_GROUNDED_CLOTH,22);
  h.close();
  console.log('Synthetic camera phase stress',callbacks[0],{held,count,maxStepM:max.toFixed(4)});
  if(early){assert.equal(held,0);assert(max<.136);}
  else assert(held>0&&max>.26);
}
if(process.argv[3])sample(process.argv[3],false);
sample(process.argv[2]||require('./paths.cjs').stage,true);
