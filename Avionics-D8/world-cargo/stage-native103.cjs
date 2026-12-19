'use strict';
// node stage-native103.cjs <installed aircraft package> <staged aircraft package>
// Legacy CLI for a pre-cutoff pair of models. The D8 installer calls secondary() directly.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const folder = 'SimObjects/Airplanes/C17/model';
const clip = 'RR17_RAMP_CUTOFF';
const managed = '(L:RR17_AD_RUNNING, bool) (L:RR17_WORLD_ACTIVE, number) and';
const end = 48; // Past the last exit at 38. Hold the final scale for the rest of the drop.

function single(items, description) {
  assert.equal(items.length, 1, description);
  return items[0];
}

function* slots(g) {
  const pivot = single(g.nodes.filter(n => n.name === 'Airdrop_Pivot'), 'Airdrop_Pivot');
  assert.equal(pivot.children.length, 22);
  const child = (n, prefix) => single(n.children.filter(i => g.nodes[i].name.split('.')[0] === prefix), prefix);
  for (let i = 0; i < 22; i++) {
    const root = g.nodes[pivot.children[i]];
    assert.equal(root.name, 'Main_Anim' + (i ? '.' + String(i).padStart(3,'0') : ''));
    const pallet = child(root, 'A22_Pallet');
    const canopy = child(g.nodes[child(g.nodes[pallet], 'Chute_helper')], 'Parachute');
    const exit = 8 + 3 * Math.floor(i / 2);
    for (const [node, prefix] of [[pallet,'RR17_WORLD_'], [canopy,'RR17_PARACHUTE_']]) {
      const mesh = g.nodes[node];
      assert(g.meshes[mesh.mesh] && mesh.extensions.ASOBO_unique_id.id === mesh.name);
      yield {i, node, prefix, exit, mesh};
    }
  }
}

// The D8 builder can reapply this binding without reading any simulator files.
function bind(g, xml) {
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const cutoff = single(g.animations.filter(a => a.name === clip), clip);
  assert.equal(cutoff.channels.length, 44);
  const tags = [];
  for (const {i, node, prefix, exit, mesh} of slots(g)) {
    single(cutoff.channels.filter(c => c.target.node === node && c.target.path === 'scale'), mesh.name);
    // Gate both drawable nodes explicitly. An assignment can be late or never arrive.
    const id = prefix + String(i + 1).padStart(2,'0');
    tags.push(
      '        <Component ID="' + id + '" Node="' + mesh.name + '">',
      '          <UseTemplate Name="ASOBO_GT_Visibility">',
      '            <VISIBILITY_CODE>(L:RR17_AD_VISIBLE, bool) ' + managed +
        ' (L:RR17_AD_FRAME, number) ' + exit + ' &gt;= and ! and</VISIBILITY_CODE>',
      '          </UseTemplate>',
      '        </Component>');
  }
  const anchor = '<Animation name="AIRDROP_HUMMER"';
  assert.equal(xml.split(anchor).length, 2);
  const control = [
    '<Animation name="' + clip + '" guid="a2b54ee4-f03d-4304-be5b-de64d42631c9" type="Sim" typeParam="AutoPlay" />',
    '<PartInfo>',
    '  <Name>' + clip + '</Name>',
    '  <AnimLength>' + end + '</AnimLength>',
    '  <Animation><Parameter><Code>' + managed +
      ' if{ (L:RR17_AD_FRAME, number) 0 max ' + end + ' min } els{ 0 }</Code></Parameter></Animation>',
    '</PartInfo>', '', anchor
  ].join(nl);
  const old = /        <!-- RR17 independent cargo -->[\s\S]*?        <!-- \/RR17 independent cargo -->/;
  assert.equal(xml.split(old).length, 2, 'Missing or duplicate cargo section');
  xml = xml.replace(old, [
    '        <!-- RR17 independent cargo -->', ...tags, '        <!-- /RR17 independent cargo -->'
  ].join(nl));
  if (!xml.includes(clip)) xml = xml.replace(anchor, control);
  assert(xml.includes(control) && xml.split(clip).length === 3, 'Unexpected cutoff animation');
  return {g, xml};
}

