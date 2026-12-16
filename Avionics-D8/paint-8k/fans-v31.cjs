'use strict';
// Animation of Delta's existing fan and spinner meshes, only in the 8K model.
// Each Turbine_Blade clip is a single 360-degree turn. The stock Slow node
// contains only a spinner, and the Blur node includes both spinner and disk.
const assert=require('node:assert/strict');
function fan(id) {
  const n1='(A:TURB ENG N1:'+id+', percent) 0 max 110 min';
  const covers='(L:C17_RBF_EngCovers, bool)';
  const dt='(A:ANIMATION DELTA TIME, seconds) 0 max 0.2 min';
  // A soft rise through the first visible blade stage limits aliasing on the
  // 36-blade mesh. The blurred disk takes over as N1 rises toward idle.
  // These rates are for on-screen motion only. Never write to a sim variable.
  // Below the 11 percent switchover stay under half a blade pitch at
  // 20 frames/s. Match both sides of the join at 115 * 11 / 13.5 deg/s.
  const solid=n1+' 115 * '+n1+' 2.5 + /';
  const disk=n1+' 11 - 3.6 * 93.703704 +';
  const wind='(A:AIRCRAFT WIND Z, knots) neg 3 - 0 max 2.2 * 43 min';
  const delta=covers+' if{ 0 } els{ '+n1+' 11 &lt; if{ '+solid+' '+wind+' max } els{ '+disk+' } '+dt+' * }';
  const show=(part,name,expr)=>[
    '      <Component ID="RR17CH_FAN_'+id+'_'+part+'" Node="'+name+'_'+id+'">',
    '        <UseTemplate Name="ASOBO_GT_Visibility">',
    '          <VISIBILITY_CODE>'+expr+'</VISIBILITY_CODE>',
    '        </UseTemplate>',
    '      </Component>'
  ].join('\n');
  return [
    '<Component ID="RR17CH_FAN_'+id+'_ROTATION">',
    '        <UseTemplate Name="ASOBO_GT_Anim">',
    '          <ANIM_NAME>Turbine_Blade_'+id+'</ANIM_NAME>',
    '          <ANIM_CODE>'+delta+'</ANIM_CODE>',
    '          <ANIM_LENGTH>360</ANIM_LENGTH>',
    '          <ANIM_WRAP>1</ANIM_WRAP>',
    '          <ANIM_DELTA>1</ANIM_DELTA>',
    '        </UseTemplate>',
    '      </Component>',
    show('STILL','Still_Eng_Node',n1+' 3 &lt; '+covers+' or'),
    show('SLOW','Slow_Eng_Node',n1+' 3 &gt;= '+n1+' 11 &lt; and '+covers+' ! and'),
    show('BLADES','FanBlade',n1+' 11 &lt; '+covers+' or'),
    show('BLUR','Blur_Eng_Node',n1+' 11 &gt;= '+covers+' ! and')
  ].join('\n');
}
module.exports=function upgrade(xml,model){
 const eol=xml.includes('\r\n')?'\r\n':'\n';
 for(let i=1;i<=4;i++){
  const clip=model.animations.find(a=>a.name==='Turbine_Blade_'+i);
  assert(clip&&clip.channels.length===1&&clip.channels[0].target.path==='rotation');
  const rotor=model.nodes[clip.channels[0].target.node];
  const children=rotor.children.map(j=>model.nodes[j].name);
  for(const part of ['Still_Eng_Node','Slow_Eng_Node','FanBlade','Blur_Eng_Node'])assert(children.includes(part+'_'+i));
  const next=fan(i).replaceAll('\n',eol);
  if(xml.includes(next))continue;
  const blocks=xml.match(/<UseTemplate Name="Turbine_Anim_DELTASIM">[\s\S]*?<\/UseTemplate>/g)||[];
  const match=blocks.filter(b=>b.includes('<ENG_ID>'+i+'</ENG_ID>')&&b.includes('<ANIM_NODE>Turbine_Blade_'+i+'</ANIM_NODE>'));
  assert.equal(match.length,1,'Unexpected turbine template '+i);
  xml=xml.replace(match[0],next);
 }
 assert(!xml.includes('Turbine_Anim_DELTASIM'));
 return xml;
};
