'use strict';
// Test the actual RR17M1 and RR17H60 functions together in memory without sim access.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const filename = process.argv[2] || path.join(__dirname,'stage/deltasimulations-c17/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html');
const page = fs.readFileSync(filename === '-' ? 0 : filename,'utf8').replace(/\r/g,'');
const start = page.indexOf('/* RR17 M1A1 / vehicle transfer */'), end = page.indexOf('    const Cargo = () => {',start);
const standalone = filename === '-' && start === 0 && end === -1;
assert(standalone || (start > 0 && end > start));
const original = standalone ? page : page.slice(start,end);
assert(original.includes('const RR17H60 ='));
const code = original + '\n;({m:RR17M1, ch:RR17H60})';
const active='L:RR17_H60_LOAD', station='PAYLOAD STATION WEIGHT:', f=station+3, a=station+4;
const ground='SIM ON GROUND',brake='BRAKE PARKING POSITION',speed='GROUND VELOCITY',gross='TOTAL WEIGHT';
const m1='L:RR17_M1_', tnr='L:RR_C17_TUNNER_',mode='L:C17_PAYLOAD_MODE';
const hazards = [[ground,0],[speed,.1],[speed,-.15],[brake,0],[mode,1],[tnr+'PHASE',1],[tnr+'PHASE',8],
  [tnr+'REQUEST',1],[tnr+'ABORT',1],['L:C17_FARP_TANK',1],['L:C17_FARPSHOW',1],
  ['L:RR17_AD_RUNNING',1],['L:RR17_AD_VISIBLE',1],[m1+'ACTIVE',1],[m1+'TARGET',100],
  [m1+'POS',1],[m1+'SEC',1],[m1+'CREW',1],[m1+'INBOUND',1],[m1+'SECURE',1]];
