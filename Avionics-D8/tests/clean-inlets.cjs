'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const clean=require('../source/clean-inlets.cjs');
const xml='<ModelInfo><Behaviors><Component ID="PITOT"/></Behaviors></ModelInfo>';
assert.equal(clean(xml),xml);
assert.throws(()=>clean(xml.replace('PITOT','RR17_INLET_1')));
assert.throws(()=>clean(xml.replace('</Behaviors>','<!-- RR17 Charleston inlet FX -->custom<!-- /RR17 Charleston inlet FX --></Behaviors>')));
const block=['<!-- RR17 intake condensation -->',...[1,2,3,4].flatMap(i=>[
 '<Component ID="RR17_INLET_'+i+'" Node="RR17_INLET_'+i+'">',
 '  <Visibility><Parameter><Code>',
 '    (A:SIM ON GROUND, Bool) (A:GROUND VELOCITY, knots) abs 18 &lt; and',
 '    (A:TURB ENG N1:'+i+', Percent) 10 &gt; and',
 '    (L:C17_RBF_EngCovers, Bool) ! and (L:RR17_INLET_FX_OFF, Bool) ! and',
 '    (A:AMBIENT PRECIP STATE, mask) 4 &amp; 0 != (A:AMBIENT IN CLOUD, Bool) or and',
 '  </Code></Parameter></Visibility>',
 '</Component>'
]),'<!-- /RR17 intake condensation -->',''];
for(const nl of ['\n','\r\n']){
 const old=xml.replace('</Behaviors>',block.join(nl)+'</Behaviors>');
 assert.equal(clean(old),xml);
 assert.throws(()=>clean(old.replace('18 &lt;','19 &lt;')));
}
if(process.argv[2]){
 const dir=process.argv[2];
 const g=JSON.parse(fs.readFileSync(path.join(dir,'C17.gltf')));
 const build=require('../source/fan-stages.cjs').addStages;
 const original=structuredClone(g);
 build(g);
 assert.deepEqual(g.animations,original.animations);
 assert.deepEqual(g.bufferViews,original.bufferViews);
 assert.equal(g.nodes.length-original.nodes.length,12);
 assert.deepEqual(build(structuredClone(g)),g);
}
console.log('PASS legacy inlet removal, duplicate guard, custom binding rejection and repeat builds');
