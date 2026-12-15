const assert = require('node:assert/strict');
const { approachDescent } = require('./load-ts.cjs')('fms/Descent');

// KDJT RNAV 28R Z. Altitude, radio height and cross-track error are recorded
// at each crossing. Speed is a test input, not a recorded groundspeed.
const fened = {
  altitude: 4947,
  agl: 4874,
  selected: 1000,
  speed: 210,
  distance: 8.93,
  xtk: 0.0099,
  target: 1900 + 120, // At-or-above constraint plus the approach margin.
  runway: false,
  ap: true,
  nav: true,
};
const cafen = {
  ...fened,
  altitude: 2103,
  agl: 2010,
  speed: 160,
  distance: 1.57,
  xtk: 0.0862,
  target: 1500 + 120,
};
const relty = {
  ...cafen,
  altitude: 1565,
  agl: 1482,
  distance: 4.46,
  xtk: -0.0198,
  target: 67,
  runway: true,
};

function check(input, status, label) {
  const result = approachDescent(input);
  assert.equal(result.status, status, label);
  assert(Number.isFinite(result.rate), label);
  assert(result.rate >= -1800 && result.rate <= 0, label);
  if (status !== 'TRACK') assert(result.rate === 0, label);
  return result.rate;
}

for (const [leg, input] of [
  ['FENED to CAFEN', fened],
  ['CAFEN to RELTY', cafen],
  ['RELTY to RW28R', relty],
]) {
  const rate = check(input, 'TRACK', leg);
  assert(rate < 0, leg);
  if (!input.runway) {
    const projected = input.altitude + (rate * input.distance * 60) / input.speed;
    assert(Math.abs(projected - input.target) <= 300, leg + ' projected crossing ' + projected);
  }
}

const slower = check({ ...fened, speed: 145 }, 'TRACK', 'slower aircraft');
assert(slower > approachDescent(fened).rate, 'descent rate should reflect groundspeed');
assert.equal(check({ ...fened, distance: 1 }, 'TRACK', 'descent limit'), -1800);
assert.equal(check({ ...fened, target: 5000 }, 'TRACK', 'already below target'), 0);
check({ ...fened, distance: -1 }, 'CHECK GUIDANCE', 'negative distance');
check({ ...fened, speed: 59 }, 'CHECK GUIDANCE', 'insufficient groundspeed');
check({ ...fened, xtk: -0.8 }, 'TRACK', 'lateral boundary');
for (const xtk of [-0.81, 0.81]) check({ ...fened, xtk }, 'CHECK GUIDANCE', 'off course');
for (const field of ['altitude', 'agl', 'selected', 'speed', 'distance', 'xtk', 'target']) {
  for (const bad of [NaN, Infinity]) check({ ...fened, [field]: bad }, 'CHECK GUIDANCE', field);
}
check({ ...relty, ap: false }, 'PILOT', 'manual takeover');
check({ ...relty, nav: false }, 'PILOT', 'lateral mode changed');
check({ ...relty, agl: 1000 }, 'HANDOFF', 'radio height boundary');
check({ ...relty, agl: 999 }, 'HANDOFF', 'below radio height boundary');
check({ ...relty, selected: 1515 }, 'HANDOFF', '50 feet above selected floor');
check({ ...relty, selected: 1600 }, 'HANDOFF', 'below pilot-selected floor');
console.log('OFFLINE ONLY - KDJT descent, crossing rates, tracking limits and pilot handoff');
