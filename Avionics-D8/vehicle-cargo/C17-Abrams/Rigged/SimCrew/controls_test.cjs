'use strict';
// Exercise the actual staged bundle. No live aircraft or simulator connection.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const template = path.join(__dirname, 'stage/deltasimulations-c17/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html');
const html = fs.readFileSync(template,'utf8').replace(/\r\n/g,'\n');
const code = html.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0];
new vm.Script(code);
const start = code.indexOf('/* RR17 M1A1 / vehicle transfer */');
const end = code.indexOf('    const Cargo = () => {',start);
assert(start > 0 && end > start && code.includes('useUpdate(RR17M1.tick);'));
const controller = code.slice(start,end);
const crew = 'L:RR17_M1_CREW', inbound = 'L:RR17_M1_INBOUND';
const id = 'L:RR17_M1_', active=id+'ACTIVE', secure=id+'SECURE', target=id+'TARGET', pos=id+'POS', ramp=id+'RAMP';
const station = 'PAYLOAD STATION WEIGHT:', fwd = station+3, aft = station+4;
const mode = 'L:C17_PAYLOAD_MODE', door = 'L:C17_CargoDoor_POS', brake = 'BRAKE PARKING POSITION';
const gross = 'TOTAL WEIGHT', ground = 'SIM ON GROUND';
const air = {[gross]:420000,[ground]:1,[brake]:1,'LIGHT BEACON:5':1,[door]:100,[ramp]:15};
function setup() {
  const v = {...air}, writes = [], skip = [];
  const SimVar = {
    GetSimVarValue: k => v[k] ?? 0,
    SetSimVarValue(k,u,n) {
      writes.push([k,n]); if (skip.includes(k)) return;
      if (k === fwd || k === aft) v[gross] += n - (v[k] || 0);
      v[k] = n;
    }
  };
  const react = { createElement:(type, props, ...children)=>({type, props, children}),
    useState:fn=>[fn()], useRef:n=>({current:n}), Fragment:'fragment' };
  const flatten = n => !n ? '' : typeof n === 'string' ? n : n.children.map(flatten).join(' ');
  const m = vm.runInNewContext(controller+'\nRR17M1', { SimVar, react, useUpdate(){} });
  return {v,writes,skip,cmd:m.command,tick:(n=1)=>{while(n--)m.tick(100)}, view:()=>m.instruction(m.snapshot()),
    text:()=>flatten(m.Panel()), moving:m.moving};
}
for (const [key, value] of [[ground,0],[brake,0],[door,0],[ramp,14.99],['LIGHT BEACON:4',1],['LIGHT BEACON:5',0],
  ['GROUND VELOCITY',.1],['GROUND VELOCITY',-1.2],[fwd,63000],[aft,23000],[fwd,1],[mode,1],
  ['L:C17_FARP_TANK',1],['L:C17_FARPSHOW',1],['L:RR17_AD_RUNNING',1],['L:RR17_AD_VISIBLE',1],
  ['L:RR_C17_TUNNER_REQUEST',1],['L:RR_C17_TUNNER_PHASE',8],[gross,459001],[gross,0]]) {
  const t = setup(); t.v[key] = value; t.cmd('load'); t.tick(6); assert.deepEqual(t.writes,[],key);
}
{
  const {v,cmd,tick,writes,text,moving} = setup();
  assert.match(text(),/80 s drive, 32 s tie-down, 30 s crew exit/);
  v[gross] = 459000; cmd('load'); tick(5); assert.equal(v[active],1); assert.equal(v[target],100);
  v[pos] = 99.999; tick(); assert.equal(v[fwd],undefined);
  v[pos] = 100; v[brake] = 0; tick(10); assert.equal(v[fwd],undefined);
  v[brake] = 1; tick(6); assert.equal(v[fwd],63000); assert.equal(v[aft],63000); assert.equal(v[secure],0); assert(moving());
  assert.match(text(),/ATTACHING CHAINS/); assert.match(text(),/56% total/);
  v[crew]=50; tick(20); assert.equal(v[secure],0); assert.match(text(),/78% total/);
  v[crew]=99.999; tick(10); assert.equal(v[secure],0); assert.match(text(),/CREW EXITING/);
  v[crew]=100; v[ramp]=10; tick(30); assert.equal(v[secure],0);
  v[ramp]=15; tick(); assert.equal(v[secure],1); assert(!moving()); assert.match(text(),/SECURED/);
  assert.equal(v[gross],585000); v[ground]=0; v[mode]=1; tick(); assert.equal(v[mode],0);
  cmd('unload'); tick(100); assert.equal(v[target],100); assert.equal(v[secure],1); assert.equal(v[gross],585000);
  v[ground]=1; cmd('unload'); tick(10); assert.equal(v[secure],0); assert.equal(v[target],0);
  assert.equal(v[gross],585000); assert(moving()); assert.match(text(),/CREW RETURNING/);
  v[crew]=45; tick(5); assert.match(text(),/REMOVING CHAINS/);
  v[crew]=.000001; tick(12); assert.equal(v[gross],585000);
  v[crew]=0; v[brake]=0; tick(10); assert.equal(v[gross],585000);
  v[brake]=1; tick(10); v[pos]=99; tick(); assert.match(text(),/UNLOADING/);
  assert.equal(v[gross],459000); assert.equal(v[active],1); v[pos]=0; tick(3); assert.equal(v[active],0);
  assert.deepEqual(writes.filter(([k])=>k.startsWith(station)),[[fwd,63000],[aft,63000],[fwd,0],[aft,0]]);
}
{
  const {v,cmd,tick,writes} = setup();
  cmd('load'); v[pos]=61; tick(10); v[gross]=500000; cmd('unload'); tick(10); v[pos]=0; tick();
  assert.equal(v[active],0); assert.equal(writes.filter(([k])=>k.startsWith(station)).length,0);
}
{
  const {v,cmd,tick,skip,writes,view} = setup();
  cmd('load'); v[pos]=100; skip.push(aft); tick(56); assert.equal(v[secure],0); assert.equal(v[fwd],63000);
  assert.equal(view().key,'retry'); assert.equal(writes.filter(([k])=>k===aft).length,3);
  skip.pop(); cmd('retry'); tick(10); assert.equal(v[secure],0);
  v[crew]=100; tick(); assert.equal(v[secure],1); assert.equal(v[aft],63000);
  assert.equal(writes.filter(([k])=>k===fwd).length,1);
}
{
  const {v,cmd,tick,writes} = setup();
  cmd('load'); v[pos]=100; tick(6); v[crew]=100; tick(); v[fwd]=15000; cmd('unload'); tick(12);
  assert.equal(v[fwd],15000); assert.equal(v[secure],1); assert.equal(v[target],100);
  assert.equal(writes.filter(([k])=>k===fwd).length,1);
}
{
  const {v,cmd,tick,writes,view,text} = setup();
  cmd('load'); v[pos]=100; tick(7);
  v[crew]=54; tick(8); cmd('unload'); tick(5);
  assert.equal(v[target],0); assert.equal(v[gross],546000);
  v[crew]=37; tick(5); assert.equal(view().key,'resume'); assert.match(text(),/63%/);
  cmd('resume'); tick(5); assert.equal(v[target],100); assert.match(text(),/37%/);
  assert.equal(writes.filter(([k])=>k.startsWith(station)).length,2);
  v[crew]=100; v[gross]=585001; tick(6); assert.equal(v[secure],0); assert.match(text(),/PAUSED/);
  cmd('unload'); tick(8); v[crew]=0; tick(); assert.equal(v[fwd],0); assert.equal(v[aft],0);
  v[pos]=45; tick(6); assert.equal(view().ok,false); cmd('resume'); assert.equal(v[target],0);
  v[gross]=420000; cmd('resume'); tick(4); assert.equal(v[target],100);
  assert.equal(v[fwd],0); assert.equal(v[aft],0);
}
{
  const {v,cmd,tick,writes,view,skip} = setup();
  cmd('load'); v[pos]=100; tick(6); v[crew]=100; tick();
  cmd('unload'); skip.push(aft); tick(10); assert.equal(v[fwd],63000);
  v[crew]=0; tick(60); assert.equal(v[fwd],0); assert.equal(v[aft],63000); assert.equal(view().key,'retry');
  skip.pop(); cmd('retry'); tick(10); assert.equal(v[aft],0);
  assert.equal(writes.filter(([k,x])=>k===fwd && !x).length,1);
}
{
  const {v,cmd,tick,writes,view,skip} = setup();
  cmd('load'); skip.push(aft); v[pos]=100; tick(60); assert.equal(view().key,'retry');
  assert.equal(v[fwd],63000); cmd('unload'); tick(8); assert.equal(v[target],0); assert.equal(v[fwd],0);
  v[pos]=0; tick(3); assert.equal(v[active],0); assert.equal(v[gross],420000);
}
{
  const {v,cmd,tick,writes,view} = setup();
  cmd('load'); v[pos]=100; tick(6); v[crew]=40; v[aft]=0; v[gross]=483000; tick(40);
  assert.equal(writes.filter(([k])=>k===aft).length,1); assert.equal(v[secure],0);
  cmd('unload'); tick(20); assert.equal(v[fwd],63000); assert.equal(view().ok,false);
  v[crew]=0; tick(2); assert.equal(v[fwd],0);
}
console.log('C17EFB parse, drive, 32 s tie-down, removal, unload, reversals, interlocks and partial station retries passed.');
{
  const {v,cmd,tick,writes,view,text} = setup();
  const t = 'L:RR_C17_TUNNER_';
  Object.assign(v,{[t+'PHASE']:10,[t+'ERROR']:1,[t+'REQUEST']:0,[t+'ABORT']:1});
  cmd('load'); tick(5); assert(!view().ok); assert.deepEqual(writes,[]);
  v[t+'ABORT']=0;
  v[door]=0; v[ramp]=0; v['LIGHT BEACON:5']=0;
  cmd('ramp'); assert.equal(v[door],100);
  v['LIGHT BEACON:5']=1;
  for (let i=0;i<15;i++) {
    v[ramp]=i; tick(10); cmd('load'); assert(!v[active]);
    assert.match(text(),new RegExp((15-i)+' s remaining'));
  }
  v[ramp]=15; assert(view().ok);
  cmd('load'); tick(6); assert.equal(v[target],100);
  for(let i=1;i<=800;i++) { v[pos]=i/8; tick(); if (i<800) assert.equal(v[fwd],undefined); }
  assert.equal(v[gross],546000);
  v[t+'REQUEST']=1; v[crew]=100; tick(8); assert.equal(v[secure],0);
  v[t+'REQUEST']=0; tick(4); assert.equal(v[secure],1);
  cmd('unload'); tick(10); assert.equal(v[target],0);
  for(let i=619;i>=0;i--) {
    v[crew]=i*100/620; tick();
    if (i) assert.equal(v[gross],546000);
  }
  assert.equal(v[gross],420000);
  for(let i=799;i>=0;i--) { v[pos]=i/8; tick(); }
  assert.equal(v[active],0);
  assert.deepEqual(writes.filter(([k])=>k.startsWith(t)),[]);
  assert.deepEqual(writes.filter(([k])=>k.startsWith(station)),[[fwd,63000],[aft,63000],[fwd,0],[aft,0]]);
  console.log('PASS stopped Tunner, pending requests, ramp timing, drive, crew release and unloading.');
}
// Clock the EFB and XML together. All simulator inputs are local test values.
// Parse only the small RPN subset used by the M1A1 update block.
let xml = fs.readFileSync(path.join(__dirname, 'stage/deltasimulations-c17/SimObjects/Airplanes/C17/model/C17INT.xml'), 'utf8');
for(let k=0;k<4;k++)xml+='\n'+fs.readFileSync(path.join(__dirname,'stage/deltasimulations-c17/SimObjects/Humans/RR17_Aircrew_'+k+'/model/Service.xml'),'utf8');
const rpn = xml.split('<Component ID="RR17_M1A1_Drive">')[1].split('<UPDATE_CODE>')[1].split('</UPDATE_CODE>')[0]
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').match(/\([^)]+\)|\S+/g);
const binary = {
  '+':(a,b)=>a+b, '-':(a,b)=>a-b, '*':(a,b)=>a*b, '/':(a,b)=>a/b, max:Math.max, min:Math.min,
  '>':(a,b)=>a>b, '<':(a,b)=>a<b, '>=':(a,b)=>a>=b, '<=':(a,b)=>a<=b, '==':(a,b)=>a===b,
  '!=':(a,b)=>a!==b, and:(a,b)=>a&&b, or:(a,b)=>a||b
};
let cursor = 0;
function parse() {
  const out = [];
  while (cursor < rpn.length) {
    const t = rpn[cursor++];
    if (t === '}') break;
    if (t === 'if{') {
      const yes = parse();
      let no = [];
      if (rpn[cursor] === 'els{') {cursor++; no=parse();}
      out.push({yes,no});
    } else if (t.startsWith('(')) {
      const raw=t.slice(1,-1).split(',')[0];
      out.push({key:raw.replace(/^>/,'').replace(/^A:/,''),put:raw.startsWith('>')});
    } else if (Number.isFinite(Number(t))) out.push(Number(t));
    else {assert(t === 'abs' || t === '!' || Object.hasOwn(binary,t),t); out.push(t);}
  }
  return out;
}
const routine = parse();
function compute(ops, v, stack) {
  for (const op of ops) {
    if (typeof op === 'number') stack.push(op);
    else if (op.yes) compute(stack.pop() ? op.yes : op.no,v,stack);
    else if (op.put) v[op.key]=stack.pop();
    else if (op.key) stack.push(v[op.key] ?? 0);
    else if (op === '!') stack.push(+!stack.pop());
    else if (op === 'abs') stack.push(Math.abs(stack.pop()));
    else {const b=stack.pop(),a=stack.pop(); stack.push(+binary[op](a,b));}
  }
}
for (const fps of [30,60]) {
  const {v,cmd,tick,writes,text}=setup();
  v['E:SIMULATION TIME']=0;
  const counts={CLINK:0,EXIT:0,MOVING:0};
  let frame=0;
  function advance() {
    const last=Object.keys(counts).map(k=>v[id+k]);
    v['E:SIMULATION TIME']=(++frame)/fps;
    const stack=[];
    compute(routine,v,stack);
    assert.deepEqual(stack,[]);
    Object.keys(counts).forEach((k,i)=>{if(!last[i] && v[id+k]) counts[k]++;});
    if (frame%(fps/10) === 0) tick();
  }
  function wait(done, seconds) {
    const start=frame;
    while (!done() && frame-start < fps*(seconds+.7)) advance();
    assert(done(),text());
    assert(Math.abs((frame-start)/fps - seconds) < .6);
  }
  v[ramp]=0; v[door]=0; cmd('ramp');
  wait(()=>v[ramp]===15,15);
  cmd('load');
  wait(()=>v[pos]===100,80);
  wait(()=>v[secure]===1,62);
  assert.equal(v[crew],100); assert.match(text(),/SECURED/);
  cmd('unload');
  advance();
  assert.equal(v[inbound],1);assert(v[crew]<100 && v[crew]>99);
  wait(()=>v[crew]===0,62);
  assert.equal(v[inbound],0);
  wait(()=>!v[active],80);
  assert.equal(v[pos],0);
  assert.deepEqual(counts,{CLINK:12,EXIT:2,MOVING:2});
  assert.deepEqual(writes.filter(([k])=>k.startsWith(station)),[[fwd,63000],[aft,63000],[fwd,0],[aft,0]]);
  console.log('PASS coupled XML and EFB at '+fps+' Hz, both directions, payload and audio.');
}

