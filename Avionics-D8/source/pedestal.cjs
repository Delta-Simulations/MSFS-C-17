'use strict';
// Derive lighting for actual text meshes only. Preserve the CDU key bodies,
// annunciators, other instruments, day atlas and existing dimmer.
const assert=require('node:assert/strict');
const materialName='RR17 pedestal legends';
module.exports=function pedestal(g,xml){
 const index=g.materials.findIndex(m=>m.name==='Panels_Text_Decals');
 assert(index>=0);
 const base=g.materials[index],label=g.materials.findIndex(m=>m.name===materialName);
 const uri=id=>g.images[g.textures[id].extensions.MSFT_texture_dds.source].uri;
 assert.equal(uri(base.emissiveTexture.index),'PANELDECALSHEETEMISS.PNG.DDS');
 assert.equal(uri(base.pbrMetallicRoughness.baseColorTexture.index),'PANELDECALSHEET.PNG.DDS');
 const material=JSON.parse(JSON.stringify(base));
 material.name=materialName;
 // Use the regular transparent surface path. The original deferred decal pass
 // doesn't reliably illuminate the printed glyphs on the 2024 cockpit.
 delete material.extensions.ASOBO_material_blend_gbuffer;
 material.alphaMode='BLEND';material.emissiveFactor=[1,1,1];
 const out=label===-1?g.materials.length:label;
 g.materials[out]=material;
 const parent=new Map();
 for(const n of g.nodes)for(const id of n.children||[])parent.set(g.nodes[id],n);
 function onPedestal(n){for(;n;n=parent.get(n))if(n.name==='Pedestal_Empty')return true;return false}
 const target=g.nodes.filter(n=>onPedestal(n)&&n.mesh!=null&&g.meshes[n.mesh].primitives.length===1&&[index,out].includes(g.meshes[n.mesh].primitives[0].material));
 assert.equal(target.length,14);
 for(const n of target){
  assert(/^(DecalSheetNew(\.\d+)?|Cube\.(153|336|466|474))$/.test(n.name));
  assert.equal(g.nodes.filter(o=>o.mesh===n.mesh).length,1);
  g.meshes[n.mesh].primitives[0].material=out
 }
 // Keep the existing panel animation on the other instruments only.
 const panel=g.animations.find(z=>z.name==='PEDESTAL_PNL_BACKLIGHT');
 const keep=panel.channels.filter(c=>!target.includes(g.nodes[c.target.node]));
 assert(panel.channels.length-keep.length===(label<0?14:0));
 const ids=[...new Set(keep.map(c=>c.sampler))];
 panel.samplers=ids.map(i=>panel.samplers[i]);
 panel.channels=keep.map(c=>({...c,sampler:ids.indexOf(c.sampler)}));
 const code='(L:C17_PEDESTAL_PNL_BACKLIGHT, percent) 0 max 100 min 100 / (L:RR17_KEYS_SET,bool) ! 0.12 * max (A:CIRCUIT ON:65,bool) *';
 const components=target.map(n=>'<Component ID="RR17_Legend_'+n.name.replaceAll('.','_')+'" Node="'+n.name+'">\n  <UseTemplate Name="ASOBO_GT_Material_Emissive_Code">\n    <EMISSIVE_CODE>'+code+'</EMISSIVE_CODE>\n    <DONT_OVERRIDE_BASE_EMISSIVE>True</DONT_OVERRIDE_BASE_EMISSIVE>\n  </UseTemplate>\n</Component>').join('\n');
 const old=xml.match(/<Component ID="RR17_(?:Key_Light|Legend)_[^"]+" Node="[^"]+">[\s\S]*?<\/Component>/g);
 assert(old&&[6,14].includes(old.length));
 const block=old.join('\n');assert(xml.includes(block));xml=xml.replace(block,components);
 return {g,xml}
}
