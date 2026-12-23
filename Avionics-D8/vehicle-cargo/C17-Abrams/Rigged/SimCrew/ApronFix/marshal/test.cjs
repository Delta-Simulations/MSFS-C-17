// Run with node test.cjs. Instantiates the actual production .wasm against an in-memory host.
// No simulator calls, aircraft assets or network. Struct offsets follow the 2024 SDK.
const assert = require('node:assert/strict');
const wasm = require('node:fs').readFileSync(require('node:path').join(__dirname, 'rr17_marshaller.wasm'));
assert(WebAssembly.validate(wasm));
const moduleW = new WebAssembly.Module(wasm);
const imports = WebAssembly.Module.imports(moduleW).map(x=>x.name);
assert(!imports.some(n=>/AVarSet|Transmit|FlightPlan|Waypoint|AIRelease/i.test(n)));
assert(!imports.includes('SimConnect_SetDataOnSimObject'));
const guide='Marshaller_Male_Summer_Indian',approach=[guide];
const fields=['PLANE LATITUDE','PLANE LONGITUDE','PLANE ALTITUDE','PLANE PITCH DEGREES','PLANE BANK DEGREES','PLANE HEADING DEGREES TRUE'];
function host() {
    let out, mem, cb, packet=0, message, nextId=47;
    let reads=[], creates=[], deletes=[], defs=[], events={}, tags=[''], seen=new Set();
    const txt=p=>mem.toString('utf8',p,mem.indexOf(0,p));
    const n=p=>{let s=txt(p); if(!tags.includes(s))tags.push(s); return tags.indexOf(s)};
    const pose=p=>fields.map((_,i)=>mem.readDoubleLE(p+8*i));
    const signal={NATIVE:1,ACTIVE:1,SECURE:0,SEC:0,MIX:1,POS:0,CREW:0};
    const key=i=>tags[i].replace(/^RR17_M1_/,'');
    const av={...Object.fromEntries(fields.map((k,i)=>[k,[31.866,-106.378,3965.42,-.3,.62,0][i]])),
        TITLE:'Boeing C17 USAF 30601','SIM ON GROUND':1,'GROUND ALTITUDE':3953.08};
    const h={av,signal,creates,reads,deletes,events,defs,open:0,closed:0,fail:{},dropped:new Set()};
    const fail=what=>h.fail[what]>0 && h.fail[what]-->0;
    const env={
        fsVarsGetUnitId:n,fsVarsGetAVarId:n,fsVarsRegisterLVar:n,
        fsVarsLVarGet(id,u,p){ if(h.dropped.has(key(id)))return 1; mem.writeDoubleLE(signal[key(id)]??0,p);return 0; },
        fsVarsLVarSet(id,u,v){ const name=key(id);assert.match(name,/^(MARSHAL_|AIRCREW_MASK|DRIVER_MASK)/);signal[name]=v;return 0; },
        fsVarsAVarGet(id,u,par,p,target){assert.equal(target,0);const k=tags[id];assert(k in av);mem.writeDoubleLE(av[k],p);return 0;},
        fsVarsAVarBufferGet(id,u,par,p,bytes,target){
            assert.equal(tags[id],'TITLE');assert.equal(tags[u],'string');assert.equal(target,0);
            if(fail('title'))return 1;mem.write(av.TITLE+'\0',p,bytes);return 0;
        },
        SimConnect_Open(ptr){h.open++;if(fail('open'))return -1;mem.writeBigUInt64LE(42n,ptr);return 0;},
        SimConnect_CallDispatch(handle,fn){cb=out.__indirect_function_table.get(fn);return 0;},
        SimConnect_Close(){h.closed++;return 0;},
        SimConnect_SubscribeToSystemEvent(handle,num,ptr){events[txt(ptr)]=num;return 0;},
        SimConnect_AddToDataDefinition(handle,def,name,unit,type){
            assert.equal(type,4);defs.push([txt(name),txt(unit)]);h.definition={packet:++packet};return fail('def')?-1:0;
        },
        SimConnect_AICreateSimulatedObject_EX1(handle,name,livery,pos,req){
            assert.equal(handle,42n);assert.equal(txt(livery),'');
            const t=txt(name);creates.push({name:t,pose:pose(pos),req,ground:mem.readUInt32LE(pos+48),speed:mem.readUInt32LE(pos+52),packet:++packet});
            return fail(t)?-1:0;
        },
        SimConnect_GetLastSentPacketID(handle,p){mem.writeUInt32LE(packet,p);return 0;},
        SimConnect_RequestDataOnSimObject(handle,req,def,id,period,flags,origin,interval,limit){
            assert.deepEqual([handle,def,period,flags,origin,interval,limit],[42n,1,1,0,0,0,0]);
            assert(seen.has(id)&&id>0);
            reads.push({id,req,packet:++packet});return fail('probe')?-1:0;
        },
        SimConnect_AIRemoveObject(handle,id,req){assert(seen.has(id));assert(id>0);deletes.push({id,req,packet:++packet});return fail('remove')?-1:0;}
    };
    out=new WebAssembly.Instance(moduleW,{env,wasi_snapshot_preview1:{commit_pages(){return 0;}}}).exports;
    out.__wasm_call_ctors();mem=Buffer.from(out.memory.buffer);out.module_init();
    message=out.malloc(512);mem=Buffer.from(out.memory.buffer);
    function send(kind,args) {
        let n=(3+args.length)*4;
        [n,1,kind,...args].forEach((v,i)=>mem.writeUInt32LE(v>>>0,message+4*i));cb(message,n,0);
    }
    h.sample=(q,meters,id=q.id,def=1,len=48)=>{
        [len,1,8,q.req,id,def,0,1,1,1].forEach((v,i)=>mem.writeUInt32LE(v>>>0,message+4*i));
        mem.writeDoubleLE(meters,message+40); cb(message,len,0);
    };
    h.terrain=(slope)=>av['GROUND ALTITUDE']*.3048+4*Math.sin(av['PLANE BANK DEGREES']*Math.PI/180)+18.3*slope;
    h.tick=(count=1,dt=1/60)=>{for(let i=0;i<count;i++) out.module_pre_sim_physics_update(dt)};
    h.assign=(c,id=nextId++)=>{seen.add(id);send(12,[c.req,id]);return id};
    h.removed=id=>send(5,[0,events.ObjectRemoved,id,0]);
    h.event=e=>send(6,[0,events[e],0]);
    h.reject=(c,ex=7)=>send(1,[ex,c.packet,0]);
    h.quit=()=>send(3,[]);
    h.end=()=>out.module_deinit();
    h.cur=()=>fields.map(k=>av[k]);
    return h;
}
function near(x,y,eps=.001){ assert(Math.abs(x-y)<=eps,x+' vs '+y); }
{
    const h=host(), s=h.signal;
    for(const [name,bad] of [['NATIVE',0],['ACTIVE',0],['SECURE',1],['MIX',0],['SEC',-1],['SEC',254],['SEC',NaN]]) {
        const saved=s[name];s[name]=bad;h.tick(3);s[name]=saved;
    }
    h.av['SIM ON GROUND']=0; h.tick(); h.av['SIM ON GROUND']=1;
    h.av.TITLE='Beechcraft King Air 350'; h.tick(5);
    h.av.TITLE='C172'; h.tick(5);
    h.av.TITLE='Boeing C-17'; h.fail.title=1;h.tick();
    assert.equal(h.open,0);
    h.tick();
    assert.deepEqual(h.creates.map(c=>c.name),approach);

    assert.deepEqual(h.defs,[['GROUND ALTITUDE','meters']]);
    const [g]=h.creates;
    assert.equal(g.ground,1);assert.equal(g.speed,0);assert.equal(g.pose[2],3953.08);assert.equal(g.pose[5],222);
    near((g.pose[0]-h.cur()[0])*110887,-18.3,.02);
    near((g.pose[1]-h.cur()[1])*94640,4,.02);
    const id=h.assign(g);h.assign(g,id);
    for(const n of [0,138,142,168,220,240,253]){s.SEC=n;s.POS=99;s.CREW=2;h.tick(2);}
    assert.equal(h.creates.length,1);assert.equal(s.MARSHAL_ID,id);
    s.SEC=254;h.tick();assert.equal(s.MARSHAL_ID,0);assert.deepEqual(h.deletes.map(a=>a.id),[id]);
    s.MIX=0;s.SEC=152;h.tick(); assert.equal(h.creates.length,1);
    s.MIX=1;h.tick();assert.equal(h.creates.length,2);
    s.ACTIVE=0;h.assign(h.creates[1]);h.tick();assert.equal(h.deletes.length,2);
    h.end();console.log('PASS guide-only lifecycle, orientation, gate and late assignment');
}
function ready() {
    const h=host();h.tick();h.id=h.assign(h.creates[0]);h.tick(18);
    assert.equal(h.reads.length,1);return h;
}
{
    const h=ready(),s=h.signal;
    let q=h.reads[0];
    assert.equal(q.id,h.id);
    h.sample(q,h.terrain(.01),h.id+1);h.sample(q,h.terrain(.01),q.id,2);
    h.sample(q,h.terrain(.01),q.id,1,44);h.tick(4);assert.equal(s.MARSHAL_GRADE,0);
    h.sample(q,h.terrain(.01));h.tick(4);assert(s.MARSHAL_GRADE>0&&s.MARSHAL_GRADE<.01);
    h.tick(60);near(s.MARSHAL_GRADE,.01,.001);
    h.sample(q,h.terrain(-.01));h.tick(5);assert(s.MARSHAL_GRADE>.009);
    h.av['PLANE BANK DEGREES']=-.84;h.sample(h.reads.at(-1),h.terrain(-.05));h.tick(155);
    near(s.MARSHAL_GRADE,-.025,.0001);
    h.tick(28);assert.equal(s.MARSHAL_GRADE,0);
    assert.equal(h.creates.length,1);
    h.tick(240);q=h.reads.at(-1);
    h.sample(q,h.terrain(.037));h.tick(144);near(s.MARSHAL_GRADE,.025,.0002);
    s.ACTIVE=0;h.tick();assert.equal(s.MARSHAL_GRADE,0);assert.equal(s.MARSHAL_ID,0);
    h.sample(q,h.terrain(.024));h.tick(60);assert.equal(s.MARSHAL_GRADE,0);
    h.end();console.log('PASS ground read units, signed bank, interpolation, clamping, expiry, reset and stale packets');
}
for(const fail of ['def','probe','response','invalid','crazy','exception','deferror','none']) {
    const h=host();h.fail[fail]=20;h.tick();const id=h.assign(h.creates[0]);
    if(fail==='deferror')h.reject(h.definition,9);
    h.tick(20);
    if(fail==='invalid')h.sample(h.reads[0],NaN);
    if(fail==='crazy')h.sample(h.reads[0],0);
    if(fail==='exception')h.reject(h.reads[0],3);
    if(fail==='none')h.sample(h.reads[0],h.terrain(0));
    h.tick(600);
    assert.equal(h.signal.MARSHAL_ID,id);assert.equal(h.signal.MARSHAL_GRADE,0);
    assert(h.reads.length<=4);assert.equal(h.creates.length,1);
    h.end();
}
console.log('PASS missing/invalid/failed altitude support does not disturb guide, bounded retries');
{
    const h=host(),s=h.signal;h.fail.open=1;h.fail[guide]=1;h.tick(130);
    assert.equal(h.open,2);assert.equal(h.creates.length,1);h.tick(33);
    h.reject(h.creates.at(-1),22);assert.equal(s.MARSHAL_EXCEPTION,22);
    h.tick(65);const g=h.assign(h.creates.at(-1));h.tick(185);h.removed(g);
    assert.equal(s.MARSHAL_ID,0);h.tick(35);assert.equal(h.creates.length,4);
    h.assign(h.creates.at(-1));h.fail.remove=1;s.ACTIVE=0;h.tick();
    const last=h.deletes.at(-1);h.reject(last);h.tick(45);
    assert.equal(h.deletes.filter(c=>c.id===last.id).length,2);
    h.end(); console.log('PASS open, create and removal retries, cull and recovery');
}
{
    const h=host(),s=h.signal;
    h.av['PLANE HEADING DEGREES TRUE']=90;h.av['PLANE LONGITUDE']=-179.99999;
    h.tick();const g=h.creates[0];assert(g.pose[1]>179.99);assert.equal(g.pose[5],312);
    near((g.pose[0]-h.cur()[0])*110887,-4,.02);
    h.tick(17,1);const newGuide=h.creates[1];
    h.assign(g);assert.equal(s.MARSHAL_ID,0);assert.equal(h.deletes.length,1);
    const id=h.assign(newGuide);assert.equal(s.MARSHAL_ID,id);h.tick(18);
    h.sample(h.reads.at(-1),h.terrain(.01));h.tick(30);assert(s.MARSHAL_GRADE>0.);
    h.event('FlightLoaded');assert.equal(s.MARSHAL_ID,0);assert.equal(h.deletes.length,2);assert.equal(s.MARSHAL_GRADE,0);
    h.tick(30);h.assign(h.creates.at(-1));h.av['SIM ON GROUND']=0;h.tick();assert.equal(s.MARSHAL_ID,0);
    assert.equal(h.deletes.length,3);
    h.quit();h.end();assert.equal(h.closed,1);
    console.log('PASS dateline, assignment timeout, flight reload, airborne, shutdown');
}
for(const rate of [15,30,60,120,240]) {
    const h=host();h.tick();const g=h.assign(h.creates[0]);
    let sent=0;
    for(let t=0;t<rate*10;t++){
        h.tick(1,1/rate);
        if(h.reads.length>sent)h.sample(h.reads[sent++],h.terrain(.007));
    }
    near(h.signal.MARSHAL_GRADE,.007,1e-6);
    assert(sent>=9&&sent<=10);assert.equal(h.creates.length,1);
    h.av.TITLE='King Air';h.tick();assert.equal(h.signal.MARSHAL_ID,0);assert.equal(h.signal.MARSHAL_GRADE,0);
    h.end();assert.deepEqual(h.deletes.map(a=>a.id),[g]);assert.equal(h.closed,1);
}
console.log('PASS 15 to 240 fps, at most 1 read per second, only the owned guide removed on aircraft change');

