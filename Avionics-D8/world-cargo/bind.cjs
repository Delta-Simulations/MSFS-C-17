'use strict';
// The native ramp clip stays intact. Each child remains available until the
// separate object's assignment is acknowledged. Without the module the prior clip plays.
const assert = require('node:assert/strict');
module.exports = function bind(g,xml) {
  if (g.animations?.some(a => a.name === 'RR17_RAMP_CUTOFF'))
    return require('./stage-native103.cjs')(g,xml);
  const pivot=g.nodes.find(n=>n.name==='Airdrop_Pivot');
  assert(pivot);
  const tags=[];
  const nl=xml.includes('\r\n')?'\r\n':'\n';
  for(let i=0;i<22;++i) {
    const name='Main_Anim'+(i?'.'+String(i).padStart(3,'0'):'');
    const root=pivot.children.map(n=>g.nodes[n]).find(n=>n.name===name);
    assert(root,name);
    const [pallet]=root.children.map(n=>g.nodes[n]).filter(n=>/^A22_Pallet(\.\d+)?$/.test(n.name));
    assert(pallet && pallet.children.length && pallet.extensions.ASOBO_unique_id.id===pallet.name);
    const flag='RR17_WORLD_'+String(i+1).padStart(2,'0');
    tags.push(
      '        <Component ID="'+flag+'" Node="'+pallet.name+'">',
      '          <UseTemplate Name="ASOBO_GT_Visibility">',
      '            <VISIBILITY_CODE>(L:RR17_AD_VISIBLE, bool) (L:RR17_AD_RUNNING, bool) (L:'+flag+', number) and ! and</VISIBILITY_CODE>',
      '          </UseTemplate>',
      '        </Component>');
  }
  const start='        <!-- RR17 independent cargo -->', end='        <!-- /RR17 independent cargo -->';
  const stripped=xml.replace(/        <!-- RR17 independent cargo -->[\s\S]*?        <!-- \/RR17 independent cargo -->\r?\n/g,'');
  const anchor='        <Component ID="Humvee_STA5" Node="Airdrop_Pivot">';
  assert.equal(stripped.split(anchor).length,2);
  assert(!stripped.includes('Node="A22_Pallet') && !stripped.includes('RR17_WORLD_'));
  return {g,xml:stripped.replace(anchor,[start,...tags,end,anchor].join(nl))};
};
