'use strict';
const assert = require('node:assert/strict');

// Same order as registerCdu and IO.powered. Use the existing annunciator
// template for lamp test and the existing per-display circuit for power.
const tags = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];
module.exports = function unitBindings(g, xml) {
  function one(items, id) {
    assert.equal(items.length, 1, 'Missing or duplicate ' + id);
    return items[0];
  }
  const node = (name) => one(g.nodes.filter((v) => v.name === name), name);
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const lamps = tags.map((tag, i) => {
    const head = i + 1, name = 'KORRY_DU_' + tag + '_MSG';
    const lamp = node(name);
    assert(node('CDU.003').children.includes(g.nodes.indexOf(lamp)), name);
    assert.equal(lamp.extensions.ASOBO_unique_id.id, name);
    const face = one(g.meshes[lamp.mesh].primitives, name + ' face');
    assert.equal(g.materials[face.material].name, 'Decal Korry');
    return [
      '  <UseTemplate Name="Korry_Emmis_DELTASIM">',
      '    <NODE_ID>' + name + '</NODE_ID>',
      '    <ELEC_INDEX>' + (69 + head) + '</ELEC_INDEX>',
      '    <TRUECODE>(L:RR17_DU_' + tag + '_MSG,number)</TRUECODE>',
      '  </UseTemplate>',
      '  <Component ID="RR17_MSG_' + tag + '" Node="' + name + '">',
      '    <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">',
      '      <TOOLTIPID>Acknowledge CDU message</TOOLTIPID>',
      '      <LEFT_SINGLE_CODE>(&gt;H:RR17_' + head + '_MSG)</LEFT_SINGLE_CODE>',
      '    </UseTemplate>',
      '  </Component>',
    ].join(nl);
  }).join(nl);
  // Only replace the two original upper GTN bindings. Refuse a partial
  // installation or unexpected changes rather than shadowing other handlers.
  if (!xml.includes(lamps)) {
    const legacy = (tag, n) =>
      '  <UseTemplate Name="Korry_Emmis_DELTASIM">\\s*<NODE_ID>KORRY_DU_' +
      tag + '_MSG</NODE_ID>\\s*<TRUECODE>\\s*\\(L:GTN750_HAVE_MESSAGE:' +
      n + ',\\s*bool\\)\\s*</TRUECODE>\\s*</UseTemplate>';
    const original = new RegExp(legacy('UPR_P', 1) + '\\r?\\n' + legacy('UPR_CP', 2), 'g');
    one(xml.match(original) || [], 'upper CDU lamp pair');
    xml = xml.replace(original, () => lamps);
  }
  tags.forEach((tag, i) => {
    const id = 'KORRY_DU_' + tag + '_MSG';
    assert.equal(xml.split('<NODE_ID>' + id + '</NODE_ID>').length, 2, id);
    assert.equal(xml.split('Node="' + id + '"').length, 2, id);
    assert.equal(xml.split('H:RR17_' + (i + 1) + '_MSG)').length, 2, id);
  });

  // The single HUD and pilot PFD share the original source. Keep the stock
  // pushbutton animations, but let the copilot change only the copilot PFD.
  const pilot = 'C17_HUD_RaBa', copilot = 'RR17_CP_RABA';
  for (const id of ['BUTTON_RABA', 'BUTTON_RABA_2']) {
    const index = g.nodes.indexOf(node(id));
    assert(node('AFCSPANEL').children.includes(index), id);
    const clip = one(g.animations.filter((a) => a.name === id), id + ' animation');
    assert.deepEqual(one(clip.channels, id + ' channel').target, { node: index, path: 'translation' });
    const re = new RegExp('<NODE_ID>' + id + '</NODE_ID>\\s*<TOOLTIPID>[^<]*</TOOLTIPID>' +
      '\\s*<LEFT_SINGLE_CODE>[^<]*</LEFT_SINGLE_CODE>', 'g');
    const block = one(xml.match(re) || [], id + ' action');
    const toggle = (key) => '(L:' + key + ',bool) ! (&gt;L:' + key + ',bool)';
    const code = block.split('<LEFT_SINGLE_CODE>')[1].split('</LEFT_SINGLE_CODE>')[0].trim();
    if (id === 'BUTTON_RABA') {
      assert.equal(code, toggle(pilot));
    } else {
      assert(code === toggle(pilot) || code === toggle(copilot), 'Unexpected copilot RA/BA action');
      xml = xml.replace(re, () => block.replace(code, toggle(copilot))
        .replace(/<TOOLTIPID>[^<]*<\/TOOLTIPID>/, '<TOOLTIPID>Copilot PFD Radio/Baro Alt</TOOLTIPID>'));
    }
  }
  return { g, xml };
};
