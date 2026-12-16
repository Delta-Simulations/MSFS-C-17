'use strict';
const assert = require('node:assert/strict');

// Only the isolated pedestal lettering and the rotating card's markings.
// Leave the daylight maps, legends on other panels and the original spotlight alone.
module.exports = function lighting(g, xml) {
  function material(name, expected, image) {
    const matches = g.materials.filter((m) => m.name === name);
    assert.equal(matches.length, 1, name);
    const m = matches[0], index = g.materials.indexOf(m);
    const owners = g.nodes.filter((n) => g.meshes[n.mesh]?.primitives.some((p) => p.material === index));
    assert.deepEqual(owners.map((n) => n.name).sort(), expected.sort(), name + ' ownership');
    const tex = m.emissiveTexture || m.pbrMetallicRoughness.baseColorTexture;
    const source = g.textures[tex.index].extensions.MSFT_texture_dds.source;
    assert.equal(g.images[source].uri, image);
    return m;
  }

  const legends = [...xml.matchAll(/<Component ID="RR17_Legend_[^"]+" Node="([^"]+)">[\s\S]*?<\/Component>/g)];
  assert.equal(legends.length, 14, 'Run pedestal before lighting');
  for (const [block] of legends) {
    assert(block.includes('L:C17_PEDESTAL_PNL_BACKLIGHT') && block.includes('A:CIRCUIT ON:65'));
  }
  const letters = material('RR17 pedestal legends', legends.map((x) => x[1]), 'PANELDECALSHEETEMISS.PNG.DDS');
  const ink = material('Compass', ['Cylinder.318'], 'MAGNETICCOMPASS_ALBD.PNG.DDS');
  assert.equal(ink.alphaMode, 'BLEND');
  const map = ink.pbrMetallicRoughness.baseColorTexture;
  assert.equal(g.images[g.textures[map.index].extensions.MSFT_texture_dds.source].uri, 'MAGNETICCOMPASS_ALBD.PNG.DDS');
  assert(xml.includes('<SIMVAR>C17_LIGHTS_CMPAS</SIMVAR>') && xml.includes('<SIMVAR>C17_STBY_CMPAS_VIS</SIMVAR>'));

  // Cabin light 11 is already an amber spot. Add only a dim fill on the
  // transparent dial texture, following the lamp circuit, deployment and pot.
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const block = [
    '<Component ID="RR17_COMPASS_INK" Node="Cylinder.318">',
    '  <UseTemplate Name="ASOBO_GT_Material_Emissive_Code">',
    '    <EMISSIVE_CODE>',
    '      (L:C17_LIGHTS_CMPAS,bool) (L:C17_STBY_CMPAS_VIS,bool) and (A:CIRCUIT ON:94,bool) and',
    '      (A:LIGHT POTENTIOMETER:21,percent) 0 max 100 min 100 / * 0.08 *',
    '    </EMISSIVE_CODE>',
    '    <DONT_OVERRIDE_BASE_EMISSIVE>True</DONT_OVERRIDE_BASE_EMISSIVE>',
    '  </UseTemplate>',
    '</Component>',
  ].join(nl);
  const anchor = '<Component ID="RR17_STBY_COMPASS" Node="Cylinder.318">';
  assert.equal(xml.split(anchor).length, 2, 'Run compass before lighting');
  const old = /<Component ID="RR17_COMPASS_INK" Node="Cylinder\.318">[\s\S]*?<\/Component>/g;
  if (xml.includes('ID="RR17_COMPASS_INK"')) {
    assert.equal(xml.match(old)?.length, 1, 'Duplicate or incompatible compass fill');
    xml = xml.replace(old, () => block);
  } else xml = xml.replace(anchor, () => block + nl + anchor);

  // The original sheet is already green. Trim red while retaining enough
  // blue for the cool night lettering. Existing dimmer code stays intact.
  letters.emissiveFactor = [0.48, 1, 0.86];
  ink.emissiveTexture = { ...map };
  ink.emissiveFactor = [1, 0.4, 0.08];
  return { g, xml };
};
