'use strict';
const {path,map,coords}=require('./vector.cjs');
// Custom outlines from this aircraft's condensed tail-band lettering.
const title={
 C:'M100 11 100 36 C89 25 76 20 62 20 40 20 27 31 27 50 27 69 40 80 62 80 77 80 89 74 100 64 L100 89 C89 96 74 100 57 100 21 100 0 81 0 50 0 19 21 0 57 0 74 0 88 4 100 11Z',
 H:'M0 0 26 0 26 39 74 39 74 0 100 0 100 100 74 100 74 59 26 59 26 100 0 100',
 A:'M0 100 34 0 66 0 100 100 76 100 70 76 30 76 24 100 M36 57 64 57 50 11',
 R:'M0 100 0 0 45 0 C79 0 97 10 97 28 97 46 84 54 56 56 L100 100 68 100 26 56 26 100 M26 20 26 44 48 44 C62 44 71 41 71 32 71 23 62 20 48 20Z',
 L:'M0 0 34 0 34 80 100 80 100 100 0 100',
 E:'M0 0 100 0 100 20 31 20 31 40 100 40 100 59 31 59 31 80 100 80 100 100 0 100',
 S:'M94 10 94 34 C84 24 68 19 50 19 38 19 29 23 29 29 29 35 35 38 58 42 88 47 100 56 100 71 100 89 81 100 50 100 30 100 15 96 5 89 L5 66 C14 76 32 82 49 82 63 82 71 78 71 72 71 65 64 62 43 58 14 53 0 45 0 30 0 11 20 0 50 0 68 0 84 4 94 10Z',
 T:'M0 0 100 0 100 20 64 20 64 100 36 100 36 20 0 20',
 O:'M50 0 C82 0 100 18 100 50 100 82 82 100 50 100 18 100 0 82 0 50 0 18 18 0 50 0 M50 19 C34 19 24 30 24 50 24 70 34 81 50 81 66 81 76 70 76 50 76 30 66 19 50 19Z',
 N:'M0 100 0 0 37 0 77 79 75 0 100 0 100 100 64 100 23 15 25 100',
};
const boxes=[[2042,2149],[2172,2282],[2294,2430],[2442,2554],[2572,2656],[2672,2765],[2783,2880],[2886,2992],[3000,3124],[3145,3262]];
function bands(atlas){
  for(let face=0;face<2;face++){
    const f=(x,y)=>[face?4057-x:x,y+face*557];
    const paint=(hex,p)=>atlas.fill(hex,[map(p,f)]);
    const black=0x07090d, gold=0xffb129,blue=0x0b56c8,white=0xffffff;
    // Trim at the top and bottom, coloured field and diagonal SC patch.
    paint(black,coords([41,60,3638,60,3892,351,294,351]));
    paint(gold,coords([61.86,84,3658.95,84,3871.05,327,273.14,327]));
    paint(blue,coords([764,84,1457,84,1669,327,976,327]));
    // White crescent and a cut palmetto crown with separate leaf tips.
    for(const r of path('M1264 91 C1234 94 1225 126 1246 145 1264 161 1288 151 1296 137 C1288 166 1252 180 1229 156 1208 134 1218 92 1264 91'))paint(white,r);
    for(const r of path('M1117 159 1131 160 1133 292 C1134 301 1149 301 1152 312 L1150 315 1127 318 1096 315 1096 311 C1104 307 1116 307 1116 296 Z'))paint(white,r);
    function frond(deg,len,bend,half){
      const angle=deg*Math.PI/180;
      function point(t,side){
        const u=t*len,v=bend*t*t+side;
        return [1124+u*Math.cos(angle)-v*Math.sin(angle),176+u*Math.sin(angle)+v*Math.cos(angle)];
      }
      // Serrated leaflet silhouettes stay visible in the top two mip levels.
      const p=[point(0,0)];
      for(let k=1;k<=16;k++){
        const t=k/17,w=Math.sin(Math.PI*Math.pow(t,1.35))*half;
        p.push(point(t-.024,-w*.58),point(t,-w),point(t+.017,-w*.78));
      }
      p.push(point(1,0));
      for(let k=16;k>=1;k--){
        const t=k/17,w=Math.sin(Math.PI*Math.pow(t,1.35))*half;
        p.push(point(t+.017,w*.78),point(t,w),point(t-.024,w*.58));
      }
      paint(white,p);
    }
    // The palm is mirrored, the names remain upright on both port and starboard.
    for(const p of [[-89,84,0,11],[-89,79,21,12],[-91,77,-21,11],[-79,76,30,11],[-105,74,-29,12],
      [-68,68,38,11],[-116,71,-40,11],[-54,61,37,10],[-130,64,-36,11],[-42,59,47,12],[-140,59,-44,11],
      [-23,57,40,10],[-157,57,-42,11],[-10,47,34,12],[-171,49,-35,11],
      [-28,43,50,12],[-152,43,-50,12],[-10,30,30,10],[-170,30,-30,10],[-46,61,25,10],
      [-134,61,-25,10],[-90,53,0,13],[-91,81,-10,10],[-89,78,13,10],[-66,74,24,10],
      [-125,69,-19,9],[-144,62,-12,9],[-34,65,12,10],[-17,67,5,11],[-164,66,-6,10],
      [-143,59,-23,10],[-30,64,48,9],[-142,57,-55,8],[-162,61,-28,9],
      [-90,66,12,12],[-90,69,-12,11],[-59,59,29,12],[-118,62,-27,11]])frond(...p);
    for(let i=0;i<boxes.length;i++){
      const c='CHARLESTON'[i],[a,b]=boxes[i],round='COS'.includes(c);
      const top=face?555:0,dy=round?115:118,h=round?173:167;
      atlas.fill(0x010204,path(title[c]).map(p=>map(p,(u,v)=>[a+(b-a)*u/100-1130*face,top+dy+h*v/100])));
    }
  }
}
module.exports=bands;
