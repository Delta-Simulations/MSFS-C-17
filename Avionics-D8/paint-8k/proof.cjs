'use strict';
// Print true-resolution crops of the actual final compressed texture.
// Only the backdrop is synthetic. No interpolation, outlines or sharpening.
const z=require('node:zlib'),fs=require('node:fs'),path=require('node:path');
const {open}=require('./dds.cjs');
const d=open(path.resolve(__dirname,'../rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K/C-17_Livery.png.DDS'));
if(d.side!==8192||d.mips!==14)throw Error('Not the 8K build');
function chunk(type,data){
  const a=Buffer.alloc(12+data.length);
  a.writeUInt32BE(data.length);a.write(type,4,4,'ascii');data.copy(a,8);
  a.writeUInt32BE(z.crc32(a.subarray(4,-4)),a.length-4);
  return a;
}
function crop(name,x0,y0,w,h){
  const rows=Buffer.alloc(h*(1+3*w)),gray=[127,133,134];
  if(x0<0||y0<0||x0+w>d.side||y0+h>d.side)throw Error('Outside DDS');
  for(let y=0;y<h;y++){
    let i=y*(1+3*w)+1;
    for(let x=0;x<w;x++){
      const p=((y+y0)*d.side+x+x0)*4;
      for(let k=0;k<3;k++) rows[i++]=Math.round(gray[k]+(d.rgba[p+k]-gray[k])*d.rgba[p+3]/255);
    }
  }
  const hdr=Buffer.alloc(13);
  hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;
  const out=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),chunk('IDAT',z.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync(path.join(__dirname,'Charleston-'+name+'.png'),out);
  console.log(name,w,h,out.length);
}
crop('Fin',1450,92,5210,644);
crop('Emblems',5860,4050,2270,1070);
crop('Codes',5080,5250,1290,1130);
crop('Flag',7070,6560,1090,655);