// Coupled mixed load tests, including the model visibility and animation code.
const sec=id+'SEC',mix=id+'MIX',truck=id+'TRUCK_RUN';
const expressions = {};
for (const name of ['TruckLocks','TruckLocksFront','HMV1_Drive','HMV2_Drive','BayAlignment','M1A1_Tank','M1A1_RightSide','M1A1_Boards','M1A1_Rigging','M1A1_Workers3','M1A1_TrackA','M1A1_TrackB','M1A1_Motion0','M1A1_Motion1','M1A1_Motion2','M1A1_Motion3']) {
  const body=xml.split('<Component ID="RR17_'+name+'"')[1].split('</Component>')[0];
  for (const [_,type,code] of body.matchAll(/<(VISIBILITY_CODE|ANIM_CODE)>([\s\S]*?)<\/\1>/g)){
    const tokens=code.replace(/&lt;/g,'<').replace(/&gt;/g,'>').match(/\([^)]+\)|\S+/g);
    rpn.splice(0,rpn.length,...tokens);cursor=0;
    const ops=parse();assert.equal(cursor,rpn.length);
    expressions[name+(type==='VISIBILITY_CODE'?'V':'A')]=v=>{
      const st=[];compute(ops,v,st);assert.equal(st.length,1,name);assert(Number.isFinite(st[0]));
      return st[0];
    };
  }
}
const e=expressions;
function checkActorFrame(v,key) {
  for(let j=0;j<4;j++){
    const got=e['M1A1_Motion'+j+'A'](v)*2353/100;
    assert(Math.abs(got-key)<1e-7,'worker '+j+' selected '+got+' expected '+key);
  }
}
{
  const v={[active]:1,[ground]:1,[sec]:0,[mix]:0,[pos]:0};
  for(let i=0;i<=400;i++){
    v[pos]=i/4;
    assert.equal(e.M1A1_TankA(v),(100+i/2)/3);
    assert.equal(e.M1A1_RightSideA(v),e.M1A1_TankA(v));
    assert.equal(e.M1A1_TrackAA(v),e.M1A1_TankA(v));assert.equal(e.M1A1_TrackBA(v),e.M1A1_TankA(v));
    v[crew]=i*100/775;
    assert(Math.abs(e.M1A1_RiggingA(v)-i/4)<1e-8);
    checkActorFrame(v,i);
    assert.equal(e.HMV1_DriveV(v)+e.HMV2_DriveV(v)+e.BayAlignmentA(v),0);
  }
  for(let key=401;key<=775;key++) {
    v[crew]=key*100/775;
    assert.equal(e.M1A1_RiggingA(v),100);
    checkActorFrame(v,1600-key);
  }
  v[mix]=1;v[pos]=0;v[crew]=0;
  let prev=0;
  for(let i=0;i<=254*30;i++){
    const time=v[sec]=i/30;
    assert.equal(e.HMV1_DriveA(v),Math.min(64,time)*100/64);
    assert.equal(e.HMV2_DriveA(v),Math.min(68,Math.max(0,time-67))*100/68);
    const tank=e.M1A1_TankA(v);
    assert(tank>=prev && tank-prev<.032);prev=tank;
    assert.equal(e.M1A1_RightSideA(v),tank);
    assert.equal(e.M1A1_TrackAA(v),tank);assert.equal(e.M1A1_TrackBA(v),tank);
    assert.equal(e.M1A1_BoardsV(v),+(time>=138));
    assert.equal(e.TruckLocksV(v),+(time>=136));
    assert.equal(e.TruckLocksFrontA(v),e.TruckLocksA(v));
    assert.equal(e.TruckLocksA(v),Math.min(32,Math.max(0,time-136))*100/32);
    assert.equal(e.M1A1_Workers3V(v),+(time>136 && time<168));
    if(time>=136 && time<=168)checkActorFrame(v,1953+(time-136)*12.5);
    assert.equal(e.BayAlignmentA(v),100);
  }
  assert(Math.abs((prev*3-100)/2-88.778337532234)<.000001);
  for(let key=0;key<=775;key++) {
    v[crew]=key*100/775;
    assert(Math.abs(e.M1A1_RiggingA(v)-Math.min(100,key/4))<1e-8);
    checkActorFrame(v,key);
  }
  for(const mode of [0,1]){
    v[mix]=mode;v[inbound]=1;
    for(let key=775;key>=0;key--){
      v[crew]=key*100/775;
      assert(Math.abs(e.M1A1_RiggingA(v)-Math.min(100,key/4))<1e-8);
      checkActorFrame(v,key<=400?key:(mode?1201:1577)+key-400);
    }
  }
  console.log('PASS aircraft and character bindings, native service flag and tank track phase, solo and mixed worker and hook endpoints.');
}
function mixedRig(fps=30) {
  const rig=setup(),{v,tick,cmd}=rig;
  let frame=0;
  v[gross]=445000; v[door]=0;v[ramp]=0; v['LIGHT BEACON:5']=0;
  let diesel=0,engine=0;
  const clinks=[];
  function run(s) {
    for(let i=0;i<Math.round(s*fps);i++){
      const was=v[truck], turbine=v[id+'MOVING'], chain=v[id+'CLINK'];
      v['E:SIMULATION TIME']=(++frame)/fps;
      const st=[]; compute(routine,v,st); assert.deepEqual(st,[]);
      if(frame%(fps/10)===0)tick();
      if(!chain && v[id+'CLINK']) {
        if(v[sec]>=136 && v[sec]<=168) truckClinks.push(v[sec]);
        else clinks.push(e.M1A1_RiggingA(v));
      }
      if(!was && v[truck]) diesel++;
      if(!turbine && v[id+'MOVING']) engine++;
      assert(!v[truck] || !v[id+'MOVING']);
    }
  }
  const truckClinks=[];
  function start(){
    cmd('mix');run(.4);cmd('stage');run(1);cmd('load');run(1);
    assert.equal(v[active],1);assert.equal(v[target],0);assert.equal(v[gross],445000);
    assert.equal(v[id+"NATIVE"],1);assert.equal(e.HMV1_DriveV(v),1);assert.equal(e.M1A1_TankV(v),1);
    assert.equal(e.M1A1_RiggingV(v),0);
    assert.equal(e.M1A1_BoardsV(v),0);
    cmd('ramp');run(.5);v['LIGHT BEACON:5']=1;
    run(14);cmd('load');assert.equal(v[target],0);
    run(2);assert.equal(v[ramp],15);assert.equal(v[sec]||0,0);cmd('load');run(1);
    assert.equal(v[target],100);assert.equal(v[truck],1);assert.equal(v[gross],445000);
  }
  return {...rig,run,start,truckClinks,clinks,counts:()=>[diesel,engine]};
}
for(const fps of [30,60]) {
  const {v,cmd,run,start,writes,text,truckClinks,clinks,counts}=mixedRig(fps);
  start();
  run(62);assert.equal(v[gross],445000);run(2);assert.equal(v[gross],452000);assert.equal(v[truck],0);
  run(3);assert.equal(v[truck],1);assert.equal(v[pos],0);
  run(68);assert.equal(v[gross],459000);assert.equal(v[truck],0);
  run(5);assert(v[pos]>0);assert.equal(v[id+'MOVING'],1);
  run(112);assert.equal(v[gross],459000);run(2);assert.equal(v[sec],254);assert.equal(v[gross],585000);
  assert.equal(v[pos],100);assert(v[crew]>0 && v[crew]<5);assert.equal(e.M1A1_Workers3V(v),1);
  run(30);assert.equal(v[secure],0);assert.match(text(),/Crew securing/);run(2);
  assert.equal(v[secure],0);assert.match(text(),/Crew exiting/);assert.equal(e.M1A1_RiggingA(v),100);
  assert.equal(clinks.length,6);assert.equal(e.M1A1_Workers3V(v),1);
  run(28);assert.equal(v[secure],0);assert.equal(v[gross],585000);assert.equal(e.M1A1_Workers3V(v),1);
  run(2);assert.equal(clinks.length,6);
  assert.equal(v[secure],1);assert.match(text(),/SECURED/);assert.equal(e.M1A1_Workers3V(v),0);
  v[ground]=0;cmd('unload');run(2);assert.equal(v[secure],1);assert.equal(e.TruckLocksV(v),1);assert.equal(v[gross],585000);
  assert.equal(e.HMV2_DriveV(v),1);assert.equal(e.M1A1_RiggingV(v),1);
  v[ground]=1;cmd('unload');run(29);assert.match(text(),/Crew returning/);
  assert.equal(v[inbound],1);checkActorFrame(v,1201+v[crew]*7.75-400);
  assert.equal(e.M1A1_RiggingA(v),100);assert.equal(clinks.length,6);assert.equal(v[gross],585000);
  run(2);assert.match(text(),/Crew releasing/);assert(e.M1A1_RiggingA(v)<100);
  assert.equal(v[inbound],0);checkActorFrame(v,v[crew]*7.75);
  run(30);assert.equal(v[gross],585000);assert(v[crew]>0);run(2);
  assert.equal(clinks.length,12);
  [32,38,62,68,81,87,87,81,68,62,38,32].forEach((p,j)=>assert(Math.abs(clinks[j]-p)<.11));
  assert.equal(v[gross],459000);run(119);assert.equal(v[gross],452000);run(71);
  assert.equal(v[gross],445000);run(64);assert.equal(v[active],1);assert.match(text(),/STAGED/);
  assert.equal(v[sec],0);assert.equal(v[crew],0);assert.equal(v[pos],0);assert.deepEqual(counts(),[4,2]);assert.equal(truckClinks.length,16);
  cmd('clear');run(.5);assert.equal(v[active],0);
  assert.deepEqual(writes.filter(([k])=>k.startsWith(station)),[[fwd,7000],[fwd,14000],[fwd,77000],[aft,63000],[fwd,14000],[aft,0],[fwd,7000],[fwd,0]]);
  console.log('PASS staged ramp, 316s loading and unloading, crew, diesel, turbine, secured flight and clearing at '+fps+' Hz.');
}
{
  const {v,cmd,run,start,skip,view}=mixedRig();
  start();run(22);
  for(const [k,x] of [[brake,0],['GROUND VELOCITY',.1],[ground,0],['L:C17_FARP_TANK',1],['L:RR17_AD_VISIBLE',1],['L:RR_C17_TUNNER_REQUEST',1],['L:RR_C17_TUNNER_PHASE',6],[gross,445010]]){
    const t=v[sec], old=v[k]; v[k]=x;run(.5);assert.equal(v[sec],t,k);assert.equal(v[truck],0);v[k]=old;
  }
  v[door]=50;run(1);v[door]=100;run(14);assert.equal(v[truck],0);
  skip.push(fwd);run(51);assert.equal(v[sec],64);assert.equal(view().key,'retry');
  skip.pop();cmd('retry');run(15);assert(v[sec]>77);assert.equal(v[fwd],7000);
  cmd('unload');run(10);assert(v[sec]<70);cmd('resume');run(72);
  assert.equal(v[fwd],14000);skip.push(aft);run(121);
  assert.equal(v[sec],254);assert.equal(v[crew]||0,0);assert.equal(v[fwd],77000);assert.equal(view().key,'retry');
  skip.pop();cmd('retry');run(12);assert(v[crew]>18 && v[crew]<20);cmd('unload');run(14);
  assert.equal(v[gross],459000);assert(v[sec]<254);
  const t=v[sec];v[fwd]=17000;run(1);assert.equal(v[sec],t);assert.equal(view().key,'release');
  cmd('release');run(1);assert.equal(v[fwd],17000);assert.equal(v[aft],0);assert.equal(v[active],0);
  console.log('PASS pause on unsafe states, readback failure and retries, mid-motion and tie-down reversal, external weights preserved.');
}

