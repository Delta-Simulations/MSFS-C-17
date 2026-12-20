'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const transform = require('../source/unit-bindings.cjs');
const model = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (name) => fs.readFileSync(path.join(model, name), 'utf8');
const gltf = JSON.parse(read('C17int.gltf'));
const before = JSON.stringify(gltf);
const input = read('C17INT.xml');
const { g, xml } = transform(gltf, input);
assert.equal(g, gltf);
if (!process.argv.includes('--source-only')) assert.equal(xml, input, 'Build unit controls before testing');
assert.equal(transform(g, xml).xml, xml);
assert(!xml.includes('GTN750_HAVE_MESSAGE'));
const lamps = Array.from(xml.matchAll(
  /<UseTemplate Name="Korry_Emmis_DELTASIM">\s*<NODE_ID>KORRY_DU_(\w+)_MSG<\/NODE_ID>([\s\S]*?)<\/UseTemplate>/g
));
assert.equal(lamps.length, 4);
const codes = (text, tag) => Array.from(text.matchAll(new RegExp('<' + tag + '>([^<]*)</' + tag + '>', 'g')),
  (v) => v[1].trim());
const tags = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];
for (const [i, tag] of tags.entries()) {
  const lamp = lamps.find((v) => v[1] === tag)[2];
  assert.deepEqual(codes(lamp, 'TRUECODE'), ['(L:RR17_DU_' + tag + '_MSG,number)']);
  assert.deepEqual(codes(lamp, 'ELEC_INDEX'), [String(70 + i)]);
  const anchor = 'Node="KORRY_DU_' + tag + '_MSG">';
  assert.equal(xml.split(anchor).length, 2);
  const click = xml.split(anchor)[1].split('</Component>')[0];
  assert(click.includes('Name="ASOBO_GT_Interaction_LeftSingle_Code"'));
  assert.deepEqual(codes(click, 'LEFT_SINGLE_CODE'), ['(&gt;H:RR17_' + (i + 1) + '_MSG)']);
  assert.equal(xml.split('H:RR17_' + (i + 1) + '_MSG)').length, 2);
}
const pilot = '(L:C17_HUD_RaBa,bool) ! (&gt;L:C17_HUD_RaBa,bool)';
const copilot = '(L:RR17_CP_RABA,bool) ! (&gt;L:RR17_CP_RABA,bool)';
for (const [id, action] of [['BUTTON_RABA', pilot], ['BUTTON_RABA_2', copilot]]) {
  const marker = '<NODE_ID>' + id + '</NODE_ID>';
  assert.equal(xml.split(marker).length, 2);
  assert.deepEqual(codes(xml.split(marker)[1].split('</UseTemplate>')[0], 'LEFT_SINGLE_CODE'), [action]);
}

// Exercise the migration even when the checked-in cockpit has already been built.
const start = xml.indexOf(lamps[0][0]) - 2;
const end = xml.indexOf('</Component>', lamps[3].index) + '</Component>'.length;
const pair = ['P', 'CP'].map((side, i) =>
  '  <UseTemplate Name="Korry_Emmis_DELTASIM"><NODE_ID>KORRY_DU_UPR_' + side +
  '_MSG</NODE_ID><TRUECODE>(L:GTN750_HAVE_MESSAGE:' + (i + 1) + ', bool)</TRUECODE></UseTemplate>'
).join('\n');
const legacy = (xml.slice(0, start) + pair + xml.slice(end)).replace(copilot, pilot);
for (const nl of ['\n', '\r\n']) {
  const normalize = (s) => s.replace(/\r?\n/g, nl);
  const built = transform(g, normalize(legacy)).xml;
  assert.equal(built, normalize(xml), 'Only the lamp group and copilot toggle should change');
  assert.equal(transform(g, built).xml, built);
}
assert.throws(() => transform(g, legacy.replace('GTN750_HAVE_MESSAGE:2', 'OTHER')), /lamp pair/);
assert.throws(() => transform(g, legacy + '<Component Node="KORRY_DU_LWR_P_MSG"/>'), /KORRY_DU_LWR_P_MSG/);
assert.throws(() => transform(g, xml.replace(copilot, '0')), /copilot RA\/BA/);
assert.throws(() => transform(g, xml + '(&gt;H:RR17_3_MSG)'), /KORRY_DU_UPR_P_MSG/);
assert.throws(() => transform({ ...g, nodes: [...g.nodes, { name: 'KORRY_DU_UPR_P_MSG' }] }, xml),
  /duplicate KORRY_DU_UPR_P_MSG/);
assert.equal(JSON.stringify(g), before, 'Bindings must not modify geometry or animations');
console.log('OFFLINE ONLY - four independent CDU message lamps, circuits, acknowledgement events and both RA/BA selectors');
