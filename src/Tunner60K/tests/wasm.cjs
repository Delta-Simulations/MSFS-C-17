// Run: node tests/wasm.cjs [optional/path/to/rr88_tunner.wasm]
// Executes the shipped module, substituting just the MSFS and SimConnect host.
// No running simulator, Community files or native libraries needed.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const filename = process.argv[2] || path.join(__dirname, '../output/Community/rr88-c17-tunner/modules/rr88_tunner.wasm');
const compiled = new WebAssembly.Module(fs.readFileSync(filename));
const prefix = 'RR_C17_TUNNER_';
const fwd = 'PAYLOAD STATION WEIGHT:3', aft = 'PAYLOAD STATION WEIGHT:4';
const loader = 724;
const recv = {exception:1, open:2, event:4, removed:5, filename:6, data:8, assigned:12};
const phase = {idle:0, opening:1, spawning:2, approach:3, raise:4, transfer:5, verify:6,
               lower:7, depart:8, complete:9, stopped:10};
const step = 0.125;
const poseFields = [
    ['PLANE LATITUDE','degrees'], ['PLANE LONGITUDE','degrees'],
    ['PLANE HEADING DEGREES TRUE','degrees'], ['PLANE ALTITUDE','meters'],
    ['PLANE PITCH DEGREES','degrees'], ['PLANE BANK DEGREES','degrees'],
];

// Local WGS84 scale as a series, independent of the controller's projection.
function relative(a, pose) {
    const phi=a['PLANE LATITUDE']*Math.PI/180, h=a['PLANE HEADING DEGREES TRUE']*Math.PI/180;
    const n=(pose.lat-a['PLANE LATITUDE'])*(111132.92-559.82*Math.cos(2*phi)+1.175*Math.cos(4*phi));
    const e=(pose.lon-a['PLANE LONGITUDE'])*(111412.84*Math.cos(phi)-93.5*Math.cos(3*phi)+0.118*Math.cos(5*phi));
    return {forward:n*Math.cos(h)+e*Math.sin(h), right:e*Math.cos(h)-n*Math.sin(h)};
}
function near(value, expected, tolerance=0.02) {
    assert.ok(Math.abs(value-expected)<tolerance, 'expected '+expected+' ± '+tolerance+', got '+value);
}