function addClip(g, bin, name) {
  const native = single(g.animations.filter(a => a.name === 'AIRDROP_HUMMER'), name);
  const track = (node, prop) => native.samplers[single(native.channels.filter(
    c => c.target.node === node && c.target.path === prop), prop).sampler];

  // Reuse the original 24 Hz time base and a packed-cover 1 -> 0.001 scale
  // transition. New views select only the desired keys, leaving both .bin
  // files, all existing channels and the cockpit modifications untouched.
  function window(id, start, width, check) {
    const a = g.accessors[id], v = g.bufferViews[a.bufferView];
    assert(a.type === (width === 1 ? 'SCALAR' : 'VEC3') && a.componentType === 5126);
    assert(v.buffer === 0 && !v.byteStride && !a.sparse && a.count > start + end);
    const offset = (a.byteOffset || 0) + start * width * 4, byteLength = (end + 1) * width * 4;
    assert(offset + byteLength <= v.byteLength);
    const byteOffset = (v.byteOffset || 0) + offset;
    for (let k = 0; k <= end; k++) for (let axis = 0; axis < width; axis++) {
      assert(check(bin.readFloatLE(byteOffset + (k * width + axis) * 4), k), name + ' key ' + k);
    }
    const bufferView = g.bufferViews.push({buffer:0, byteOffset, byteLength}) - 1;
    const item = {bufferView, componentType:5126, count:end + 1, type:a.type};
    if (width === 1) Object.assign(item, {min:[0], max:[end / 24]});
    return g.accessors.push(item) - 1;
  }
  const cover = track(single(g.nodes.flatMap((n,i) => n.name === 'Plane.153' ? [i] : []), name), 'scale');
  const input = window(cover.input, 0, 1, (v,k) => Math.abs(v - k / 24) < 1e-6);
  const cutoff = {name:clip, channels:[], samplers:[]};
  let output;
  for (const {node, mesh, exit} of slots(g)) {
    if (cutoff.channels.length % 4 === 0) {
      output = window(cover.output, 42 - exit, 3, (v,k) => k < exit ? v === 1 : v > 0 && v <= 0.001);
    }
    assert(!mesh.scale && !mesh.matrix && !g.animations.some(a => a.channels.some(
      c => c.target.node === node && c.target.path === 'scale')), 'Scale already driven: ' + mesh.name);
    const sampler = cutoff.samplers.push({input, output, interpolation:'STEP'}) - 1;
    cutoff.channels.push({sampler, target:{node, path:'scale'}});
  }
  g.animations.push(cutoff);
}

module.exports = bind;
// Reuse the same clip generator for a fresh aircraft and an already converted one.
module.exports.secondary = function secondary(g, bin, xml) {
  const name = 'C17int_LOD01.gltf';
  assert.deepEqual(g.buffers, [{byteLength:bin.length, uri:'C17int_LOD01.bin'}]);
  if (!g.animations.some(a => a.name === clip)) addClip(g, bin, name);
  assert.equal(bind(g, xml).xml, xml, 'Both interior LODs must use the same ramp handoff');
  return Buffer.from(JSON.stringify(g));
};
if (require.main === module) {
  const source = path.resolve(process.argv[2], folder);
  const target = path.resolve(process.argv[3], folder);
  const read = name => fs.readFileSync(path.join(source, name));
  const xml = read('C17INT.xml').toString();
  const output = new Map();
  for (const [name, uri] of [['C17int.gltf','RR17Cockpit.bin'], ['C17int_LOD01.gltf','C17int_LOD01.bin']]) {
    const g = JSON.parse(read(name));
    const bin = read(uri);
    assert.deepEqual(g.buffers, [{byteLength:bin.length, uri}]);
    assert(xml.includes('ModelFile="' + name + '"') && !g.animations.some(a => a.name === clip));
    assert(require('./bind.cjs')(g, xml).xml === xml, 'Unexpected 1.0.2 visibility bindings');
    addClip(g, bin, name);
    const updated = bind(g, xml).xml;
    assert(bind(g, updated).xml === updated);
    if (output.has('C17INT.xml')) assert(output.get('C17INT.xml') === updated, 'LOD bindings disagree');
    output.set('C17INT.xml', updated);
    output.set(name, JSON.stringify(g));
  }

  assert(!/(?:^|[\\/])Community(?:2024)?(?:[\\/]|$)/i.test(target), 'Local staging only');
  assert.notEqual(target.toLowerCase(), source.toLowerCase());
  let parent = target;
  while (!fs.existsSync(parent)) parent = path.dirname(parent);
  assert.equal(fs.realpathSync.native(parent).toLowerCase(), parent.toLowerCase(), 'Redirected staging path');
  fs.mkdirSync(target, {recursive:true});
  for (const file of output.keys()) assert(!fs.existsSync(path.join(target,file)), 'Stage already exists: ' + file);
  for (const [file, data] of output) fs.writeFileSync(path.join(target,file), data, {flag:'wx'});
  console.log('Staged native handoff in C17INT.xml and both interior LODs. Original binary tracks retained.');
}
