'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const approach = require('../source/approach.cjs');
const file = path.join(__dirname, '../overlay/SimObjects/Airplanes/C17/model/C17INT.xml');
const original = fs.readFileSync(file, 'utf8');
const g = Object.freeze({});
const { g: same, xml } = approach(g, original);
assert.equal(g, same);
assert.equal(approach(g, xml).xml, xml);
assert.throws(() => approach(g, ''), /Missing or duplicate/);
assert.throws(() => approach(g, original + original), /Missing or duplicate/);
const code = (s) =>
  s
    .split('<NODE_ID>BUTTON_APPR</NODE_ID>')[1]
    .split('<LEFT_SINGLE_CODE>')[1]
    .split('</LEFT_SINGLE_CODE>')[0];
assert.equal(original.replace(code(original), ''), xml.replace(code(xml), ''));
const [condition, request, ilsGuard, ilsRequest, native] = code(xml)
  .trim()
  .split(/if\{|\}\s*els\{|\}/);
assert.equal(native.trim(), '(K:AP_APR_HOLD) ! (&gt;K:AP_APR_HOLD)');
assert(!request.includes('K:'));

// Check the generated guard and event order directly, without loading a simulator.
function evaluate(source, vars) {
  const stack = [];
  const writes = [];
  for (const token of source.match(/\([^)]*\)|\S+/g)) {
    if (token.startsWith('(&gt;')) writes.push([token.slice(5, -1), stack.pop()]);
    else if (token.startsWith('(')) {
      const key = token.slice(1, -1);
      assert(Object.hasOwn(vars, key), key);
      stack.push(vars[key]);
    } else if (Number.isFinite(Number(token))) stack.push(Number(token));
    else if (token === '!') stack.push(!stack.pop());
    else {
      const b = stack.pop(),
        a = stack.pop();
      assert(a !== undefined && b !== undefined);
      switch (token) {
        case '==':
          stack.push(a === b);
          break;
        case 'or':
          stack.push(Boolean(a || b));
          break;
        case 'and':
          stack.push(Boolean(a && b));
          break;
        case '+':
          stack.push(a + b);
          break;
        case '%':
          stack.push(a % b);
          break;
        default:
          throw Error('Unexpected token ' + token);
      }
    }
  }
  return { stack, writes };
}

for (const state of [0, 1, 2, 3])
  for (const valid of [0, 1])
    for (const gps of [0, 1]) {
      for (let nativeMode = 0; nativeMode < 8; nativeMode++) {
        const expected = Boolean(gps && nativeMode === 0 && (valid === 1 || state === 1 || state === 2));
        const result = evaluate(condition, {
          'L:RR17_D1_5_GP_RNAV,number': valid,
          'L:RR17_D1_5_GP_STATE,number': state,
          'A:GPS DRIVES NAV1,bool': gps,
          'A:AUTOPILOT APPROACH HOLD,bool': nativeMode & 1,
          'A:AUTOPILOT GLIDESLOPE ARM,bool': (nativeMode >> 1) & 1,
          'A:AUTOPILOT GLIDESLOPE ACTIVE,bool': (nativeMode >> 2) & 1,
        });
        assert.deepEqual(result, { stack: [expected], writes: [] });
      }
    }
for (const count of [0, 19, 65535]) {
  assert.deepEqual(
    evaluate(request, { 'E:SIMULATION TIME,seconds': 12.25, 'L:RR17_GP_PRESS,number': count }),
    {
      stack: [],
      writes: [
        ['L:RR17_GP_TIME,number', 12.25],
        ['L:RR17_GP_PRESS,number', (count + 1) % 65536],
      ],
    }
  );
}
for (let bits = 0; bits < 128; bits++) {
  const inputs = {
    'L:RR17_D1_5_ILS_PLAN,number': bits & 1,
    'A:GPS DRIVES NAV1,bool': (bits >> 1) & 1,
    'L:RR17_D1_5_ILS_STATUS,number': (bits >> 2) & 1,
    'A:AUTOPILOT APPROACH HOLD,bool': bits & 8,
    'A:AUTOPILOT APPROACH ARM,bool': bits & 64,
    'A:AUTOPILOT GLIDESLOPE ARM,bool': bits & 16,
    'A:AUTOPILOT GLIDESLOPE ACTIVE,bool': bits & 32,
  };
  assert.deepEqual(evaluate(ilsGuard, inputs), {
    stack: [!!(bits & 1 && bits & 6 && !(bits & 120))],
    writes: [],
  });
}
assert.deepEqual(
  evaluate(ilsRequest, {
    'E:SIMULATION TIME,seconds': 42,
    'L:RR17_D1_5_SERIALHI,number': 20,
    'L:RR17_D1_5_SERIAL,number': 345,
    'L:RR17_D1_5_LEG,number': 6,
    'L:RR17_CAT_II,bool': 1,
    'L:RR17_ILS_PRESS,number': 65535,
  }),
  {
    stack: [],
    writes: [
      ['L:RR17_ILS_TIME,number', 42],
      ['L:RR17_ILS_SERIALHI,number', 20],
      ['L:RR17_ILS_SERIAL,number', 345],
      ['L:RR17_ILS_CAT,number', 1],
      ['L:RR17_ILS_LEG,number', 6],
      ['L:RR17_ILS_PRESS,number', 0],
    ],
  }
);
console.log(
  'OFFLINE ONLY - APR button, GPS glidepath and ILS requests, native approach fallback and press rollover'
);