function simulator({auto=true, commit='ok', interval=step, packetInterval=1} = {}) {
    const a = {
        TITLE: 'Boeing C17 USAF 30601', 'PAYLOAD STATION COUNT': 4,
        'SIM ON GROUND': 1, 'BRAKE PARKING POSITION': 1, 'GROUND VELOCITY': 0,
        'LIGHT BEACON:4': 1, 'LIGHT BEACON:5': 0, [fwd]: 0, [aft]: 0,
        'TOTAL WEIGHT': 320000, 'PLANE LATITUDE': 47.1, 'PLANE LONGITUDE': -122.2,
        'PLANE HEADING DEGREES TRUE': 90, 'PLANE PITCH DEGREES': 0,
        'PLANE BANK DEGREES': 0, 'GROUND ALTITUDE': 100, 'PLANE ALTITUDE': 103.4,
    };
    const l = {C17_CargoDoor_POS:50, C17_PAYLOAD_MODE:0};
    const read = key => l[prefix + key];
    const set = (key, value=1) => { l[prefix + key] = value; };
    const names = [''], subscriptions = {}, queue = [], writes = [], created = [], removed = [];
    const definitions = {1:[],2:[]};
    const truck = {pose:null, stream:null, commands:[], frames:0, mute:false, parked:false,
                   change:sample=>sample};
    let api, packet, closed = false, frame = 0, dispatch, registrations=0;
    const mem = () => Buffer.from(api.memory.buffer);
    function string(ptr) {
        const buf = mem();
        return buf.toString('utf8', ptr, buf.indexOf(0, ptr));
    }
    function id(ptr) {
        const s = string(ptr);
        const i = names.indexOf(s);
        return i < 0 ? names.push(s) - 1 : i;
    }
    // MSFS_Core.h uses pack(4). FsVarParamArray = {size, array*}.
    // FsVarParamVariant = {uint8 type, 3 padding bytes, union value}.
    function avar(nameId, args) {
        const b = mem(), n = b.readUInt32LE(args);
        if (n === 0) return names[nameId];
        assert.equal(n, 1);
        const p = b.readUInt32LE(args + 4);
        assert.equal(b[p], 0, 'integer index');
        return names[nameId] + ':' + b.readUInt32LE(p + 4);
    }
    function output(value, ptr) {
        if (value === undefined) return 6; // FS_VAR_ERROR_NOT_REGISTER
        mem().writeDoubleLE(value, ptr);
        return 0;
    }
    const env = {
        fsVarsGetUnitId:id, fsVarsGetAVarId:id, fsVarsRegisterLVar:id, fsVarsGetLVarId:id,
        fsVarsLVarGet(key, unit, ptr) { return output(l[names[key]], ptr); },
        fsVarsLVarSet(key, unit, value) {
            assert.ok(names[key].startsWith(prefix), 'unexpected LVar write ' + names[key]);
            assert.ok(Number.isFinite(value));
            l[names[key]] = value;
            return 0;
        },
        fsVarsAVarBufferGet(key, unit, args, ptr, count, target) {
            assert.equal(target, 0);
            assert.equal(avar(key,args), 'TITLE');
            assert.equal(names[unit], 'string');
            mem().write(a.TITLE + '\0', ptr, count);
            return 0;
        },
        fsVarsAVarGet(key, unit, args, ptr, target) {
            if(target!==0){
                assert.equal(target,loader);
                const i=poseFields.findIndex(([n,u])=>n===avar(key,args)&&u===names[unit]);
                assert.ok(i>=0);
                if(!truck.direct)return 6;
                return output(truck.direct(truck.pose)[['lat','lon','hdg','alt','pitch','bank'][i]],ptr);
            }
            assert.equal(target, 0);
            return output(a[avar(key,args)], ptr);
        },
        fsVarsAVarSet(key, unit, args, value, target) {
            const name = avar(key,args);
            assert.deepEqual([name,names[unit],value,target],[fwd,'pounds',14000,0]);
            writes.push([name, names[unit], value, target, read('TRANSFER'), read('LOADED')]);
            if (commit === 'reject') return 3;
            if (commit === 'ok') {
                a['TOTAL WEIGHT'] += value - a[name];
                a[name] = value;
            }
            return 0;
        },
        SimConnect_Open(ptr) {
            mem().writeUInt32LE(123, ptr);
            queue.push([recv.open]);
            return 0;
        },
        SimConnect_SubscribeToSystemEvent(handle, eventId, name) {
            subscriptions[string(name)] = eventId;
            return 0;
        },
        SimConnect_AddToDataDefinition(handle, def, variable, units, type) {
            assert.equal(type,4,'SIMCONNECT_DATATYPE_FLOAT64');
            definitions[def].push([string(variable).toUpperCase(),string(units).toLowerCase()]);
            return 0;
        },
        SimConnect_RequestDataOnSimObject(handle, request, def, object, period) {
            assert.equal(def,2);
            assert.equal(object,loader);
            if (period===0) { truck.stream=null; return 0; }
            assert.equal(period,3,'SIMCONNECT_PERIOD_SIM_FRAME');
            assert.equal(request,created.at(-1).request);
            assert.deepEqual(definitions[def],poseFields);
            truck.stream={request,def,object};
            return 0;
        },
        SimConnect_SetDataOnSimObject(handle, def, object, flags, count, bytes, ptr) {
            assert.equal(object,loader,'may only move the assigned loader');
            assert.equal(def,1);
            assert.deepEqual(definitions[def],poseFields.slice(0,3));
            assert.equal(flags,0);
            assert.ok(count===0 || count===1);
            assert.equal(bytes,24);
            const b=mem();
            const row={lat:b.readDoubleLE(ptr),lon:b.readDoubleLE(ptr+8),hdg:b.readDoubleLE(ptr+16)};
            assert.ok(Object.values(row).every(Number.isFinite));
            truck.commands.push({...row,frame,phase:read('PHASE')});
            if (!truck.parked) Object.assign(truck.pose,row);
            return 0;
        },
        SimConnect_CallDispatch(handle, cb, ctx) {
            // WASM registers a persistent handler. Receiving is independent
            // of the pre-physics hook, including frames with no new data.
            registrations++;
            if (dispatch) return -1;
            const callback = api.__indirect_function_table.get(cb);
            dispatch = () => {
            const stream = truck.stream;
            for (const words of queue.splice(0)) {
                const b = mem(), size = 8 + 4 * words.length;
                [size, 1, ...words].forEach((word,i) => b.writeUInt32LE(word, packet + 4*i));
                callback(packet, size, ctx);
            }
            // One sample each frame, reflecting the *previous* frame's physical
            // position. Never assume success from the write call itself.
            if (stream && truck.stream===stream && !truck.mute && frame%packetInterval===0) {
                const row=truck.change({...stream,...truck.pose});
                const buf=mem(), size=40+6*8;
                [size,6,recv.data,row.request,row.object,row.def,0,1,1,6]
                    .forEach((word,i)=>buf.writeUInt32LE(word,packet+i*4));
                [row.lat,row.lon,row.hdg,row.alt,row.pitch,row.bank]
                    .forEach((v,i)=>buf.writeDoubleLE(v,packet+40+8*i));
                truck.frames++;
                callback(packet,size,ctx);
            }
            };
            return 0;
        },
        SimConnect_AICreateSimulatedObject(handle, name, pos, request) {
            const b = mem();
            created.push({name:string(name), request, frame, lat:b.readDoubleLE(pos), lon:b.readDoubleLE(pos+8),
                feet:b.readDoubleLE(pos+16), hdg:b.readDoubleLE(pos+40), ground:b.readUInt32LE(pos+48)});
            const spawn=created.at(-1);
            truck.pose={lat:spawn.lat,lon:spawn.lon,hdg:spawn.hdg,alt:spawn.feet*.3048,pitch:0,bank:0};
            if (auto) queue.push([recv.assigned, request, loader]);
            return 0;
        },
        SimConnect_AIRemoveObject(handle, object) {
            assert.equal(object,loader);
            truck.stream=null;
            removed.push(object);
            return 0;
        },
        SimConnect_Close() { closed = true; return 0; },
    };
    api = new WebAssembly.Instance(compiled, {env, wasi_snapshot_preview1:{commit_pages:()=>0}}).exports;
    api.__wasm_call_patched_ctors();
    packet = api.malloc(512);
    assert.ok(packet);
    api.module_init();
    function tick(frames=1) {
        for(let i=0; i<frames; ++i) {
            ++frame;
            if(dispatch) dispatch();
            api.module_pre_sim_physics_update(interval);
        }
    }
    function event(name, data=0) {
        const type = name === 'ObjectRemoved' ? recv.removed : name === 'AircraftLoaded' ? recv.filename : recv.event;
        assert.ok(name in subscriptions, 'Missing event subscription ' + name);
        queue.push([type, 0, subscriptions[name], data]);
        tick();
    }
    function until(goal) {
        for(let i=0; i<Math.ceil(90/interval) && read('PHASE')!==goal && read('PHASE')!==phase.stopped; i++) tick();
        assert.equal(read('PHASE'),goal,'Unexpected final phase ' + read('PHASE') + ', error ' + read('ERROR'));
    }
    function close() {
        api.module_deinit();
        api.free(packet);
        assert.ok(closed);
        assert.equal(read('READY'),0);
    }
    if (!dispatch) tick(); // Also allow replaying the pre-fix 0.2.1 binary.
    tick();
    assert.equal(read('READY'),1);
    return {a,l,read,set,tick,event,until,close,queue,writes,created,removed,truck,
            elapsed:()=>frame*interval,registrations:()=>registrations};
}

