'use strict';
const assert = require('node:assert/strict');

// The SKE switch is the third discrete pushbutton under each display.
// Use the model's actual row and existing COMM/MSN bindings to verify each position.
const rows = [
  [333, 337, 338],
  [465, 467, 468],
  [151, 339, 340],
  [473, 475, 476],
];

module.exports = function ske(g, xml) {
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  for (const [index, numbers] of rows.entries()) {
    const head = index + 1;
    const [comm, msn, ske] = numbers.map((n) => g.nodes.findIndex((v) => v.name === 'Cube.' + n));
    const owner = g.nodes.find((v) => v.children?.includes(comm));
    assert(owner && owner.children.includes(msn) && owner.children.includes(ske));
    const [a, b, c] = [comm, msn, ske].map((i) => g.nodes[i]);
    assert(c.mesh !== undefined && c.mesh === b.mesh);
    assert(
      Math.abs(c.translation[0] - a.translation[0]) < 0.001 &&
        Math.abs(c.translation[1] - a.translation[1]) < 0.001 &&
        Math.abs(c.translation[2] - 2 * b.translation[2] + a.translation[2]) < 0.001 &&
        c.translation[2] > b.translation[2]
    );
    const event = 'H:RR17_' + head + '_SKE';
    const node = 'Node="' + c.name + '"';
    const block =
      '<Component ID="RR17_Cube_' +
      numbers[2] +
      '" ' +
      node +
      '>' +
      '<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">' +
      '<TOOLTIPID>SKE</TOOLTIPID><LEFT_SINGLE_CODE>(&gt;' +
      event +
      ')</LEFT_SINGLE_CODE>' +
      '</UseTemplate></Component>';
    const anchor = '<Component ID="RR17_Cube_' + numbers[1] + '" Node="' + b.name + '">';
    assert.equal(xml.split(anchor).length, 2);
    const end = xml.indexOf('</Component>', xml.indexOf(anchor));
    assert(end >= 0 && xml.slice(xml.indexOf(anchor), end).includes('H:RR17_' + head + '_INDEX)'));
    if (!xml.includes(block)) {
      assert(!xml.includes(node), 'Unexpected existing SKE binding');
      const insert = end + '</Component>'.length;
      xml = xml.slice(0, insert) + nl + block + xml.slice(insert);
    }
    assert.equal(xml.split(event + ')').length, 2);
  }
  return { g, xml };
};
