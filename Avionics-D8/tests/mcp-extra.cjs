'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const target = process.argv[2] || path.resolve(__dirname, '../overlay');
const dir = path.join(target, 'SimObjects/Airplanes/C17/model');
const g = JSON.parse(fs.readFileSync(path.join(dir, 'C17int.gltf'), 'utf8'));
const original = fs.readFileSync(path.join(dir, 'C17INT.xml'), 'utf8');
const make = require('../source/mcp-extra.cjs');
const { xml } = make(g, original);
const saved = JSON.stringify(g);
assert.equal(make(g, xml).xml, xml);
assert.equal(saved, JSON.stringify(g));
if (process.argv[2]) assert.equal(original, xml, 'Stale MCP XML');
const part = (name) => {
  const matches = g.nodes.filter((n) => n.name === name);
  assert.equal(matches.length, 1, name);
  return matches[0];
};
const actions = new Map(
  [...xml.matchAll(/<Component ID="[^"]+" Node="([^"]+)">((?:(?!<\/Component>)[\s\S])+?)<\/Component>/g)].map(
    (m) => [m[1], m[2]],
  ),
);
function get(name) {
  assert.equal(xml.split('Node="' + name + '"').length, 2, name);
  part(name);
  assert(actions.has(name), name);
  return actions.get(name);
}
for (const [i, side] of ['P', 'CP'].entries()) {
  const base = 'RR17_' + side + '_';
  const control = (name) => get(base + name);
  for (const [suffix, key] of Object.entries({
    SKIP1: 'TAC_CRS',
    SKIP2: 'PPI_PLN',
    SKIP3: 'GRP',
    SKIP4: 'TACT',
    SEC: 'SEC_PLN',
    RZ_TAC: 'RZ_TAC',
  })) {
    const code = control(suffix);
    assert(code.includes('(L:' + base + key + ',bool) ! (&gt;L:' + base + key + ',bool)'));
  }
  assert(control('BCN').includes('(L:' + base + 'BCN,number) 1 + 4 %'));
  const combined = part(base + 'RDR_ADJACENT');
  assert.equal(combined.mesh, undefined);
  assert.deepEqual(
    combined.children.map((j) => g.nodes[j].name),
    [base + 'BCN', base + 'RZ_TAC'],
  );
  const indices = ['RDR', 'BCN', 'RZ_TAC'].map((k) => {
    const p = g.meshes[part(base + k).mesh].primitives[0];
    assert.equal(p.extras.ASOBO_primitive.PrimitiveCount, 276);
    assert.equal(g.accessors[p.indices].count, 828);
    return g.accessors[p.indices].byteOffset;
  });
  assert.equal(indices[1] - indices[0], 1656);
  assert.equal(indices[2] - indices[1], 1656);
  assert(control('RDR').includes('L:' + base + 'VIDEO'));
  const dclt = get(i ? 'Cube.415' : 'Cube.155');
  for (const key of ['NVAD', 'DATA', 'GRP', 'TACT', 'SEC_PLN', 'DCLT'])
    assert(dclt.includes('0 (&gt;L:' + base + key + ',bool)'));
  assert(dclt.includes('L:MFDX' + (i + 2) + ' MAP mode,enum'));
  assert(!/_BCN|_FPL|_PPI_PLN|_RZ_TAC/.test(dclt));
  assert(control('NVAD').includes('L:' + base + 'NVAD_MODE,number) 1 + 4 %'));
  const held = get(i ? 'Cube.416' : 'Button_HUD_Test');
  for (const t of [
    'LeftSingle',
    'LeftRelease',
    'RR17_TIMEOUT',
    '1 (&gt;L:' + base + 'MCP_TEST,bool)',
    '0 (&gt;L:' + base + 'MCP_TEST,bool)',
  ])
    assert(held.includes(t));
  assert(!held.includes('C17_HUD_TEST'));
  for (const k of ['MAP_POS', 'TFC_POS']) {
    const up = control(k + '_UP'),
      down = control(k + '_DOWN');
    assert(up.includes('1 + 2 min'));
    assert(down.includes('1 - 0 max'));
    assert(up.includes('L:' + base + k + ',number'));
    assert(down.includes('L:' + base + k + ',number'));
    assert(part(base + k + '_UP').translation[2] > part(base + k + '_DOWN').translation[2]);
  }
  for (const [partName, key, max] of [
    [i ? 'Cylinder.347' : 'Cylinder.305', 'HDG_REF', 2],
    [i ? 'Knob_Cpit_Dome_Control.003' : 'Knob_Cpit_Dome_Control.002', 'RING', 4],
  ]) {
    const code = get(partName);
    assert(code.includes('L:' + base + key + ',number'));
    assert(code.includes('1 + ' + max + ' min'));
    assert(code.includes('1 - 0 max'));
    const anim = g.animations.filter((a) => a.name === base + key + '_ROT');
    assert.equal(anim.length, 1);
    assert.equal(
      g.nodes[anim[0].channels[0].target.node].name,
      key === 'RING' ? base + key + '_PIVOT' : partName,
    );
  }
}
console.log(
  'PASS both MCP panels, key faces and selectors, independent press/release, declutter scope, rotary bounds and repeat build.',
);
