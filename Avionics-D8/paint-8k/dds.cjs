'use strict';
// Minimal, read-only decoder for the legacy BC3 atlases shipped by Delta.
const fs=require('node:fs'), assert=require('node:assert/strict');
function open(file, level=0) {
  const b=fs.readFileSync(file);
  assert.equal(b.toString('ascii',0,4),'DDS ');
  assert.equal(b.toString('ascii',84,88),'DXT5');
  const top=b.readUInt32LE(12), mips=b.readUInt32LE(28);
  assert.equal(b.readUInt32LE(16),top);
  assert.equal(mips,Math.log2(top)+1);
  let offset=128,total=128;
  for(let i=0;i<mips;i++){
    const size=Math.max(4,top>>i)**2;
    if(i<level)offset+=size;
    total+=size;
  }
  assert.equal(total,b.length);
  const side=top>>level;
  assert(side>=4);
  const rgba=Buffer.alloc(side*side*4);
  const alpha=new Uint8Array(8),rgb=new Uint8Array(12);
  for(let y=0;y<side;y+=4)for(let x=0;x<side;x+=4,offset+=16){
    alpha[0]=b[offset];alpha[1]=b[offset+1];
    const divisor=alpha[0]>alpha[1]?7:5;
    alpha[6]=0;alpha[7]=255;
    for(let k=1;k<divisor;k++)alpha[k+1]=Math.round(((divisor-k)*alpha[0]+k*alpha[1])/divisor);
    for(let k=0;k<2;k++){
      const c=b.readUInt16LE(offset+8+2*k);
      rgb[k*3]=Math.round((c>>11)*255/31);
      rgb[k*3+1]=Math.round(((c>>5)&63)*255/63);
      rgb[k*3+2]=Math.round((c&31)*255/31);
    }
    for(let i=0;i<3;i++){
      rgb[6+i]=Math.round((rgb[i]*2+rgb[i+3])/3);
      rgb[9+i]=Math.round((rgb[i]+rgb[i+3]*2)/3);
    }
    let cword=b.readUInt32LE(offset+12),aword=0;
    for(let i=0;i<16;i++){
      if((i&7)===0)aword=b.readUIntLE(offset+2+3*(i>>3),3);
      const o=4*((y+(i>>2))*side+x+(i&3)),r=3*(cword&3);
      rgba[o]=rgb[r];rgba[o+1]=rgb[r+1];rgba[o+2]=rgb[r+2];rgba[o+3]=alpha[aword&7];
      cword>>>=2;aword>>>=3;
    }
  }
  return {side,rgba,mips};
}
module.exports={open};
