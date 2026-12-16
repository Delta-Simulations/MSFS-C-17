'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fan = require('../source/fan-animation.cjs');

const engines = [1,2,3,4];
const calls = engines.map(i => '<UseTemplate Name="Turbine_Anim_DELTASIM">\n' +
  '  <ENG_ID>' + i + '</ENG_ID>\n  <ANIM_NODE>Turbine_Blade_' + i + '</ANIM_NODE>\n</UseTemplate>');
const fixture = '<ModelInfo><Behaviors><Component ID="ENGINE">\n' + calls.join('\n') +
  '\n<UseTemplate Name="ASOBO_ENGINE_Turbine_ReverseThrust_Template"><ID>1</ID></UseTemplate>' +
  '</Component></Behaviors></ModelInfo>';
const folder = process.argv[2];
const xml = folder ? fs.readFileSync(path.join(folder,'C17.xml'),'utf8') : fixture;
const input = folder ? require('../source/wing-flex.cjs')(xml) : xml;
const result = fan(input);
assert(fan(result) === result);
const match = /<!-- RR17 N1 fans -->[\s\S]+?<!-- \/RR17 N1 fans -->/;
const block = result.match(match)[0];
assert(!/GENERAL ENG RPM|TURB ENG N2|&gt;[ALKHO]:|ANIM_NODE/.test(block));
assert(!result.includes('Turbine_Anim_DELTASIM'));
const from = input.indexOf('<UseTemplate Name="Turbine_Anim_DELTASIM">');
const to = input.indexOf('</UseTemplate>',input.lastIndexOf('<UseTemplate Name="Turbine_Anim_DELTASIM">')) + '</UseTemplate>'.length;
assert(result.replace(match,'') === input.slice(0,from) + input.slice(to));
const windows = fixture.replaceAll('\n','\r\n');
assert(!/(?!\r)\n/.test(fan(windows).replaceAll('\r\n','')));
assert.throws(()=>fan(fixture.replace(calls[0],'')),/matching/);
assert.throws(()=>fan(fixture.replace('Turbine_Blade_3','Turbine_Blade_2')),/matching/);
assert.throws(()=>fan(fixture.replace(calls[2],'<Component/>'+calls[2])),/Unexpected/);
assert.throws(()=>fan(result+calls[0]),/Conflicting/);
assert.throws(()=>fan(result.replace('22 &lt;', '23 &lt;')),/Conflicting/);

