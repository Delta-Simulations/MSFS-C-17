'use strict';
const path = require('node:path');
const d8 = process.env.D8_ROOT || path.resolve(__dirname,'../..');
module.exports = {
  d8,
  stage: path.resolve(__dirname,'../build'),
  get gauge() { return require(path.resolve(d8,'tests/gauge-rpn.cjs')); }
};
