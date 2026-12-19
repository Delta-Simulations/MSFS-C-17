'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dashboard = require('../source/dashboard.cjs');
const model = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (file) => fs.readFileSync(path.join(model, file), 'utf8');
const xml = read('C17INT.xml');
for (const kind of ['PNL', 'DISP']) {
  const knob = xml.split('<NODE_ID>Knob_Center_' + kind + '_PWR</NODE_ID>')[1].split('</UseTemplate>')[0];
  assert(knob.includes('L:C17_AFCS_' + kind + '_BACKLIGHT'));
  for (const dir of ['CW','CCW']) assert(knob.includes('<' + dir + '_ANIMTIP>AFCS ' + kind + ' BACKLIGHT</' + dir + '_ANIMTIP>'));
}
const gltf = read('C17int.gltf');
const g = JSON.parse(gltf);
const section = /<!-- RR17 dashboard lettering -->[\s\S]*?<!-- \/RR17 dashboard lettering -->\r?\n/g;
assert.equal(xml.match(section)?.length, 1);
const bare = xml.replace(section, '');
assert.equal(dashboard(g, bare).xml, xml);
assert.equal(dashboard(g, xml).xml, xml);
assert.equal(JSON.stringify(g), gltf);
assert.throws(() => dashboard(g, xml + xml.match(section)[0]), /Conflicting dash/);
assert.throws(() => dashboard(g, bare.replace('ID="INTERIOR_LIGHTING"', 'ID="MISSING"')), /lighting section/);
assert(!bare.includes('RR17_DASH_'));
assert(!bare.includes('<Name>COPILOT_PNL_BACKLIGHT</Name>'));
const nodes = new Map(g.nodes.map((node) => [node.name, node]));
const counts = { AFCS: 0, PILOT: 0, COPILOT: 0, OH: 0 };
const seen = new Set();
const entries = xml.match(section)[0].matchAll(/<Component ID="RR17_DASH_(AFCS|PILOT|COPILOT|OH)_[^"]+" Node="([^"]+)">([\s\S]*?)<\/Component>/g);
for (const [, group, node, body] of entries) {
  assert(!seen.has(node), node);
  seen.add(node);
  counts[group]++;
  const owner = nodes.get(node);
  const m = g.materials[g.meshes[owner.mesh].primitives[0].material];
  const key = node === 'OH DECAL TEST' ? 'OH face' : group;
  assert.equal(m.name, 'RR17 dashboard ' + key + ' legends');
  assert.deepEqual(m.emissiveFactor, [0.22, 1, 0.18]);
  assert(body.includes('ASOBO_GT_Material_Emissive_Code'));
  assert(body.includes('<DONT_OVERRIDE_BASE_EMISSIVE>True</DONT_OVERRIDE_BASE_EMISSIVE>'));
  assert(!/(&gt;|POTENTIOMETER|FLOOD|DISP_BACKLIGHT)/.test(body), node);
  const code = body.match(/<EMISSIVE_CODE>(.*?)<\/EMISSIVE_CODE>/)[1];
  // Each printed surface must be independently dimmable with floods off.
  for (const power of [0, 1]) for (const pct of [-1, 0, 30, 100, 125]) {
    const input = { ['(L:C17_' + group + '_PNL_BACKLIGHT, percent)']: pct, '(A:CIRCUIT ON:65,bool)': power };
    const stack = [];
    for (const token of code.match(/\([^)]*\)|\S+/g)) {
      if (token in input) stack.push(input[token]);
      else if (Number.isFinite(+token)) stack.push(+token);
      else {
        const b = stack.pop(), a = stack.pop();
        stack.push({ min: Math.min(a,b), max: Math.max(a,b), '/': a/b, '*': a*b }[token]);
      }
    }
    assert.deepEqual(stack, [power * Math.max(0, Math.min(100, pct)) / 100], node);
  }
}
assert.deepEqual(counts, { AFCS: 96, PILOT: 10, COPILOT: 10, OH: 7 });
console.log('OFFLINE ONLY - 123 panel surfaces, 1,230 dimmer and power cases, independent of floods and screens');
