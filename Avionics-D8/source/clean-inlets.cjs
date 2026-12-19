'use strict';
const assert = require('node:assert/strict');
const digest = text => require('node:crypto').createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex');
// Only remove complete, known D8 effects. Model and buffer are rebuilt from Delta.
module.exports = function clean(xml){
  for(const [label,sha] of [
    ['intake condensation','32685e013188c227d19f0f6e8bf349901db0b3dd0cef72aa0fcdd399c5416d79'],
    ['Charleston inlet FX','57a319bb51923e567856f3b43c0b63666ab08bca37e7c52e4bca3aee39642204'],
  ]){
    const marker='<!-- RR17 '+label+' -->', end='<!-- /RR17 '+label+' -->';
    if(!xml.includes(marker))continue;
    const from=xml.indexOf(marker),to=xml.indexOf(end,from)+end.length;
    assert.equal(digest(xml.slice(from,to)),sha,'Unexpected changes to '+label);
    xml=xml.slice(0,from)+xml.slice(to).replace(/^\r?\n/,'');
  }
  assert(!xml.includes('RR17_INLET_'),'Unexpected intake bindings');
  return xml;
};
