const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
process.chdir(__dirname);
const read=p=>fs.readFileSync(p,'utf8'),root='../overlay',dir=root+'/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/';
const keys=[],values={'PLANE LATITUDE':25.81,'PLANE LONGITUDE':-80.29,'VELOCITY WORLD Z':180,'AIRSPEED TRUE':180};const vars={'VELOCITY WORLD Z':180,'VELOCITY WORLD X':0},sim={GetSimVarValue:k=>vars[k]||0,SetSimVarValue:async(k,u,v)=>{vars[k]=v},GetRegisteredId:k=>keys.includes(k)?keys.indexOf(k):keys.push(k)-1,GetSimVarValueFastReg:k=>values[keys[k]]||0};
let Gauge;
const env={Utils:{Clamp:(a,b,c)=>Math.min(c,Math.max(a,b))},console,SimVar:sim,setTimeout,clearTimeout,setInterval,clearInterval,performance,requestAnimationFrame:()=>0,cancelAnimationFrame(){},addEventListener(){},document:{addEventListener(){}},simvar:{getValueReg:k=>values[keys[k]]||0},Coherent:{on(){},call:async(k,i,v)=>{if(k.startsWith('setValueReg'))vars[keys[i]]=v;return 0}},RegisterGenericDataListener:()=>({onDataReceived(){},send(){}}),RegisterViewListener:()=>({on(){},triggerToAllSubscribers(){}}),Avionics:{Utils:{DEG2RAD:Math.PI/180,RAD2DEG:180/Math.PI}},ApproachType:{APPROACH_TYPE_UNKNOWN:0,APPROACH_TYPE_ILS:4,APPROACH_TYPE_RNAV:10},RunwayDesignator:{RUNWAY_DESIGNATOR_NONE:0,RUNWAY_DESIGNATOR_LEFT:1,RUNWAY_DESIGNATOR_RIGHT:2,RUNWAY_DESIGNATOR_CENTER:3,RUNWAY_DESIGNATOR_WATER:4,RUNWAY_DESIGNATOR_A:5,RUNWAY_DESIGNATOR_B:6},BaseInstrument:class{connectedCallback(){}Update(){}},registerInstrument:(t,g)=>Gauge=g};
// A runtime stub cannot mask a missing import in the actual hidden gauge.
const template=read(dir+'../RR17_D5/template.html');
const planeTag='<script type="text/html" import-script="/JS/SimPlane.js" import-async="false"></script>';
assert(template.includes(planeTag)&&template.indexOf(planeTag)<template.indexOf('RR17_D5/core.js'),'Load SimPlane synchronously before core');
env.Simplane={getIsGrounded:()=>true,getAltitude:()=>0};
env.window=env;
const legacy=process.env.RR17_TEST_2020==='1';
const {profileBytes}=require('../source/profile.cjs');
const ctx=vm.createContext(env),run=f=>vm.runInContext(profileBytes(legacy?'2020':'2024',require('node:path').relative(root,f),fs.readFileSync(f)).toString('utf8'),ctx,{filename:f});
run(dir+'C2SDK.js');const s=env.msfssdk=env.rr17sdk;
const stage='../overlay/html_ui/Pages/VCockpit/Instruments/C17/';
env.document.head={appendChild(tag){setImmediate(()=>{try{run('../overlay/html_ui'+tag.src);tag.onload()}catch(e){console.error(e);tag.onerror()}})}};
env.document.createElement=()=>({});
run(stage+'RR17_D5/core.js');const {rr5Match}=require('./load-ts.cjs')('shared/RouteComparison');
const sync=s.Subject.create(null),requests=new s.SubEvent(),answers=[];
const manager={syncedAvionicsRoute:sync,avionicsRouteRequested:requests,replyToAvionicsRouteRequest:async(i,r)=>answers.push([i,r])};
if(!legacy)s.FlightPlanRouteManager.getManager=async()=>manager;
const data={};
const checkLegacy=legacy&&require("./legacy-transport.cjs")(env,s,data,answers);
if(!legacy)s.FacilityLoader=class{async awaitInitialization(){}async getFacility(t,q){let id=typeof q==='string'?s.ICAO.getIdent(q):q.ident;if(!data[id])throw Error('no facility '+id);return data[id]}async getFacilities(q){return q.map(x=>data[x.ident]||null)}async tryGetFacility(t,q){return this.getFacility(t,q)}};
async function test(){
 const h=new Gauge();h.connectedCallback();await h.ready;assert.equal(h.status,'READY');
 const route=s.FlightPlanRouteUtils.emptyRoute();
 const airport=id=>s.ICAO.value('A','','',id),fix=id=>s.ICAO.value('W','K7','',id);
 const leg=(id,type=s.LegType.TF)=>s.FlightPlan.createLeg({type,fixIcaoStruct:fix(id)});
 function facility(q,lat,lon){return data[q.ident]={icaoStruct:q,icao:s.ICAO.valueToStringV1(q),lat,lon,magneticVariation:7,departures:[],arrivals:[],approaches:[],runways:[],frequencies:[]}}
 const a=facility(airport('KMIA'),25.79,-80.29),b=facility(airport('KMCO'),28.43,-81.31);
 ['CSALT','DEALZ','LIIVV','PADUS','QUIZR','SURFR','HIJON','PARRX','HAANZ','WONMR'].forEach((id,i)=>facility(fix(id),26+i*.22,-80.3-i*.08));
 a.departures=[{name:'FOLZZ3',runwayTransitions:[],commonLegs:[leg('CSALT',s.LegType.IF),leg('DEALZ')],enRouteTransitions:[{name:'PADUS',legs:[leg('LIIVV'),leg('PADUS')]}]}];
 b.arrivals=[{name:'ALYNA4',runwayTransitions:[],commonLegs:[leg('PARRX'),leg('HAANZ'),leg('WONMR')],enRouteTransitions:[{name:'SURFR',legs:[leg('SURFR',s.LegType.IF),leg('HIJON')]}]}];
 Object.assign(route,{departureAirport:a.icaoStruct,destinationAirport:b.icaoStruct,departure:'FOLZZ3',departureTransition:'PADUS',arrival:'ALYNA4',arrivalTransition:'SURFR'});
 const e=s.FlightPlanRouteUtils.emptyEnrouteLeg();e.fixIcao=fix('QUIZR');route.enroute.push(e);const last=s.FlightPlanRouteUtils.emptyEnrouteLeg();last.fixIcao=fix('SURFR');route.enroute.push(last);
 {
 for(const [apt,num,proc] of [[a,9,a.departures[0]],[b,18,b.arrivals[0]]]){
 apt.runways=[{primaryILSFrequency:{freqMHz:0},secondaryILSFrequency:{freqMHz:0},designation:num+'-'+(num+18),designatorCharPrimary:0,designatorCharSecondary:0,latitude:apt.lat,longitude:apt.lon,elevation:5,primaryElevation:5,secondaryElevation:5,primaryThresholdLength:0,secondaryThresholdLength:0,direction:num*10,length:2800,width:45,surface:0,lighting:0}];
 if(!process.env.NORWY)proc.runwayTransitions=[{runwayNumber:num,runwayDesignation:0,legs:[]}];
 }
 if(!process.env.NORWY){route.departureRunway.number='09';route.destinationRunway.number='18'}
 }
 if(process.env.RR17_GP_TEST==='1')return require('./gp-replay.cjs')({s,h,a,b,leg,facility,fix,sim,vars,values,route,sync});
 await (async()=>eval('(async()=>{'+read('cdu-test.js')+'})()'))();
 for(let i=0;i<180&&!answers.length;i++)await new Promise(ok=>setTimeout(ok,50));
 console.log([...h.fms.getPrimaryFlightPlan().legs()].map(l=>[l.name,s.LegType[l.leg.type],l.calculated&&l.calculated.flightPath.length].join(':')).join(' '));console.log(h.status,h.path&&h.path.map(x=>x.name),answers.length);
 if(h.status!=='ACTIVE')console.log(h.readback&&[h.readback.departureRunway,h.readback.destinationRunway,h.readback.enroute.map(e=>e.fixIcao.ident)]);
 assert.equal(h.status,'ACTIVE');if(legacy)assert(Number.isInteger(answers[0][0]));else assert.equal(answers[0][0],17);assert(rr5Match(route,answers[0][1]));
 assert(!Object.keys(vars).some(k=>k.startsWith('K:')));
 if(legacy){checkLegacy();return;}
 if(process.env.D6){
  if(!h.d6)throw Error(h.guidanceError);
  const p=h.planner.getFlightPlan(0),idx=Array.from(p.legs()).findIndex(l=>l.name==='QUIZR');
  for(const [cmd,name] of [[9,'FOLZZ3/PADUS'],[10,'ALYNA4/SURFR']]){
   await h.d6.action(cmd,0,name);assert(h.pending);await h.d6.action(5)
  }
  console.log('PASS DEP ARR reselect');
  for(const [op,arg] of [[3,'220/6000'],[2,'090R'],[1,''],[3,'210/5000']]){
   await h.d6.action(op,idx,arg);const mod=h.fms.getPrimaryModFlightPlan();
   console.log('EDIT',op,mod.length,mod.getLeg(idx).verticalData.altitude1);
   if(op===2)assert(Array.from(mod.legs()).some(l=>l.leg.type===s.LegType.HM));
   if(op===3)assert(Math.abs(mod.getLeg(idx).verticalData.altitude1/.3048-parseInt(arg.split('/')[1]))<1);
   if(op===1)assert(mod.length>p.length);
   await h.d6.action(arg==='210/5000'?4:5);
  }
  assert.equal(Math.round(h.planner.getFlightPlan(0).getLeg(idx).verticalData.altitude1/.3048),5000);
  await new Promise(ok=>setTimeout(ok,100));for(let t=0;t<4;t++){h.d6.step(Date.now());await new Promise(ok=>setTimeout(ok,40))}
  console.log('LNAV',h.d6Good,h.planner.getFlightPlan(0).activeLateralLeg,h.d6.ln.steerCommand.get());await assert.rejects(h.d6.action(14),/AP MASTER OFF/);
  vars['AUTOPILOT MASTER']=1;await assert.rejects(h.d6.action(14),/AIRBORNE ONLY/);
  vars['SIM ON GROUND']=0;vars['AUTOPILOT APPROACH HOLD']=1;await assert.rejects(h.d6.action(14),/APPROACH ACTIVE/);vars['AUTOPILOT APPROACH HOLD']=0;
  assert(!Object.keys(vars).some(k=>k.startsWith('K:')));
  const mock=sim.SetSimVarValue;sim.SetSimVarValue=async(k,u,v)=>{
   await mock(k,u,v);
   if(k==='K:TOGGLE_GPS_DRIVES_NAV1')vars['GPS DRIVES NAV1']=1;
   if(k==='K:AP_NAV1_HOLD_ON')vars['AUTOPILOT NAV1 LOCK']=1
  };
  const readSim=sim.GetSimVarValue;
  if(process.env.BLANK)sim.GetSimVarValue=k=>k==='GPS WP NEXT ID'?(process.env.BLANK==='bad'?'OTHER':''):readSim(k);
  const tap=()=>{vars['L:RR17_LNAV_WANT']=1;vars['L:RR17_LNAV_PRESS']=(vars['L:RR17_LNAV_PRESS']||0)+1;vars['L:RR17_LNAV_TIME']=vars['E:SIMULATION TIME']=10;return h.d6.poll()};
  vars['AUTOPILOT GLIDESLOPE ARM']=1;await tap();assert.equal(vars['L:RR17_D1_5_LNAV'],5);vars['AUTOPILOT GLIDESLOPE ARM']=0;
  vars['AUTOPILOT MASTER']=0;await tap();assert.equal(vars['L:RR17_D1_5_LNAV'],2);vars['AUTOPILOT MASTER']=1;
  vars['L:RR17_LNAV_WANT']=1;vars['L:RR17_LNAV_PRESS']++;vars['E:SIMULATION TIME']=20;await h.d6.poll();
  assert(!Object.keys(vars).some(k=>k.startsWith('K:')));
  const stepper=setInterval(()=>h.d6.step(Date.now()),35);
  try{
   if(process.env.BLANK==='bad'){
    await assert.rejects(h.d6.action(14),/CHECK GPS WP/);
    assert(!vars['AUTOPILOT NAV1 LOCK']);await tap();assert.equal(vars['L:RR17_D1_5_LNAV'],6);assert(!vars['AUTOPILOT NAV1 LOCK']);console.log('PASS no NAV on conflicting ID');return
   }
   if(process.env.BLANK) await h.d6.action(14);
   else {
    const pending=tap();vars['L:RR17_LNAV_WANT']=0;vars['L:RR17_LNAV_PRESS']++;await pending;
    await h.d6.poll();assert(!vars['AUTOPILOT NAV1 LOCK']);assert(!vars['GPS OVERRIDDEN']);
    await tap();assert.equal(vars['L:RR17_D1_5_LNAV'],0,h.lastError);
    assert.equal(vars['L:RR17_LNAV_WANT'],0);
    console.log('OFFLINE ONLY - LNAV panel click, stale, approach, cancellation and AP guards');
   }
  }finally{clearInterval(stepper)}
  assert(vars['AUTOPILOT NAV1 LOCK']&&vars['GPS DRIVES NAV1']);console.log('PASS FOLLOW GPS and NAV readback');
  h.d6.step(Date.now());assert(vars['GPS OVERRIDDEN']);assert.equal(vars['GPS WP NEXT ID'],'CSALT');console.log('FIRST',vars['GPS WP NEXT ID'],vars['GPS IS ACTIVE WAY POINT'],vars['GPS WP DESIRED TRACK']);
  const before=h.planner.getFlightPlan(0).activeLateralLeg;
  for(let n=0;n<12;n++){values['PLANE LATITUDE']=25.94+n*.04;values['PLANE LONGITUDE']=-80.30-n*.012;h.d6.step(Date.now());await new Promise(ok=>setTimeout(ok,15))}
  const after=h.planner.getFlightPlan(0).activeLateralLeg;
  console.log('SEQ',before,after,'WP',vars['GPS WP NEXT ID'],'TRACK',vars['GPS WP DESIRED TRACK'],vars['GPS WP CROSS TRK']);
  assert(after>before);assert.equal(vars['GPS WP NEXT ID'],'LIIVV');Object.assign(vars,{'PLANE LATITUDE':26.4,'PLANE LONGITUDE':-80.45,'VELOCITY WORLD Z':180,'INDICATED ALTITUDE':7500,'GPS DRIVES NAV1':1,'AUTOPILOT NAV1 LOCK':1,'AUTOPILOT MASTER':1,'SIM ON GROUND':0,'AUTOPILOT ALTITUDE LOCK VAR':5000});
  h.d6.step(Date.now());await require('./vnav-panel.cjs')(h,vars);
  h.d6.step(Date.now());await h.d6.action(12);assert.equal(vars['K:AP_PANEL_VS_ON'],1);
  vars['AUTOPILOT VERTICAL HOLD']=1;h.d6.step(Date.now());assert(vars['K:AP_VS_VAR_SET_ENGLISH']<0);
  console.log('GPS NAV to AUTO VS',vars['K:AP_VS_VAR_SET_ENGLISH']);await h.d6.action(13);assert(!h.d6.vertical.active());
  vars['AUTOPILOT NAV1 LOCK']=0;await h.d6.poll();assert(!vars['AUTOPILOT NAV1 LOCK']);await h.d6.action(7);assert(!vars['GPS OVERRIDDEN']);
  return
 }
 
 await (async()=>eval('(async()=>{'+read('replacement.js')+'})()'))();
 await require('./airways.cjs')({s,h,Gauge,data,env,facility,fix,a,b});
 await require('./khst.cjs')({s,h,Gauge,data,env,facility,fix,airport,leg,a,b});
}
test().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})