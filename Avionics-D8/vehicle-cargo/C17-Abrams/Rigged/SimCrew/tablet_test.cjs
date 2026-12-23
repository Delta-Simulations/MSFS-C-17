"use strict";
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), path = require('node:path');
const origin = __dirname;
const actual = fs.readFileSync(path.join(__dirname,'tablet.js'),'utf8');
const test=fs.readFileSync(path.join(origin,'controls_test.cjs'),'utf8');
const mock=Object.create(fs);
mock.readFileSync = (file,encoding)=>{
  const source=fs.readFileSync(file,encoding);
  if (!file.endsWith('template.html')) return source;
  const begin=source.indexOf('/* RR17 M1A1 / vehicle transfer */');
  const end=source.indexOf('    const Cargo = () => {',begin);
  return source.slice(0,begin)+actual+source.slice(end);
};
// Run all original controller tests against a transient replacement bundle with
// the staged XML, then run mixed hit tests on the same EFB source.
const definitions=test.slice(0,test.indexOf('for (const [key, value]'));
const compile = source => new Function('require','__dirname',source)(
  key=>key==='node:fs'?mock:require(key),origin);
compile(test.split('// Coupled mixed load tests')[0]);
const newSetup=compile(definitions.replace('return {v,writes,skip,cmd:', 'return {m,v,writes,skip,cmd:')+'\nreturn setup;');
const id='L:RR17_M1_', mix=id+'MIX',active=id+'ACTIVE',target=id+'TARGET',sec=id+'SEC',pos=id+'POS',crew=id+'CREW',secure=id+'SECURE';
const fwd='PAYLOAD STATION WEIGHT:3',aft='PAYLOAD STATION WEIGHT:4',gross='TOTAL WEIGHT',brake='BRAKE PARKING POSITION',ground='SIM ON GROUND';
const ramp=id+'RAMP',door='L:C17_CargoDoor_POS',mode='L:C17_PAYLOAD_MODE';
function setup(){
  const t=newSetup();
  t.cmd('mix');t.tick(4);assert.equal(t.v[mix],1);
  return t;
}
function first() {
  const t=setup();
  t.cmd('stage');t.tick(4);
  assert.equal(t.v[active],1);assert.equal(t.v[target],0);
  t.cmd('load');t.tick(4);
  assert.equal(t.v[target],100);return t;
}
function park(t,n=3) {
  const {v,tick}=t;
  v[sec]=64;tick();
  if(n>=2){v[sec]=135;tick();}
  if(n>=3){v[sec]=254;v[pos]=100;tick();}
}
for(const [key,value] of [[ground,0],[brake,0],[gross,445001],[gross,NaN],['GROUND VELOCITY',.1],[fwd,7000],[aft,63000],[fwd,15000],[mode,1],
  ['L:C17_FARP_TANK',1],['L:C17_FARPSHOW',1],['L:RR17_AD_RUNNING',1],['L:RR17_AD_VISIBLE',1],
  ['L:RR_C17_TUNNER_REQUEST',1],['L:RR_C17_TUNNER_PHASE',8],['L:RR_C17_TUNNER_ABORT',1]]) {
  const {v,cmd,tick,writes}=setup();v[key]=value;cmd('stage');tick(6);cmd('load');tick(5);
  assert.deepEqual(writes,[[mix,1]],key);
}
{
  const {v,cmd,tick,text,m,view,moving,writes}=setup();
  v[gross]=445000;v[door]=0;v[ramp]=0;
  cmd('load');tick(5);assert(!v[active]);assert.equal(view().key,'stage');
  assert.match(text(),/140,000 LB/);assert.match(text(),/36 m/);assert.match(text(),/5m 16s/);assert.match(text(),/Stage/);
  cmd('stage');tick(45);assert(v[active]);assert.equal(v[target],0);assert(moving());assert.match(text(),/STAGED/);assert.match(text(),/Clear stage/);
  cmd('solo');cmd('load');tick(3);assert(v[mix]);assert.equal(v[target],0);
  cmd('ramp');assert.equal(v[door],100);
  for(let i=0;i<15;i++) {v[ramp]=i;cmd('load');tick();assert.equal(v[target],0);}
  v[ramp]=15;tick(4);assert.match(text(),/No marshaller detected/);
  v[id+'MARSHAL_ID']=173;tick(4);assert.match(text(),/Marshaller on stand/);
  v[id+'MARSHAL_ID']=0;tick(4);assert.match(text(),/No marshaller detected/);
  cmd('load'); tick(6);assert.equal(v[target],100);assert.match(text(),/LOADING/);
  v[sec]=63.999;tick(6);assert(!v[fwd]);v[sec]=64;v[brake]=0;tick(8);assert(!v[fwd]);assert.match(text(),/PAUSED/);
  v[brake]=1;tick(4);assert.equal(v[fwd],7000);
  v[sec]=68;tick(6);assert.match(text(),/Oshkosh 2/);
  v[sec]=135;tick(4);assert.equal(v[fwd],14000);
  for(const second of [136,151,167.999]) {
    v[sec]=second;tick(4);assert.match(text(),/Crew securing chains on both Oshkosh trucks/);
    assert.equal((text().match(/Securing/g)||[]).length,2);
  }
  v[sec]=168;tick(4);assert.equal((text().match(/Secured/g)||[]).length,2);
  v[sec]=172;tick(4);assert.match(text(),/Abrams turning/);
  v[sec]=215;v[pos]=51;tick(4);assert.equal(v[fwd],14000);
  v[sec]=254;v[pos]=100;tick(4);assert.equal(v[fwd],77000);assert.equal(v[aft],63000);assert.equal(v[gross],585000);
  v[crew]=50;tick(4);assert(!v[secure]);assert.match(text(),/Crew securing/);
  v[crew]=100*32/62;tick(4);assert(!v[secure]);assert.match(text(),/Crew exiting/);assert.match(text(),/90%/);
  v[crew]=99.99;tick(8);assert(!v[secure]);assert(moving());assert.match(text(),/Crew exiting/);assert.match(text(),/99%/);
  v[crew]=100;tick(5);assert(v[secure]);assert(!moving());assert.match(text(),/SECURED/);
  v[ground]=0;cmd('unload');tick(4);assert(v[secure]);assert.equal(v[target],100);
  v[ground]=1;cmd('unload');tick(4);assert(!v[secure]);assert.equal(v[target],0);assert.equal(v[gross],585000);
  assert.match(text(),/Crew returning/);assert(moving());
  v[crew]=65;tick(5);assert.equal(v[fwd],77000);assert.match(text(),/Crew returning/);
  v[crew]=50;tick(5);assert.equal(v[aft],63000);assert.match(text(),/Crew releasing/);
  v[crew]=.0001;tick(3);assert.equal(v[fwd],77000);v[crew]=0;tick(4);assert.equal(v[fwd],14000);assert.equal(v[aft],0);
  v[sec]=172;v[pos]=100*34/116;tick(4);assert.equal((text().match(/Secured/g)||[]).length,2);
  for(const second of [168,152,136.001]) {
    v[sec]=second;v[pos]=Math.max(0,second-138)*100/116;tick(4);
    assert.match(text(),/Crew releasing chains on both Oshkosh trucks/);
    assert.equal((text().match(/Releasing/g)||[]).length,2);
    assert.equal(v[fwd],14000);
  }
  v[sec]=136;tick(4);assert.equal((text().match(/Aboard/g)||[]).length,2);
  v[sec]=135;v[pos]=0;tick(4);assert.equal(v[fwd],7000);
  v[sec]=64;tick(4);assert.equal(v[fwd],0);
  v[sec]=0;tick(5);assert(v[active]);assert.match(text(),/STAGED/);assert.equal(v[gross],445000);
  assert.deepEqual(writes.filter(([key])=>key===fwd||key===aft),[[fwd,7000],[fwd,14000],[fwd,77000],[aft,63000],[fwd,14000],[aft,0],[fwd,7000],[fwd,0]]);
  cmd('clear');tick(5);assert(!v[active]);assert.equal(view().key,'stage');cmd('solo');tick(5);assert(!v[mix]);assert.match(text(),/Load M1A1/);
}
{
  const t=first(),{v,tick,cmd,writes,text}=t;
  park(t,1);v[sec]=77;v[gross]=480000;tick(3);assert.match(text(),/Reduce aircraft weight/);
  cmd('unload');tick(6);assert.equal(v[target],0);
  cmd('resume');tick(3);assert.equal(v[target],0);v[gross]=435000;cmd('resume');tick(4);assert.equal(v[target],100);
  v[sec]=88;v[fwd]=40500;tick(8);
  assert.match(text(),/Keep external weights/);cmd('release');tick(5);assert(!v[active]);assert.equal(v[fwd],40500);
  assert.equal(writes.filter(([k])=>k===fwd).length,1);
}
for (const missing of [fwd,aft]) {
  const t=first(),{v,tick,cmd,view,skip,writes}=t;
  park(t,2);skip.push(missing);
  v[sec]=254;v[pos]=100;tick(60);assert.equal(view().key,'retry');
  assert.equal(writes.filter(([k,w])=>k===missing && w>=63000).length,3);
  skip.pop();cmd('retry');tick(8);assert.equal(v[fwd],77000);assert.equal(v[aft],63000);assert.equal(v[gross],560000);
  v[crew]=56;cmd('unload');tick(6);assert.equal(v[target],0);
  v[crew]=30;cmd('resume');tick(6);assert.equal(v[target],100);assert.equal(v[gross],560000);
  v[crew]=100;tick(4);assert(v[secure]);
  cmd('unload');tick(5);skip.push(missing);v[crew]=0;tick(60);assert.equal(view().key,'retry');
  skip.pop();cmd('retry');tick(6);assert.equal(v[fwd],14000);assert.equal(v[aft],0);assert.equal(v[gross],434000);
}
for(const stop of [64,135,254]) {
  const t=first(),{v,skip,cmd,tick,view}=t;
  if(stop>64)park(t,stop===254?2:1);
  skip.push(fwd);v[sec]=stop;if(stop===254)v[pos]=100;
  tick(60);assert.equal(view().key,'retry');
  cmd('unload');tick(6);assert.equal(v[target],0);assert.equal(v[aft]||0,0);
}
{
  const t=first(),{v,tick,cmd,view,writes}=t;
  park(t,3);v[crew]=100;tick(4);assert(v[secure]);
  v[aft]=0;v[gross]-=63000;tick(4);
  const count=writes.length;
  assert.equal(view().key,'release');cmd('unload');tick(4);assert.equal(writes.length,count);
  cmd('release');tick(4);assert.equal(v[active],0);assert.equal(v[fwd],77000);
  assert.equal(v[aft],0);assert(!writes.slice(count).some(([k])=>k===aft||k===fwd));
}
console.log('PASS mixed stage/load/unload, 140,000 lb progression, interlocks, resumed/reversed transfers, station failures and non-owned weights.');
