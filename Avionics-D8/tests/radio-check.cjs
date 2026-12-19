'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const radio = require('../source/radio.cjs');
const model = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const read = (file) => fs.readFileSync(path.join(model, file), 'utf8');
const { g, xml } = radio(JSON.parse(read('C17int.gltf')), read('C17INT.xml'));
const snapshot = JSON.stringify(g);
const again = radio(JSON.parse(snapshot), xml);
assert.equal(JSON.stringify(again.g), snapshot);
assert.equal(again.xml, xml);

function node(name) {
  const matches = g.nodes.filter((n) => n.name === name);
  assert.equal(matches.length, 1, name);
  return matches[0];
}
function parent(n) {
  const i = g.nodes.indexOf(n);
  const parents = g.nodes.filter((p) => p.children?.includes(i));
  assert.equal(parents.length, 1, n.name);
  return parents[0];
}
function component(id, name) {
  const start = '<Component ID="' + id + '" Node="' + name + '">';
  assert.equal(xml.split('ID="' + id + '"').length, 2, id);
  assert(xml.includes(start), start);
  return xml.split(start)[1].split('</Component>')[0];
}

const root = node('Radio_Disp_1');
assert.equal(root.mesh, undefined);
assert.equal(root.children.length, 2);
assert(!xml.includes('Node="Radio_Disp_1"'));
const original = g.meshes.find((m) => m.name === 'Cube.020').primitives[0];
const indices = g.accessors[original.indices];
assert.equal(indices.componentType, 5123);
assert.equal(indices.count, 108);
assert.equal(g.materials[original.material].name, '$INFOGAUGES');

// Both glass panes are the same width. Compare their midpoint with the
// combined position bounds, in the common upper front panel coordinate space.
const bounds = g.accessors[original.attributes.POSITION];
function panelX(panel, x) {
  const [, y, z] = panel.rotation;
  return panel.translation[0] + panel.scale[0] * x * (1 - 2 * (y * y + z * z));
}
const glass = [node('Radio pnl DISP'), node('Radio pnl DISP.001')];
const centers = glass.map((pane) => panelX(parent(pane), pane.translation[0]));
assert(centers[0] > 0 && centers[1] < 0);
assert(
  Math.abs(panelX(parent(root), (bounds.min[0] + bounds.max[0]) / 2) - (centers[0] + centers[1]) / 2) <
    0.0001
);

for (const [n, button, down, up, first] of [
  [1, 'PushButton_Radio_PWR', 'Cube.442', 'Cube.441', 18],
  [2, 'PushButton_Radio_PWR.001', 'Cube.210', 'Cube.209', 0],
]) {
  const id = 'RR17_RADIO' + n;
  const key = 'L:' + id + '_BRT,number';
  const screen = node(id + '_SCREEN');
  assert.equal(parent(screen), root);
  assert.equal(screen.extensions.ASOBO_unique_id.id, screen.name);
  const [part] = g.meshes[screen.mesh].primitives;
  assert.equal(part.material, original.material);
  assert.deepEqual(part.attributes, original.attributes);
  assert.equal(part.extras.ASOBO_primitive.PrimitiveCount, 18);
  // The two index ranges are in copilot, pilot order in the shipped mesh.
  const slice = g.accessors[part.indices];
  assert.equal(slice.bufferView, indices.bufferView);
  assert.equal(slice.componentType, indices.componentType);
  assert.equal(slice.count, 54);
  assert.equal(slice.byteOffset, indices.byteOffset + first * 3 * 2);
  const display = component(screen.name, screen.name);
  assert(display.includes('<VISIBILITY_CODE>(' + key + ') -5 &gt;</VISIBILITY_CODE>'));
  assert(
    display.includes(
      '<EMISSIVE_CODE>(' +
        key +
        ') 5 + 0 max 8 min 5 / 1 (A:GLASSCOCKPIT AUTOMATIC BRIGHTNESS, number) + *</EMISSIVE_CODE>'
    )
  );

  const rocker = node(button),
    panel = parent(rocker);
  assert.equal(panel, parent(glass[n - 1]));
  assert(panelX(panel, node(up).translation[0]) < panelX(panel, node(down).translation[0]));
  for (const [arrow, direction, change] of [
    [down, 'DEC', '1 - -5 max'],
    [up, 'INC', '1 + 3 min'],
  ]) {
    assert.equal(parent(node(arrow)), rocker);
    const click = component(id + '_' + direction, arrow);
    assert(click.includes('ASOBO_GT_Interaction_LeftSingle_Code'));
    assert(
      click.includes('<LEFT_SINGLE_CODE>(' + key + ') ' + change + ' (&gt;' + key + ')</LEFT_SINGLE_CODE>')
    );
  }
}
console.log('OFFLINE ONLY - radio screen slices, OFF/BRT targets, brightness limits and repeat generation');