// Evaluate the emitted expressions with only the selected engine's variables.
// Unknown SimVars or operators, and branches that leave extra values, are errors.
function evaluate(text, vars) {
  const stack = [];
  const ops = {
    '*':(a,b)=>a*b, '-':(a,b)=>a-b, '+':(a,b)=>a+b, max:Math.max, min:Math.min,
    '&lt;':(a,b)=>a<b, '&gt;':(a,b)=>a>b, '&gt;=':(a,b)=>a>=b, and:(a,b)=>a&&b,
  };
  let branch, skip = false;
  for (const t of text.match(/\([^)]*\)|\S+/g)) {
    if (t === 'if{') { branch = !!stack.pop(); skip = !branch; }
    else if (t === 'els{') skip = branch;
    else if (t === '}') skip = false;
    else if (skip) continue;
    else if (t.startsWith('(')) {
      assert(Object.hasOwn(vars,t), t);
      stack.push(vars[t]);
    } else if (t==='!') stack.push(Number(!stack.pop()));
    else if (t==='neg') stack.push(-stack.pop());
    else if (ops[t]) stack.push(ops[t](...stack.splice(-2)));
    else {
      assert(Number.isFinite(Number(t)),t);
      stack.push(Number(t));
    }
  }
  assert.equal(stack.length,1);
  assert(Number.isFinite(Number(stack[0])));
  return stack[0];
}
const rotations = [...block.matchAll(/<ANIM_NAME>(.*?)<\/ANIM_NAME>\s*<ANIM_CODE>([\s\S]+?)<\/ANIM_CODE>/g)];
const visibility = [...block.matchAll(/ Node="([^"]+)">\s*<UseTemplate Name="ASOBO_GT_Visibility">\s*<VISIBILITY_CODE>(.*?)<\/VISIBILITY_CODE>/g)];
assert.equal(rotations.length,4);
assert.equal(visibility.length,28);
for (const tag of ['<ANIM_LENGTH>360','<ANIM_DELTA>1','<ANIM_WRAP>1','<ANIM_LAG>0']) {
  assert.equal(block.split(tag).length,5);
}
for (const i of engines) {
  const vars = (n1,cover=0,wind=0,hz=60)=>({
    ['(A:TURB ENG N1:' + i + ', Percent)']: n1,
    '(A:ANIMATION DELTA TIME, seconds)': 1/hz,
    '(A:AIRCRAFT WIND Z, knots)': wind,
    '(L:C17_RBF_EngCovers, Bool)': cover,
  });
  const [,name,code] = rotations[i-1];
  assert.equal(name,'Turbine_Blade_'+i);
  const angle = (...args)=>evaluate(code,vars(...args));
  assert(angle(0)===0);
  assert(angle(0,0,5)===0 && angle(0,0,-5)>0);
  assert(angle(0,1,5)===0 && angle(60,1,5)===0);
  assert(angle(0.1)>0 && angle(0.1)<angle(1));
  assert(angle(3)<angle(10) && angle(10)<angle(22) && angle(22)<angle(24.93));
  assert(angle(21.999,0,0,20)<5);
  for (const n of [0,3,12,21.999,22,24.93,100]) {
    assert(Math.abs(angle(n,0,2,30)*30 - angle(n,0,2,120)*120)<1e-8);
  }
  for(const n of [0,1,7,8,13,17,21.99])assert(angle(n,0,-25,6)<5);
  for(const n of [0,10,20,22,40,70,90,100,110]){
    assert.equal(angle(n,0,0,Infinity),0);
    assert(angle(n,0,0,5)<=160);
    for(const hz of [20,24,30,60,120])assert(Math.abs(angle(n,0,0,hz)*hz-angle(n)*60)<1e-6);
  }
  assert(Math.abs(angle(22)-angle(21.9999))<.0001);
  assert(angle(100)>angle(85)&&angle(85)>angle(65));
  const meshes = visibility.filter(([,node])=>node.endsWith('_'+i));
  assert.equal(meshes.length,7);
  for (const n of [-1,0,.1,2.999,3,3.001,10,21.999,22,22.001,24.93,100,...Array.from({length:1101},(_,k)=>k/10)]) {
    for (const covered of [0,1]) {
      const on = meshes.filter(([,,text])=>evaluate(text,vars(n,covered))).map(([,node])=>node);
      const active=covered?0:n;
      const expected=active>=22?['Blur_Eng_Node_']:
        [active<3?'Still_Eng_Node_':'Slow_Eng_Node_', 'FanBlade_'];
      if(active>=8 && active<22)expected.push('RR17_FAN_SWEEP_'+(active<13?0:active<17?1:2)+'_');
      assert.deepEqual(on,expected.map(prefix=>prefix+i));
    }
  }
}
if (folder) {
  const g = JSON.parse(fs.readFileSync(path.join(folder,'C17.gltf'),'utf8'));
  require('../source/fan-stages.cjs').addStages(g);
  for (const [,name] of rotations) {
    const clip = g.animations.find(a=>a.name===name);
    const [channel]=clip.channels;
    const node=g.nodes[channel.target.node];
    assert.equal(node.name,name);
    assert.equal(channel.target.path,'rotation');
    assert.equal(g.accessors[clip.samplers[channel.sampler].output].count,361);
    for (const [,part] of visibility.filter(([,n])=>n.endsWith(name.slice(-2)))) {
      assert(node.children.some(j=>g.nodes[j].name===part),part);
    }
  }
}
console.log('OFFLINE ONLY - four N1 fan rotations, continuous mesh selection, wind, covers and repeat builds ('+
  (folder?'local C-17':'fixture')+')');
