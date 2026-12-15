const assert = require('node:assert/strict');
const { rrLiveTexture: isTexture } = require('./load-ts.cjs')('mfd/Layers');
const live = [true, true, 13, 13, 'JS_BINGMAP_RR17_NATIVE_2_6_13', 1024, 1024, false];
assert.equal(isTexture(...live), true);
for (const [k, value] of [
  [0, false],
  [1, false],
  [2, 14],
  [3, 14],
  [4, 'JS_BINGMAP_RR17_NATIVE_2_6_15'],
  [4, 'image.png'],
  [4, ''],
  [5, 0],
  [6, 0],
  [7, true],
]) {
  const a = live.slice();
  a[k] = value;
  assert.equal(isTexture(...a), false, 'reject ' + k + ' ' + value);
}
console.log(
  'OFFLINE ONLY: terrain texture identity, binding, dimensions, sleep, error and native WX resources'
);
