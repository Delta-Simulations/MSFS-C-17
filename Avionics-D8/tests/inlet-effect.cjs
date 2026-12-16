'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const inlet = require('../source/inlet-effect.cjs');

// Source-only CI needs no Delta assets. Passing the MSFS model folder checks
// the actual packed buffers, mounting frames and XML without writing to them.
const engines = [1, 2, 3, 4];
const spec = {
  POSITION: [0,5126,'VEC3'], TANGENT: [12,5120,'VEC4'], NORMAL: [16,5120,'VEC4'],
  TEXCOORD_0: [20,5122,'VEC2'], TEXCOORD_1: [24,5122,'VEC2'], COLOR_0: [28,5123,'VEC4'],
};
function fixture() {
  const accessors = [], attributes = {};
  for (const [name,[byteOffset, componentType,type]] of Object.entries(spec)) {
    attributes[name] = accessors.push({bufferView:0, byteOffset, componentType, type, count:3}) - 1;
  }
  const indices = accessors.push({bufferView:1, componentType:5123, count:3,type:'SCALAR'}) - 1;
  return {
    asset:{extensions:{ASOBO_asset_optimized:{MajorVersion:4}}},
    buffers:[{byteLength:114}], bufferViews:[
      {buffer:0,byteLength:108,byteStride:36,target:34962},
      {buffer:0,byteOffset:108,byteLength:6,target:34963},
    ], accessors, materials:[], scenes:[{nodes:[8,1,2,9]}],
    nodes:[
      ...engines.map(i => ({name:'Turbine_Blade_'+i, translation:[i,0,0], children:[i+3]})),
      ...engines.map(i => ({name:'FanBlade_'+i, mesh:0})),
      {name:'Left',children:[0],rotation:[1,0,0,0]}, {name:'Right',children:[3]},
    ],
    meshes:[{primitives:[{attributes,indices,extras:{ASOBO_primitive:{VertexType:'VTX',VertexVersion:2}}}]}],
  };
}
const folder = process.argv[2];
const read = (name, enc) => fs.readFileSync(path.join(folder, name), enc);
const model = folder ? JSON.parse(read('C17.gltf','utf8')) : fixture();
const xml = folder ? read('C17.xml','utf8') : '<ModelInfo>\n<Behaviors></Behaviors>\n</ModelInfo>';
const bin = folder ? read('C17.bin') : Buffer.alloc(114,0x3a);
const initialSize = bin.length;
const before = structuredClone(model);
const out = inlet(model, xml, bin);
const g = out.g;
assert.equal(out.bin.length, g.buffers[0].byteLength);
assert.equal(out.bin.length % 4, 0);
assert.equal(bin.length, initialSize);
assert(out.bin.subarray(0, initialSize).equals(bin));
assert(out.bin.length - initialSize <= 160000);
assert.equal(g.nodes.length, before.nodes.length+4);
assert.equal(g.meshes.length, before.meshes.length+4);
assert.equal(g.materials.length, before.materials.length+1);
assert.deepEqual(g.animations,before.animations);
assert.equal(out.xml.replace(/<!-- RR17 intake condensation -->[\s\S]*?<!-- \/RR17 intake condensation -->\r?\n/, ''), xml);
const m = g.materials.at(-1);
assert(m.alphaMode==='BLEND' && m.doubleSided && m.extensions.ASOBO_material_shadow_options.noCastShadow);
assert(m.pbrMetallicRoughness.baseColorFactor[3] > 0 && m.pbrMetallicRoughness.baseColorFactor[3] < .1);
const [vv,iv] = g.bufferViews.slice(-2);
assert(vv.byteOffset >= initialSize && vv.byteOffset%4===0 && vv.byteStride===36 && vv.target===34962);
assert(iv.byteOffset === vv.byteOffset + vv.byteLength && iv.target===34963);
assert(iv.byteOffset + iv.byteLength === out.bin.length);

function visible(text, vars) {
  const stack = [];
  const ops = {'&lt;': (a,b)=>a<b, '&gt;':(a,b)=>a>b, '&amp;':(a,b)=>a&b,
    '!=':(a,b)=>a!==b, and:(a,b)=>a&&b, or:(a,b)=>a||b};
  for (const t of text.match(/\([^)]*\)|\S+/g)) {
    if (t.startsWith('(')) {
      const key = t.slice(1).split(',')[0];
      assert(Object.hasOwn(vars,key),key);
      stack.push(vars[key]);
    } else if (t==='!') stack.push(!stack.pop());
    else if (t==='abs') stack.push(Math.abs(stack.pop()));
    else if (ops[t]) stack.push(ops[t](...stack.splice(-2)));
    else {
      assert(Number.isFinite(Number(t)), t);
      stack.push(Number(t));
    }
  }
  assert.equal(stack.length,1);
  return !!stack[0];
}

