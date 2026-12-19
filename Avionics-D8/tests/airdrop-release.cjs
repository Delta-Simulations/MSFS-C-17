'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const run = require('./gauge-rpn.cjs');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../overlay'), 'SimObjects/Airplanes/C17');
const model = fs.readFileSync(path.join(root, 'model/C17INT.xml'), 'utf8');
const gauge = fs.readFileSync(path.join(root, 'Panel/SYS/C17-SYS-AIRDROP.xml'), 'utf8');
const w3 = 'A:PAYLOAD STATION WEIGHT:3', w4 = 'A:PAYLOAD STATION WEIGHT:4';
const armed = 'L:C17_AD_ADS_ARMED', amber = 'L:C17_AD_AmberLT', green = 'L:C17_AD_GreenLT';
const running = 'L:RR17_AD_RUNNING', frame = 'L:RR17_AD_FRAME', visible = 'L:RR17_AD_VISIBLE';
const ground = 'A:SIM ON GROUND', mode = 'L:C17_AD_MODE', cargo = 'L:C17_PAYLOAD_MODE';
const power = 'A:CIRCUIT ON:65', ramp = 'L:C17_CargoDoor_POS';
const active = 'L:C17_AD_ACTIVE', direct = 'L:C17_AD_DirTo';
const drogue = 'A:LIGHT RECOGNITION:5', eject = 'A:LIGHT RECOGNITION:6';
const weightWrites = [[w3,2000],[w4,2000]];
// The last pair clears at key 38. The rest of the clip returns to 24 keys/s.
const rollHz = 8, lastExitAt = 38/rollHz;
const debitAt = lastExitAt + (48-38)/24;
const endAt = lastExitAt + (530-38)/24;

