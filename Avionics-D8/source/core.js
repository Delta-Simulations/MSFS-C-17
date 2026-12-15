(function(){
'use strict';
const prefix='L:RR17_D1_5_';
const write=(k,v)=>SimVar.SetSimVarValue(prefix+k,'number',v);
const split=(k,v)=>Promise.all([write(k+'HI',Math.floor(v/1000000)),write(k,v%1000000)]);
function report(state,detail){
 window.RR17D5.status=state;
 console.log('[RR17 D5]',state,detail||'');
}
function geometry(s,plan,origin,dest){
 const rows=[],point=new s.GeoPoint(0,0),circle=new s.GeoCircle(new Float64Array([0,0,1]),Math.PI/2);
 let gap=false;
 function add(lat,lon,id,type){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('INVALID PATH POINT');
  const prev=rows[rows.length-1],name=String(id||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
  if(!gap&&prev&&Math.abs(lat-prev.lat)+Math.abs(lon-prev.lon)<.00001){
   if(name){prev.name=name;prev.type=(prev.type>=10?10:0)+type}
   return
  }
  rows.push({name:name||'X',lat,lon,type:(name?type:9)+(gap?10:0)});gap=false
 }
 add(origin.lat,origin.lon,origin.icaoStruct.ident,1);
 for(const def of plan.legs()){
  const leg=def.leg,c=def.calculated;
  if(leg.type===s.LegType.Discontinuity||leg.type===s.LegType.ThruDiscontinuity){gap=true;continue}
  if(!c){throw Error('UNCALCULATED '+def.name)}
  const vectors=(c.ingress||[]).concat(c.ingressToEgress&&c.ingressToEgress.length?c.ingressToEgress:(!c.ingress.length&&!c.egress.length?c.flightPath:[]),c.egress||[]);
  for(const v of vectors){
   add(v.startLat,v.startLon,'',9);
   if(Math.abs(v.radius-Math.PI/2)>.00001){
    s.FlightPathUtils.setGeoCircleFromVector(v,circle);
    const count=Math.min(24,Math.ceil(v.distance/650));
    const a=new s.GeoPoint(v.startLat,v.startLon);
    for(let j=1;j<count;j++){
     circle.offsetDistanceAlong(a,s.UnitType.METER.convertTo(v.distance*j/count,s.UnitType.GA_RADIAN),point,Math.PI);
     add(point.lat,point.lon,'',9)
    }
   }
   add(v.endLat,v.endLon,'',9)
  }
  const ident=leg.fixIcaoStruct&&leg.fixIcaoStruct.ident;
  if(Number.isFinite(c.endLat)&&Number.isFinite(c.endLon)){
   const last=rows[rows.length-1];
   if(ident&&vectors.length&&last.type%10===9){last.name=ident;last.type=(last.type>=10?10:0)+(leg.fixIcaoStruct.type==='V'?3:2)}
   else if(!vectors.length)add(c.endLat,c.endLon,ident,2)
  }else if(!vectors.length)gap=true
 }
 // A terminal marker must never connect a missed approach or vectors back to the field.
 const end=rows[rows.length-1];
 if(end&&Math.abs(end.lat-dest.lat)+Math.abs(end.lon-dest.lon)>.00001)gap=true;
 add(dest.lat,dest.lon,dest.icaoStruct.ident,1);
 if(rows.length<2)throw Error('NO CALCULATED PATH');
 if(rows.length>512)throw Error('PATH TOO LONG');
 return rows
}
async function publish(rows,owner){
 const pack=x=>Array.from(x).reduce((v,c)=>37*v+parseInt(c,36)+1,0);
 const now=Math.max(Date.now(),(owner.lastSerial||0)+1);owner.lastSerial=now;
 await split('COMMIT',0);
 await write('N',0);await write('STATE',0);await write('NEXT',0);await write('TRACK',0);
 await split('SERIAL',now);
 for(let i=0;i<rows.length;i+=16){
  const batch=[];
  rows.slice(i,i+16).forEach((p,j)=>[pack(p.name),p.lat,p.lon,p.type].forEach((v,k)=>batch.push(write('P'+(i+j)+'_'+k,v))));
  await Promise.all(batch)
 }
 if(!owner.alive)throw Error('GAUGE CLOSED');
 await Promise.all([write('N',rows.length),write('STATE',2)]);
 await split('COMMIT',now);await split('BEAT',Date.now());owner.published=true
}
/* guidance */
async function boot(owner){
 await rr5Libraries();
 const s=window.rr17sdk,w=window.wtlinesdk;
 if(!s||!w)throw Error('SDK LOAD FAILED '+window.rr17sdkError);
 const bus=new s.EventBus(),fac=new s.FacilityLoader(s.FacilityRepository.getRepository(bus));
 const calc=new s.FlightPathCalculator(fac,{defaultClimbRate:1800,defaultSpeed:220,bankAngle:25,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:s.FlightPathAirplaneSpeedMode.Default,airplaneWindMode:s.FlightPathAirplaneWindMode.None,calculateDiscontinuityVectors:false},bus);
 const planner=s.FlightPlanner.getPlanner(bus,calc,w.WTLineFmsUtils.buildWT21LegName);
 const repo=new w.WTLineLegacyDefaultFlightPlanRepository(planner);
 const fms=new w.WTLineFms(bus,fac,planner,new s.SmoothingPathCalculator(bus,planner,0),new w.WTLineFixInfoManager(bus,fac,0,planner),repo);
 Object.assign(owner,{bus,fac,planner,fms});
 await fms.initFlightPlans();
 report('WAIT FACILITY');
 await fac.awaitInitialization();
 try{d6Start(owner,s,repo)}catch(e){owner.guidanceError=String(e.stack||e)}
 const manager=await s.FlightPlanRouteManager.getManager();
 class Loader extends w.WTLineFlightPlanRouteLoader{
  setCruiseAltitude(){}
  async loadFromRoute(op,route){
   if(!route||!route.departureAirport||!route.departureAirport.ident||!route.destinationAirport||!route.destinationAirport.ident||!owner.alive)return false;
   if(owner.pending||owner.editing||owner.loading||owner.published&&SimVar.GetSimVarValue(prefix+'GUIDE','number')===1)return false;
   owner.loading=true;report('LOAD',route.departure+' '+route.arrival);
   try{
    const loaded=await w.WTLineFlightPlanRouteLoader.prototype.loadFromRoute.call(this,op,route,false);
    if(!loaded)throw Error('WT LOAD REFUSED');
    const mod=fms.getPrimaryModFlightPlan();
    // WTLine can store an airport as metadata without a flyable terminal leg.
    if(!route.arrival&&!(route.approach&&route.approach.type)&&mod.procedureDetails.approachIndex<0&&mod.procedureDetails.arrivalIndex<0){
     const dest=route.destinationAirport,tail=mod.tryGetLeg(mod.length-1);
     if(tail&&!s.ICAO.valueEquals(tail.leg.fixIcaoStruct,dest)&&!route.destinationRunway.number){
      const end=mod.segmentCount;
      mod.addSegment(end,s.FlightPlanSegmentType.Destination);
      mod.addLeg(end,s.FlightPlan.createLeg({type:s.LegType.TF,fixIcaoStruct:dest}))
     }
    }
    await mod.calculate(0);
    const check=await w.WTLineFlightPlanRouteUtils.createRouteFromFlightPlan(fac,mod);
    owner.readback=check;
    if(!rr5Match(route,check))throw Error('MOD ROUTE DIFF');
    const expectedLegs=Array.from(mod.legs(),l=>[l.leg.type,l.leg.fixIcao]);
    const [a,b]=await Promise.all([route.departureAirport,route.destinationAirport].map(q=>fac.getFacility(s.FacilityType.Airport,q)));
    const rows=geometry(s,mod,a,b);
    if(!owner.alive||op!==this.loadOpId)return false;
    fms.execModFlightPlan();
    const committed=planner.getFlightPlan(0);
    const actualLegs=Array.from(committed.legs(),l=>[l.leg.type,l.leg.fixIcao]);
    if(JSON.stringify(expectedLegs)!==JSON.stringify(actualLegs))throw Error('EXEC LEGS DIFF');
    owner.proof=rrProof(route);
    await write('MODN',0);owner.airports=[a,b];owner.rrExecuted=check;
    await publish(rows,owner);
    owner.proofSerial=owner.lastSerial;owner.path=rows;report('ACTIVE',rows.length);return true
   }catch(e){
    report('REJECTED',e.stack||String(e));
    if(repo.planInMod.get())fms.cancelMod();
    return false
   }finally{owner.loading=false}
  }
 }
 if(!owner.alive)return;
 const loader=new Loader(fms,0),sync=new w.WTLineFlightPlanRouteSyncManager(fms);
 Object.assign(owner,{loader,sync,manager});
 sync.init(manager,loader);sync.startAutoReply();sync.startAutoSync();report('READY')
}
class RR17D5 extends BaseInstrument{
 get templateID(){return 'RR17_D5_CORE'}
 connectedCallback(){
  super.connectedCallback();if(this.alive)return;
  this.alive=true;this.published=false;this.next=0;window.RR17D5=this;
  this.ready=boot(this).catch(e=>report('BOOT FAILED',e.stack||String(e)))
 }
 Update(){
  super.Update();const now=Date.now();
  if(this.alive&&this.d6&&this.published&&!this.loading){
   try{this.d6.step(now)}catch(e){this.guidanceError=String(e.stack||e)}
   if(!this.pollAt||now>=this.pollAt){this.pollAt=now+200;this.d6.poll().catch(e=>this.lastError=String(e))}
  }
  if(this.alive&&this.published&&now>=this.next){this.next=now+1000;split('BEAT',now).catch(e=>report('BEAT FAILED',e))}
 }
 disconnectedCallback(){
  this.alive=false;if(this.d6)this.d6.close();if(this.sync)this.sync.destroy();
  if(super.disconnectedCallback)super.disconnectedCallback()
 }
}
registerInstrument('rr17-d5-core-element',RR17D5);
})();