for(const kind of [1,2]) {
function rig(opts={}) {
  const writes=[], skip=new Set(),v={[ground]:1,[brake]:1,[speed]:0,[gross]:420000,[active]:0,[f]:0,[a]:0,...opts};
  let autoGross=true;
  const api={GetSimVarValue:k=>Object.hasOwn(v,k)?v[k]:0, SetSimVarValue(k,u,n) {
    writes.push([k,n]);
    if(skip.has(k)) return;
    if(k===f||k===a) {
      assert.equal(u,'pounds');
      if(autoGross) v[gross]+=n-v[k];
    }
    if(k===active) assert.equal(u,'number');
    v[k]=n;
  }};
  const {m,ch}=vm.runInNewContext(code,{SimVar:api,react:{createElement(){}}});
  const tick=(n=1,dt=100)=>{for(let i=0;i<n;i++) ch.tick(dt)};
  const cmd=k=>ch.command(k,kind),s=ch.snapshot;
  return {v,writes,skip,m,ch,tick,cmd,s,auto:yes=>autoGross=yes};
}
function loaded(t) {
  assert.equal(t.v[active],kind);
  assert.deepEqual([t.v[f],t.v[a]],[12511,12511]);
  assert.equal(t.s().pending,false);
  assert(t.s().canRemove && t.s().loaded);
}
function gone(t) {
  assert.deepEqual([t.v[active],t.v[f],t.v[a]],[0,0,0]);
  assert(!t.s().active && !t.s().pending && !t.s().loaded);
}
for(const [k,w] of [...hazards,[active,3],[f,1],[a,22000],[a,12511],[gross,559979],[gross,0],
    ...[...hazards.map(x=>x[0]),active,f,a,gross].map(key=>[key,NaN])]) {
  const t=rig({[k]:w});
  assert(!t.s().canAdd,k);
  for(const op of ['add','retry','cancel','remove','release'])t.cmd(op);
  t.tick(40); assert.deepEqual(t.writes,[],k);
}
for(const hz of [30,60])for(const mix of [0,1]){
  const t=rig({[gross]:559978,[m1+'MIX']:mix});
  assert(t.s().canAdd,t.s().reason);
  t.cmd('add');t.cmd('add');t.cmd('remove');
  assert(t.s().pending);
  assert.deepEqual(t.writes,[[active,kind]]);
  t.tick(hz,1000/hz); loaded(t);
  assert.equal(t.v[gross],585000);
  t.m.command('load'); t.m.command('quick',!!mix);
  assert(!t.m.snapshot().canQuick);
  t.v[ground]=0; t.cmd('remove'); t.tick(10);
  assert(t.s().loaded && !t.s().canRemove);
  t.v[ground]=1;t.cmd('remove'); t.tick(hz,1000/hz);
  gone(t);assert.equal(t.v[gross],559978);
  assert.deepEqual(t.writes,[[active,kind],[f,12511],[a,12511],[f,0],[a,0],[active,0]]);
}
console.log('PASS MH-60M add and remove at 30/60 Hz, 585k margin, static, FARP, Tunner, airdrop, M1 and parked gates.');
for(const key of [active,f,a])for(const reverse of [true,false]){
  const t=rig();
  if(reverse){ t.cmd('add');t.tick(10);loaded(t);t.writes.length=0; }
  t.skip.add(key);t.cmd(reverse?'remove':'add');t.tick(65);
  assert(t.s().pending && t.s().canRetry,key);
  assert.equal(t.writes.filter(([k])=>k===key).length,3);
  if(!reverse && key===active) assert.deepEqual(t.writes.filter(([k])=>k!==key),[]);
  t.skip.clear();t.cmd('retry');t.tick(10);
  if(reverse) gone(t); else loaded(t);
}
for(const key of [active,f,a]) {
  const t=rig();t.skip.add(key);t.cmd('add');t.tick(51);
  assert(t.s().canCancel);
  t.skip.clear();t.cmd('cancel');t.tick(25);gone(t);
}
for (const i of [0,1,2]) {
  const t=rig();t.cmd('add');t.tick(i);t.cmd('cancel');t.tick(24);gone(t);
}
for (const [key,value] of hazards) {
  const t=rig();t.cmd('add');t.tick(1);
  const initial=t.v[key] ?? 0;t.v[key]=value;t.tick(50);
  assert(t.s().pending && !t.s().canRetry && !t.s().canCancel,key);
  assert.deepEqual(t.writes,[[active,kind],[f,12511]]);
  t.v[key]=initial;t.tick(10);loaded(t);
}
{
  const t=rig();t.auto(false);t.cmd('add');t.tick(60);
  assert(t.s().canRetry && !t.s().loaded);
  t.v[gross]+=25022;t.tick(1);loaded(t);
  t.cmd('remove');t.tick(60);assert(t.s().canRetry && t.s().active);
  t.v[gross]-=25022;t.tick(2);gone(t);
}
{
  const t=rig({[gross]:559978});
  t.cmd('add'); t.tick();t.v[gross]+=1;t.tick(60);
  assert.equal(t.v[a],0);assert(t.s().canCancel);
  t.cmd('cancel');t.tick(20);gone(t);
}
console.log('PASS bounded retries, cancellation, pause, safety rechecks and delayed total weight.');
for(const i of [0,1,2,10,11]){
  const t=rig();t.cmd('add');t.tick(Math.min(i,10));
  if(i===11)t.cmd('remove');
  t.v[i%2? a:f]=20000;
  const before=[t.v[f],t.v[a]],n=t.writes.length;
  t.cmd('retry');t.cmd('cancel');t.cmd('remove');t.tick(30);
  assert(t.s().external && t.s().canRelease && !t.s().canRemove);
  t.cmd('release');t.tick(10);
  assert.deepEqual(t.writes.slice(n),[[active,0]]);
  assert.deepEqual([t.v[f],t.v[a]],before);
  assert(!t.s().pending && !t.s().active && !t.s().canAdd);
}
{
  const t=rig();t.cmd('add');t.v[a]=12511;t.tick(5);
  assert(t.s().external);t.cmd('release');t.tick(3);
  assert.equal(t.v[a],12511);assert.equal(t.v[f],0);
}
{
  const t=rig({[active]:kind,[f]:12511,[a]:12511,[gross]:445022});
  loaded(t);t.cmd('remove');t.tick(10);gone(t);
}
{
  const t=rig(); t.m.command('quick',false);
  assert(t.m.snapshot().quickPending);
  assert(!t.s().canAdd);t.cmd('add');t.tick(20);
  assert(!t.writes.some(([k])=>k===active));
}
console.log('PASS external changes before, during and after loading, release without weight changes and restored reservations.');

{
  const t=rig();t.skip.add(active);t.cmd('add');
  assert.equal(t.v[active],0);assert(t.ch.pending() && t.m.active());
  t.m.command('quick',false);t.m.command('load');t.m.command('mix');
  assert.deepEqual(t.writes,[[active,kind]]);
  t.skip.clear();t.tick(18);loaded(t);
  t.v[f]=15000;assert(t.s().external);
  t.v[f]=12511;assert(t.s().external && !t.s().canRemove);
  t.cmd('remove');t.cmd('release');t.tick(4);
  assert.deepEqual([t.v[active],t.v[f],t.v[a]],[0,12511,12511]);
}
console.log('PASS delayed reservation interlock and persistent station ownership after external changes.');

{
  const t=rig({[active]:kind,[f]:17000,[a]:12511,[gross]:449511});
  assert(t.s().external && t.s().canRelease);
  t.skip.add(active);t.cmd('release');t.tick(60);
  assert(t.s().pending && t.s().canRetry && !t.s().external);
  t.skip.clear();t.cmd('retry');t.tick(3);
  assert.deepEqual([t.v[active],t.v[f],t.v[a]],[0,17000,12511]);
}
console.log('PASS retriable external release with station contents preserved.');

{
  const t=rig();for(const invalid of [undefined,null,true,0,3,'1',NaN])t.ch.command('add',invalid);
  assert.deepEqual(t.writes,[]);
  t.cmd('add');t.tick(4);loaded(t);assert.equal(t.s().kind,kind);
  t.ch.command('remove',3-kind);t.tick(10);loaded(t);
  t.v[active]=3-kind;assert(t.s().external && !t.s().canRemove);
  t.ch.command('release',3-kind);t.tick(4);
  assert.deepEqual([t.v[active],t.v[f],t.v[a]],[0,12511,12511]);
}
{
  const t=rig();t.cmd('add');t.v[active]=3-kind;t.tick(20);
  assert(t.s().external);assert.deepEqual(t.writes,[[active,kind]]);
}
console.log('PASS exclusive reservation, stale selection and changed variant safeguards for preset',kind);
}
