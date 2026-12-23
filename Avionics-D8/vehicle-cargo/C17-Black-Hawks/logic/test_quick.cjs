'use strict';
const fs = require('node:fs');
const page = fs.readFileSync(0,'utf8');
const aircraft = fs.readFileSync(process.argv[3],'utf8');
const parent = fs.readFileSync(process.argv[2],'utf8')
    .replace(/^const html = .*;$/m,'const html = page;')
    .replace(/^let xml = .*;$/m,'let xml = aircraft;')
    .replace(/^for\(let k=0;k<4;k\+\+\)xml\+=.*$/m,'')
    .replace('return {v,writes,skip,cmd:m.command,','return {v,writes,skip,api:m,snap:m.snapshot,cmd:m.command,');
const tests = String.raw`
const hawk='L:RR17_H60_LOAD';
// Evaluate the packaged airframe's actual MH-60M and stock freight expressions.
{
  const evalCode=(code,v)=>{
    const tokens=code.replace(/&lt;/g,'<').replace(/&gt;/g,'>').match(/\([^)]+\)|\S+/g);
    rpn.splice(0,rpn.length,...tokens);cursor=0;const ops=parse(),out=[];
    assert.equal(cursor,rpn.length);compute(ops,v,out);assert.equal(out.length,1);
    return out[0];
  };
  const gates=Array.from(xml.matchAll(/<Component ID="RR17_H60_(DAP|SOAR)_([12])_(\d+)"[^>]*>[\s\S]*?<VISIBILITY_CODE>([\s\S]*?)<\/VISIBILITY_CODE>/g));
  const stock=Array.from(xml.matchAll(/<Name>Cargo_(Pallet|ISU|UH60|FuelBladder)_(FWD|AFT)<\/Name>\s*<Visibility>[\s\S]*?<Code>([\s\S]*?)<\/Code>/g));
  assert.equal(stock.length,8);
  assert(!xml.includes('RR17_CH47_'));
  for(const variant of ['DAP','SOAR']) for(const seat of ['1','2']){
    const group=gates.filter(([,v,i])=>v===variant&&i===seat);
    assert(group.length,variant+' '+seat+' visibility expressions are missing');
    assert.deepEqual(group.map(g=>+g[3]).sort((a,b)=>a-b),group.map((_,i)=>i));
  }
  const values=(n,m,l,r)=>({[active]:m,[hawk]:n,[fwd]:l,[aft]:r,'Payload Station Weight:3':l,'Payload Station Weight:4':r});
  for(const n of [0,1,2,3])for(const m of [0,1]){
    for(const [l,r,pair] of [[12511,12511,true],[12510.6,12511.3,true],[0,0,false],[12511,0,false],[0,12511,false],[12512.1,12511,false],[12511,12509.9,false]]){
      const v=values(n,m,l,r);
      for(const [,variant,seat,batch,g] of gates){
        const expected=+(pair&&!m&&n===(variant==='DAP'?1:2));
        assert.equal(evalCode(g,v),expected,[variant,seat,batch,n,m,l,r].join('/'));
      }
    }
    for(const [weight,load] of [[0,''],[12511,'Pallet'],[14000,'Pallet'],[22000,'ISU'],[35000,'UH60'],[50000,'FuelBladder']]){
      const v=values(n,m,weight,weight);
      for(const [,name,station,g] of stock)assert.equal(evalCode(g,v),+(!n&&!m&&name===load),[name,station,n,m,weight].join('/'));
    }
  }
  console.log('PASS '+gates.length+' MH-60M gates, both variants and stations, partial loads, exclusive display and 8 stock freight gates.');
}
const tnr='L:RR_C17_TUNNER_';
const quickFields=[active,secure,target,pos,crew,sec,fwd,aft];
const stationChanges=t=>t.writes.filter(([k])=>k.startsWith(station));
function prep(m, staged=false, rampDown=false) {
  const t=setup(),v=t.v;
  if (!rampDown) { v[door]=0;v[ramp]=0;v['LIGHT BEACON:5']=0; }
  if(m) t.cmd('mix');
  else { v[mix]=1; t.cmd('solo'); }
  if(staged) { t.tick(3); t.cmd('stage'); }
  t.writes.length=0;
  return t;
}
function loaded(t,m) {
  const v=t.v;
  assert.equal(v[id+'QUICK']||0,0);
  assert.equal(v[active],1);
  assert.equal(v[target],100);
  assert.equal(v[pos],100);
  assert.equal(v[sec]||0,m?254:0);
  assert.equal(v[crew],100);
  assert.equal(v[secure],1);
  assert.equal(v[fwd],m?77000:63000);
  assert.equal(v[aft],63000);
  assert(!t.snap().canQuick && !t.snap().quickPending);
  assert(!t.moving());
  assert(t.api.active());
  assert.equal(t.view().key,'unload');
  assert(!t.writes.some(([k])=>k===door || k===mode || k.startsWith(tnr)));
}
for(const m of [false,true]) {
  for(const [key,value] of [[ground,0],[brake,0],['GROUND VELOCITY',.1],['GROUND VELOCITY',-.1],
      [fwd,1],[aft,1],[aft,63000],[fwd,14000],[pos,.01],[sec,254],[crew,1],[target,100],[secure,1],
      [inbound,1],[mix,2],[hawk,1],[hawk,2],[mode,1],['L:C17_FARP_TANK',1],['L:C17_FARPSHOW',1],
      ['L:RR17_AD_RUNNING',1],['L:RR17_AD_VISIBLE',1],[tnr+'REQUEST',1],[tnr+'ABORT',1],
      [tnr+'PHASE',1],[tnr+'PHASE',8],[gross,m?445001:459001],[gross,0],
      ...[ground,brake,'GROUND VELOCITY',fwd,aft,gross,active,mode,mix,pos,crew,secure,target,ramp,sec,
        'L:RR17_AD_VISIBLE',tnr+'REQUEST',tnr+'ABORT',tnr+'PHASE',hawk].map(k=>[k,NaN])]){
    const t=prep(m);
    t.v[key]=value;
    assert(!t.snap().canQuick,key);
    t.cmd('quick',m); t.tick(20);
    assert.deepEqual(t.writes,[],key);
  }
  {
    const t=prep(m);
    assert(t.snap().canQuick);
    t.cmd('quick',!m);t.cmd('quick');t.tick(10);
    assert.deepEqual(t.writes,[]);
    t.cmd('quick',m);t.cmd('quick',m);t.cmd('ramp');t.cmd('load');t.cmd('unload');
    t.cmd(m?'solo':'mix');t.tick(8);
    loaded(t,m);assert(!t.view().ok);
    assert.deepEqual(stationChanges(t),[[fwd,m?77000:63000],[aft,63000]]);
    const n=t.writes.length;
    t.cmd('quick',m);t.cmd('unload');t.tick(6);assert.equal(t.writes.length,n);
  }
  for(const hz of [30,60])for(const down of [false,true])for(const staged of m?[false,true]:[false]) {
    const t=prep(m, staged, down),v=t.v;
    const gross0=v[gross]=m?445000:459000;
    let steps=0;
    const advance=(secs)=>{
      for(let j=0;j<Math.round(secs*hz);j++){
        v['E:SIMULATION TIME']=(++steps)/hz;
        const stack=[];compute(routine,v,stack);assert.deepEqual(stack,[]);
        if (steps%(hz/10)===0)t.tick();
        if(v[id+'QUICK']){
           for (const key of ['M1A1_TankV','HMV1_DriveV','HMV2_DriveV','M1A1_RiggingV','M1A1_Workers3V'])
             assert.equal(e[key](v),0,'Apron flash '+key);
           assert(!v[id+'NATIVE']&&!v[id+'CLINK']&&!v[id+'MOVING']);
        }
      }
    };
    assert(t.snap().canQuick,t.snap().quickReason);
    t.cmd('quick',m);
    assert(t.snap().quickPending);
    advance(.9);
    loaded(t,m);
    assert.equal(v[gross],585000);
    assert.equal(e.M1A1_RiggingV(v),1);assert.equal(e.M1A1_Workers3V(v),0);
    assert.equal(e.HMV2_DriveV(v),+m);assert.equal(e.TruckLocksV(v),+m);
    assert.equal(v[id+'CLINK']||0,0);assert.equal(v[id+'MOVING']||0,0);
    // Verify the complete XML clock and visibility cycle before exercising
    // the original animated path with a fresh load.
    t.cmd('quickUnload',m);
    advance(1.2);
    assert.equal(v[gross],gross0);
    assert(!t.snap().quickPending && t.snap().canQuick);
    assert.equal(v[door],down?100:0);
    assert.equal(v[active],0);
    for(const key of ['M1A1_TankV','HMV1_DriveV','HMV2_DriveV','M1A1_RiggingV','M1A1_Workers3V'])
      assert.equal(e[key](v),0,key);
    assert(!v[id+'NATIVE']&&!v[id+'CLINK']&&!v[id+'MOVING']);
    t.cmd('quick',m);
    advance(1.2);
    loaded(t,m);
    v[ground]=0;t.cmd('unload');advance(2);
    assert.equal(v[secure],1);assert.equal(v[gross],585000);v[ground]=1;
    if(!down){
      assert(!t.view().ok);
      t.cmd('ramp');v['LIGHT BEACON:5']=1;
      advance(15.5);assert.equal(v[ramp],15);
    }
    assert(t.view().ok);t.cmd('unload');advance(.4);
    assert.equal(v[inbound],1);assert(v[crew]<100 && v[crew]>98);
    advance(m?318:144);
    assert.equal(v[gross],gross0);assert.equal(v[pos],0);assert.equal(v[crew],0);
    if(m){assert(t.snap().staged);t.cmd('clear');advance(.6);}
    assert.equal(v[active],0);
    assert(t.snap().canQuick,t.snap().quickReason);
  }
  console.log('PASS Quick Add, Quick Unload and animated unload, closed and open ramp, 30/60 Hz,',m?'mixed':'solo');
  for (const fail of [id+'QUICK',active,fwd,aft,target,pos,crew,secure,...(m?[sec]:[])]){
    const t=prep(m);t.skip.push(fail);t.cmd('quick',m);t.tick(60);
    assert(t.snap().quickPending,fail);
    assert.equal(t.view().key,'retry',fail);
    assert(t.view().ok);
    assert.equal(t.writes.filter(([k])=>k===fail).length,3);
    assert(!t.v[secure]);if (fail===active)assert.equal(stationChanges(t).length,0);
    t.skip.pop();t.cmd('retry');t.tick(10);loaded(t,m);
    for(const k of [fwd,aft].filter(k=>k!==fail))
      assert.equal(t.writes.filter(([key])=>key===k).length,1);
  }
  {
    const t=prep(m);t.cmd('quick',m);t.v[ground]=0;t.tick(15);
    assert(!t.snap().canCancelQuick);assert.equal(stationChanges(t).length,0);
    t.v[ground]=1;t.v[gross]=500000;t.tick(10);assert.equal(stationChanges(t).length,0);
    t.v[gross]=420000;t.v[tnr+'PHASE']=8;t.tick(10);assert.equal(stationChanges(t).length,0);
    t.v[tnr+'PHASE']=0;t.v[brake]=0;t.tick(10);assert.equal(stationChanges(t).length,0);
    t.v[brake]=1;t.tick(7);loaded(t,m);
  }
  {
    const t=prep(m);t.skip.push(aft);t.cmd('quick',m);t.tick(50);
    assert(t.snap().canCancelQuick);
    t.v[aft]=12345;
    const count=t.writes.length;t.cmd('retry');t.tick(10);
    assert.equal(t.writes.length,count);
    t.cmd('cancelQuick');t.tick(10);
    assert(!t.v[active]);assert.equal(t.v[aft],12345);assert.equal(t.v[fwd],0);
    assert(!t.snap().quickPending);assert(!t.snap().canQuick);
  }
  {
    const t=prep(m);t.cmd('quick',m);t.v[mix]=+!m;t.tick(50);
    assert.equal(stationChanges(t).length,0);
    assert(t.snap().canCancelQuick);
    t.cmd('cancelQuick');t.tick(50);
    assert(!t.v[active]);assert(!t.snap().quickPending);
  }
  for (const fail of [target,secure]) {
    const t=prep(m);t.skip.push(fail);t.cmd('quick',m);t.tick(60);
    assert(t.snap().quickPending && t.snap().canCancelQuick);
    t.v[fwd]=12345;t.cmd('cancelQuick');t.tick(10);
    assert(!t.v[active] && !t.v[target] && !t.v[secure]);
    assert.equal(t.v[fwd],12345);assert.equal(t.v[aft],0);
    assert(!t.snap().quickPending);
  }
  for(const kind of [1,2]){
    const t=prep(m);t.tick(5);t.v[hawk]=kind;
    assert(t.api.active());assert(!t.view().ok);
    for(const k of ['ramp','mix','solo','load','quick','unload','stage','clear','release','retry'])t.cmd(k,m);
    t.tick(10);assert.deepEqual(t.writes,[]);
  }
}
console.log('PASS Quick Add interlocks, preset handoff, stale events, partial failures, retries and recovery.');
`;
new Function('require','__dirname','page','aircraft',parent+'\n'+tests)(require,__dirname,page,aircraft);
