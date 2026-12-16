'use strict';

const assert = require('node:assert/strict');
const prefix = 'RR17_INLET_';
const ids = [1, 2, 3, 4];
const stride = 36, steps = 40, across = 7, strips = 3;
const vertexCount = (steps + 1) * across * strips;
const indexCount = steps * (across - 1) * strips * 6;

// Delta's optimized VTX v2 stores UV and vertex color as IEEE half floats,
// despite the glTF accessors using SHORT and UNSIGNED_SHORT respectively.
const fields = [
  ['POSITION', 0, 5126, 'VEC3'], ['TANGENT', 12, 5120, 'VEC4'],
  ['NORMAL', 16, 5120, 'VEC4'], ['TEXCOORD_0', 20, 5122, 'VEC2'],
  ['TEXCOORD_1', 24, 5122, 'VEC2'], ['COLOR_0', 28, 5123, 'VEC4'],
];

function validateFormat(g, bin) {
  assert(Buffer.isBuffer(bin) && g.buffers.length === 1 && bin.length === g.buffers[0].byteLength);
  assert.equal(g.asset.extensions.ASOBO_asset_optimized.MajorVersion, 4);
  const fan = g.nodes.find(n => n.name === 'FanBlade_1');
  const p = g.meshes[fan.mesh].primitives[0];
  const info = p.extras.ASOBO_primitive;
  assert(info.VertexType === 'VTX' && info.VertexVersion === 2);
  const pos = g.accessors[p.attributes.POSITION];
  const view = g.bufferViews[pos.bufferView];
  assert(view.byteStride === stride && view.target === 34962 && view.buffer === 0);
  for (const [key, offset, type, dim] of fields) {
    const a = g.accessors[p.attributes[key]];
    assert(a.bufferView === pos.bufferView && a.count === pos.count);
    assert(a.componentType === type && a.type === dim && !a.normalized);
    assert.equal((a.byteOffset || 0) - (pos.byteOffset || 0), offset);
  }
  assert.equal(g.accessors[p.indices].componentType, 5123);
  assert.equal(typeof DataView.prototype.setFloat16, 'function', 'Use Node 24 for Asobo VTX half floats');
}

// Rain or cloud is a visual proxy for wet air. The normal dry preset, stopped
// engines, covered fans and airborne aircraft all suppress the effect.
function block(nl) {
  return ['<!-- RR17 intake condensation -->', ...ids.flatMap(i => [
    '<Component ID="' + prefix + i + '" Node="' + prefix + i + '">',
    '  <Visibility><Parameter><Code>',
    '    (A:SIM ON GROUND, Bool) (A:GROUND VELOCITY, knots) abs 18 &lt; and',
    '    (A:TURB ENG N1:' + i + ', Percent) 10 &gt; and',
    '    (L:C17_RBF_EngCovers, Bool) ! and (L:RR17_INLET_FX_OFF, Bool) ! and',
    '    (A:AMBIENT PRECIP STATE, mask) 4 &amp; 0 != (A:AMBIENT IN CLOUD, Bool) or and',
    '  </Code></Parameter></Visibility>',
    '</Component>',
  ]), '<!-- /RR17 intake condensation -->', ''].join(nl);
}

function multiply([a,b,c,d], [x,y,z,w]) {
  return [d*x + a*w + b*z - c*y, d*y - a*z + b*w + c*x,
    d*z + a*y - b*x + c*w, d*w - a*x - b*y - c*z];
}

