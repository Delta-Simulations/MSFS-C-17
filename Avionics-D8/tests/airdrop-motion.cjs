'use strict';
// Run after the D8 build. Optional argument is the installed package or its model folder.
// This reads the actual glTF samples, not a generated approximation of the trajectory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const relative = 'SimObjects/Airplanes/C17/model';
const root = process.argv[2] || process.env.RR17_COCKPIT_PACKAGE || path.join(
  process.env.LOCALAPPDATA,
  'Packages/Microsoft.Limitless_8wekyb3d8bbwe/LocalCache/Packages/Community/deltasimulations-c17'
);
const folder = fs.existsSync(path.join(root, 'C17int.gltf')) ? root : path.join(root, relative);
for (const [name,uri] of [['C17int.gltf','RR17Cockpit.bin'],['C17int_LOD01.gltf','C17int_LOD01.bin']]) {
  const model = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8').replace(/^\uFEFF/, ''));
  const binary = fs.readFileSync(path.join(folder, uri));
  const animation = model.animations.find((a) => a.name === 'AIRDROP_HUMMER');
  assert(animation, 'Missing native AIRDROP_HUMMER clip');
  const fps = 24, last = 530;
  const checked = new Set();

  // Delta 4.7 uses dense floating point accessors. Both levels of offsets matter.
  function sample(index, type) {
    const a = model.accessors[index];
    const view = model.bufferViews[a.bufferView];
    assert.equal(model.buffers[view.buffer].uri, uri);
    assert.equal(a.componentType, 5126);
    assert.equal(a.type, type);
    assert.equal(a.count, last + 1, 'Include the zero key and final frame');
    const size = type === 'SCALAR' ? 4 : 12;
    const stride = view.byteStride || size;
    const offset = (view.byteOffset || 0) + (a.byteOffset || 0);
    assert(stride >= size && (a.byteOffset || 0) + last * stride + size <= view.byteLength);
    assert(offset + last * stride + size <= binary.length);
    return (frame, axis = 0) => binary.readFloatLE(offset + frame * stride + axis * 4);
  }

  function track(node, property) {
    const channels = animation.channels.filter((c) => c.target.node === node && c.target.path === property);
    assert.equal(channels.length, 1, model.nodes[node].name + ' ' + property);
    const { input, output } = animation.samplers[channels[0].sampler];
    if (!checked.has(input)) {
      const time = sample(input, 'SCALAR');
      for (let frame = 0; frame <= last; frame++) {
        assert(Math.abs(time(frame) - frame / fps) < 2e-6, 'Unexpected time at frame ' + frame);
      }
      checked.add(input);
    }
    return sample(output, 'VEC3');
  }

  function child(parent, prefix) {
    const nodes = parent.children.filter((i) => model.nodes[i].name?.split('.')[0] === prefix);
    assert.equal(nodes.length, 1, parent.name + ' must contain a ' + prefix);
    return nodes[0];
  }

  const pivot = model.nodes.find((n) => n.name === 'Airdrop_Pivot');
  assert(pivot, 'Missing Airdrop_Pivot');
  const roots = pivot.children.filter((i) => /^Main_Anim(?:\.\d+)?$/.test(model.nodes[i].name));
  assert.equal(new Set(roots).size, 22);
  const pallets = new Set();
  const travel = new Map();
  for (const i of roots) {
    const parent = model.nodes[i];
    const pallet = child(parent, 'A22_Pallet');
    pallets.add(pallet);
    const helper = child(model.nodes[pallet], 'Chute_helper');
    const canopy = child(model.nodes[helper], 'Parachute');
    assert(model.meshes[model.nodes[canopy].mesh] && model.meshes[model.nodes[pallet].mesh]);
    const position = track(i, 'translation');
    const spread = track(pallet, 'translation');
    const scale = track(helper, 'scale');
    travel.set(parent.name, position);
    for (const axis of [0, 1, 2]) {
      assert(Math.abs(scale(0, axis)) < 0.01, 'Canopy must start packed');
      assert(scale(4 * fps, axis) > 0.95 && scale(8 * fps, axis) > 0.95, 'Canopy must stay open');
    }
    // The parent travels aft (-Z) and down (-Y). Left/right spacing lives on the child.
    assert(position(2 * fps, 2) < -40 && position(2 * fps, 1) < -10, parent.name + ' still in bay');
    assert(Math.abs(spread(4 * fps, 0)) > Math.abs(spread(0, 0)) + 2, parent.name + ' did not spread');
    for (const axis of [1, 2]) {
      for (const [from, to] of [[2 * fps, 4 * fps], [4 * fps, 8 * fps], [8 * fps, last]]) {
        assert(position(to, axis) < position(from, axis) - 20, parent.name + ' stopped separating');
      }
    }
  }
  assert.equal(pallets.size, 22);
  const first = travel.get('Main_Anim'), tail = travel.get('Main_Anim.021');
  assert(first && tail && first(fps, 2) < -50 && tail(fps, 2) > 0, 'Release must be staggered');
  console.log('PASS ' + name + ' A-22 motion, 22 pallets, 530 frames at 24 fps, parachutes open at four seconds');
}

const xml = fs.readFileSync(path.join(process.argv[3] || path.resolve(__dirname, '../overlay'), relative, 'C17INT.xml'), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '');
const part = xml.match(/<PartInfo>\s*<Name>AIRDROP_HUMMER<\/Name>([\s\S]*?)<\/PartInfo>/)?.[1] || '';
assert.match(part, /<AnimLength>\s*530\s*<\/AnimLength>/);
assert.match(part, /<Code>[^<]*\(L:RR17_AD_FRAME\s*,/i, 'The motion clip needs the elapsed frame');
const pivotXml = xml.match(/<Component\b[^>]*\bNode="Airdrop_Pivot"[^>]*>([\s\S]*?)<\/Component>/)?.[1] || '';
assert.match(pivotXml, /<VISIBILITY_CODE>[^<]*\(L:RR17_AD_(?:RUNNING|VISIBLE)\s*,/i,
  'Visibility must survive the payload weight change');
console.log('PASS overlay airdrop frame and cargo visibility bindings (offline only)');