for (const packetInterval of [1, 4, 10]) {
    test('async near-ramp measurements, 60 Hz physics and every '+packetInterval+' frames',()=>{
        const s=simulator({interval:1/60,packetInterval});
        // Docking geometry measured in-sim. No geographic position needed.
        Object.assign(s.a,{'PLANE ALTITUDE':5.711460465,'GROUND ALTITUDE':2.016617636,
            'PLANE PITCH DEGREES':-.15560938,'PLANE HEADING DEGREES TRUE':229.59182055});
        s.truck.change=r=>({...r,alt:2.10519179,pitch:.38302127,bank:.068677,
            lat:r.lat-.004/111000,lon:r.lon-.005/76000});
        s.set('REQUEST');
        s.until(phase.raise);
        assert.ok(s.elapsed()<12.5);
        s.until(phase.transfer);
        near(s.read('DECK_M'),1.921,0.002);
        assert.equal(s.read('BRIDGE'),1);
        assert.deepEqual(s.writes,[]);
        s.until(phase.complete);
        assert.equal(s.registrations(),1);
        assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
        s.close();
    });
}

for(const mode of ['valid','off center','no altitude']){
    test('direct truck feedback when callback unavailable, '+mode,()=>{
        const s=simulator();
        s.truck.mute=true;
        s.truck.direct=r=>mode==='valid'? r : mode==='off center'? {...r,lat:r.lat+.00001}:{...r,alt:undefined};
        s.set('REQUEST');
        s.until(mode==='valid'?phase.complete:phase.stopped);
        assert.equal(s.writes.length,mode==='valid'?1:0);
        assert.equal(s.read('ERROR'),mode==='valid'?0:14);
        s.close();
    });
}

