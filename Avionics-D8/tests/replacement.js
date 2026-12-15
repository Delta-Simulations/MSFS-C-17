const oldReq=manager.requestAvionicsRoute;
manager.requestAvionicsRoute=async()=>{response.notify(manager,{requestId:19,route:s.FlightPlanRouteUtils.emptyRoute()});return 19};
const saved=vars['L:RR17_D1_5_SERIAL'];
manager.sendRouteToAvionics=async r=>sync.set(r);
const ui=new Gauge();ui.connectedCallback();
sim.GetGameVarValue=()=> 'NOV26DEC23/26';
ui.goto('DATABASE');console.log('CYCLE',ui.model().rows[0]);assert.equal(ui.model().rows[0][0],'2612');
ui.plan.from='KMIA';ui.plan.to='KMCO';ui.goto('LEGS');
ui.scratch='QUIZR';await ui.press('L1');assert.equal(ui.plan.legs[0].id,'QUIZR');
await ui.press('L6');await ui.press('R6');assert.equal(ui.page,'REVIEW',ui.msg);
await ui.press('EXEC');console.log('REPLACEMENT',ui.msg,h.status,h.path.map(q=>q.name));assert.equal(ui.msg,'AVIONICS MATCH');
assert.equal(Array.from(h.planner.getFlightPlan(0).legs()).pop().leg.fixIcaoStruct.ident,'KMCO');assert(!h.path.some(q=>q.name==='PARRX'));assert(h.path.some(q=>q.name==='QUIZR'));assert.notEqual(vars['L:RR17_D1_5_SERIAL'],saved);
await new Promise(ok=>setTimeout(ok,650));ui.paint();assert(ui.shared.legs.some(l=>l[0]==='QUIZR'));assert(!ui.shared.legs.some(l=>l[0]==='WONMR'));
manager.requestAvionicsRoute=oldReq;
facility(s.ICAO.value('W','YB','','SUA'),-19.35,146.833);
await assert.rejects(ui.nav.prepare({from:'KMIA',to:'KMCO',legs:[{id:'SUA'}]}),/FAR CHECK ID/);
console.log('PASS stale simulator reply and remote SUA guard');

