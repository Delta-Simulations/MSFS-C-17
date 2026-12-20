'use strict';
// Generate two private, sRGB starter maps. No source texture or shared atlas
// is edited. Rebuild with DirectXTex only when changing this optical model.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {execFileSync} = require('node:child_process');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr17-glass-'));
const n = 256;
const mix = (a, b, t) => a.map((x,i) => x+(b[i]-x)*t);
const ring = (x,w) => Math.exp(-0.5*(x/w)**2);
const limit = x => Math.max(0, Math.min(1, x));
// Coordinates in mm. Profile the tiny bulb, its recess and the faceted
// reflector behind the transparent, rounded cap.
function sample(x,y,lit) {
  const r = Math.hypot(x,y), a = Math.atan2(y,x);
  const groove = Math.cos(a*24 + 0.14*Math.sin(6*a));
  const flutes = (0.5+0.5*groove)**4;
  const inner = ring(r-3.32,0.13), outer = ring(r-9.41,0.24);
  const facet = ring(r-7.4,2.1)*(0.17+0.83*flutes);
  const shade = ring(r-4.12,0.44);
  if (lit) {
    const core = 0.70*ring(r,1.53)+0.30*ring(r,2.8);
    const profile = 0.19 + 0.51*ring(r,4.8) + 0.64*core - 0.11*shade
      + 0.20*inner + 0.19*outer + 0.13*facet;
    return [profile,0.028+0.13*ring(r,5.5)+0.58*core+0.21*inner+0.065*facet+0.074*outer,
      0.012+0.19*core**2+0.009*facet];
  }
  const central = ring(r,2.45);
  const glint = ring(r-1.47,0.20)*(0.5+0.5*Math.sin(3*a));
  const bright = 0.55*inner + 0.4*outer + 0.3*glint + 0.26*facet + 0.34*ring(r-5.3,0.23);
  const base = mix([0.47,0.108,0.028],[0.31,0.137,0.046],central);
  return [base[0]+bright-0.22*shade,base[1]+0.68*bright-0.06*shade,base[2]+0.14*bright];
}
for (const lit of [false,true]) {
  const name='RR17_STARTER_'+(lit?'LM':'ALBD')+'.PNG';
  const data=Buffer.alloc(18+n*n*4);
  data[2]=2; data.writeUInt16LE(n,12); data.writeUInt16LE(n,14);
  data[16]=32; data[17]=0x28;
  for(let i=0;i<n*n;i++) {
    const x=24*((i%n+.5)/n-.5), y=24*((Math.floor(i/n)+.5)/n-.5);
    const rgb=sample(x,y,lit).map(v=>Math.round(255*limit(v)));
    data.set([...rgb.reverse(),255],18+i*4);
  }
  const tga=path.join(temp,name+'.tga');
  fs.writeFileSync(tga,data);
  execFileSync('texconv.exe',['-nologo','-nogpu','-dx9','-m','0','-if','BOX','-nowic','-f','BC1_UNORM','-o',temp,tga],{windowsHide:true});
  const output=path.join(__dirname,name+'.DDS');
  fs.copyFileSync(path.join(temp,name+'.DDS'),output);
  fs.writeFileSync(output+'.json',JSON.stringify({Version:2,SourceFileDate:JSON.rawJSON('134419324436560000'),
    Flags:['FL_BITMAP_COMPRESSION','FL_BITMAP_MIPMAP']}));
}
