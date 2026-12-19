'use strict';
const assert = require('node:assert/strict');
module.exports = function cockpitLinks(g, xml) {
  const unique = (list, name) => {
    assert.equal(list.length, 1, name);
    return list[0];
  };
  const node = (name) =>
    unique(
      g.nodes.filter((n) => n.name === name),
      name,
    );
  const idx = (name) => g.nodes.indexOf(node(name));
  const once = (old, repl) => {
    assert.equal(
      typeof old === 'string' ? xml.split(old).length - 1 : (xml.match(old) || []).length,
      1,
      String(old),
    );
    xml = xml.replace(old, () => repl);
  };
  const marker = '<!-- RR17 lower line selects -->';
  if (!xml.includes(marker)) {
    const keys = [marker];
    for (const head of [1, 2]) {
      for (const side of ['L', 'R'])
        for (let row = 1; row <= 6; row++) {
          const key = side + row,
            name = 'btn_CDU1_' + side + '_' + row + (head === 2 ? '.003' : '');
          assert(node(head === 1 ? 'CDU' : 'CDU.006').children.includes(idx(name)));
          // The generic FMC template should no longer own the physical node.
          const tag = 'NODE_ID_' + key;
          once(
            '<' + tag + '>' + name + '</' + tag + '>',
            '<' + tag + '>RR17_UNUSED_' + head + '_' + key + '</' + tag + '>',
          );
          keys.push(
            `<Component ID="RR17_LSK_${head}_${key}" Node="${name}"><UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code"><TOOLTIPID>${key}</TOOLTIPID><LEFT_SINGLE_CODE>(&gt;H:RR17_${head}_${key})</LEFT_SINGLE_CODE></UseTemplate></Component>`,
          );
        }
    }
    const anchor = '<Component ID="RR17_btn_CDU1_L_1_002"';
    once(anchor, keys.join('\n') + '\n    ' + anchor);
  }
  // Split the original clip by ancestry. Each clip keeps its own sampler indices.
  const cp = 'RR17_HUD_CP_FOLD';
  const base = unique(
    g.animations.filter((a) => a.name === 'HUD_TOGGLE'),
    'HUD animation',
  );
  const descendants = (i) => [i, ...(g.nodes[i].children || []).flatMap(descendants)];
  const branches = ['MainPropHUD', 'MainPropHUD.001'].map((name) => descendants(idx(name)));
  if (!g.animations.some((a) => a.name === cp)) {
    const split = branches.map((nodes, i) => {
      const samplers = [];
      const channels = base.channels
        .filter((c) => nodes.includes(c.target.node))
        .map((c) => ({ ...c, sampler: samplers.push(base.samplers[c.sampler]) - 1 }));
      assert.equal(channels.length, 7);
      return { name: i ? cp : base.name, channels, samplers };
    });
    assert.equal(base.channels.length, 14);
    Object.assign(base, split[0]);
    g.animations.push(split[1]);
    const controls = [];
    for (const i of [0, 1]) {
      const handle = i ? 'HUD_TOGGLE.001' : 'HUD_TOGGLE',
        side = i ? 'CP' : 'P',
        key = i ? 'L:RR17_HUD_CP_STOW' : 'L:C17_HUD_DISABLE';
      assert(branches[i].includes(idx(handle)));
      controls.push(`<Component ID="RR17_HUD_FOLD_${side}" Node="${handle}">
 <UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>${split[i].name}</ANIM_NAME><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_LAG>50</ANIM_LAG><ANIM_CODE>(${key},bool) 100 *</ANIM_CODE></UseTemplate>
 <UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code"><TOOLTIPID>${i ? 'Copilot' : 'Pilot'} HUD - stow / deploy</TOOLTIPID><LEFT_SINGLE_CODE>(${key},bool) ! (&gt;${key},bool)</LEFT_SINGLE_CODE></UseTemplate>
</Component>`);
      const em = '<Component ID="HUDEMIS_' + side + '" Node="HUDEMIS' + (i ? '.001' : '') + '">';
      once(
        em,
        em +
          '\n    <UseTemplate Name="ASOBO_GT_Visibility"><VISIBILITY_CODE>(' +
          key +
          ',bool) !</VISIBILITY_CODE></UseTemplate>',
      );
    }
    once(
      /<UseTemplate Name="GENERIC_Toggle_Switch_Template">\s*<ANIM>\(L:C17_HUD_DISABLE\) 100 \*<\/ANIM>[\s\S]*?<\/UseTemplate>/g,
      controls.join('\n'),
    );
  }
  // A and B have independent timed button windows for a single mouse. Test
  // indications only, with real engine flags always taking precedence.
  if (!xml.includes('ID="RR17_FIRE_TEST_TIMING"')) {
    const buttons = [];
    for (const s of ['A', 'B']) {
      const id = 'BUTTON_FIRE_TEST_' + s;
      node(id);
      const start = xml.indexOf('<NODE_ID>' + id + '</NODE_ID>');
      assert(start > 0);
      const old = xml.slice(
        xml.lastIndexOf('<UseTemplate', start),
        xml.indexOf('</UseTemplate>', start) + 14,
      );
      once(
        old,
        `<UseTemplate Name="DELTASIM_PushButton_Template">
  <NODE_ID>${id}</NODE_ID><TOOLTIPID>Fire test ${s} - press both for handles</TOOLTIPID>
  <LEFT_SINGLE_CODE>(P:Absolute time,seconds) 6 + (&gt;L:RR17_TEST_${s}_UNTIL,seconds)</LEFT_SINGLE_CODE>
</UseTemplate>`,
      );
      buttons.push(
        `(L:RR17_TEST_${s}_UNTIL,seconds) (P:Absolute time,seconds) - 0 &gt; (L:RR17_TEST_${s}_UNTIL,seconds) (P:Absolute time,seconds) - 6.1 &lt; and`,
      );
    }
    const marker = '<!-- FIRE LOOP PANEL -->';
    once(
      marker,
      marker +
        `
 <Component ID="RR17_FIRE_TEST_TIMING"><UseTemplate Name="ASOBO_GT_Update"><FREQUENCY>15</FREQUENCY><UPDATE_CODE>
  ${buttons[0]} (&gt;L:RR17_LOOP_A,bool)
  ${buttons[1]} (&gt;L:RR17_LOOP_B,bool)
  (L:RR17_LOOP_A,bool) (L:RR17_LOOP_B,bool) and (&gt;L:C17_FIRE_ANNUN_TEST,bool)
 </UPDATE_CODE></UseTemplate></Component>`,
    );
    for (const s of ['1', '2', '3', '4', 'APU']) {
      const name = 'KORRY_FIRE_LOOP_' + (s === 'APU' ? s : 'ENG' + s);
      const st = xml.indexOf('<NODE_ID>' + name + '</NODE_ID>');
      assert(st > 0);
      const old = xml.slice(st, xml.indexOf('</UseTemplate>', st));
      once(
        old,
        old
          .replace('(L:C17_FIRE_ANNUN_TEST, bool) 1 ==', '(L:RR17_LOOP_A,bool) (L:RR17_LOOP_B,bool) or')
          .replace('C17_FIRE_ENG2', 'C17_FIRE_ENG' + s),
      );
    }
    const lamps = [];
    for (let i = 1; i <= 4; i++) {
      const name = 'Korry_FireAlertEng' + i;
      const mat = g.materials[g.meshes[node(name).mesh].primitives[0].material];
      assert(mat.name === 'Korry Opaque' && mat.emissiveTexture);
      mat.emissiveFactor = [1, 1, 1];
      lamps.push(`<UseTemplate Name="Korry_Emmis_DELTASIM">
  <NODE_ID>${name}</NODE_ID>
  <INTENSITY>12</INTENSITY>
  <TRUECODE>(A:ENG ON FIRE:${i},BOOL) (L:C17_ENG${i}FIRE,bool) or (L:C17_FIRE_ENG${i},bool) or</TRUECODE>
  <TESTCODE>(L:C17_FIRE_ANNUN_TEST,bool) or</TESTCODE>
</UseTemplate>`);
    }
    const a = xml.indexOf('<!-- FRONT PANEL KORRY -->'),
      b = xml.indexOf('<NODE_ID>BUTTON_GEAR_ANNUN_TEST</NODE_ID>', a);
    const old = xml.slice(a, xml.lastIndexOf('<UseTemplate', b));
    assert.equal((old.match(/<NODE_ID>Korry_FireAlertEng/g) || []).length, 8);
    assert.equal((old.match(/<UseTemplate/g) || []).length, 8);
    once(old, '<!-- FRONT PANEL KORRY -->\n' + lamps.join('\n') + '\n  ');
  }
  for (const i of [1, 2, 3, 4])
    assert.equal(xml.split('<NODE_ID>Korry_FireAlertEng' + i + '</NODE_ID>').length, 2);
  return { g, xml };
};
