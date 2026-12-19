'use strict';

// Aft door paint restoration, Charleston. Coordinates are measured in the 8K
// UV sheet, with the original lower door mirrored about 2011.5 at 4K.
// All three maps share one supersampled relief field. No new meshes/decals.
const sat = x => Math.max(0, Math.min(1, x));
const byte = x => Math.max(0, Math.min(255, Math.round(x)));
const sint = x => Math.max(-127, Math.min(127, Math.round(x)));
function seed(x,y){
  let a=Math.imul(x,124527149)^Math.imul(y,310199821);
  a=Math.imul(a^(a>>>15),11929387); a=Math.imul(a^(a>>>16),93827023);
  return ((a^(a>>>13))|0)/2147483648;
}
function grain(x,y){
  const u=Math.floor(x),v=Math.floor(y),dx=x-u,dy=y-v;
  return (seed(u,v)*(1-dx)+seed(u+1,v)*dx)*(1-dy)+(seed(u,v+1)*(1-dx)+seed(u+1,v+1)*dx)*dy;
}

// These are the existing 23 circular positions on each deflector, not a grid.
const caps=[
  [265.5,88.9],[289.4,92.6],[315.5,95.0],
  [259.2,130.4],[283.7,134.8],[313.8,138.5],[269.6,153.1],[297.8,154.9],
  [257.1,181.0],[291.4,187.5],[271.4,201.4],[307.5,204.7],
  [255.3,231.0],[299.6,234.9],[275.6,242.9],
  [251.7,307],[287.6,310.1],[269.6,322.7],
  [253.4,352.6],[281.6,354.4],[265.4,377],[263.7,413],[249.4,431.4]
];
const door=[[41.7,496],[41.7,157],[42.3,152],[44,147.3],[47,142.9],[51.3,139.1],
  [56,136.5],[62,135.5],[215.5,135.5],[222.7,136.7],[228.4,139.7],[233.3,144.4],
  [236.2,150],[237.3,156.3],[236,307],[234,378],[231.5,426],[224.2,496],[41.7,496]];
const aft=[[368.7,51.9],[363.5,73.6],[357.4,111.8],[363.4,114.4],[361.6,131.2],
  [355,132.6],[352.5,169.3],[349,207],[343.8,234.5],[334.3,274.9],[330.6,294.8],
  [324.6,327.6],[319,359],[313.7,383.1],[308.8,398.7],[298.4,422.3],
  [286,442.5],[266.5,469.5],[255.4,487.6],[252.7,496],[224.2,496]];
const shoulder=[[237.5,157],[238.7,72],[239.9,64.7],[242.6,58.9],[247.1,54.7],[253.9,52.1],[368.7,51.9]];
const plate=[...shoulder,...aft.slice(1),[231.5,426],[234,378],[236,307],[237.5,157]];
const flap=[[74.8,346.3],[77.4,361.7],[98.3,414.8],[101.6,420.8],[107.9,425.1],[116.9,428.6],[123.3,427.4],
  [185.7,402],[191.3,397.8],[194,391],[194,383.7],[173.9,332.7],[161.1,310.9]];