test('one six-pallet delivery, native readback and clean departure', () => {
    const s = simulator();
    s.set('REQUEST');
    s.until(phase.approach);
    assert.equal(s.created.length,1);
    const spawn = s.created[0];
    assert.equal(spawn.name,'RR88 Tunner 60K');
    assert.equal(spawn.ground,1);
    near(relative(s.a,spawn).forward,-45.5);
    near(relative(s.a,spawn).right,1.65);
    near(spawn.feet*0.3048,100);
    s.until(phase.raise);
    near(relative(s.a,s.truck.pose).forward,-21.5);
    near(relative(s.a,s.truck.pose).right,0);
    near(s.truck.pose.hdg,90);
    assert.ok(s.truck.frames>70);
    const raiseStart = s.elapsed();
    s.until(phase.transfer);
    near(s.elapsed()-raiseStart,3,step);
    const transferStart=s.elapsed();
    assert.equal(s.read('APPROACH'),1);
    assert.equal(s.read('BRIDGE'),1);
    assert.ok(Math.abs(s.read('DECK_M') - 1.7)<1e-5);
    const counts = new Set();
    for(let i=0; i<320 && s.read('PHASE')===phase.transfer; ++i) {
        counts.add(s.read('LOADED'));
        assert.deepEqual(s.writes,[]);
        assert.equal(s.read('HANDOFF'),0);
        s.tick();
    }
    assert.deepEqual([...counts],[0,1,2,3,4,5,6]);
    assert.equal(s.read('PHASE'),phase.verify);
    near(s.elapsed()-transferStart,19,step);
    assert.equal(s.read('HANDOFF'),0);
    s.until(phase.lower);
    assert.equal(s.read('HANDOFF'),1);
    const lowerStart = s.elapsed();
    s.until(phase.depart);
    near(s.elapsed()-lowerStart,3,step);
    assert.equal(s.read('BRIDGE'),0);
    const departStart = s.elapsed();
    s.tick(9/step);
    assert.equal(s.read('APPROACH'),0);
    const parked={...s.truck.pose};
    s.tick(15/step-1);
    assert.deepEqual(s.truck.pose,parked);
    assert.equal(s.read('HANDOFF'),1);
    assert.equal(s.read('PHASE'),phase.depart);
    assert.deepEqual(s.removed,[]);
    s.until(phase.complete);
    near(s.elapsed()-departStart,24,step);
    near(relative(s.a,s.truck.pose).forward,-45.5);
    near(relative(s.a,s.truck.pose).right,1.65);
    s.tick(20);
    s.close();
    assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
    assert.equal(s.a[aft],0);
    assert.equal(s.a[fwd],14000);
    assert.deepEqual(s.removed,[loader]);
});

