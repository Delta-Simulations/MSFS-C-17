'use strict';
const assert=require('node:assert/strict');
const fans=require('../source/fan-animation.cjs');
const clean=require('../source/clean-inlets.cjs');
const {addStages}=require('../source/fan-stages.cjs');
const previous=[
 'eb117b0fb1eea7b56c53590b5a3525e680159efb490526a57183e726157b3379',
 '5e5a6deafc0c13f77e3c78fa663a6b3c78e3df567fca802a92b9e2fefcdbf86c',
 '2cb4d2b80551e156bcb469aa46486e9e5f49e6ebfc1dbd36c4e4155cf037236b',
 '5f7505fccbf43b03fc9710dad9c415691ae6b6cf9c622705e2e3151923511fe2'
];
module.exports=function upgrade(xml,model){
 xml=clean(xml);
 for(let i=1;i<=4;i++){
  const clip=model.animations.find(a=>a.name==='Turbine_Blade_'+i);
  assert(clip&&clip.channels.length===1&&clip.channels[0].target.path==='rotation');
  const rotor=model.nodes[clip.channels[0].target.node];
  const children=rotor.children.map(j=>model.nodes[j].name);
  for(const part of ['Still_Eng_Node','Slow_Eng_Node','FanBlade','Blur_Eng_Node'])assert(children.includes(part+'_'+i));
  const start='<Component ID="RR17CH_FAN_'+i+'_ROTATION">';
  if(!xml.includes(start))continue;
  const from=xml.indexOf(start)+start.length;
  const to=xml.indexOf('</Component>',xml.indexOf('RR17CH_FAN_'+i+'_BLUR"',from))+12;
  const prior=xml.slice(from,to);
  assert.equal(require('crypto').createHash('sha256').update(prior.replaceAll('\r\n','\n')).digest('hex'),previous[i-1]);
  xml=xml.replace(start+prior,'<UseTemplate Name="Turbine_Anim_DELTASIM"><ENG_ID>'+i+'</ENG_ID><ANIM_NODE>Turbine_Blade_'+i+'</ANIM_NODE></UseTemplate>');
 }
 assert(!xml.includes('RR17CH_FAN_'));
 addStages(model);
 model.buffers[0].uri='RR17CH.bin';
 xml=xml.replace('ModelFile="..\\..\\C17\\model\\C17.gltf"','ModelFile="RR17CH.gltf"');
 assert.equal(xml.split('ModelFile="RR17CH.gltf"').length,2);
 return fans(xml);
};
