const assert = require('node:assert/strict');
const { arrivalRate } = require('./load-ts.cjs')('fms/Arrival');
const A = { Unused: 0, At: 1, AtOrAbove: 2, AtOrBelow: 3, Between: 4 },
  sdk = { AltitudeRestrictionType: A };
// Published windows from the PARRX / HAANZ / WONMR example. Distances,
// initial altitude and ground speed are test inputs, not flight telemetry.
const leg = (name, nm, altDesc, first, second) => ({
  name,
  calculated: { distanceWithTransitions: nm * 1852 },
  verticalData: { altDesc, altitude1: first * 0.3048, altitude2: second * 0.3048 },
});
const parr = leg('PARRX', 10, A.Between, 11000, 9000);
const haanz = leg('HAANZ', 20, A.Between, 8000, 9000);
const wonmr = leg('WONMR', 10, A.At, 6000);
const route = [parr, haanz, wonmr];
const rate = (rows, start = 0, nm = 10, alt = 12000, gs = 300, target = 6000) =>
  arrivalRate(
    { length: rows.length, getLeg: (i) => rows[i] },
    start,
    rows.length - 1,
    nm,
    alt,
    gs,
    target,
    sdk
  );
let altitude = 12000;
for (const [i, low, high] of [
  [0, 9000, 11000],
  [1, 8000, 9000],
  [2, 6000, 6000],
]) {
  const nm = route[i].calculated.distanceWithTransitions / 1852;
  // At 300 knots each NM takes 12 seconds. Recalculate after each
  // second using only the remaining distance and rounded VS command.
  for (let seconds = nm * 12; seconds > 0; seconds--) {
    const vs = rate(route, i, seconds / 12, altitude);
    assert(Number.isFinite(vs) && vs >= -3000 && vs <= 0);
    altitude -= (100 * Math.round(Math.abs(vs) / 100)) / 60;
  }
  assert(altitude >= low - 1e-6 && altitude <= high + 1e-6, route[i].name + ' ' + altitude);
}
assert.equal(rate([wonmr], 0, 10, 9000), -1500);
assert.equal(rate([wonmr], 0, 5, 9000), -3000);
assert.equal(rate([leg('PARRX', 10, A.AtOrBelow, 11000), wonmr], 0, 1, 12000, 60), -1000);
assert.equal(rate([leg('PARRX', 10, A.AtOrAbove, 9000), wonmr], 0, 30, 12000, 300), -500);
assert.equal(rate([leg('PARRX', 10, A.AtOrAbove, 9000), wonmr], 0, 0, 9000), -1500);
assert(
  Number.isNaN(rate([leg('PARRX', 10, A.AtOrBelow, 8000), leg('HAANZ', 20, A.AtOrAbove, 9000), wonmr]))
);
assert(Number.isNaN(rate([haanz, leg('WONMR', 1, A.At, 6000)], 0, 10, 9000)));
assert(Number.isNaN(rate([wonmr], 0, 1, 12000)));
assert(Number.isNaN(rate([parr, { ...haanz, calculated: undefined }, wonmr])));
assert(Number.isNaN(rate([leg('PARRX', 10, A.Between, 11000, NaN), wonmr])));
assert(Number.isNaN(rate(route, 0, NaN)));
assert(Number.isNaN(rate(route, 0, 10, 12000, 0)));
assert(Number.isNaN(rate(route, 0, 10, 12000, 300, 8000)));
console.log('OFFLINE ONLY - AUTO VS windows, remaining track, delayed descent and unreachable crossings');