test('cancel during parked delay removes only the empty truck and retains the payload',()=>{
    const s=simulator();
    s.set('REQUEST');
    s.until(phase.depart);
    s.tick(14/step);
    assert.equal(s.read('PHASE'),phase.depart);
    assert.equal(s.read('APPROACH'),0);
    assert.deepEqual(s.removed,[]);
    s.set('ABORT');s.tick();
    assert.equal(s.read('PHASE'),phase.stopped);
    assert.equal(s.a[fwd],14000);
    assert.equal(s.a[aft],0);
    s.close();
    assert.equal(s.writes.length,1);
    assert.deepEqual(s.removed,[loader]);
});

for (const heading of [0,129.5,270,359.9]) {
    test('approach travels 24 m and centers from aircraft heading ' + heading, () => {
        const s=simulator();
        s.a['PLANE HEADING DEGREES TRUE']=heading;
        s.set('REQUEST');
        s.until(phase.opening);
        const start=s.elapsed();
        s.until(phase.spawning);
        near(s.elapsed()-start,1,step);
        const atSpawn=s.elapsed();
        const origin=relative(s.a,s.created[0]);
        near(origin.forward,-45.5);
        near(origin.right,1.65);
        s.until(phase.raise);
        const docked=s.elapsed()-atSpawn;
        assert.ok(docked>=10 && docked<14,'travel plus stable confirmation '+docked+'s');
        const track=s.truck.commands.map(p=>relative(s.a,p));
        assert.ok(track.length>=40,'expected smooth multi-step approach');
        let last=origin.forward;
        for (const {forward,right} of track) {
            assert.ok(forward>=last-0.01 && forward-last<1,'unexpected movement');
            assert.ok(Math.abs(right)<2.0,'escaped approach lane');
            last=forward;
        }
        near(last-origin.forward,24);
        near(track.at(-1).right,0);
        near(((s.truck.pose.hdg-heading+540)%360)-180,0);
        s.close();
        assert.deepEqual(s.writes,[]);
    });
}

for (const [reason,change] of [
    ['missing feedback', t=>t.mute=true],
    ['vehicle does not follow commands', t=>t.parked=true],
    ['feedback from different object', t=>t.change=r=>({...r,object:r.object+1})],
    ['feedback from stale request', t=>t.change=r=>({...r,request:r.request-1})],
    ['wrong position', t=>t.change=r=>({...r,lat:r.lat+.00001})],
    ['wrong heading', t=>t.change=r=>({...r,hdg:r.hdg+5})],
    ['invalid latitude', t=>t.change=r=>({...r,lat:NaN})],
    ['over-limit truck bank', t=>t.change=r=>({...r,bank:1.2})],
    ['over-limit truck pitch', t=>t.change=r=>({...r,pitch:-2})],
    ['bad feedback definition', t=>t.change=r=>({...r,def:1})],
]) {
    test('block transfer with '+reason, () => {
        const s=simulator();
        change(s.truck);
        s.set('REQUEST');
        s.until(phase.stopped);
        assert.equal(s.created.length,1);
        assert.equal(s.read('ERROR'),14);
        assert.equal(s.read('BRIDGE'),0);
        assert.equal(s.read('TRANSFER'),0);
        assert.equal(s.read('HANDOFF'),0);
        s.close();
        assert.deepEqual(s.writes,[]);
        assert.deepEqual(s.removed,[loader]);
    });
}

test('truck on pavement 0.50 m lower lifts to 2.20 m to meet the same sill', () => {
    const s=simulator();
    s.truck.change=r=>({...r,alt:s.a['GROUND ALTITUDE']-.50});
    s.set('REQUEST');
    s.until(phase.transfer);
    near(s.read('DECK_M'),2.20,1e-6);
    s.tick(151);
    near(s.read('DECK_M'),2.20,1e-6);
    assert.deepEqual(s.writes,[]);
    s.until(phase.complete);
    s.close();
    assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
    assert.deepEqual(s.removed,[loader]);
});

