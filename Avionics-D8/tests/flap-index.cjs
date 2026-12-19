'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const transform = require('../source/flap-index.cjs');
const folder = path.resolve(__dirname, '../overlay/SimObjects/Airplanes/C17/model');
const {g, xml} = transform(JSON.parse(fs.readFileSync(path.join(folder,'C17int.gltf'),'utf8')),
  fs.readFileSync(path.join(folder,'C17INT.xml'),'utf8'));
const orig = JSON.stringify(g);
const again = transform(g,xml);
assert.equal(again.xml, xml);
assert(JSON.stringify(again.g)===orig);
const face = g.nodes.find(n=>n.name==='Throttle_quadrant.003');
for (const [suffix, dir] of [['INC','+'],['DEC','-']]) {
  const id='RR17_FLAP_INDEX_'+suffix;
  const peers=face.children.map(i=>g.nodes[i]).filter(n=>n.name.startsWith(id));
  assert.equal(peers.length, dir==='+'?4:3);
  const target=peers.find(n=>n.name===id);
  assert(target && peers.every(p=>p.translation[1]<=target.translation[1]));
  assert.equal(xml.split('Node="'+id+'"').length,2);
  const code=xml.split('Node="'+id+'"')[1].split('</Component>')[0];
  for (const [event, expected] of [['LeftSingle',dir],['WheelDown','+'],['WheelUp','-']]) {
    assert(code.includes("'"+event+"' scmi 0 == if{ (L:RR17_FLAP_INDEX,number) 1 "+expected+" 0 max 100 min (&gt;L:RR17_FLAP_INDEX,number) }"));
  }
  assert(!code.includes('&gt;K:'));
}
console.log('PASS flap index panel geometry, two isolated click targets, wheel direction, bounds and repeat build.');
