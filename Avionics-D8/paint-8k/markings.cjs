'use strict';
const {path,map,star,rect}=require('./vector.cjs');
const trace=require('./trace.cjs');
// Angular USAF stencil grid. Width and spacing below match the UV islands
// of this airframe, including the narrower I, periods and superscript TH.
const glyphs={
 U:'M0 0 1 0 1 4.6 1.4 5 2.6 5 3 4.6 3 0 4 0 4 5 3 6 1 6 0 5',
 S:'M1 0 3 0 4 1 4 1.5 3 1.5 3 1.4 2.6 1 1.4 1 1 1.4 1 2.1 1.4 2.5 3 2.5 4 3.5 4 5 3 6 1 6 0 5 0 4.5 1 4.5 1 4.6 1.4 5 2.6 5 3 4.6 3 3.9 2.6 3.5 1 3.5 0 2.5 0 1',
 A:'M0 6 1.45 0 2.55 0 4 6 2.96 6 2.72 5 1.28 5 1.04 6 M1.54 4 2.46 4 2 2.18',
 I:'M0 0 1 0 1 6 0 6',
 R:'M0 0 3 0 4 1 4 2.5 3 3.5 4 6 2.91 6 1.88 3.5 1 3.5 1 6 0 6 M1 1 2.6 1 3 1.4 3 2.1 2.6 2.5 1 2.5',
 F:'M0 0 4 0 4 1 1 1 1 2.5 2.5 2.5 2.5 3.5 1 3.5 1 6 0 6',
 O:'M1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 M1 1.4 1.4 1 2.6 1 3 1.4 3 4.6 2.6 5 1.4 5 1 4.6',
 C:'M1 0 3 0 4 1 4 1.5 3 1.5 3 1.4 2.6 1 1.4 1 1 1.4 1 4.6 1.4 5 2.6 5 3 4.6 3 4.5 4 4.5 4 5 3 6 1 6 0 5 0 1',
 E:'M0 0 4 0 4 1 1 1 1 2.5 2.5 2.5 2.5 3.5 1 3.5 1 5 4 5 4 6 0 6',
 M:'M0 6 0 0 1 0 3 4.63 5 0 6 0 6 6 5 6 5 2.67 3.43 6 2.57 6 1 2.67 1 6',
 W:'M0 0 1 0 1.54 3.6 2.5 0 3.5 0 4.46 3.6 5 0 6 0 5.05 6 4.1 6 3 2 1.9 6 .95 6',
 T:'M0 0 4 0 4 1 2.5 1 2.5 6 1.5 6 1.5 1 0 1',
 H:'M0 0 1 0 1 2.3 3 2.3 3 0 4 0 4 6 3 6 3 3.3 1 3.3 1 6 0 6',
 1:'M0 0 1 0 1 6 0 6',
 3:'M0 1 1 0 3 0 4 1 4 2.5 3.5 3 4 3.5 4 5 3 6 1 6 0 5 0 4.5 1 4.5 1 4.6 1.4 5 2.6 5 3 4.6 3 3.9 2.6 3.5 1.5 3.5 1.5 2.5 2.6 2.5 3 2.1 3 1.4 2.6 1 1.4 1 1 1.4 1 1.5 0 1.5',
 4:'M0 3.5 2.5 0 3.5 0 3.5 3.5 4 3.5 4 4.5 3.5 4.5 3.5 6 2.5 6 2.5 4.5 0 4.5 M1.28 3.5 2.5 3.5 2.5 1.8',
 5:'M0 0 4 0 4 1 1 1 1 2.1 1.4 2.5 3 2.5 4 3.5 4 5 3 6 1 6 0 5 0 4.5 1 4.5 1 4.6 1.4 5 2.6 5 3 4.6 3 3.9 2.6 3.5 1 3.5 0 2.5',
 7:'M0 0 3 0 4 1 1.12 6 0 6 2.76 1.18 2.58 1 0 1',
 8:'M0 1 1 0 3 0 4 1 4 2.5 3.5 3 4 3.5 4 5 3 6 1 6 0 5 0 3.5 .5 3 0 2.5 M1 1.4 1.4 1 2.6 1 3 1.4 3 2.1 2.6 2.5 1.4 2.5 1 2.1 M1 3.9 1.4 3.5 2.6 3.5 3 3.9 3 4.6 2.6 5 1.4 5 1 4.6',
 '.':'M0 5 1 5 1 6 0 6',
};
function markings(atlas,stock){
  const ink=0x010203;
  function stamp(text,y,h,boxes){
    for(let i=0;i<text.length;i++){
      const c=text[i],x=boxes[i*2],w=boxes[i*2+1]-x;
      const cell='1I.'.includes(c)?1:'MW'.includes(c)?6:4;
      atlas.fill(ink,path(glyphs[c]).map(r=>map(r,(u,v)=>[x+w*u/cell,y+h*v/6])));
    }
  }
  stamp('U.S.AIRFORCE',1430,357,[161,399,427,488,575,813,842,902,1138,1375,1405,1465,1494,1732,1908,2146,2175,2413,2441,2679,2708,2946,2975,3212]);
  stamp('USAF',2899,671,[217,664,719,1166,1221,1666,1723,2170]);
  stamp('AMC',1498,144,[3590,3686,3698,3842,3855,3951]);
  stamp('77187',1757,165,[3504,3614,3628,3738,3751,3778,3792,3902,3916,4026]);
  stamp('7187',2651,202,[2631,2766,2783,2817,2834,2969,2985,3120]);
  stamp('437AW',2892,108,[2587,2659,2670,2742,2752,2824,2970,3041,3054,3160]);
  stamp('TH',2888,28,[2842,2860,2861,2879]);
  stamp('315AW',3043,108,[2614,2686,2697,2715,2725,2797,2943,3014,3027,3133]);
  stamp('TH',3039,28,[2826,2844,2845,2863]);
  // Outline national insignia in the wing projection.
  const cx=1172.5,cy=2332;
  const rim=(r,h,w)=>{
    const a=Math.asin((h+2)/r),b=Math.asin((h-2)/r),steps=150,ring=[[cx-w,cy-h-2]];
    for(let i=0;i<=steps;i++){
      const u=a+(Math.PI-2*a)*i/steps;
      ring.push([cx-r*Math.cos(u),cy-r*Math.sin(u)]);
    }
    ring.push([cx+w,cy-h-2],[cx+w,cy+h-2]);
    for(let i=0;i<=steps;i++){
      const u=b+(Math.PI-2*b)*i/steps;
      ring.push([cx+r*Math.cos(u),cy+r*Math.sin(u)]);
    }
    ring.push([cx-w,cy+h-2]);return ring;
  };
  atlas.fill(ink,[rim(333,110,628.5),rim(316,94,613)]);
  atlas.fill(ink,[star(1174.3,cy,311),star(1174.3,cy,259)]);
  for(const x of [594,1489])atlas.fill(ink,[rect(x,2274,260,106),rect(x+14,2287.75,232,78.75)]);
  const seals=[[2950,2035,3466,2550],[3560,2040,4064,2550]].map(box=>trace(stock,...box));
  for(const s of seals)atlas.fill(ink,s);
  console.log('AFRC and AMC insignia contours:',...seals.map(s=>s.length));
  // True 50-star union and 13 alternating stripes in the original UV footprint.
  const x=3558,y=3309,w=503,h=265;
  atlas.fill(0xffffff,[rect(x,y,w,h)]);
  for(let i=0;i<13;i+=2)atlas.fill(0xb22131,[rect(x,y+h*i/13,w,h/13)]);
  const cw=w*.4,ch=h*7/13;
  atlas.fill(0x3a356b,[rect(x,y,cw,ch)]);
  for(let i=0;i<9;i++)for(let j=i%2;j<11;j+=2){
    atlas.fill(0xffffff,[star(x+cw*(1+j)/12,y+ch*(i+1)/10,h*.0308)]);
  }
}
module.exports=markings;