test('truck 0.50 m higher would require 1.20 m deck, refuse below minimum', () => {
    const s=simulator();
    s.truck.change=r=>({...r,alt:s.a['GROUND ALTITUDE']+.50});
    s.set('REQUEST');
    s.until(phase.stopped);
    assert.equal(s.read('ERROR'),8);
    assert.equal(s.read('BRIDGE'),0);
    assert.deepEqual(s.writes,[]);
    s.close();
    assert.deepEqual(s.removed,[loader]);
});

for (const restore of [false,true]) {
    test('missing last transfer sample '+(restore?'waits for valid readback':'expires without writing'), () => {
        const s=simulator();
        s.set('REQUEST');
        s.until(phase.transfer);
        s.tick(19/step-1);
        assert.ok(s.read('TRANSFER')<1);
        assert.equal(s.read('LOADED'),6);
        s.truck.mute=true;
        s.tick();
        assert.equal(s.read('TRANSFER'),1);
        assert.equal(s.read('PHASE'),phase.transfer);
        assert.equal(s.read('HANDOFF'),0);
        assert.deepEqual(s.writes,[]);
        if (restore) {
            s.truck.mute=false;
            s.tick();
            assert.equal(s.read('PHASE'),phase.verify);
            s.until(phase.complete);
            assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
        } else {
            s.until(phase.stopped);
            assert.equal(s.read('ERROR'),14);
            assert.deepEqual(s.writes,[]);
        }
        s.close();
        assert.deepEqual(s.removed,[loader]);
    });
}

test('hold the dock against the measured forward roll throughout lift and transfer', () => {
    // service_191323: from Raise at 11.3752 s to 7.5178 cm forward at
    // 18.2261 s. Model physical motion, so only a real position command
    // can bring the truck back. Leave all position reporting enabled.
    const dt=1/40, speed=.0751782/(18.2261-11.3752);
    const s=simulator({interval:dt});
    Object.assign(s.a,{'PLANE ALTITUDE':6.526395,'GROUND ALTITUDE':2.831693,
        'PLANE PITCH DEGREES':-.35417,'PLANE HEADING DEGREES TRUE':0});
    s.truck.change=r=>({...r,alt:2.829495,pitch:.023852,bank:.054072});
    s.set('REQUEST');
    s.until(phase.raise);
    const start=s.elapsed();
    let peak=0;
    for(let i=0;i<25/dt && [phase.raise,phase.transfer].includes(s.read('PHASE'));++i) {
        s.truck.pose.lat+=speed*dt/111170; // northbound on the mock apron
        peak=Math.max(peak,Math.abs(relative(s.a,s.truck.pose).forward+21.5));
        s.tick();
    }
    assert.equal(s.read('PHASE'),phase.verify,'forward drift interrupted transfer');
    assert.ok(peak<.075,'truck must stay docked, peak forward error '+peak+' m');
    near(s.elapsed()-start,22,.1);
    for(const stage of [phase.raise,phase.transfer])
        assert.ok(s.truck.commands.some(p=>p.phase===stage),'missing dock hold during phase '+stage);
    s.until(phase.complete);
    s.close();
    assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
    assert.deepEqual(s.removed,[loader]);
});

