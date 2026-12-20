'use strict';
// Recreate these opaque art assets without copying any aircraft textures.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const dir = path.join(__dirname, 'assets');
fs.mkdirSync(dir,{recursive:true});
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'rr17-fans-'));
for (const part of ['fan','liner']) {
  const {name,width,height,pixels} = require('./source/'+part+'.cjs').texture();
  const tag=name+'.PNG', tga=path.join(tmp,tag+'.TGA'), dds=path.join(tmp,tag+'.DDS');
  const header=Buffer.alloc(18);
  header[2]=2;
  header.writeUInt16LE(width,12); header.writeUInt16LE(height,14);
  header[16]=32; header[17]=40;
  for(let i=0;i<pixels.length;i+=4) {
    assert.equal(pixels[i+3],255);
    const r=pixels[i]; pixels[i]=pixels[i+2]; pixels[i+2]=r;
  }
  fs.writeFileSync(tga,Buffer.concat([header,pixels]));
  execFileSync('texconv.exe',['-nologo','-nogpu','-if','BOX','-nowic','-dx9','-m','0',
    '-f','BC1_UNORM','-o',tmp,tga],{windowsHide:true,stdio:'inherit'});
  const buf=fs.readFileSync(dds);
  assert.equal(buf.toString('ascii',84,88),'DXT1');
  assert.equal(buf.readUInt32LE(28),Math.log2(Math.max(width,height))+1);
  fs.writeFileSync(path.join(dir,tag+'.DDS'),buf);
  fs.unlinkSync(dds);
  fs.unlinkSync(tga);
}
fs.rmdirSync(tmp);
