'use strict';
const assert = require('node:assert/strict');

// Keep the existing glTF clip, and change only its playback and visibility inputs.
module.exports = (g, xml) => {
  function bind(before, after) {
    if (!xml.includes(after)) {
      assert.equal(xml.split(before).length, 2, 'Unexpected airdrop binding: ' + before);
      xml = xml.replace(before, after);
    }
    assert.equal(xml.split(after).length, 2, 'Duplicate airdrop binding: ' + after);
  }

  const light = '(A:LIGHT RECOGNITION:4, bool)';
  const visible = '(L:RR17_AD_VISIBLE, bool)';
  const running = '(L:RR17_AD_RUNNING, bool)';
  bind('<VISIBILITY_CODE>' + light + '</VISIBILITY_CODE>',
       '<VISIBILITY_CODE>' + visible + '</VISIBILITY_CODE>');
  for (const cmp of ['==', '!=']) {
    // The ramp selector distinguishes two parked positions. Both have animated tracks.
    const parked = '(L:C17_CargoDoor_POS, enum) 50 ' + cmp;
    bind(parked + ' ' + light + ' and', parked + ' ' + running + ' or ' + visible + ' and');
  }
  bind('(A:LIGHT RECOGNITION:3, bool) 1 ==', running + ' 1 ==');
  const frame = '(L:RR17_AD_FRAME, number) 0 max 530 min';
  const part = /<PartInfo>\s*<Name>AIRDROP_HUMMER<\/Name>[\s\S]*?<\/PartInfo>/g;
  assert.equal((xml.match(part) || []).length, 1);
  xml = xml.replace(part, block => {
    const result = block.replace(/<Code>\s*\(A:LIGHT RECOGNITION:3, bool\) 400 \*\s*<\/Code>\s*<Lag>8<\/Lag>/,
      '<Code>' + frame + '</Code>');
    assert(result.includes(frame) && !result.includes('<Lag>') && result.includes('<AnimLength>530</AnimLength>'));
    return result;
  });
  return {g, xml};
};
