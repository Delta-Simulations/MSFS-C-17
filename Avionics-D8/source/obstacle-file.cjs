'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const target = 'html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/VO.js';
// VO.js is executable inside the instrument. Accept only the exact output of
// build-obstacles.py for the pinned DOF_261122.zip, without running the file.
const digest = 'c392959c53d707959ee7b9aad5e20005322fbbdb38b95c29f5434d278a33f2b9';
function readObstacles(file) {
  const stat = fs.statSync(file);
  assert(stat.isFile() && stat.size === 5804462, 'Expected the generated FAA 11/22/26 VO.js');
  const bytes = fs.readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, 'Unexpected VO.js contents');
  return bytes;
}

module.exports = { target, readObstacles };