{
  const {v,cmd,run,start,text,clinks}=mixedRig();
  start();run(302);assert.match(text(),/Crew exiting/);assert.equal(clinks.length,6);
  const t=v[crew];v[brake]=0;run(16);assert.equal(v[crew],t);assert.equal(v[secure],0);
  assert.equal(v[gross],585000);assert.match(text(),/PAUSED/);v[brake]=1;
  cmd('unload');run(5);assert.match(text(),/Crew returning/);assert(v[crew]<t);
  assert.equal(e.M1A1_RiggingA(v),100);
  cmd('resume');run(5);assert.match(text(),/Crew exiting/);assert.equal(v[secure],0);
  assert.equal(clinks.length,6);assert.equal(v[gross],585000);
  run(15);assert.equal(v[secure],1);assert.equal(clinks.length,6);
  console.log('PASS brake pause and mid-walk reversal without disturbing chains or payload.');
}

// Both directions of an exceptional reversal must stay on the same poses.
// Exercise real EFB commands and aircraft RPN at a fixed time and after a
// frame. Only a hidden start or the shared 32 s pose allows a lane change.
for(const mode of [0,1])for(const returning of [0,1]){
  const {v,cmd,run,clinks}=mixedRig(60);
  Object.assign(v,{[active]:1,[target]:100,[secure]:returning,[crew]:returning?100:75,
    [pos]:100,[sec]:mode?254:0,[mix]:mode,[ramp]:15,[door]:100,'LIGHT BEACON:5':1,
    [fwd]:mode?77000:63000,[aft]:63000,[gross]:mode?585000:571000});
  if(returning)cmd('unload');
  run(4);
  const initial=v[crew], original=e.M1A1_Motion0A(v);
  function sameWalk(){
    const k=v[crew]*7.75;
    assert(k>400 && k<775);
    assert.equal(v[inbound]||0,returning);
    checkActorFrame(v,returning?(mode?1201:1577)+k-400:mode?k:1600-k);
    assert.equal(e.M1A1_RiggingA(v),100);assert.equal(v[secure],0);
  }
  sameWalk();
  cmd(returning?'resume':'unload');sameWalk();
  run(1/60);sameWalk();
  assert(Math.abs(e.M1A1_Motion0A(v)-original)*19.52<.21);
  run(59/60);sameWalk();
  assert(returning?v[crew]>initial:v[crew]<initial);
  cmd(returning?'unload':'resume');sameWalk();
  run(1);sameWalk();
  assert(Math.abs(e.M1A1_Motion0A(v)-original)<1e-8);
  assert.equal(clinks.length,0);assert.equal(v[gross],mode?585000:571000);
  v[active]=0;run(1/60);assert.equal(v[inbound]||0,0);
}
console.log('PASS solo and mixed unload latch, outbound and inbound mid-walk reversals, inactive reset.');

{
  const {v,run,cmd,start,truckClinks}=mixedRig();
  start();run(149);
  const pos=v[sec],frame=e.TruckLocksA(v),stamp=truckClinks.length;
  assert(pos>145 && pos<152);
  assert.equal(stamp,4);
  v[brake]=0;run(3);
  assert.equal(v[sec],pos); assert.equal(e.TruckLocksA(v),frame);
  assert.equal(truckClinks.length,stamp);
  v[brake]=1;cmd('unload');run(7);assert(v[sec]<pos);
  assert.equal(truckClinks.length,8);
  assert.equal(e.TruckLocksV(v),1);
  cmd('resume');run(27);
  assert.equal(e.TruckLocksA(v),100);assert.equal(truckClinks.length,16);
  assert.equal(e.M1A1_Workers3V(v),0);
  assert.equal(e.TruckLocksV({...v,[mix]:0}),0);
  assert.equal(e.TruckLocksV({...v,[active]:0}),0);
  console.log('PASS Oshkosh latch cues, pause, reversal, resumption and visibility.');
}