for(const recovery of ['rapid','sparse','never']) {
    test('9 cm transfer offset holds cargo until stable fresh contact, '+recovery,()=>{
        const s=simulator();
        s.set('REQUEST');
        s.until(phase.transfer);
        s.tick(39); // about 24% of the belt stroke
        const q=s.read('TRANSFER'), count=s.read('LOADED'), start=s.elapsed();
        assert.ok(q>.23 && q<.25);
        // With heading 90, latitude is lateral. A persistent physical offset
        // must remain visible even if the controller keeps commanding centre.
        s.truck.change=r=>({...r,lat:r.lat+.09/111170});
        function checkHeld() {
            assert.equal(s.read('PHASE'),phase.transfer);
            assert.equal(s.read('TRANSFER'),q);
            assert.equal(s.read('LOADED'),count);
            assert.equal(s.read('BRIDGE'),1);
            assert.equal(s.read('HANDOFF'),0);
            assert.deepEqual(s.writes,[]);
        }
        s.tick();
        checkHeld();
        if(recovery==='never') {
            s.tick(14);
            checkHeld(); // 1.875 s, still inside the grace period
            s.until(phase.stopped);
            assert.ok(s.elapsed()-start>=2 && s.elapsed()-start<=2+2*step);
            assert.equal(s.read('ERROR'),14);
            assert.equal(s.read('TRANSFER'),q);
            assert.deepEqual(s.writes,[]);
        } else {
            s.truck.change=r=>r;
            s.tick(); // first valid sample after the spike
            checkHeld();
            if(recovery==='sparse') {
                s.truck.mute=true;
                s.tick(2);
                s.truck.mute=false;
                s.tick(); // .375 s elapsed but only two independent samples
            } else {
                s.tick(2); // three samples span only .25 s
            }
            checkHeld();
            for(let i=0;i<3 && s.read('TRANSFER')===q;i++)s.tick();
            const delta=s.read('TRANSFER')-q;
            assert.ok(delta>0 && delta<=step/18+1e-8,'no jump over the paused belt time');
            assert.deepEqual(s.writes,[]);
            s.until(phase.complete);
            assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
        }
        s.close();
        assert.deepEqual(s.removed,[loader]);
    });
}

for (const [reason,change] of [
    ['stale readback', t=>t.mute=true],
    ['lost lateral alignment', t=>t.change=r=>({...r,lat:r.lat+.00001})],
    ['lost heading alignment', t=>t.change=r=>({...r,hdg:r.hdg+10})],
    ['feedback from another loader', t=>t.change=r=>({...r,object:r.object+1})],
    ['abrupt grade change', t=>t.change=r=>({...r,alt:r.alt-.1})],
]) {
    test('loss of contact during transfer ('+reason+') prevents payload write', () => {
        const s=simulator();
        s.set('REQUEST');
        s.until(phase.transfer);
        s.tick(88);
        assert.ok(s.read('TRANSFER')>0.5);
        change(s.truck);
        s.until(phase.stopped);
        assert.equal(s.read('ERROR'),14);
        assert.equal(s.read('HANDOFF'),0);
        s.close();
        assert.deepEqual(s.writes,[]);
        assert.deepEqual(s.removed,[loader]);
    });
}

for (const [key, value, err] of [[fwd,44645,5],[aft,1,5],['GROUND VELOCITY',0.2,2],
    ['BRAKE PARKING POSITION',0,2],['TITLE','Other C17',1],['TOTAL WEIGHT',575000,7],
    ['LIGHT BEACON:4',0,3],['SIM ON GROUND',0,2]]) {
    test('reject ' + key, () => {
        const s=simulator();
        s.a[key]=value;
        s.set('REQUEST');
        s.tick(4);
        assert.equal(s.read('PHASE'),phase.stopped);
        assert.equal(s.read('ERROR'),err);
        assert.deepEqual(s.created,[]);
        assert.deepEqual(s.writes,[]);
        s.close();
    });
}

test('pause stalls transfer, repeated starts do not create duplicates', () => {
    const s=simulator();
    s.set('REQUEST');
    s.until(phase.transfer);
    s.tick(77);
    const q=s.read('TRANSFER');
    assert.ok(q>0 && q<1);
    s.event('Pause_EX1',4);
    s.tick(1600);
    assert.equal(s.read('TRANSFER'),q);
    assert.deepEqual(s.writes,[]);
    s.set('REQUEST');
    s.event('Pause_EX1',0);
    assert.ok(s.read('TRANSFER')>q);
    s.until(phase.complete);
    s.close();
    assert.equal(s.created.length,1);
    assert.equal(s.writes.length,1);
    assert.deepEqual(s.removed,[loader]);
});

