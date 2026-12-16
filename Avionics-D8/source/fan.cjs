'use strict';
const assert = require('node:assert/strict');
const name = 'RR17_FAN';
const uri = name + '.PNG.DDS';
const radii = [.27, .385, .5, .60, .69, .74, .785, .90, 1];
const clamp = t => Math.max(0, Math.min(1, t));

// Each VTX mesh stores 36 blades, 117 vertices apiece. Project each radial
// section onto its local chord so the blade twist doesn't stretch the edges.
// Only UV0 (half2 at byte 20) changes. Keep all 4 stock, animated meshes.
module.exports = function fan(g, bin) {
  const data = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  assert.equal(g.buffers[0].byteLength, data.byteLength);
  const nodes = [1,2,3,4].map(i => g.nodes.find(n => n.name === 'FanBlade_' + i));
  assert.equal(new Set(nodes.map(n => n.mesh)).size, 4);
  const blades = nodes.map(n => {
    assert.equal(g.nodes.filter(other => other.mesh === n.mesh).length, 1);
    const group = g.meshes[n.mesh].primitives;
    assert.equal(group.length, 1);
    return group[0];
  });
  const known = g.materials.findIndex(m => m.name === name);
  if (known >= 0) {
    assert(blades.every(p => p.material === known));
    const tex = g.materials[known].pbrMetallicRoughness.baseColorTexture.index;
    assert.equal(g.images[g.textures[tex].extensions.MSFT_texture_dds.source].uri, uri);
    return {g, bin};
  }
  assert(!g.images.some(i => i.uri === uri));
  const ranges = blades.map(p => {
    assert.equal(g.materials[p.material].name, 'vray C-17_wings');
    const pos = g.accessors[p.attributes.POSITION], uv = g.accessors[p.attributes.TEXCOORD_0];
    const view = g.bufferViews[pos.bufferView];
    assert.deepEqual([p.extras.ASOBO_primitive.VertexVersion, view.buffer, view.byteStride,
      pos.componentType, pos.type, pos.count, uv.componentType, uv.type, uv.count,
      uv.byteOffset-pos.byteOffset, uv.bufferView], [2,0,36,5126,'VEC3',4212,5122,'VEC2',4212,20,pos.bufferView]);
    return view.byteOffset + pos.byteOffset;
  });
  const image = g.images.push({ name, uri, extras: 'ASOBO_image_converted_meta' })-1;
  const index = g.textures.push({extensions: {MSFT_texture_dds: {source:image}}})-1;
  const mat = g.materials.push({ name, pbrMetallicRoughness: {
    baseColorTexture: {index}, metallicFactor: .49, roughnessFactor: .50,
  }})-1;
  ranges.forEach((base, engine) => {
    for (let k=0; k<36; ++k) {
      const groups = radii.map(() => []);
      for (let j=0;j<117;j++) {
        const at = base + (k*117+j)*36;
        const x=data.getFloat32(at,true), y=data.getFloat32(at+4,true), z=data.getFloat32(at+8,true);
        const r=Math.hypot(x,y), a=Math.atan2(-x,y)-k*Math.PI/18;
        const d=r*Math.atan2(Math.sin(a),Math.cos(a));
        assert(r>.22 && r<.98 && d>.005 && d<.30 && Math.abs(z)<.09, 'Unexpected fan geometry');
        groups[radii.findIndex(l => r<l)].push({at,r,d,z});
      }
      for (const points of groups) {
        const ds=points.map(p => p.d), zs=points.map(p => p.z);
        const minD=Math.min(...ds), minZ=Math.min(...zs);
        const w=Math.max(...ds)-minD, h=Math.max(...zs)-minZ;
        assert(w*w+h*h>.01 && points.length>1);
        for (const {at,d,z,r} of points) {
          const chord=clamp(((d-minD)*w + (z-minZ)*h)/(w*w+h*h));
          // Alternate two separate brushed finishes, with gutter around each.
          const u=((k+engine)%2 + .025 + .95*chord)*.5;
          const v=.022+.956*clamp((.976-r)/.752);
          data.setFloat16(at+20,u,true);
          data.setFloat16(at+22,v,true);
        }
      }
    }
    blades[engine].material=mat;
  });
  return {g, bin};
};

// Spanwise polish, narrow eroded lip, darker root and faint radial wear.
module.exports.texture = function texture() {
  const width=2048, height=2048, pixels=Buffer.alloc(width*height*4);
  let seed=0x718717;
  function noise() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return (seed / 4294967296)-.5;
  }
  const brush=Float32Array.from({length:width},()=>noise()*6);
  const bell=t=>Math.exp(-t*t);
  for (let y=0;y<height;y++) {
    const v=clamp((y/2047-.022)/.956);
    const root=1-.48*Math.pow(v,3), tip=bell(v/.018);
    const scuff=1.7*Math.sin(988*v)+2*noise()+3*bell((v-.56)/.13);
    for (let x=0;x<width;x++) {
      const u=clamp(((x%1024)/1023-.025)/.95), variant=x<1024?0:1;
      const streak=u+.005*Math.sin(9*v+variant)+.008*v;
      const lip=bell((u-.984)/.036);
      const face=83+variant*2 + 17*u+15*bell((u-.80)/.24)-17*bell(u/.11);
      const grain=brush[x]+noise()*10 + 2*Math.sin(streak*800+v*.8);
      const wear=lip*(50+noise()*17)+tip*10+scuff+3*Math.sin(streak*91+variant);
      const c=Math.round((face+wear+grain)*root);
      const p=(y*width+x)*4;
      pixels[p]=c-4; pixels[p+1]=c; pixels[p+2]=c+4; pixels[p+3]=255;
    }
  }
  return {name,width,height,pixels};
};
