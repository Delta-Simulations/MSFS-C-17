'use strict';
// Minimal in-memory host for the compiled standalone module. No simulator connection.
// SDK 1.8.2 uses an i64 HANDLE and passes both InitPosition and FsVarParamArray by address.
const assert = require('node:assert/strict');

module.exports = function hostFor(bytes) {
  const module = new WebAssembly.Module(bytes);
  const strings = [null], subs = new Map(), definitions = new Map(), pending = [];
  const objects = new Map();
  let wasm, dispatch, context, scratch, nextId = 5000, packet = 0, opened = false;

  const memory = () => new DataView(wasm.memory.buffer);
  function name(p) {
    assert(p > 0, 'Missing name pointer');
    const b = Buffer.from(wasm.memory.buffer);
    const end = b.indexOf(0, p);
    assert(end > p && end - p < 512, 'Missing or unterminated name');
    return b.toString('utf8', p, end);
  }
  function intern(p) {
    const s = name(p), i = strings.indexOf(s);
    return i >= 0 ? i : strings.push(s) - 1;
  }
  function put(p, value) {
    if (value === null) return 3; // FS_VAR_ERROR_NOT_SUPPORTED
    memory().setFloat64(p, value ?? 0, true);
    return 0;
  }
  function pose(p) {
    const v = memory(), f = offset => v.getFloat64(p + offset, true);
    const lat = f(0), lon = f(8), alt = f(16), heading = f(40);
    const onGround = v.getUint32(p + 48, true);
    assert([lat, lon, alt, f(24), f(32), heading].every(Number.isFinite));
    assert(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && onGround <= 1);
    return {lat, lon, alt: onGround ? host.height(lat, lon) : alt, heading, onGround};
  }
  function checkId(id) {
    assert(Number.isInteger(id) && id > 0 && id < 0xffffff7f,
      'SimConnect write attempted on the user aircraft or reserved ID ' + id);
  }
  function notify(type, words, size = 12 + 4 * words.length) {
    assert(opened && dispatch && scratch);
    const v = memory();
    new Uint8Array(v.buffer, scratch, size).fill(0);
    [size, 0, type, ...words].forEach((val, i) => v.setUint32(scratch + i * 4, val, true));
    wasm.__indirect_function_table.get(dispatch)(scratch, size, context);
  }

  const host = {
    objects, lvars: {}, avars: {}, created: [], removed: [],
    rejectDrop:()=>false, rejectCollapse:()=>false,
    foldEcho:o=>1+Math.max(o.collapse??0,-(o.reef??0)),
    reefEcho:o=>1+(o.reef??0), poseEcho:o=>1+(o.dropM??0), dropWrites:0,altitudeWrites:0,
    velocityY:()=>null, verticalWrites:0,
    pitchWrites:0, rejectPitch:()=>false, rejectReef:()=>false,
    writes:0, direct:0, rejectMove:()=>'', rejectDirect:()=>false, rejectVisible:()=>false,
    reportedHeight:o=>o.alt, rejectLatch:false,
    height: () => 100,
    reject: () => false,
    delay: () => 0,
    failRemoval: () => '',
    groundRead: (o, floor) => floor,
    revealPending: false,
    init() {
      (wasm.__wasm_call_patched_ctors || wasm.__wasm_call_ctors)?.();
      scratch = wasm.malloc(300);
      assert(scratch > 0);
      wasm.module_init();
      assert(opened && dispatch, 'SimConnect was not initialized');
    },
    tick(dt) {
      assert(opened && Number.isFinite(dt) && dt >= 0);
      // Delay all server callbacks at least a tick, even when callbacks issue new requests.
      for (const fn of pending.splice(0)) fn();
      host.prePhysics(dt);
      host.physics(dt);
      host.sampleScene?.();
      host.beforeDraw(dt);
    },
    prePhysics(dt) {
      wasm.module_pre_sim_physics_update?.(dt);
    },
    physics(dt) {
      wasm.module_post_sim_physics_update?.(dt);
    },
    beforeDraw(dt) {
      wasm.module_late_update?.(dt);
    },
    visual(fps,speed=1) {
      assert(subs.has('Frame'));
      for (const fn of pending.splice(0)) fn();
      const bits=x=>new Uint32Array(new Float32Array([x]).buffer)[0];
      notify(7,[0xffffffff,subs.get('Frame'),0,bits(fps),bits(speed)]);
    },
    event(eventName, data = 0) {
      assert(subs.has(eventName), 'Missing subscription to ' + eventName);
      const words = [0xffffffff, subs.get(eventName), data];
      if (eventName === 'ObjectRemoved') {
        checkId(data);
        objects.delete(data);
        notify(5, [...words, 0]);
      } else if (eventName === 'FlightLoaded' || eventName === 'AircraftLoaded') {
        notify(6, words, 288); // EVENT + MAX_PATH bytes + DWORD flags
      } else notify(4, words);
    },
    close() {
      wasm.module_deinit();
      wasm.free(scratch);
      scratch = 0;
      assert(!opened, 'SimConnect handle leaked');
    },
  };

  const env = {
    __stack_chk_fail() { assert.fail('Module stack corruption'); },
    SimConnect_Open(addr) {
      assert(!opened);
      memory().setBigUint64(addr, 1n, true);
      opened = true;
      return 0;
    },
    SimConnect_Close() {
      opened = false;
      pending.length = 0;
      dispatch = 0;
      subs.clear();
      definitions.clear();
      return 0;
    },
    SimConnect_AddToDataDefinition(_, id, field, unit, type) {
      assert.equal(type,4,'Motion must use explicit FLOAT64 coordinates');
      const fields=definitions.get(id)||[];
      const key=name(field);
      assert.equal(key,['PLANE LATITUDE','PLANE LONGITUDE','PLANE ALTITUDE'][fields.length]);
      assert.equal(name(unit),fields.length===2?'feet':'degrees');
      fields.push(key);
      definitions.set(id,fields);
      return 0;
    },
    SimConnect_SubscribeToSystemEvent(_, id, ptr) {
      subs.set(name(ptr), id);
      return 0;
    },
    SimConnect_CallDispatch(_, cb, ctx) {
      assert(!dispatch, 'CallDispatch may only be registered once');
      dispatch = cb;
      context = ctx;
      return 0;
    },
    SimConnect_GetLastSentPacketID(_, p) {
      memory().setUint32(p, packet, true);
      return 0;
    },
    SimConnect_AICreateSimulatedObject_EX1(_, ptr, livery, pos, request) {
      assert.equal(memory().getUint8(livery),0);
      const title = name(ptr);
      if (host.reject(title)) return -2147467259; // E_FAIL
      const id = ++nextId, item = {title, ...pose(pos)};
      // Separate the host's geographic position from the visual root translation.
      Object.defineProperty(item,'visualAlt',{get(){return this.alt-(this.dropM??0)/.3048;}});
      item.visible=title==='RR17 Pallet Ground';
      if(!item.onGround) assert(item.alt>=host.height(item.lat,item.lon)-2,'underground spawn');
      packet++;
      host.created.push({id, ...item});
      let lag=host.delay(title,item);
      if(host.revealPending) objects.set(id,item);
      function assign() {
        if(lag-->0) {pending.push(assign);return;}
        objects.set(id, item);
        notify(12, [request, id]);
      }
      pending.push(assign);
      return 0;
    },
    SimConnect_SetDataOnSimObject(_, def, id, flags, count, size, p) {
      checkId(id);
      const fields=definitions.get(def);
      assert.equal(flags, 0);
      assert.equal(count,1);
      assert.equal(size,fields.length*8);
      assert(objects.has(id), 'Write to unassigned object ' + id);
      const item=objects.get(id);
      assert.equal(fields.length,item.title==='RR17 Ground Probe'?2:3);
      const v=memory(),lat=v.getFloat64(p,true),lon=v.getFloat64(p+8,true);
      const alt=fields.length===3?v.getFloat64(p+16,true):host.height(lat,lon);
      assert(Math.abs(lat)<=90 && Math.abs(lon)<=180 && Number.isFinite(alt));
      host.writes++;
      const failure=host.rejectMove(id,item);
      if(failure==='immediate') return -2147467259;
      packet++;
      if(failure==='async'||failure==='unknown') {
        const failed=failure==='unknown'?0:packet;
        pending.push(()=>notify(1,[24,failed,2]));
      } else if(failure!=='ignore') Object.assign(item,{lat,lon,alt});
      return 0;
    },
    SimConnect_AIRemoveObject(_, id) {
      checkId(id);
      const failure=host.failRemoval(id,objects.get(id));
      if(failure==='immediate') return -2147467259;
      if(failure==='async') {
        const failed=++packet;
        pending.push(()=>notify(1,[1,failed,0]));
        return 0;
      }
      assert(objects.delete(id), 'Removal of unassigned object ' + id);
      host.removed.push(id);
      packet++;
      if (subs.has('ObjectRemoved')) pending.push(() => host.event('ObjectRemoved', id));
      return 0;
    },
    fsCameraGet(frame,p) {
      assert.equal(frame,2);
      if(!host.camera) return 0;
      const v=memory();
      v.setFloat64(p,host.camera.lat,true);
      v.setFloat64(p+8,host.camera.lon,true);
      v.setFloat64(p+16,host.camera.alt||0,true);
      v.setUint32(p+24,host.camera.reference??2,true);
      return 1;
    },
    fsVarsGetUnitId: intern, fsVarsGetAVarId: intern,
    fsVarsGetZVarId(ptr,target) {
      checkId(target);assert(objects.has(target));
      const obj=objects.get(target);
      if(name(ptr)==='RR17_CARGO_FOLD_ECHO' && obj.title==='RR17 Pallet Chute' &&
         host.foldEcho(obj)!=null)return intern(ptr);
      if(name(ptr)==='RR17_CARGO_REEF_ECHO' && obj.title==='RR17 Pallet Chute' &&
         host.reefEcho(obj)!=null)return intern(ptr);
      if(name(ptr)==='RR17_CARGO_POSE_M' && obj.title==='RR17 Pallet Chute' &&
         host.poseEcho(obj)!=null)return intern(ptr);
      return obj.vars?.has(name(ptr))?intern(ptr):-1;
    },
    fsVarsRegisterZVar(ptr,target) {
      checkId(target);assert(objects.has(target));
      assert(['RR17_CARGO_VISIBLE','RR17_CARGO_REEF','RR17_CARGO_DROP_M',
              'RR17_CARGO_COLLAPSE'].includes(name(ptr)));
      const obj=objects.get(target);
      obj.vars??=new Set();
      assert(!obj.vars.has(name(ptr)));
      obj.vars.add(name(ptr));
      return intern(ptr);
    },
    fsVarsZVarGet(key,unit,p,target) {
      checkId(target);
      const o=objects.get(target);
      if(strings[key]==='RR17_CARGO_FOLD_ECHO')return put(p,host.foldEcho(o)??null);
      if(strings[key]==='RR17_CARGO_REEF_ECHO')return put(p,host.reefEcho(o)??null);
      assert.equal(strings[key],'RR17_CARGO_POSE_M');
      assert.equal(strings[unit],'number');
      assert.equal(o.title,'RR17 Pallet Chute');
      return put(p,host.poseEcho(o)??null);
    },
    fsVarsZVarSet(key,unit,val,target) {
      checkId(target);assert(objects.has(target));
      const obj=objects.get(target);
      assert(obj.vars.has(strings[key]));
      if(strings[key]==='RR17_CARGO_DROP_M' || strings[key]==='RR17_CARGO_COLLAPSE'){
        assert.equal(strings[unit],'number');
        assert.equal(obj.title,'RR17 Pallet Chute');
        if(strings[key]==='RR17_CARGO_DROP_M'){
          assert(val>=0 && val<=128);
          if(host.rejectDrop(target,obj,val))return 3;
          obj.dropM=val;
          host.dropWrites++;
        } else {
          assert(val>=0 && val<=100);
          const rejected=host.rejectCollapse(target,obj,val);
          if(rejected==='ignore')return 0;
          if(rejected)return 3;
          obj.collapse=val;
        }
        return 0;
      }
      if(strings[key]==='RR17_CARGO_REEF'){
        assert.equal(strings[unit],'number');
        assert.equal(obj.title,'RR17 Pallet Chute');
        assert(val>=-100 && val<=100);
        if(host.rejectReef(target,obj,val)) return 3;
        obj.reef=val;
        return 0;
      }
      assert.equal(strings[key],'RR17_CARGO_VISIBLE');
      assert.equal(strings[unit],'number');
      if(host.rejectVisible(target,val))return 3;
      objects.get(target).visible=Boolean(val);
      return 0;
    },
    fsVarsAVarSet(id,unit,params,value,target) {
      checkId(target);
      const obj=objects.get(target);
      assert(obj && Number.isFinite(value));
      if(strings[id]==='VELOCITY WORLD Y') {
        assert.equal(strings[unit],'meters per second');
        assert(/Packed|Chute/.test(obj.title) && !obj.onGround);
        assert.equal(value,0);
        obj.velocityY=value;
        ++host.verticalWrites;
        return 0;
      }
      if(strings[id]==='PLANE ALTITUDE')++host.altitudeWrites;
      if(strings[id]==='PLANE PITCH DEGREES') {
        assert.equal(strings[unit],'degrees');
        assert(obj.title.endsWith('Packed') && !obj.onGround && Math.abs(value)<=45);
        ++host.pitchWrites;
        if(host.rejectPitch(target,obj,value))return 3;
        obj.pitch=value;
        return 0;
      }
      const field={'PLANE LATITUDE':'lat','PLANE LONGITUDE':'lon','PLANE ALTITUDE':'alt'}[strings[id]];
      assert(field); assert.equal(strings[unit],field==='alt'?'feet':'degrees');
      assert(!(field==='alt' && obj.onGround));
      host.direct++;
      const result=host.rejectDirect(target,obj);
      if(result==='ignore')return 0;
      if(result)return 3;
      obj[field]=value;
      if(obj.onGround)obj.alt=host.height(obj.lat,obj.lon);
      return 0;
    },
    fsVarsRegisterLVar: intern, fsVarsGetLVarId: intern,
    fsVarsLVarGet(id, unit, p) { return put(p, host.lvars[strings[id]]); },
    fsVarsLVarSet(id, unit, val) {
      assert(strings[id] && Number.isFinite(val));
      if(host.rejectLatch && strings[id]==='RR17_WORLD_ACTIVE' && val) return 3;
      host.lvars[strings[id]] = val;
      return 0;
    },
    fsVarsAVarGet(id, unit, params, out, target) {
      const key = strings[id];
      assert(key && strings[unit]);
      if (!target) return put(out, host.avars[key]);
      const o = objects.get(target);
      if (!o) return 4;
      const ground = host.height(o.lat, o.lon);
      if (key === 'VELOCITY WORLD Y') return put(out,host.velocityY(o));
      if (key === 'GROUND ALTITUDE') return put(out, host.groundRead(o,ground));
      if (key === 'PLANE ALTITUDE') return put(out, o.onGround ? ground : host.reportedHeight(o));
      if (key === 'PLANE LATITUDE') return put(out, o.lat);
      if (key === 'PLANE LONGITUDE') return put(out, o.lon);
      return 3;
    },
  };
  const wasi = {
    fd_write(fd, iov, count, written) {
      const v = memory();
      let size = 0;
      for (let i = 0; i < count; ++i) size += v.getUint32(iov + i * 8 + 4, true);
      v.setUint32(written, size, true);
      return 0;
    },
    commit_pages: () => 0,
    fd_close: () => 0, fd_seek: () => 0, fd_fdstat_get: () => 0,
    proc_exit(status) { assert.fail('Unexpected WASM exit ' + status); },
  };
  wasm = new WebAssembly.Instance(module, {env, wasi_snapshot_preview1: wasi}).exports;
  return host;
};
