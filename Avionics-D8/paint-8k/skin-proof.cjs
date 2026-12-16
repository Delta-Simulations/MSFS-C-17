'use strict';
// Proof from each final DDS. The source and decoded albedo are checked
// pixel-for-pixel after reducing the 8K output back to its original grid.
const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const q=fs.realpathSync(__dirname),stock=path.resolve(process.argv[2],'SimObjects/Airplanes/C17/Texture');
const out=path.resolve(q,'../rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/texture.CH7187_8K');
const scene=JSON.parse(fs.readFileSync(path.join(stock,'../model/C17.gltf'),'utf8').replace(/^\uFEFF/,''));
for(const [tag,name,x,y] of [['MAIN FUSE.PNG','Skin',3470,860],['C-17_WINGS.PNG','Wing',4930,1990]]){
 const wd=fs.mkdtempSync(path.join(q,'proof-'));
 const tga=path.join(wd,tag+'.tga');
 function decode(directory){
   cp.execFileSync('texconv.exe',['-nologo','-nogpu','-m','1','-ft','tga','-f','R8G8B8A8_UNORM','-o',wd,path.join(directory,tag+'.DDS')],{windowsHide:true});
   const b=fs.readFileSync(tga);fs.unlinkSync(tga);return b;
 }
 const src=decode(stock),result=decode(out);
 assert.equal(src.readUInt16LE(12),4096);assert.equal(result.readUInt16LE(12),8192);
 const dds=fs.readFileSync(path.join(out,tag+'.DDS'));
 const mode=dds.readUInt32LE(144)&7;
 let error=0,peak=0,changed=0,minAlpha=255;
 for(let v=0;v<4096;v++)for(let u=0;u<4096;u++){
   const pos=18+4*(v*4096+u),i=18+8*(v*8192+u);
   const e=Math.abs(src[pos+1]-(result[i+1]+result[i+5]+result[i+32769]+result[i+32773])*.25);
   error+=e;peak=Math.max(e,peak);changed+=Number(e>.5);
   minAlpha=Math.min(minAlpha,result[i+3],result[i+7],result[i+32771],result[i+32775]);
 }
 console.log({tag,changed,peak,mean:error/16777216,minAlpha,mode});
 // BC7 mode 6 shares endpoint precision across all four channels. These
 // albedo materials use glTF OPAQUE, so their unused alpha is ignored.
 const materials=scene.materials.filter(m=>{
   const t=scene.textures[m.pbrMetallicRoughness?.baseColorTexture?.index];
   return scene.images[t?.extensions?.MSFT_texture_dds?.source]?.uri===tag+'.DDS';
 });
 assert(materials.length>0&&materials.every(m=>(m.alphaMode||'OPAQUE')==='OPAQUE'));
 assert((mode===0||mode===3)&&minAlpha>=253&&changed>2e6&&error<2*16777216&&peak<50);
 const w=1720,h=1024,win=Buffer.alloc(18+w*h*4);
 result.copy(win,0,0,18);win.writeUInt16LE(w,12);win.writeUInt16LE(h,14);
 for(let j=0;j<h;j++){const pos=18+4*((y+j)*8192+x);result.copy(win,18+4*j*w,pos,pos+4*w);}
 const raw=path.join(wd,'Charleston-'+name+'.tga');
 fs.writeFileSync(raw,win);
 cp.execFileSync('texconv.exe',['-nologo','-nogpu','-y','-srgb','-ft','png','-o',q,raw],{windowsHide:true});
 // Match raw byte albedo convention of the other proofs. DirectXTex
 // assumes linear data for UNORM and otherwise adds a bright gamma tag.
 const png=path.join(q,'Charleston-'+name+'.png');
 const buffer=fs.readFileSync(png);
 if(buffer.toString('ascii',37,41)==='gAMA'&&buffer.readUInt32BE(41)===100000){
   buffer.writeUInt32BE(45455,41);
   buffer.writeUInt32BE(require('node:zlib').crc32(buffer.subarray(37,45)),45);
   fs.writeFileSync(png,buffer);
 }
 fs.unlinkSync(raw);fs.rmdirSync(wd);
}
