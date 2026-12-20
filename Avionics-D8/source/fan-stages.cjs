'use strict';
const assert = require('node:assert/strict');

// Share the two annular faces of each stock blur mesh. Its first 1,308
// triangles also include the spinner and centre caps, which must never
// overlap the existing slow spinner. No new textures or vertex buffers.
const stages = [[8, .25], [13, .55], [17, .85]];
function addStages(g) {
  const node = name => {
    const found = g.nodes.filter(n => n.name === name);
    assert.equal(found.length, 1, name);
    return found[0];
  };
  for (const i of [1,2,3,4]) {
    const parent = node('Turbine_Blade_'+i), disk = node('Blur_Eng_Node_'+i);
    assert(parent.children.includes(g.nodes.indexOf(disk)));
    const [p] = g.meshes[disk.mesh].primitives, idx = g.accessors[p.indices];
    const src = g.materials[p.material];
    assert.equal(src.name, 'ENG BLUR');
    assert.equal(src.alphaMode, 'BLEND');
    assert.deepEqual([idx.count, idx.componentType,g.accessors[p.attributes.POSITION].count], [4140,5123,825]);
    const first = (idx.byteOffset || 0) + 3924*2;
    assert(first + 216*2 <= g.bufferViews[idx.bufferView].byteLength);
    let indices;
    for (const [k,[,alpha]] of stages.entries()) {
      const label='RR17_FAN_SWEEP_'+k, name=label+'_'+i;
      if (g.nodes.some(n=>n.name===name)) {
        const n=node(name), part=g.meshes[n.mesh].primitives[0];
        assert(parent.children.includes(g.nodes.indexOf(n)));
        assert.equal(g.accessors[part.indices].byteOffset,first);
        assert.equal(g.materials[part.material].pbrMetallicRoughness.baseColorFactor[3],alpha);
        continue;
      }
      if(indices===undefined) indices=g.accessors.push({...idx,byteOffset:first,count:216,name:'RR17_annulus_'+i})-1;
      let material=g.materials.findIndex(m=>m.name===label);
      if(material<0) material=g.materials.push({...src,name:label,pbrMetallicRoughness:{
        ...src.pbrMetallicRoughness,baseColorFactor:[1,1,1,alpha]}})-1;
      const face=structuredClone(p);
      Object.assign(face,{indices,material});
      face.extras.ASOBO_primitive.PrimitiveCount=72;
      const mesh=g.meshes.push({name,primitives:[face]})-1;
      const n=structuredClone(disk);
      Object.assign(n,{name,mesh,extensions:{ASOBO_unique_id:{id:name}}});
      // Rotor-local +Y points out of the inlet. Clear the blade tips.
      n.translation[1]+=.024;
      parent.children.push(g.nodes.push(n)-1);
    }
  }
  return g;
}
function rotation(i) {
  const n='(A:TURB ENG N1:'+i+', Percent) 0 max 110 min';
  // Ease into idle, then accelerate the blurred spinner at high power.
  // Match slope and speed at 22%. During visible blade motion limit
  // delta to less than half a 10 degree pitch, even on a long frame.
  const idle=n+' 6 * '+n+' '+n+' * 0.09 * -';
  const wind='(A:AIRCRAFT WIND Z, knots) neg 3 - 0 max 2.2 * 43 min';
  const high=n+' 22 -', dt='(A:ANIMATION DELTA TIME, seconds) 0 max 0.1 min';
  return n+' 22 &lt; if{ '+idle+' '+wind+' max '+dt+' * 4.6 min } els{ '+
    high+' 0.2 * 2.04 + '+high+' * 88.44 + '+dt+' * 160 min } (L:C17_RBF_EngCovers, Bool) ! *';
}
module.exports={stages,addStages,rotation};
