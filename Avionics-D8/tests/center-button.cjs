'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const centerMap = require('../source/center-map.cjs');
const original = fs.readFileSync(
  path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17INT.xml'),
  'utf8'
);
const g = Object.freeze({});
const { g: same, xml } = centerMap(g, original);
assert.equal(g, same);
assert.equal(centerMap(g, xml).xml, xml);
const mask = (s) =>
  s.replace(/<TOOLTIPID>ND<\/TOOLTIPID>\s*<LEFT_SINGLE_CODE>[^<]*<\/LEFT_SINGLE_CODE>/g, '');
assert.equal(mask(xml), mask(original), 'Preserve animations and all other controls');

// Read the generated RPN branches, checking the slot, legacy value and H event
// together on each transition. No simulator globals are needed.
for (let n = 1; n <= 4; n++) {
  const head = '<Component ID="RR17_D2_' + n + '_ND" Node="PushButton_PFD_' + n + '_2">';
  const piece = xml.split(head)[1].split('</Component>')[0];
  const code = piece.split('<LEFT_SINGLE_CODE>')[1].split('</LEFT_SINGLE_CODE>')[0];
  assert.throws(() => centerMap(g, xml.replace(head, '')), /Missing or duplicate ND control/);
  assert.throws(() => centerMap(g, xml + head + piece + '</Component>'), /Missing or duplicate ND control/);
  const prefix = '(P:Absolute time,seconds) 0.14 + (&gt;O:RR17_DOWN,seconds)';
  assert(code.startsWith(prefix));
  const slot = 'L:RR17_D2_MFD' + n + ',number';
  const branches = code
    .slice(prefix.length)
    .trim()
    .split(/\s*\} els\{\s*/);
  assert.equal(branches.length, 4);
  const choices = new Map();
  for (const branch of branches.slice(0, 3)) {
    const [guard, command] = branch.split(' == if{ ');
    assert(guard.startsWith('(' + slot + ') '));
    choices.set(Number(guard.split(' ')[1]), command.trim());
  }
  const fallback = branches[3].replace(/(\s*\}){3}$/, '');
  for (let current = 0; current <= 12; current++) {
    const page = { 3: 1, 2: 7, 8: 11 }[current] ?? 2;
    const expected = `${page + 1} (&gt;${slot}) ${page === 11 ? 2 : page} (&gt;L:MFDX${n} mode,enum) (&gt;H:RR17_D2_${n}_${page})`;
    assert.equal(choices.get(current) ?? fallback, expected, 'MFD ' + n + ' slot ' + current);
  }
}
console.log('OFFLINE ONLY - all four ND buttons cycle forward, compass, chart, centered, forward');
