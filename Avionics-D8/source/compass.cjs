'use strict';
const assert = require('node:assert/strict');

// Delta 4.7.0 puts the overhead card in the gyro clip along with both RMIs.
// Keep the card's existing rotation samples and give it a separate driver.
module.exports = function compass(g, xml) {
  const name = 'RR17_STBY_COMPASS';
  const cards = g.nodes.filter((node) =>
    g.meshes[node.mesh]?.primitives.some((p) => g.materials[p.material]?.name === 'Compass')
  );
  assert.equal(cards.length, 1, 'Expected one overhead compass card');
  const card = cards[0];
  assert.equal(card.name, 'Cylinder.318');
  assert.equal(card.extensions.ASOBO_unique_id.id, card.name);
  const index = g.nodes.indexOf(card);
  const clip = g.animations.find((a) => a.name === 'RMI_INTERIOR');
  const prior = g.animations.find((a) => a.name === name);
  const source = prior || clip;
  const channel = prior ? 0 : 2;
  assert.deepEqual(clip.channels.map((c) => g.nodes[c.target.node].name),
    prior ? ['RMI_INTERIOR', 'RMI_INTERIOR.001'] : ['RMI_INTERIOR', 'RMI_INTERIOR.001', card.name]);
  assert.deepEqual(clip.channels.map((c) => c.sampler), prior ? [0, 1] : [0, 1, 2]);
  assert.equal(clip.samplers.length, clip.channels.length);
  assert.equal(source.channels[channel].target.node, index);
  assert.equal(source.channels[channel].target.path, 'rotation');
  assert.equal(source.channels[channel].sampler, channel);
  const sampler = source.samplers[channel];
  assert.equal(g.accessors[sampler.input].count, 361);
  assert.equal(g.accessors[sampler.output].count, 361);
  assert.equal(g.accessors[sampler.output].type, 'VEC4');
  const controllers = g.animations.filter((a) =>
    a.channels.some((c) => c.target.node === index && c.target.path === 'rotation')
  );
  assert.deepEqual(controllers, [source], 'Ambiguous overhead compass rotation');

  // The 2020 and 2024 Aircraft System Variables SDKs specify MAGNETIC COMPASS
  // in degrees. WISKEY COMPASS INDICATION DEGREES is deprecated.
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = [
    '<Component ID="' + name + '" Node="' + card.name + '">',
    '  <UseTemplate Name="ASOBO_GT_Anim_Code">',
    '    <ANIM_NAME>' + name + '</ANIM_NAME>',
    '    <ANIM_LENGTH>360</ANIM_LENGTH>',
    '    <ANIM_WRAP>True</ANIM_WRAP>',
    '    <ANIM_CODE>(A:MAGNETIC COMPASS,degrees) dnor</ANIM_CODE>',
    '  </UseTemplate>',
    '</Component>',
  ].join(nl);
  const existing = new RegExp('<Component ID="' + name + '"[\\s\\S]*?</Component>', 'g');
  // Verify each physical switch, not a read of its LVar by the dial lights.
  function control(variable, id, label) {
    const binding = '<SIMVAR>' + variable + '</SIMVAR>';
    const node = '<NODE_ID>' + id + '</NODE_ID>';
    const pattern = new RegExp('<UseTemplate Name="LVAR_Switch_Template">\\s*' + binding + '\\s*' + node, 'g');
    const reason = 'Missing or duplicate compass ' + label + ' control';
    const active = xml.replace(/<!--[\s\S]*?-->/g, '');
    assert.equal(active.match(pattern)?.length, 1, reason);
    assert.equal(active.split(binding).length, 2, reason);
    assert.equal(active.split(node).length, 2, reason);
    return pattern;
  }
  control('C17_LIGHTS_CMPAS', 'Switch_CPIT_CMPAS_LGT', 'light');
  const anchor = control('C17_STBY_CMPAS_VIS', 'Stby_Compass_Drop', 'fold');
  if (xml.includes('ID="' + name + '"')) {
    assert.equal(xml.match(existing)?.length, 1);
    xml = xml.replace(existing, () => block);
  } else {
    xml = xml.replace(anchor, (match) => block + nl + match);
  }
  const independent = {
    name,
    samplers: [sampler],
    channels: [{ sampler: 0, target: { node: index, path: 'rotation' } }],
  };
  if (prior) assert.deepEqual(prior, independent);
  else {
    clip.channels.pop();
    clip.samplers.pop();
    g.animations.push(independent);
  }
  return { g, xml };
};
