'use strict';
// Offline only. A built package is required. There is no SimConnect connection.
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const {stage} = require('./paths.cjs');
const previous = process.env.RR17_REFERENCE;
const community = process.env.RR17_TEST_PACKAGES;
function check(name,...args) {
  execFileSync(process.execPath,[path.resolve(__dirname,name+'.cjs'),stage,...args],
      {stdio:'inherit'});
}
for (const test of ['flight','cadence106','readback107','hang111','pause105','arrival117','cloth117']) check(test);
check('sampling118',...(previous?[previous]:[]));
if (previous) {
  check('compare116',previous);
  check('replay',path.resolve(previous,'rr17-world-cargo/modules/rr17_cargo.wasm'));
} else check('replay');
if (community) check('handoff116',community);
console.log('PASS offline cargo checks.'+(community?' Native handoff included.':' Native handoff skipped.')+
  (previous?' Compared with 1.0.17.':' No reference build supplied.'));