const S=3, W=408*S, H=480*S, L=W*H, x0=18,y0=40;
function paint({color,norm,mat},lower){
  const channel=()=>new Float32Array(L), gray=channel(), red=channel(), blue=channel();
  const height=channel(), rough=channel(), metal=channel(), ao=channel(), alpha=channel();
  const bias=lower?316:0;
  const X=x=>3550+x,Y=y=>lower?4023-(584+y):584+y;
  function box(l,t,r,b,fn){
    const ax=Math.max(0,Math.floor((l-x0)*S)),ex=Math.min(W,Math.ceil((r-x0)*S));
    const ay=Math.max(0,Math.floor((t-y0)*S)),ey=Math.min(H,Math.ceil((b-y0)*S));
    for(let j=ay;j<ey;j++)for(let i=ax;i<ex;i++)fn(j*W+i,(i+.5)/S+x0-.5,(j+.5)/S+y0-.5);
  }
  // Reconstruct the local finish across baked black artifacts. Keep every
  // source pixel beyond the painted boundary and blend across a narrow margin.
  box(x0,y0,x0+W/S,y0+H/S,(k,x,y)=>{
    const a=grain((x+bias)/83,y/109), b=grain(x/19,(y+bias)/31);
    const stipple=grain(x*1.42,y*1.45+bias);
    gray[k]=106+2.4*a+1.9*b+1.45*stipple+1.2*grain(x/48,y/5);
    red[k]=-8+b*.7;blue[k]=7+a*.8;
    ao[k]=255;metal[k]=3;rough[k]=143+7*stipple+3*b;
    height[k]=stipple*.021;
  });
  function poly(points,fn){
    const lo=Math.min(...points.map(p=>p[1])),hi=Math.max(...points.map(p=>p[1]));
    for(let j=Math.max(0,Math.floor((lo-y0)*S));j<Math.min(H,Math.ceil((hi+1-y0)*S));j++){
      const y=(j+.5)/S+y0-.5,cuts=[];
      for(let n=0;n<points.length;n++){
        const [a,b]=points[n],[c,d]=points[(n+1)%points.length];
        if((b>y)!==(d>y))cuts.push(a+(y-b)*(c-a)/(d-b));
      }
      cuts.sort((a,b)=>a-b);
      for(let n=0;n<cuts.length;n+=2){
        const end=Math.ceil((cuts[n+1]+.5-x0)*S-.5);
        for(let i=Math.ceil((cuts[n]+.5-x0)*S-.5);i<end;i++)fn(j*W+i,(i+.5)/S+x0-.5,y);
      }
    }
  }
  // Minimum distance to each hand-fitted perimeter. Evaluate once per pixel
  // so corners do not collect overlapping strokes.
  function along(points,r,fn){
    const dists=channel(),marked=[];
    for(let n=1;n<points.length;n++){
      const [x,y]=points[n-1],[a,b]=points[n],u=a-x,v=b-y,scale=1/(u*u+v*v||1);
      box(Math.min(a,x)-r-1,Math.min(b,y)-r-1,Math.max(a,x)+r+1,Math.max(b,y)+r+1,(k,i,j)=>{
        const t=sat(((i-x)*u+(j-y)*v)*scale),dx=i-x-t*u,dy=j-y-t*v,d2=dx*dx+dy*dy;
        if(d2>=r*r)return;
        if(!dists[k])marked.push(k);
        dists[k]=Math.max(dists[k],r-Math.sqrt(d2));
      });
    }
    for(const k of marked)fn(k,r-dists[k],(k%W+.5)/S+x0-.5,((k/W|0)+.5)/S+y0-.5);
  }
  const reveal=(k,a)=>alpha[k]=Math.max(alpha[k],sat(a));
  function joint(points,width=1.08,depth=1){
    along(points,7.3,(k,d,x,y)=>{
      reveal(k,(7.3-d)/3);
      const grit=grain(x/2.6,(y+bias)/3), gap=sat((width*.5+.23-d)/.42);
      const lip=sat(1-Math.abs(d-width*.5-.52)/.53);
      const dirt=sat(1-d/5)**2;
      gray[k]+=depth*(-gap*53 + lip*(13+grit*9) - dirt*(17+grit*3));
      height[k]+=depth*(-.57*sat(1-d/1.39)+lip*.093);
      ao[k]-=depth*(gap*31+9*dirt);
      rough[k]+=depth*(gap*31-lip*22);
      metal[k]+=lip*(27+12*grit);
    });
  }
  poly(door,(k,x,y)=>{
    alpha[k]=1;
    gray[k]+=-4.8+2.2*grain(x/143+bias,y/77);
    rough[k]+=5;
    if(y>375-x*.401){gray[k]+=2.1;rough[k]+=3;}
    if(y<153&&x>210){gray[k]+=2.8;rough[k]-=2;}
  });
  poly(plate,(k,x,y)=>{
    alpha[k]=1;
    gray[k]+=2.9+1.8*grain(x/11+bias,y/64);
    rough[k]-=5;
    const lap=(x<257&&y<71)?19-Math.hypot(257-x,71-y):Math.min(x-238,y-52);
    if(lap<13.5&&y<260){
      const f=sat((13.2-lap)/1.25)*sat((261-y)/31);
      gray[k]+=f*(28+42*sat((95-y)/39)+1.75*grain(x*1.3,y*1.1));
      red[k]+=5*f;blue[k]-=3*f;rough[k]-=16*f;
    }
  });
  poly(flap,(k,x,y)=>{gray[k]-=3.3;rough[k]+=7;});
  along(shoulder,5,(k,d,x,y)=>{
    reveal(k,(5-d)/2.4);
    gray[k]-=sat((1.6-d)/1.3)*26;
    height[k]-=.19*sat(1-d/2);
  });
  // Keep the diagonal cream paint stripe continuous into the adjoining panel.
  box(26,206,240,339,(k,x,y)=>{
    if(!alpha[k]&&x>49)return;
    const d=Math.abs(y-(lower?331.1:333.7)+.493*x);
    const f=sat((2.35-d)/.95)*sat((237.2-x)/1.1);
    gray[k]+=f*(53+grain(x/2.3,y/1.8)*11);red[k]+=f*13;blue[k]-=f*21;rough[k]+=f*9;
  });
  joint(door,1.24);joint(aft,1.08,.92);
  joint([[42,359.1],[236,280.2]],.91,.89);
  joint(flap,.89,.82);
  function bolt(cx,cy,r,big=false){
    const t=seed(cx|0,(cy|0)+bias);
    box(cx-r-5,cy-r-5,cx+r+6,cy+r+6,(k,x,y)=>{
      const a=(x-cx)/r,b=(y-cy)/r,d=Math.sqrt(a*a+b*b),theta=Math.atan2(b,a);
      if(d>1.9)return;
      const bevel=(-.4*a-.65*b)*(lower?-.84:1);
      const wear=grain(x*1.83,y*1.12+bias), patina=grain(x*.43,y*.35);
      const shadow=sat((1.88-d)/.89);
      const recess=sat(1-Math.abs(d-1.02)*3.3);
      gray[k]-=shadow*(6+4*patina);
      height[k]-=recess*(big?.24:.08);
      ao[k]-=recess*17;
      if(!big){
        gray[k]+=d<.59?10+t*8+bevel*17:d<1.03?-26+bevel*16:0;
        rough[k]-=d<.65?12:0;
        return;
      }
      if(d>1.2)return;
      // Painted recess, anodised washer, chamfered crown and a small
      // socket. Metallic response drops over residual grey primer.
      const brushed=5*wear+3*t+5*patina;
      const spec=Math.cos(2*theta+.6)*9;
      if(d>1.03){
        gray[k]+=7+bevel*12;metal[k]=38;rough[k]=139;
      }else if(d>.91){
        gray[k]=61+bevel*17+brushed;metal[k]=42;rough[k]=175;
      }else if(d>.72){
        gray[k]=123+bevel*21+brushed+spec;metal[k]=113;rough[k]=128+8*wear;
        height[k]+=.17;
      }else if(d>.62){
        gray[k]=73+bevel*16+brushed;metal[k]=75;rough[k]=169;
        height[k]-=.11;
      }else{
        const f=Math.cos((theta+Math.PI*4+t)%(Math.PI/3)-Math.PI/6)*d;
        const lip=sat((d-.4)*5);
        gray[k]=f<.198?48+brushed:112+bevel*(24+lip*33)+brushed+spec*lip;
        metal[k]=f<.198?63:132;
        rough[k]=f<.198?161:115+9*wear;
        height[k]+=f<.198?-.11:.39-lip*.16;
      }
      if(d<1.03){red[k]=-3.7;blue[k]=3.2;}
    });
  }
  for(const [x,y] of caps){
    const run=11+seed(x*2,y*3+bias)*5;
    box(x-5,y+4,x+5,y+run+6,(k,i,j)=>{
      const t=(j-y-4)/run,dist=Math.abs(x-i-t*.46);
      const f=sat(1-dist/3.6)*(1-sat(t));
      gray[k]-=f*(6+3*grain(i*1.9,j*.31));rough[k]+=f*10;
    });
    bolt(x,y,5.75,true);
  }
  function studs(x,y,u,v,n,r=1.07){
    for(let i=0;i<n;i++){
      const f=(i+.5)/n;
      bolt(x+(u-x)*f,y+(v-y)*f,r);
    }
  }
  studs(50,161,49.5,487,20);studs(229,162,227,370,13);
  studs(227,370,218,487,7);studs(50,487,218,487,11);
  studs(61,144.4,217,144.4,10);
  for(const [x,y] of [[53,151],[222,151],[227,155],[50,158],[52,483],[218,483]])bolt(x,y,1.12);
  studs(82,350,108,413,5,.86);studs(117,422,187,394,5,.86);
  studs(188,385,162,321,5,.86);
  // Actual hinge tabs on the aft perimeter, at their different original angles.
  function hinge(cx,cy,w,h,angle){
    const c=Math.cos(angle),s=Math.sin(angle),pt=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c];
    const outline=[pt(-2,-h/2),pt(w-1,-h/2),pt(w,-h/2+1),pt(w,h/2-1),pt(w-1,h/2),pt(-2,h/2),pt(-2,-h/2)];
    // Local restoration clears the baked white dots beside the old hinges.
    box(cx-15,cy-h-4,cx+w+9,cy+h+6,(k,x,y)=>{
      const u=c*(x-cx)+s*(y-cy),v=c*(y-cy)-s*(x-cx);
      if(u>0)reveal(k,Math.min((h*.5+8-Math.abs(v))/4,(w+7-u)/4));
      if(u<-10||u>w||Math.abs(v)>h/2+.5)return;
      alpha[k]=1;
      const f=grain(x,y*1.5);
      if(u<3.1&&u>-6.6){
        const t=(u+1.75)/4.85;
        gray[k]=109+43*Math.cos(t*2.66+.77)+5*f;
        if(Math.abs(v+h*.25)<.57||Math.abs(v-h*.25)<.57)gray[k]-=39;
        metal[k]=126;rough[k]=111+13*f;red[k]=-4;blue[k]=3;
        height[k]=.7*(1-t*t);
      }else if(u>=3){
        gray[k]=111+f*3+6*sat((1.9-Math.abs(v))/1.9);
        rough[k]=135+5*f;metal[k]=30;height[k]=.22;
      }
    });
    joint(outline.slice(0,6),.87,.91);
    for(const u of [8,w-5])for(const v of [-.226*h,.226*h])bolt(...pt(u,v),1.31);
  }
  hinge(334,282.7,31.5,15,.049);
  hinge(310.4,400.7,49.8,18,.116);
  // Both animated leaves (410 and 417) share a 20.64 texel aperture.
  // The UV fit uses texel boundaries, whereas box samples at texel centres.
  const cx=139.17,cy=238.69,scale=20.64/15.2;
  box(cx-33,cy-33,cx+34,cy+34,(k,x,y)=>{
    const a=(x-cx)/scale,b=(y-cy)/scale,r=Math.sqrt(a*a+b*b);
    if(r>23)return;
    const t=Math.atan2(b,a),f=grain(x*1.6,y*1.7);
    const lighting=Math.cos(t+(lower?1.85:1.1));
    if(r>=19.8){gray[k]-=sat((23-r)/3.2)*7;return;}
    height[k]-=.42*sat((18-r)/2);
    if(r>18.8){
      gray[k]=66+lighting*7+f*3;rough[k]=168;metal[k]=20;ao[k]=230;
    }else if(r>16.6){
      gray[k]=115+lighting*24+f*5;metal[k]=66;rough[k]=123;height[k]+=.28;
      red[k]=-6;blue[k]=4;
    }else if(r>15.2){
      gray[k]=33+lighting*6+f*1.5;metal[k]=7;rough[k]=174;ao[k]=215;
    }else{
      const v=b;
      const sky=sat(.54-v/10+.07*grain(x*.32,y*.31));
      const band=sat(1-Math.abs(v+(lower?-.21:.21)*a+9)*.43);
      const glint=28*sat((r-13.65)*1.2)*sat(lighting);
      gray[k]=29+32*sky+10*band+glint+f*.5;
      red[k]=-6-5*sky;blue[k]=4+7*sky;
      metal[k]=118;rough[k]=57+2*f;
      height[k]+=.08*(1-r*r/(15.2*15.2));
    }
  });
  for(let i=0;i<12;i++)bolt(cx+17.75*scale*Math.cos(i*Math.PI/6),cy+17.75*scale*Math.sin(i*Math.PI/6),.78);

  // Composite in the existing channel format. Raster detail is integrated at
  // 3x3 per paint pixel and 6x6 per material texel. Sign flips with V on side 2.
  for(let j=0;j<H/S;j+=2)for(let i=0;i<W/S;i+=2){
    const x=i+x0,y=j+y0;
    let cov=0,a=0,r=0,m=0,nx=0,ny=0;
    for(let v=0;v<2;v++)for(let u=0;u<2;u++){
      let g=0,b=0,h=0,w=0;
      for(let f=0;f<S;f++)for(let t=0;t<S;t++){
        const k=((j+v)*S+f)*W+(i+u)*S+t,z=alpha[k];
        if(z===0)continue;
        w+=z;g+=z*gray[k];b+=z*blue[k];h+=z*red[k];
        a+=z*ao[k];r+=z*rough[k];m+=z*metal[k];cov+=z;
        nx+=z*(height[k+S]-height[k-S]);
        ny+=z*(height[k+W*S]-height[k-W*S]);
      }
      if(!w)continue;
      const p=4*(X(x+u)+8192*Y(y+v)),s=1/(S*S),remain=1-w*s;
      color[p]=byte(color[p]*remain+(g+h)*s);
      color[p+1]=byte(color[p+1]*remain+g*s);
      color[p+2]=byte(color[p+2]*remain+(g+b)*s);
    }
    if(!cov)continue;
    const p=(X(x)>>1)+4096*(Y(y)>>1),s=1/(4*S*S),remain=1-cov*s;
    mat[p*4]=byte(mat[p*4]*remain+a*s);
    mat[p*4+1]=byte(mat[p*4+1]*remain+r*s);
    mat[p*4+2]=byte(mat[p*4+2]*remain+m*s);
    norm[p*2]=sint(norm[p*2]*remain+nx*62*s);
    norm[p*2+1]=sint(norm[p*2+1]*remain+ny*(lower?-62:62)*s);
  }
}
module.exports=maps=>{
  const {color,norm,mat}=maps;
  if(color.length!==8192*8192*4||norm.length!==4096*4096*2||mat.length!==4096*4096*4)throw Error('Expected headerless RGBA8, RG8 SNORM, RGBA8 at 8192,4096,4096.');
  paint(maps,false);
  paint(maps,true);
};
