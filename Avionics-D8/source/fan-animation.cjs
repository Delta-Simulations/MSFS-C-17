'use strict';
const assert = require('node:assert/strict');

const engines = [1, 2, 3, 4];
const start = '<!-- RR17 N1 fans -->', end = '<!-- /RR17 N1 fans -->';
const stock = /<UseTemplate\s+Name="Turbine_Anim_DELTASIM">\s*<ENG_ID>([1-4])<\/ENG_ID>\s*<ANIM_NODE>Turbine_Blade_([1-4])<\/ANIM_NODE>\s*<\/UseTemplate>/g;
const other = /Turbine_Anim_DELTASIM|RR17 N1 fans|(?:Turbine_Blade|Still_Eng_Node|Slow_Eng_Node|Blur_Eng_Node|FanBlade)_[1-4]\b/;

function fan(i) {
  const n1 = '(A:TURB ENG N1:' + i + ', Percent) 0 max';
  const uncovered = '(L:C17_RBF_EngCovers, Bool) !';
  const exposedN1 = n1 + ' ' + uncovered + ' *';
  const slow = 3, blur = 22;
  function show(key, node, condition) {
    return [
      '<Component ID="ENGINE_Turbine_' + i + '_' + key + '" Node="' + node + '_' + i + '">',
      '  <UseTemplate Name="ASOBO_GT_Visibility">',
      '    <VISIBILITY_CODE>' + condition + '</VISIBILITY_CODE>',
      '  </UseTemplate>',
      '</Component>',
    ];
  }

  return [
    '<Component ID="Turbine_Blade_' + i + '">',
    '  <UseTemplate Name="ASOBO_GT_Anim">',
    '    <ANIM_NAME>Turbine_Blade_' + i + '</ANIM_NAME>',
    '    <ANIM_CODE>',
    '      ' + require('./fan-stages.cjs').rotation(i),
    '    </ANIM_CODE>',
    '    <ANIM_LENGTH>360</ANIM_LENGTH>',
    '    <ANIM_WRAP>1</ANIM_WRAP>',
    '    <ANIM_DELTA>1</ANIM_DELTA>',
    '    <ANIM_LAG>0</ANIM_LAG>',
    '  </UseTemplate>',
    '</Component>',
    ...show('STILL', 'Still_Eng_Node', exposedN1 + ' ' + slow + ' &lt;'),
    ...show('SLOW', 'Slow_Eng_Node', exposedN1 + ' ' + slow + ' &gt;= ' + exposedN1 + ' ' + blur + ' &lt; and'),
    ...show('FAN_STILL', 'FanBlade', exposedN1 + ' ' + blur + ' &lt;'),
    ...require('./fan-stages.cjs').stages.flatMap(([lo],k,all)=>show('SWEEP_'+k,'RR17_FAN_SWEEP_'+k,
      exposedN1+' '+lo+' &gt;= '+exposedN1+' '+(all[k+1]?.[0]??blur)+' &lt; and')),
    ...show('BLUR', 'Blur_Eng_Node', exposedN1 + ' ' + blur + ' &gt;='),
  ];
}

module.exports = function fanAnimation(xml) {
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  const result = [start, ...engines.flatMap(fan), end].join(nl + '\t\t\t');
  if (xml.includes(start)) {
    const old=xml.match(/<!-- RR17 N1 fans -->[\s\S]+?<!-- \/RR17 N1 fans -->/)?.[0];
    if(old && require('node:crypto').createHash('sha256').update(old.replaceAll('\r\n','\n')).digest('hex')===
      'bec282b8355abbacbc71aab8bf0eb9daaa1ca81effff7ab3ee45fdf5694b68bd') xml=xml.replace(old,result);
    assert(xml.includes(result) && !other.test(xml.replace(result, '')), 'Conflicting N1 fan bindings');
    return xml;
  }
  const refs = [...xml.matchAll(stock)];
  assert.deepEqual(refs.map(m => [Number(m[1]), Number(m[2])]), engines.map(i => [i,i]),
    'Expected one matching C-17 turbine template per engine');
  const from = refs[0].index, to = refs[3].index + refs[3][0].length;
  assert(!xml.slice(from,to).replace(stock,'').trim(), 'Unexpected controls between fan bindings');
  assert(!other.test(xml.slice(0,from) + xml.slice(to)), 'Duplicate engine binding');
  return xml.slice(0,from) + result + xml.slice(to);
};
