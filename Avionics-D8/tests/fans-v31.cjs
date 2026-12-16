'use strict';
// Evaluate the generated MSFS RPN itself, including both sides of each transition.
const fs=require('node:fs'),assert=require('node:assert/strict');
const xml=fs.readFileSync(process.argv[2],'utf8');
function evaluate(src,engine,rpm,wind,cover,dt){
 let stack=[],skip=0;
 const tokens=src.replace(/}\s*els\{/g,'els{').replaceAll('&lt;','<').replaceAll('&gt;','>').match(/\([^)]*\)|\S+/g);
 for(const t of tokens){
  if(t==='if{'){if(skip||!stack.pop())skip++;continue}
  if(t==='els{'){if(skip<2)skip=1-skip;continue}
  if(t==='}'){if(skip)skip--;continue}
  if(skip)continue;
  if(Number.isFinite(+t)){stack.push(+t);continue}
  if(t==='(A:TURB ENG N1:'+engine+', percent)'){stack.push(rpm);continue}
  if(t==='(A:ANIMATION DELTA TIME, seconds)'){stack.push(dt);continue}
  if(t==='(A:AIRCRAFT WIND Z, knots)'){stack.push(wind);continue}
  if(t==='(L:C17_RBF_EngCovers, bool)'){stack.push(cover);continue}
  if(t==='neg'){stack.push(-stack.pop());continue}
  if(t==='!'){stack.push(+!stack.pop());continue}
  const b=stack.pop(),a=stack.pop(),out={'+':a+b,'-':a-b,'*':a*b,'/':a/b,min:Math.min(a,b),max:Math.max(a,b),'<':+(a<b),'>=':+(a>=b),and:+(a&&b),or:+(a||b)}[t];
  assert(Number.isFinite(out),t);stack.push(out);
 }
 assert.equal(stack.length,1);return stack[0];
}
for(let i=1;i<=4;i++){
 const read=name=>xml.split('ID="RR17CH_FAN_'+i+'_'+name+'"')[1].split('</Component>')[0].match(/<(?:VISIBILITY|ANIM)_CODE>(.*?)<\//)[1];
 const rot=read('ROTATION'),parts=['STILL','SLOW','BLADES','BLUR'].map(read);
 const speed=(n,w=0,c=0,dt=1/60)=>evaluate(rot,i,n,w,c,dt);
 assert.equal(speed(0),0);assert.equal(speed(0,3),0);
 assert(speed(0,-10)>0);assert.equal(speed(80,-16,1),0);
 assert.equal(speed(90,-15,0,0),0);
 let prev=-1;
 for(const n of [-20,0,.01,1,2.99,3,3.01,7,10.99,11,11.01,20,35,75,100,110,130]){
  for(const c of [0,1]){
   const [still,slow,blades,disk]=parts.map(s=>evaluate(s,i,n,-5,c,1/60));
   assert.equal(still+slow+disk,1);assert.equal(blades+disk,1);
   assert.equal(disk,+(!c&&n>=11));assert.equal(still,+(c||n<3));
  }
  assert(speed(n)>=prev);prev=speed(n);
  if(n<11)assert(speed(n,-40,0,1/20)<360/36/2);
 }
 for(const n of [0,2,6,10.9,11,20,90]){
  for(const hz of [20,24,30,60,90,120]){
   assert(Math.abs(speed(n,-14,0,1/hz)*hz-speed(n,-14)*60)<1e-6);
  }
 }
 assert(Math.abs(speed(11)-speed(10.999))<.001);
 // Full acceleration and coast-down with independent wind and time input.
 // Check every frame, including steps that hit a threshold exactly.
 for(const hz of [20,30,60,120]){
   let state=-1,turns=0;const transitions=[];
   for(let f=0;f<=hz*12;f++){
     const n1=Math.min(25,Math.min(f,hz*12-f)*5/hz);
     const [still,slow,blades,disk]=parts.map(s=>evaluate(s,i,n1,0,0,1/hz));
     assert.equal(still+slow+disk,1);assert.equal(blades+disk,1);
     const s=slow+2*disk;
     if(s!==state){transitions.push(s);state=s;}
     const da=speed(n1,0,0,1/hz);
     if(blades)assert(da<5);
     assert(n1===0?da===0:da>0);turns+=da/360;
   }
   assert.deepEqual(transitions,[0,1,2,1,0]);assert(turns>2);
 }
}
console.log('PASS OFFLINE ONLY: 4 fan controllers, both visibility boundaries, 20-120 Hz, wind, covers, pause and high N1');