// Inlets flex with their wings, independently of the rotating fan nodes.
// Cancel the parent's rest rotation so the path is in aircraft axes.
function mount(g, i) {
  const index = g.nodes.findIndex(n => n.name === 'Turbine_Blade_' + i);
  const rotor = g.nodes[index];
  assert(rotor?.children?.some(j => g.nodes[j].name === 'FanBlade_' + i), 'Unexpected C-17 fan hierarchy');
  const root = g.scenes[g.scene || 0].nodes;
  let links, q = [0,0,0,1], j = index;
  for (let depth = 0; depth <= g.nodes.length; depth++) {
    if (root.includes(j)) {
      const rotation = [-q[0], -q[1], -q[2], q[3]].map(v => v / Math.hypot(...q));
      return { links: links || root, rotation, translation: [...rotor.translation] };
    }
    const parents = g.nodes.filter(n => n.children?.includes(j));
    assert.equal(parents.length, 1, 'Expected one inlet parent');
    const p = parents[0];
    assert(!p.matrix && (!p.scale || p.scale.every(s => Math.abs(s - 1) < 1e-5)));
    if (!links) links = p.children;
    if (p.rotation) q = multiply(p.rotation, q);
    j = g.nodes.indexOf(p);
  }
  assert.fail('Circular C-17 fan hierarchy');
}

// The measured fan face is 0.21 m ahead of the rotor origin and the lip
// reaches 1.35 m. Curl over the lower lip, then dissipate before the spinner.
function section(t, engine) {
  const u = 1 - t;
  const phase = engine * 2.4 + t * Math.PI * 4;
  const height = engine === 1 || engine === 4 ? 3.68 : 3.96;
  const y = -height*u**3 - 8.1*u*u*t - .48*u*t*t - .16*t**3;
  const z = 1.88*u**3 + 6.09*u*u*t + 7.17*u*t*t + .60*t**3;
  const x = .12*u*Math.sin(phase*.41) + .035*Math.sin(phase);
  const dy = 3*((height - 2.7)*u*u + 5.08*u*t);
  const dz = 3*(.15*u*u + .72*u*t - 1.79*t*t);
  const norm = Math.hypot(dy, dz);
  const fade = Math.sin(Math.PI*t);
  return { center: [x,y,z], direction: [0,dy/norm,dz/norm],
    width: (.045 + .14*t*t) * (1 + .12*Math.sin(phase*1.4)),
    alpha: t === 0 || t === 1 ? 0 : fade * (.42 + .6*t) * (.88 + .12*Math.cos(phase)),
    phase };
}

function generate(engine, data, vo, io) {
  const min = [Infinity,Infinity,Infinity], max = min.map(x => -x);
  let v = 0, k = 0;
  // Crossed, twisting strips give lateral and head-on views soft silhouettes.
  // All four boundary edges have zero alpha. No light or shadow is emitted.
  for (let strip = 0; strip < strips; strip++) {
    for (let row = 0; row <= steps; row++) {
      const t = row/steps;
      const {center, direction, width, alpha, phase} = section(t, engine);
      const [,dy,dz] = direction;
      const theta = phase*.36 + strip*Math.PI/strips;
      const c = Math.cos(theta), s = Math.sin(theta);
      const tangent = [c, s*dz, -s*dy], normal = [s,-c*dz,c*dy];
      for (let col = 0; col < across; col++, v++) {
        const f = col/(across-1), d = f*2-1, offset = vo + v*stride;
        for (let j = 0; j < 3; j++) {
          const x = Math.fround(center[j] + tangent[j]*width*d);
          data.setFloat32(offset + 4*j, x, true);
          min[j] = Math.min(min[j], x);
          max[j] = Math.max(max[j], x);
          data.setInt8(offset + 12+j, Math.round(tangent[j]*127));
          data.setInt8(offset + 16+j, Math.round(normal[j]*127));
          data.setFloat16(offset + 28+j*2, 1, true);
        }
        data.setInt8(offset+15, 127);
        data.setInt8(offset+19, 127);
        for (const uv of [20,24]) {
          data.setFloat16(offset + uv, f, true);
          data.setFloat16(offset + uv+2, t, true);
        }
        data.setFloat16(offset + 34, alpha * (1 - d*d)**3, true);
        if (row < steps && col < across-1) {
          // Asobo optimized triangles wind clockwise relative to the packed normal.
          for (const idx of [v,v+across,v+1,v+1,v+across,v+across+1]) {
            data.setUint16(io + 2*k++, idx, true);
          }
        }
      }
    }
  }
  assert.equal(v, vertexCount);
  assert.equal(k, indexCount);
  return { min, max };
}

