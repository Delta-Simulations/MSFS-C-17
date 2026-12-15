// A 2020-shaped native transport. Keep the bundled FacilityLoader,
// route manager bridge, WTLine, sync manager and gauge code in the loop.
const assert=require('node:assert/strict');
module.exports=function legacyTransport(env,sdk,data,answers){
 const handlers={},listeners=[],commands=[];
 const old=env.Coherent.call;
 const clone=o=>JSON.parse(JSON.stringify(o,(k,v)=>k.endsWith('IcaoStruct')||k==='icaoStruct'?undefined:v));
 env.RegisterViewListener=(name,onReady)=>{
  assert.notEqual(name,'JS_LISTENER_PLANNEDROUTE');
  if(onReady)queueMicrotask(onReady);
  return {on(event,fn){handlers[event]=fn},triggerToAllSubscribers(){}};
 };
 env.Coherent.call=async(name,...args)=>{
  if(name==='SEARCH_BY_IDENT'){
   commands.push(name);
   const match=data[args[0]];
   return match?[match.icao]:[];
  }
  if(name.startsWith('LOAD_')){
   assert(['LOAD_AIRPORT','LOAD_INTERSECTION','LOAD_VOR','LOAD_NDB'].includes(name),name);
   commands.push(name);
   assert.equal(typeof args[0],'string');
   const obj=data[sdk.ICAO.getIdent(args[0])];
   if(!obj)return false;
   const event=name==='LOAD_AIRPORT'?'SendAirport':'SendIntersection';
   const wire=clone(obj);
   if(event==='SendIntersection')wire.routes=[];
   queueMicrotask(()=>handlers[event](wire));
   return true;
  }
  return old(name,...args);
 };
 env.requestAnimationFrame=fn=>setTimeout(fn,10);
 env.RegisterGenericDataListener=ready=>{
  queueMicrotask(ready);
  return {onDataReceived(key,cb){listeners.push([key,cb]);},
   send(key,packet){
    const copy=JSON.parse(JSON.stringify(packet));
    for(const e of copy.data){
     if(e.topic==='rr17_2020_plan_reply')answers.push([e.data.requestId,e.data.route]);
    }
    for(const [k,cb] of listeners)if(k===key)queueMicrotask(()=>cb(copy));
   }};
 };
 sdk.FlightPlanRouteManager.getManager=()=>{throw Error('2024 route service unavailable')};
 return ()=>{
  for(const k of ['SEARCH_BY_IDENT','LOAD_AIRPORT','LOAD_INTERSECTION'])assert(commands.includes(k),k);
  assert.equal(answers.length,1);
  console.log('OFFLINE ONLY - 2020 profile, string ICAOs, synced CDU and WTLine gauges, SID / STAR and actual plan readback');
 };
};