if(!legacy){
const response=new s.SubEvent();
manager.avionicsRouteRequestResponse=response;
manager.replyToAvionicsRouteRequest=async(i,r)=>{answers.push([i,r]);response.notify(manager,{requestId:i,route:r})};
manager.sendRouteToAvionics=async r=>{assert(rr5Match(route,r));sync.set(r)};
manager.requestAvionicsRoute=async()=>{requests.notify(manager,17);return 17};
s.FacilityLoader.prototype.searchByIdentWithIcaoStructs=async(t,id)=>[data[id].icaoStruct];
}
const ids=['KMIA','CSALT','DEALZ','LIIVV','PADUS','QUIZR','SURFR','HIJON','PARRX','HAANZ','WONMR','KMCO'];
const packet={schema:2,time:Date.now(),proc:{words:['FOLZZ3','PADUS','DCT','QUIZR','DCT','SURFR','ALYNA4'],dep:route.departureRunway.number,arr:route.destinationRunway.number},points:ids.map(id=>[id,data[id].lat,data[id].lon,['QUIZR','SURFR'].includes(id)?1:0])};
env.GetStoredData=()=>JSON.stringify(packet);
Object.assign(vars,{'CIRCUIT ON:70':1,'L:C17_Cpit_Pacs':1,'L:C17_DU_LWR_P_BRT':67,'SIM ON GROUND':1});
env.BaseInstrument.prototype.querySelector=()=>({style:{}});
run(stage+'RR_CENTER_01/LWR_P.js');
const cdu=new Gauge();cdu.connectedCallback();
for(const key of ['IDX','NEXTPAGE','L4'])await cdu.press(key);
assert.equal(cdu.page,'TABLET',cdu.msg);
// A transfer may change while facilities resolve. Neither a stale packet nor scratchpad text may submit.
const previousTime=packet.time;
packet.time-=1;
await cdu.press('EXEC');
assert.equal(cdu.msg,'RELOAD TABLET');
packet.time=previousTime;
cdu.scratch='J12';
await cdu.press('EXEC');
assert.equal(cdu.msg,'CLEAR ENTRY');
cdu.scratch='';
assert.equal(cdu.plan.from,'');
assert(!h.published);
if(!legacy){
 const rows=[];
for(let i=0;i<6&&cdu.page==='TABLET';i++){
 rows.push(...cdu.model().rows.slice(1,5));await cdu.press('R6')
}
console.log(rows.map(r=>r.join('/')).join(' '));
assert(!rows.flat().includes('GAP'));assert.equal(cdu.page,'PROC',cdu.msg);
}