function button(name, v) {
  const block = model.split('<NODE_ID>' + name + '</NODE_ID>')[1]?.split('</UseTemplate>')[0];
  const code = block?.match(/<LEFT_SINGLE_CODE>([\s\S]*?)<\/LEFT_SINGLE_CODE>/)?.[1];
  assert(code, name);
  run('<Value>' + code + '</Value>', v);
}
const vis = ['Airdrop_Pivot', 'Main_Anim', 'Main_Anim.006'].map(node => {
  const block = model.split('Node="' + node + '"')[1]?.split('</Component>')[0];
  const code = block?.match(/<VISIBILITY_CODE>([\s\S]*?)<\/VISIBILITY_CODE>/)?.[1];
  assert(code, node);
  return '<Value>' + code + ' (&gt;L:test, bool)</Value>';
}).join('');
function rendered(v) {
  const result = [];
  run(vis, v, (_, val) => result.push(val));
  return result;
}
function scenario(opts = {}) {
  const v = {[w3]:12000,[w4]:12000,[ground]:0,[mode]:1,[cargo]:1,[power]:1,[ramp]:50,[armed]:1,...opts};
  const writes = [];
  function tick(t) {
    v['E:SIMULATION TIME'] = 12893 + t;
    v['E:ZULU TIME'] = (86399 + t) % 86400;
    run(gauge, v, (k,n) => {
      assert(Number.isFinite(n), k);
      if (k.startsWith('A:PAYLOAD STATION')) writes.push([k,n]);
    });
    assert(v[frame] >= 0 && v[frame] <= 530);
  }
  tick(-1);
  return {v,writes,tick};
}
for (const fps of [5,18,30,60,144]) {
  for (const suffix of ['', '_CargoHold']) {
    const {v,writes,tick} = scenario({[armed]:0});
    assert.deepEqual(rendered(v),[1,1,0]);
    button('BUTTON_RED_LT' + suffix, v);
    button('Button_Ready_Drogue' + suffix, v);
    tick(-0.5);
    assert.equal(v[amber],1);
    assert.equal(v[drogue],1);
    assert(!v[running] && !writes.length);
    button('Button_Jump_Rel' + suffix, v);
    tick(0);
    assert(v[green] && v[eject] && !v[amber]);
    let last = 0;
    // Rounding the absolute simulation time can put the end tick just below 530.
    for (let n=1; n<=Math.ceil(fps*endAt)+1; n++) {
      const t = n/fps;
      if (n===fps*6) button('Button_Jump_Rel' + suffix, v);
      tick(t);
      assert(v[running] && v[visible] && v[frame]>=last);
      const expected = t<lastExitAt ? t*rollHz : Math.min(530,38+(t-lastExitAt)*24);
      assert(Math.abs(v[frame]-expected)<1e-7, `Frame ${v[frame]} at ${t}s, expected ${expected}`);
      last = v[frame];
      // Exactly 31/6 s can round down when added to the simulation epoch.
      const elapsed = v['E:SIMULATION TIME'] - 12893;
      assert.equal(writes.length,elapsed<debitAt?0:2);
      assert.equal(v[green],+(t<18));
      if (n%fps===0) assert.deepEqual(rendered(v),[1,1,1]);
      if (n===fps*4) assert.equal(v[frame],32);
      if (n===fps*6) assert.equal(v[frame],68);
      assert.equal(v[drogue],+(t<5));
      assert.equal(v['L:C17_AD_DROGUE_VIS'],+(t>=5));
      assert.equal(v[eject],+(t<8));
      if (last===530) break;
    }
    assert.equal(last,530);
    tick(endAt+1);
    assert(!v[running] && !v[green]);
    assert.deepEqual(rendered(v),[0,0,0]);
    tick(40);
    assert.equal(v[frame],0);
    assert.deepEqual(writes,weightWrites);
    assert.deepEqual([v[w3],v[w4]],[2000,2000]);
    button('Button_Jump_Rel' + suffix,v);
    tick(41);
    assert(!v[running] && !v[green]);
    v[ground]=1;
    v[w3]=v[w4]=12000;
    tick(42);
    v[ground]=0;
    tick(43);
    assert(!v[running] && v[visible]);
    button('Button_Jump_Rel' + suffix,v);
    tick(44);
    tick(44+debitAt-0.01);
    assert.deepEqual(writes,weightWrites);
    tick(44+debitAt+0.01);
    assert.deepEqual(writes,weightWrites.concat(weightWrites));
  }
}
{
  const {v,writes,tick}=scenario();
  button('Button_Jump_Rel',v);
  tick(0);
  for (let pair=0; pair<11; pair++) {
    tick(1+pair*0.375);
    assert(Math.abs(v[frame]-(8+pair*3))<1e-7, 'Exit frame for pair '+(pair+1));
  }
  tick(debitAt-0.001);
  assert(!writes.length && v[frame]<48);
  tick(debitAt+0.001);
  tick(debitAt+0.001);
  assert.deepEqual(writes,weightWrites);
}
for (const opts of [{[ground]:1},{[power]:0},{[armed]:0},{[ramp]:0},{[ramp]:100},
                    {[cargo]:0},{[w3]:9999},{[w4]:0}]) {
  const {v,writes,tick} = scenario(opts);
  v[green]=1;
  tick(0);
  assert(!v[green] && !v[running]);
  Object.assign(v,{[ground]:0,[power]:1,[armed]:1,[ramp]:50,[cargo]:1,[w3]:12000,[w4]:12000});
  tick(0.1);
  tick(5.2);
  assert(!v[running] && !writes.length);
}
{
  const {v,writes,tick}=scenario({[w3]:10000,[w4]:10000,[green]:1});
  tick(0.97);
  tick(1.13);
  tick(1.13);
  // This scenario receives its green light during setup at t = -1.
  tick(-1+debitAt-0.01);
  assert.equal(writes.length,0);
  tick(-1+debitAt+0.01);
  assert.deepEqual(writes,[[w3,0],[w4,0]]);
  v[power]=0;
  v[armed]=0;
  v[ramp]=0;
  tick(8.26);
  assert.deepEqual(rendered(v),[1,1,1]);
  tick(endAt);
  tick(endAt+1);
  assert(!v[visible] && !v[running] && writes.length===2);
}
for (const cancelAt of [0.7,3,4,debitAt-0.01]) {
  const {v,writes,tick}=scenario();
  button('Button_Jump_Rel',v);
  tick(0);
  tick(cancelAt-0.1);
  assert(v[running] && v[green] && !writes.length);
  button('Button_Jump_Rel_CargoHold',v);
  tick(cancelAt);
  assert(!v[running] && !v[green] && v[visible] && v[frame]===0);
  tick(debitAt+1);
  assert(!writes.length);
}
for (const change of [{[power]:0},{[ground]:1},{[w3]:900},{[armed]:0},{[ramp]:0},{}]) {
  const {v,writes,tick}=scenario();
  v[green]=1;
  tick(0);
  assert(v[running]);
  Object.assign(v,change);
  tick(Object.keys(change).length?1.5:-5);
  tick(debitAt+1);
  assert(!v[running] && !writes.length && !v[green]);
}
{
  const {v,writes,tick}=scenario({[mode]:0,[active]:1,[direct]:1});
  assert(!v[running]);
  Object.assign(v,{'L:C17_AD_DROP_WP':3,'A:GPS IS ACTIVE WAY POINT':1,
    'A:GPS FLIGHT PLAN WP INDEX':2,'A:GPS FLIGHT PLAN WP COUNT':4,'A:GPS WP DISTANCE':75});
  tick(0);
  assert(!v[running]);
  v['A:GPS FLIGHT PLAN WP INDEX']=3;
  v['A:GPS WP ETE']=5;
  tick(1);
  assert(v['L:C17_AD_5Sec'] && !v[running]);
  v['A:GPS WP ETE']=0;
  tick(6);
  assert(v[running] && v[green] && !v[direct] && !v[active]);
  for (const t of [7.9,8.1,11.6,25.2,6+endAt-0.01]) tick(t);
  assert(v[running] && v[visible] && v[frame]<530);
  tick(6+endAt+0.01);
  assert(v[running] && v[visible] && v[frame]===530);
  tick(6+endAt+1);
  assert.deepEqual(writes,weightWrites);
  assert(!v[visible] && !v[running]);
}
console.log('PASS C-17 XML release, both JUMP/REL controls, 5 to 144 fps, skipped ticks, full visibility, one debit, resets, reload and AUTO');
