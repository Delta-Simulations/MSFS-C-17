'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const wingFlex = require('../source/wing-flex.cjs');

function stock(name, guid, side) {
  const input = '(A:WING FLEX PCT:' + side + ', percent)';
  return [
    '<Animation name="' + name + '" guid="' + guid + '" length="100" type="Sim" typeParam="AutoPlay" />',
    '<PartInfo><Name>' + name + '</Name><AnimLength>100</AnimLength><Lag>70</Lag>',
    '<Animation><Parameter><Code>',
    '  ' + input + ' 0 &gt; if{',
    '    ' + input + ' 0.33 * 50 +',
    '  } els{',
    '    ' + input + ' 0.5 * 50 +',
    '  }',
    '</Code></Parameter></Animation></PartInfo>',
  ].join('\n');
}
const left = stock('l_wing_flex', '29b17cb1-6891-41c3-b88a-112c2bd91d5f', 1);
const right = stock('r_wing_flex', '4b8c8dca-b810-4c3c-98e5-576757872749', 2);
const fixture = ['<ModelInfo>', right, '<PartInfo><Name>other</Name></PartInfo>', left, '</ModelInfo>'].join('\n');

// Run the emitted arithmetic for each wing and both branches.
function evaluate(expr, x) {
  const stack = [];
  for (const token of expr.trim().split(/\s+/)) {
    if (token === 'x') stack.push(x);
    else if (Number.isFinite(Number(token))) stack.push(Number(token));
    else {
      const b = stack.pop(), a = stack.pop();
      const ops = { '+': a + b, '*': a * b, min: Math.min(a, b), max: Math.max(a, b) };
      assert(Number.isFinite(ops[token]), token);
      stack.push(ops[token]);
    }
  }
  assert.equal(stack.length, 1);
  return stack[0];
}
function check(xml) {
  const result = wingFlex(xml);
  assert.equal(wingFlex(result), result);
  // No other XML, spacing, line endings or lag may change.
  if (result !== xml) {
    assert.equal(result.replace(/0\.44 \* \(A:WING FLEX PCT:[12], percent\) 0\.2 \* 19\.2 \+ min 50 \+ 100 min/g,
      '0.33 * 50 +').replace(/0\.5 \* 50 \+ 0 max/g, '0.5 * 50 +'), xml);
  }
  for (const [side, index] of [['l', 1], ['r', 2]]) {
    const part = result.split('<Name>' + side + '_wing_flex</Name>')[1].split('</PartInfo>')[0];
    const code = part.split('<Code>')[1].split('</Code>')[0]
      .replaceAll('(A:WING FLEX PCT:' + index + ', percent)', 'x').trim();
    const [, up, down] = /^x 0 &gt;\s+if\{([^}]+)\}\s+els\{([^}]+)\}$/.exec(code);
    const frame = x => evaluate(x > 0 ? up : down, x);
    for (const [x, value] of [[-150, 0], [-100, 0], [-10, 45], [0, 50], [60, 76.4], [80, 85.2],
      [123, 93.8], [128, 94.8], [154, 100], [190, 100]]) {
      assert(Math.abs(frame(x) - value) < 1e-8, side + ' input ' + x);
    }
    for (let i = -150; i < 190; i++) assert(frame(i) <= frame(i + 1));
  }
}
check(fixture);
check(wingFlex(fixture));
check(fixture.replace(/\n/g, '\r\n'));
for (const bad of [left, right, fixture + right, fixture.replace('0.33', '0.34'),
  fixture.replace('PCT:1', 'PCT:2'), fixture.replace('Lag>70', 'Lag>71'),
  wingFlex(fixture).replace('19.2', '19.5')]) assert.throws(() => wingFlex(bad));
if (process.argv[2]) check(fs.readFileSync(process.argv[2], 'utf8'));
console.log('OFFLINE ONLY - both exterior wing flex drivers, clip limits, response and repeat generation');