{
    const h=ready(),s=h.signal;
    h.sample(h.reads[0],h.terrain(-.013));h.tick(5);
    near(s.MARSHAL_GRADE_HOLD,s.MARSHAL_GRADE,1e-9);
    assert(s.MARSHAL_GRADE_HOLD>-.013 && s.MARSHAL_GRADE_HOLD<0);
    s.SEC=254;s.POS=100;s.CREW=1;h.tick(240);
    assert.equal(s.MARSHAL_ID,0);assert.equal(s.MARSHAL_GRADE,0);
    near(s.MARSHAL_GRADE_HOLD,-.013,.000002);
    s.CREW=100;s.SECURE=1;h.tick(1200);
    near(s.MARSHAL_GRADE_HOLD,-.013,1e-9);
    assert.equal(h.reads.length,1);
    s.SECURE=0;s.CREW=0;s.SEC=243;h.tick();
    near(s.MARSHAL_GRADE_HOLD,-.013,1e-9);
    h.assign(h.creates.at(-1));h.tick(20);
    near(s.MARSHAL_GRADE_HOLD,-.013,1e-9);
    h.sample(h.reads.at(-1),h.terrain(.004));h.tick(240);
    assert.equal(s.MARSHAL_GRADE,0);near(s.MARSHAL_GRADE_HOLD,.004,2e-6);
    h.end();assert.equal(s.MARSHAL_GRADE_HOLD,0);
}
for(const reason of ['solo','inactive','unload','badTitle','airborne','move','yaw','reload','aircraft','quit']){
    const h=ready(),s=h.signal;h.sample(h.reads[0],h.terrain(.007));h.tick(40);
    assert(s.MARSHAL_GRADE_HOLD>0);
    s.SEC=254;s.POS=100;s.SECURE=1;h.tick();
    if(reason==='solo')s.MIX=0;
    if(reason==='inactive')s.ACTIVE=0;
    if(reason==='unload')s.NATIVE=0;
    if(reason==='badTitle')h.av.TITLE='Beechcraft King Air';
    if(reason==='airborne')h.av['SIM ON GROUND']=0;
    if(reason==='move')h.av['PLANE LATITUDE']+=.005;
    if(reason==='yaw')h.av['PLANE HEADING DEGREES TRUE']+=15;
    if(reason==='reload')h.event('FlightLoaded');
    if(reason==='aircraft')h.event('AircraftLoaded');
    if(reason==='quit')h.quit();
    h.tick();assert.equal(s.MARSHAL_GRADE_HOLD,0,reason);h.end();
}
console.log('PASS separate held slope survives guide release, stale reads, secured ground and re-entry, clears on every stand invalidation');