for (const [name, change, err] of [
    ['abort', s=>s.set('ABORT'), 0],
    ['brake released', s=>s.a['BRAKE PARKING POSITION']=0, 2],
    ['moving', s=>s.a['GROUND VELOCITY']=1, 2],
    ['other add-on wrote cargo', s=>s.a[fwd]=200, 5],
    ['position drift', s=>s.a['PLANE LATITUDE']+=0.00001, 9],
    ['heading drift', s=>s.a['PLANE HEADING DEGREES TRUE']+=1, 9],
    ['door changed', s=>s.l.C17_CargoDoor_POS=100, 3],
    ['airdrop mode', s=>s.l.C17_PAYLOAD_MODE=1, 4],
    ['SimConnect exception', s=>s.queue.push([recv.exception, 1, 0, 0]), 10],
]) {
    test('mid-transfer ' + name + ' preserves payload and removes loader', () => {
        const s=simulator();
        s.set('REQUEST');
        s.until(phase.transfer);
        s.tick(120);
        change(s);
        s.tick(140);
        assert.equal(s.read('PHASE'),phase.stopped);
        assert.equal(s.read('ERROR'),err);
        s.close();
        assert.deepEqual(s.writes,[]);
        assert.deepEqual(s.removed,[loader]);
    });
}

test('only the cockpit request starts a dispatch, no automatic boarding', () => {
    const s=simulator();
    assert.deepEqual(Object.keys(s.l).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)).sort(),
       'READY REQUEST ABORT PHASE ERROR APPROACH TRANSFER DECK_M HANDOFF LOADED TRIM_CM SLOPE_1 SLOPE_2 SLOPE_3 SLOPE_4 SLOPE_5 SLOPE_6 BRIDGE'.split(' ').sort());
    s.tick(1450);
    assert.deepEqual(s.created,[]);
    assert.equal(s.read('PHASE'),phase.idle);
    s.set('REQUEST');
    s.tick();
    assert.equal(s.read('PHASE'),phase.opening);
    s.set('REQUEST');
    s.until(phase.complete);
    s.close();
    assert.equal(s.created.length,1);
    assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
    assert.deepEqual(s.removed,[loader]);
});

test('aborted spawn discards a late assignment', () => {
    const s=simulator({auto:false});
    s.set('REQUEST');
    s.until(phase.spawning);
    s.set('ABORT');
    s.tick();
    s.queue.push([recv.assigned,s.created[0].request,loader]);
    s.tick();
    assert.equal(s.read('PHASE'),phase.stopped);
    s.close();
    assert.deepEqual(s.removed,[loader]);
    assert.deepEqual(s.writes,[]);
});

test('lost loader aborts without duplicate removal, unrelated object ignored', () => {
    const s=simulator();
    s.set('REQUEST');
    s.until(phase.approach);
    s.event('ObjectRemoved',loader+1);
    assert.equal(s.read('PHASE'),phase.approach);
    s.event('ObjectRemoved',loader);
    assert.equal(s.read('ERROR'),13);
    s.close();
    assert.deepEqual(s.removed,[]);
    assert.deepEqual(s.writes,[]);
});

for (const reset of ['AircraftLoaded','SimStop','module_deinit']) {
    test(reset + ' releases the active loader', () => {
        const s=simulator();
        s.set('REQUEST');
        s.until(phase.approach);
        if (reset!=='module_deinit') {
            s.event(reset);
            assert.equal(s.read('PHASE'),phase.idle);
        }
        s.close();
        assert.deepEqual(s.removed,[loader]);
        assert.deepEqual(s.writes,[]);
    });
}

for (const commit of ['reject','no readback']) {
    test('station write failure (' + commit + ') prevents handoff and retries', () => {
        const s=simulator({commit});
        s.set('REQUEST');
        s.until(phase.transfer);
        s.tick(400);
        assert.equal(s.read('PHASE'),phase.stopped);
        assert.equal(s.read('ERROR'),12);
        assert.equal(s.read('HANDOFF'),0);
        s.close();
        assert.deepEqual(s.removed,[loader]);
        assert.deepEqual(s.writes,[[fwd,'pounds',14000,0,1,6]]);
    });
}