const l=s.FacilityLoader.prototype;
const dup=s.ICAO.value('V','K6','','PADUS');
const base=l.getFacility;
l.getFacility=async function(t,i){return i===dup?{icaoStruct:i,lat:27,lon:-80}:base.call(this,t,i)};
l.searchByIdentWithIcaoStructs=async (t,id)=>id==='PADUS'?[data.PADUS.icaoStruct,dup]:[data[id].icaoStruct];
ui.goto('LEGS');ui.scratch='PADUS';await ui.press('L2');assert.equal(ui.page,'FIXLIST',ui.msg);await ui.press('L2');assert.equal(ui.plan.legs[1].hint.type,'V');
data.QUIZR.routes=[{name:'J12',type:1}];l.getAirway=async()=>({name:'J12',waypoints:[data.QUIZR,data.SURFR]});
ui.scratch='J12';await ui.press('R1');assert.equal(ui.page,'FIXLIST',ui.msg);await ui.press('L1');assert.equal(ui.plan.legs[1].via,'J12');assert.equal(ui.plan.legs[1].id,'SURFR');
console.log('PASS airway exit and duplicate VOR');
for(const [sid,star] of [[false,false],[true,false],[false,true]]){
 const next=s.FlightPlanRouteUtils.emptyRoute();
 Object.assign(next,{departureAirport:a.icaoStruct,destinationAirport:b.icaoStruct});
 if(sid)Object.assign(next,{departure:'FOLZZ3',departureTransition:'PADUS',departureRunway:route.departureRunway});
 if(star)Object.assign(next,{arrival:'ALYNA4',arrivalTransition:'SURFR',destinationRunway:route.destinationRunway});
 if(sid||star)next.enroute=route.enroute;
 const msg=await ui.nav.execute(next,()=>true);
 console.log('OPTIONAL',sid,star,msg,h.path.map(p=>p.name).join(' '));
 assert.equal(msg,'AVIONICS MATCH');assert.equal(h.path.some(p=>p.name==='DEALZ'),sid);assert.equal(h.path.some(p=>p.name==='PARRX'),star)
}
facility(s.ICAO.value('V','K7','','PBI'),26.6800556,-80.08648);
const florida=await ui.nav.prepare({from:'KMIA',to:'KMCO',legs:[{id:'PBI'}]});
assert.equal(await ui.nav.execute(florida,()=>true),'AVIONICS MATCH');
const order=Array.from(h.planner.getFlightPlan(0).legs(),l=>l.leg.fixIcaoStruct.ident);
assert.deepEqual(order,['KMIA','PBI','KMCO']);
console.log('PASS Florida',order);
facility(s.ICAO.value('N','K7','','ZZ'),26.3,-80.1);
facility(s.ICAO.value('A','K7','','KSUA'),27.2,-80.2);
ui.plan={from:'KMIA',to:'KMCO',legs:[]};
for(const id of ['CSALT','ZZ','PBI','KSUA']){
 ui.goto('DATABASE');await ui.press('L5');assert.equal(ui.page,'DIRECT');
 ui.scratch=id;await ui.press('L1');assert.equal(ui.fix.icaoStruct.ident,id,ui.msg);
 await ui.press('R5');assert.equal(ui.page,'LEGS',ui.msg)
}
const mix=await ui.nav.prepare(ui.plan);
assert.equal(mix.enroute.map(q=>q.fixIcao.type).join(''),'WNVA');
assert.deepEqual(Array.from(h.planner.getFlightPlan(0).legs(),l=>l.leg.fixIcaoStruct.ident),order);
console.log('PASS mixed database draft and unchanged active plan');
assert.equal(await ui.nav.execute(mix,()=>true),'AVIONICS MATCH');
assert.deepEqual(Array.from(h.planner.getFlightPlan(0).legs(),l=>l.leg.fixIcaoStruct.ident),['KMIA','CSALT','ZZ','PBI','KSUA','KMCO']);
console.log('PASS mixed FIX NDB VOR APT active WTLine plan');
const draft=new Gauge();draft.connectedCallback();draft.plan={from:'KMIA',to:'KMCO',legs:[{id:'QUIZR'},{id:'SURFR'}]};draft.goto('FPL');
const press=async(...keys)=>{for(const k of keys)await draft.press(k)};
await press('L4');assert.equal(draft.page,'DRAFTAD',draft.msg);
await press('R2');assert.equal(draft.msg,'NO APP AT KMCO');
await press('L1','L1','L1','L1');assert.equal(draft.plan.sid.tr,'PADUS');assert.equal(draft.plan.sid.rw,'09');
await press('R1','L1','L1','L1');assert.equal(draft.plan.star.tr,'SURFR');assert.equal(draft.plan.star.rw,'18');
await press('L6','R6');assert.equal(draft.page,'REVIEW',draft.msg);
assert(rr5Match(route,draft.readyRoute));
assert.equal(draft.pageNo,0);assert.equal(draft.pages(),2);
await press('EXEC');assert.equal(draft.msg,'AVIONICS MATCH');
assert.equal(h.planner.getFlightPlan(0).procedureDetails.departureIndex,0);
assert.equal(h.planner.getFlightPlan(0).procedureDetails.arrivalIndex,0);
console.log('PASS manual SID, STAR, runways, transitions, first-page EXEC');
for(const page of ['FPL','LEGS','DRAFTAD']){
 draft.goto(page);
 const priorSerial=h.lastSerial;
 await press('EXEC');
 assert.equal(draft.msg,'AVIONICS MATCH',page+' '+draft.msg);
 assert(h.lastSerial>priorSerial);
 assert.deepEqual(Array.from(h.path,p=>p.name).filter(x=>['CSALT','QUIZR','WONMR'].includes(x)),['CSALT','QUIZR','WONMR']);
}
const priorSerial=h.lastSerial;
draft.goto('LEGS');
draft.plan.legs.push({id:'SUA'});
await press('EXEC');
assert.equal(draft.msg,'SUA FAR CHECK ID');
assert.equal(h.lastSerial,priorSerial,'invalid last leg cannot submit a partial plan');
draft.plan.legs.pop();
console.log('OFFLINE ONLY - complete FPL, LEGS and DEP/ARR execution, no partial submission');
const app={name:'ILS 18',runway:'18',runwayNumber:18,runwayDesignator:0,approachType:4,approachSuffix:'',rnavTypeFlags:0,transitions:[{name:'WONMR',legs:[leg('WONMR',s.LegType.IF)]}],finalLegs:[leg('WONMR',s.LegType.IF),leg('HAANZ')],missedLegs:[]};
b.approaches=[app];draft.goto('FPL');await press('AD','R2','L1','L1');
assert.equal(draft.plan.app.tr,'WONMR');await press('L6','R6');
assert.equal(draft.page,'REVIEW',draft.msg);
assert.equal(draft.readyRoute.approach.type,'ILS');
const expected=draft.readyRoute;
assert(!rr5Match(expected,{...expected,approachTransition:'WRONG'}));
await press('NEXTPAGE','EXEC');
assert.equal(draft.msg,'AVIONICS MATCH',JSON.stringify([draft.msg,h.readback&&h.readback.approach]));
assert.equal(h.planner.getFlightPlan(0).procedureDetails.approachIndex,0);
console.log('PASS ILS approach selection, transition, loaded WTLine plan');
