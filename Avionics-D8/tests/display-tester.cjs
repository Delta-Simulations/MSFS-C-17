'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const aux = require('../source/display-tester.cjs');
const pkg =
  process.argv[2] || process.env.RR17_COCKPIT_PACKAGE ||
  path.join(
    process.env.LOCALAPPDATA,
    'Packages/Microsoft.Limitless_8wekyb3d8bbwe/LocalCache/Packages/Community/deltasimulations-c17',
  );
const mdl = path.join(pkg, 'SimObjects/Airplanes/C17/model');
const modelFile = path.join(mdl, 'C17int.gltf'),
  xmlFile = path.join(mdl, 'C17INT.xml');
const orig = JSON.parse(fs.readFileSync(modelFile)),
  before = fs.readFileSync(xmlFile, 'utf8');
const original = fs.readFileSync(path.join(mdl, 'RR17Cockpit.bin'));
const { g, xml } = aux.model(structuredClone(orig), before);
const bytes = aux.buffer(g, original);
const repeat = aux.model(structuredClone(g), xml);
assert.deepEqual(repeat.g, g);
assert.equal(repeat.xml, xml);
assert.equal(aux.buffer(repeat.g, bytes), bytes);
assert(bytes.subarray(0, 82805512).equals(original.subarray(0, 82805512)));
assert.equal(g.buffers[0].byteLength, bytes.length);
const screen = g.nodes.find((n) => n.name === 'Cube.113');
const face = g.meshes[screen.mesh].primitives[0];
const view = g.bufferViews[g.accessors[face.attributes.POSITION].bufferView];
assert.equal(view.byteLength, 864);
assert.equal(view.byteOffset, 82805512);
assert.equal(g.materials[face.material].name, '$INFOGAUGES');
let uMin = 1024,
  vMin = 1024,
  uMax = 0,
  vMax = 0;
const bits = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
for (let i = 0; i < 24; i++) {
  const offset = view.byteOffset + i * 36;
  const source = 23067412 + i * 36;
  assert(bytes.subarray(offset, offset + 20).equals(original.subarray(source, source + 20)));
  assert(bytes.subarray(offset + 28, offset + 36).equals(original.subarray(source + 28, source + 36)));
  const u = bits.getFloat16(offset + 20, true) * 1024,
    v = bits.getFloat16(offset + 22, true) * 1024;
  assert.equal(bits.getFloat16(offset + 24, true) * 1024, u);
  assert.equal(bits.getFloat16(offset + 26, true) * 1024, v);
  assert(Math.abs(u - 907 + (bytes.readFloatLE(offset) * 216) / 0.062571436) < 0.26);
  assert(Math.abs(v - 228 + ((bytes.readFloatLE(offset + 8) - 0.000561714) * 140) / 0.04043017) < 0.14);
  uMin = Math.min(uMin, u);
  uMax = Math.max(uMax, u);
  vMin = Math.min(vMin, v);
  vMax = Math.max(vMax, v);
}
assert.deepEqual([uMin, uMax, vMin, vMax], [799, 1015, 158, 298]);
const buttons = g.nodes.filter((n) => n.name.startsWith('RR17_SCREEN_'));
assert.equal(buttons.length, 8);
for (const target of buttons) {
  const p = g.meshes[target.mesh].primitives[0];
  assert.equal(g.materials[p.material].name, 'Invis');
  assert.equal(xml.split('Node="' + target.name + '"').length, 2);
  const cmd = xml
    .split('Node="' + target.name + '"')[1]
    .split('<LEFT_SINGLE_CODE>')[1]
    .split('</LEFT_SINGLE_CODE>')[0];
  assert(cmd.includes('CIRCUIT ON:65'));
  assert(!cmd.replaceAll(/&gt;L:RR17_SCREEN_(?:X|Y|PWR|TEST|BRIGHT),number/g, '').includes('&gt;'));
  for (const other of buttons)
    if (other !== target) {
      const dims = g.accessors[p.attributes.POSITION].max;
      assert(
        [0, 2].some(
          (k) =>
            Math.abs(other.translation[k] - target.translation[k]) >=
            (target.scale[k] + other.scale[k]) * dims[k] - 1e-6,
        ),
      );
    }
}
const raw = fs.readFileSync(
  path.join(pkg, 'html_ui/Pages/VCockpit/Instruments/C17/READOUT/RR17.html'),
  'utf8',
);
const html = aux.readout(raw);
assert.equal(aux.readout(html), html);
new vm.Script(html.split('<script id="READOUT_BUNDLED_LOGIC">')[1].split('</script>')[0]);
const state = {};
const jsx = (tag, props) => ({ tag, ...props });
const draw = vm.runInNewContext(
  '(' +
    html.slice(
      html.indexOf('function displayTester()'),
      html.indexOf('const Electricity = _ref => {', html.indexOf('function displayTester()')),
    ) +
    ')',
  { jsxRuntime: { jsx, jsxs: jsx }, useSimVar: (key) => [state[key.split('RR17_SCREEN_')[1]]] },
);
assert.equal(draw(), null);
state.PWR = 1;
for (const mode of [0, 1])
  for (let b = 0; b < 4; b++)
    for (let x = -2; x <= 2; x++)
      for (let y = -1; y <= 1; y++) {
        Object.assign(state, { X: x, Y: y, TEST: mode, BRIGHT: b });
        const view = draw();
        assert.equal(view.opacity, [1, 0.7, 0.45, 0.25][b]);
        assert.equal(
          view.children.find((k) => k.tag === 'text').children,
          mode ? 'DISPLAY TEST' : 'KEY TEST',
        );
        const active = view.children.filter((k) => k.stroke === '#fff');
        assert.equal(active.length, 1);
        assert.equal(active[0].x, 92 + x * 37);
        assert.equal(active[0].y, 34 + (y + 1) * 26);
      }
console.log(
  'PASS auxiliary tester. Original binary prefix, UV bounds, 8 targets, power, brightness, 120 cursor/test states and repeat builds.',
);