await cdu.press('EXEC');console.log('CDU',cdu.msg);assert.equal(cdu.msg,'AVIONICS MATCH');
await new Promise(ok=>setTimeout(ok,650));cdu.paint();
assert.equal(cdu.model().title,'ACT FLT PLN');assert.equal(cdu.model().rows[3][0],'FOLZZ3');
await cdu.press('L3');assert.equal(cdu.model().title,'ACT LEGS');
const names=[];for(let i=0;i<cdu.pages();i++){names.push(...cdu.model().rows.slice(0,5).map(r=>r[0]));await cdu.press('NEXTPAGE')}
assert(names.includes('QUIZR')&&names.includes('CSALT')&&names.includes('WONMR'));
await cdu.press('L6');await cdu.press('R5');assert.equal(cdu.page,'FPL');assert.equal(cdu.plan.legs.map(l=>l.id).join(','),'QUIZR,SURFR');assert.equal(cdu.plan.sid.tr,'PADUS');assert.equal(cdu.plan.star.tr,'SURFR');
await cdu.press('R4');assert.equal(cdu.page,'AFPL');
if(process.env.D6){
 const worker=setInterval(()=>h.d6.poll(),40);
 try{
  await cdu.press('AD');await cdu.press('L1');assert.equal(cdu.model().title,'SELECT SID',cdu.msg);
  await cdu.press('L1');assert.equal(cdu.model().title,'TRANSITION');await cdu.press('L6');
  for(const [key,title] of [['VNAV','VNAV ADVISORY'],['AD','DEP / ARR'],['FPL','ACT FLT PLN'],['L5','FMS GUIDANCE'],['HOLD','HOLD 090R']]){
   await cdu.press(key);assert.equal(cdu.model().title,title)
  }
  for(const key of ['0','9','0','R','NEXTPAGE','L1'])await cdu.press(key);
  assert(h.pending,cdu.msg);await new Promise(r=>setTimeout(r,650));cdu.syncFms();assert(cdu.shared.mod);
  await cdu.press('R6');assert(!h.pending,cdu.msg);await new Promise(r=>setTimeout(r,650));cdu.syncFms();assert(!cdu.shared.mod);
  console.log('PASS HOLD via CDU mailbox, shared MOD and CANCEL')
  await cdu.press('LEGS');assert.equal(cdu.model().rows[5][1],'DIRECT TO>');
  await cdu.press('R6');assert.equal(cdu.model().title,'DIRECT TO');
  assert(cdu.model().rows[1][0].startsWith('<'));
  await cdu.press('R6');assert.equal(cdu.model().title,'ACT LEGS');
  cdu.scratch='ZZZZ';await cdu.press('R6');assert.equal(cdu.msg,'NOT IN ACT PLAN');assert(!h.pending);
  cdu.scratch='QUIZR';await cdu.press('R6');assert.equal(h.pending?.op,1,cdu.msg);
  await new Promise(r=>setTimeout(r,650));cdu.syncFms();assert(cdu.shared.mod);
  await cdu.press('R6');await new Promise(r=>setTimeout(r,650));cdu.syncFms();assert(!cdu.shared.mod);
  console.log('OFFLINE ONLY - visible DIRECT TO, matching active fix, MOD and cancel');

 }finally{clearInterval(worker)}
}
console.log('PASS active pages, paging, separate local draft');
assert(!rr5Match(route,{...route,departure:'OTHER'}));
assert(!rr5Match(route,{...route,enroute:route.enroute.slice().reverse()}));
assert(!rr5Match(route,{...route,arrivalTransition:'BAD'}));
assert(!h.path.slice(0,-1).some(p=>p.type>=10));
assert.equal(h.path.at(-1).name,'KMCO');assert(h.path.at(-1).type>=10,'no fabricated line from STAR to airport');
assert.deepEqual(Array.from(h.path,p=>p.name).filter(id=>ids.includes(id)),ids);
// Finish the original CDU edits before replacing the active plan from another CDU.
if(!legacy){
 const direct=new Gauge(); direct.connectedCallback();
 for(const key of ['IDX','NEXTPAGE','L4'])await direct.press(key);
 assert.equal(direct.page,'TABLET');assert.equal(direct.pageNo,0);assert(direct.pages()>1);
 const serial=h.lastSerial;
 const send=manager.sendRouteToAvionics;
 let submits=0;
 manager.sendRouteToAvionics=async r=>{submits++;return send(r)};
 try{
   await direct.onInteractionEvent(['B747_8_FMC_1_BTN_EXEC']);
   assert.equal(direct.msg,'AVIONICS MATCH');
   assert.equal(submits,1);assert(h.lastSerial>serial);
   assert.equal(direct.plan.sid.name,'FOLZZ3');
   assert.equal(direct.plan.star.name,'ALYNA4');
   assert.deepEqual(Array.from(h.path,p=>p.name).filter(id=>ids.includes(id)),ids);
   assert(!Object.keys(vars).some(k=>k.startsWith('K:')));
   assert(!vars['GPS OVERRIDDEN']);
   console.log('OFFLINE ONLY - first tablet page EXEC submitted a complete SID/STAR once without engagement');
 }finally{manager.sendRouteToAvionics=send}
}