const data = new DataView(out.bin.buffer,out.bin.byteOffset,out.bin.byteLength);
for (const id of engines) {
  const name='RR17_INLET_'+id;
  const idx = g.nodes.findIndex(n=>n.name===name);
  const node = g.nodes[idx], rotor = g.nodes.findIndex(n=>n.name==='Turbine_Blade_'+id);
  const links = g.nodes.find(n=>n.children?.includes(rotor))?.children || g.scenes[0].nodes;
  assert(links.includes(idx) && !g.nodes[rotor].children.includes(idx));
  assert.deepEqual(node.translation, g.nodes[rotor].translation);
  assert(Math.abs(Math.hypot(...node.rotation)-1)<1e-6);
  const p = g.meshes[node.mesh].primitives[0];
  const pos = g.accessors[p.attributes.POSITION], ix = g.accessors[p.indices];
  assert.equal(p.material,g.materials.length-1);
  assert.equal(p.extras.ASOBO_primitive.VertexType,'VTX');
  assert.equal(p.extras.ASOBO_primitive.VertexVersion,2);
  assert.equal(ix.count, p.extras.ASOBO_primitive.PrimitiveCount * 3);
  assert(ix.componentType===5123 && ix.bufferView===g.bufferViews.length-1);
  assert(ix.byteOffset===(id-1)*ix.count*2 && pos.byteOffset===(id-1)*pos.count*36);
  assert.equal(pos.count,41*3*7);
  for (const [key,[offset,type,dim]] of Object.entries(spec)) {
    const a=g.accessors[p.attributes[key]];
    assert.equal(a.bufferView,g.bufferViews.length-2);
    assert.equal(a.byteOffset,pos.byteOffset+offset);
    assert(a.type===dim && a.componentType===type && a.count===pos.count);
  }
  const vertex = j=>vv.byteOffset+pos.byteOffset+36*j;
  let peak = 0;
  const pts=Array.from({length:pos.count},(_,j)=>{
    const offset=vertex(j);
    const v=[0,4,8].map(k=>data.getFloat32(offset+k,true));
    const [x,y,z] = v;
    assert(z>.53 && z<2.25 && y> -4.05 && y<.2);
    if (z<1.36) assert(Math.hypot(x,y)<.86,'Keep clear of the measured lower lip');
    const alpha=data.getFloat16(offset+34,true);
    assert(alpha>=0 && alpha<=1);
    peak=Math.max(peak,alpha);
    const col=j%7,row=Math.floor(j/7)%41;
    if (row===0||row===40||col===0||col===6) assert.equal(alpha,0);
    else assert(alpha>0);
    for (const k of [28,30,32]) assert.equal(data.getUint16(offset+k,true),0x3c00);
    return v;
  });
  assert(peak>.5);
  for (let j=0;j<3;j++) {
    assert.equal(pos.min[j],Math.min(...pts.map(v=>v[j])));
    assert.equal(pos.max[j],Math.max(...pts.map(v=>v[j])));
  }
  assert(pos.min[1]< -3.6 && pos.min[2]<.7 && pos.max[2]>1.9);
  for (let j=0;j<ix.count;j+=3) {
    const indexes=[0,1,2].map(k=>data.getUint16(iv.byteOffset+ix.byteOffset+2*(j+k),true));
    assert(indexes.every(k=>k<pos.count));
    const [a,b,c]=indexes.map(k=>pts[k]);
    const [x,y,z]=b.map((v,k)=>v-a[k]), [u,v,w]=c.map((v,k)=>v-a[k]);
    const normal=vertex(indexes[0])+16;
    const dot=(y*w-z*v)*data.getInt8(normal)+(z*u-x*w)*data.getInt8(normal+1)+(x*v-y*u)*data.getInt8(normal+2);
    assert(dot<0,'Clockwise Asobo winding');
  }
  const code=out.xml.split('<Component ID="'+name+'" Node="'+name+'">')[1].split('<Code>')[1].split('</Code>')[0];
  for(const state of [2,4,8,12]) for(const speed of [-20,0,9,18]) for (const n1 of [0,10,15,42]) {
    for(let mask=0;mask<16;mask++) {
      const [ground,cloud,covered,disabled]=[1,2,4,8].map(bit=>Number(!!(bit&mask)));
      const vars={'A:SIM ON GROUND':ground,'A:GROUND VELOCITY':speed,['A:TURB ENG N1:'+id]:n1,
        'A:AMBIENT PRECIP STATE':state,'A:AMBIENT IN CLOUD':cloud,
        'L:C17_RBF_EngCovers':covered,'L:RR17_INLET_FX_OFF':disabled};
      assert.equal(visible(code,vars),!!(ground && !covered && !disabled && Math.abs(speed)<18 &&
        n1>10 && (cloud || state===4 || state===12)));
    }
  }
}
const snap=JSON.stringify(g);
const second=inlet(g,out.xml,out.bin);
assert.equal(second.xml,out.xml);
assert.equal(second.bin,out.bin);
assert(JSON.stringify(g)===snap);
assert.throws(()=>inlet(g,xml,out.bin),/Existing inlet XML/);
const wrong=fixture();
wrong.bufferViews[0].byteStride=32;
assert.throws(()=>inlet(wrong,xml,Buffer.alloc(114)));
console.log('OFFLINE ONLY - four wet-air inlets, 4096 visibility cases, packed VTX, feathering, winding, repeat build ('+
  (folder?'local C-17':'fixture')+')');
