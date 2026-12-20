const assert = require('node:assert/strict');
const { rrGroundMotion: motion } = require('./load-ts.cjs')('fms/Motion');
for (const [east, north, track] of [
  [0, 1, 0],
  [1, 0, 90],
  [0, -1, 180],
  [-1, 0, 270],
  [-1, 1, 315],
  [0, 0, 45],
]) {
  const result = motion(east, north, 45);
  assert.equal(result.track, track);
  assert(Math.abs(result.gs - Math.sqrt(east ** 2 + north ** 2)) < 1e-8);
}
const sample = motion(-150.5539301648573, -417.5742808823891, 197.4566863006267);
assert(Math.abs(sample.gs - 443.885983) < 0.01 && Math.abs(sample.track - 199.83) < 0.1);
assert.equal(motion(NaN, 0, 90), null);
assert.equal(motion(null, 0, 90), null);
assert(
  !/read\('GPS GROUND (SPEED|TRUE TRACK)'/.test(
    require('node:fs').readFileSync(
      require('node:path').join(
        __dirname,
        '../overlay/html_ui/Pages/VCockpit/Instruments/C17/RR17_D5/core.js'
      ),
      'utf8'
    )
  )
);
console.log(
  'OFFLINE ONLY: world velocity sample, compass quadrants, slow movement and invalid input',
  sample
);