module.exports = function inletEffect(g, xml, bin) {
  validateFormat(g, bin);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const snippet = block(nl);
  assert.equal(xml.match(/<\/Behaviors>/g)?.length, 1, 'Expected one exterior behavior section');
  const effect = g.nodes.filter(n => n.name?.startsWith(prefix));
  // Install and verify always start from the untouched Delta geometry. Only
  // the XML may already carry the exact block emitted during an earlier run.
  if (!effect.length && xml.includes(snippet + '</Behaviors>'))
    xml = xml.replace(snippet + '</Behaviors>', '</Behaviors>');
  if (effect.length || xml.includes(prefix) || g.materials.some(m => m.name === prefix + 'MIST')) {
    assert(xml.includes(snippet) && !xml.replace(snippet, '').includes(prefix), 'Existing inlet XML differs');
    assert.deepEqual(effect.map(n => n.name), ids.map(i => prefix + i), 'Incomplete inlet nodes');
    assert.equal(g.materials.filter(m => m.name === prefix + 'MIST').length, 1);
    for (const n of effect) {
      const p = g.meshes[n.mesh].primitives[0];
      assert(g.materials[p.material].name === prefix + 'MIST' && g.meshes[n.mesh].name === n.name);
    }
    return { g, xml, bin };
  }
  const mounts = ids.map(i => mount(g, i));
  const vBytes = vertexCount * stride, iBytes = indexCount * 2;
  const start = Math.ceil(bin.length / 4) * 4;
  const indexStart = start + ids.length * vBytes;
  const out = Buffer.alloc(indexStart + ids.length * iBytes);
  bin.copy(out);
  const data = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const material = g.materials.push({
    name: prefix + 'MIST', alphaMode: 'BLEND', doubleSided: true,
    pbrMetallicRoughness: { baseColorFactor: [.86,.91,.96,.083], metallicFactor: 0, roughnessFactor: 1 },
    extensions: { ASOBO_material_shadow_options: { noCastShadow: true } },
  }) - 1;
  const vertexView = g.bufferViews.push({
    buffer: 0, byteOffset: start, byteLength: vBytes * ids.length,
    byteStride: stride, target: 34962, name: prefix + 'vertices',
  }) - 1;
  const indexView = g.bufferViews.push({
    buffer: 0, byteOffset: indexStart, byteLength: iBytes * ids.length, target: 34963, name: prefix + 'indices',
  }) - 1;

  for (const i of ids) {
    const name = prefix + i, v = (i-1)*vBytes, k = (i-1)*iBytes;
    const bounds = generate(i, data, start+v, indexStart+k);
    const attributes = {};
    for (const [key, offset, componentType, type] of fields) {
      attributes[key] = g.accessors.push({
        bufferView: vertexView, byteOffset: v+offset, componentType, count: vertexCount, type,
        ...(key === 'POSITION' ? bounds : {}), name: name + '_vertices#0_' + key,
      }) - 1;
    }
    const indices = g.accessors.push({
      bufferView: indexView, byteOffset: k, componentType: 5123,
      count: indexCount, type: 'SCALAR', name: name + '_indices#0',
    }) - 1;
    const mesh = g.meshes.push({ name, primitives: [{
      attributes, indices, material, mode: 4,
      extras: { ASOBO_primitive: { PrimitiveCount: indexCount/3, VertexType: 'VTX', VertexVersion: 2 } },
    }] }) - 1;
    const {links, translation, rotation} = mounts[i-1];
    links.push(g.nodes.push({ name, mesh, translation, rotation,
      extensions: { ASOBO_unique_id: { id: name } } }) - 1);
  }
  g.buffers[0].byteLength = out.length;
  return { g, xml: xml.replace('</Behaviors>', snippet + '</Behaviors>'), bin: out };
};
