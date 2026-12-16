'use strict';
// Join weathering across the two material-2 UV islands on Delta's C-17.
// Work from shared positions in the actual mesh rather than tracing a line in
// one texture. V is not a constant on either island. All calculations use 4K
// texel coordinates. A matched edge can have different U values on its two sides.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const N=4096, sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
const lerp=(a,b,f)=>a+(b-a)*f,clamp=(x,r)=>Math.max(-r,Math.min(r,x));
function half(word){
  const e=word>>10&31;
  return (word&32768?-1:1)*((word&1023)+(e?1024:0))*2**((e||1)-25);
}
function pairedEdges(model){
  const g=JSON.parse(fs.readFileSync(path.join(model,'C17.gltf'),'utf8').replace(/^\uFEFF/,''));
  const node=g.nodes.find(n=>g.meshes[n.mesh]?.name==='C-17_Fuselage');
  const pr=g.meshes[node.mesh].primitives.find(p=>p.material===2);
  const b=fs.readFileSync(path.resolve(model,decodeURIComponent(g.buffers[0].uri)));
  function reader(aIndex,bytes){
    const a=g.accessors[aIndex],v=g.bufferViews[a.bufferView],off=(v.byteOffset||0)+(a.byteOffset||0);
    return i=>off+i*(v.byteStride||bytes);
  }
  const p=reader(pr.attributes.POSITION,12),uv=reader(pr.attributes.TEXCOORD_0,4);
  const no=reader(pr.attributes.NORMAL,4),ix=reader(pr.indices,2);
  assert.equal(g.accessors[pr.indices].componentType,5123);
  assert.equal(g.accessors[pr.attributes.TEXCOORD_0].componentType,5122);
  const points=Array.from({length:g.accessors[pr.attributes.POSITION].count},(_,i)=>{
    const pos=[0,4,8].map(j=>b.readFloatLE(p(i)+j));
    const key=pos.map(v=>Math.round(v*100)).join();
    return {key,x:pos[0],y:pos[1],u:half(b.readUInt16LE(uv(i)))*N,v:half(b.readUInt16LE(uv(i)+2))*N,
      normal:[0,1,2].map(j=>b.readInt8(no(i)+j))};
  });
  const matching=(a,b)=>a.key===b.key&&Math.abs(a.u-b.u)<18&&
    a.normal.every((v,j)=>Math.abs(v-b.normal[j])<2);
  const byEdge=new Map(),pairs=[];
  const prim=pr.extras.ASOBO_primitive;
  for(let j=0;j<prim.PrimitiveCount*3;j+=3){
    const tri=[0,1,2].map(i=>points[(prim.BaseVertexIndex||0)+b.readUInt16LE(ix(j+(prim.StartIndex||0)+i))]);
    for(let i=0;i<3;i++){
      let a=tri[i],c=tri[(i+1)%3],third=tri[(i+2)%3];
      if(a.x>c.x)[a,c]=[c,a];
      if(c.u<=a.u||a.u<322||c.u>3895)continue;
      const sign=Math.sign((c.u-a.u)*(third.v-a.v)-(c.v-a.v)*(third.u-a.u));
      const edge={a,c,sign},key=a.key+';'+c.key;
      const list=byEdge.get(key)||[];
      for(const other of list){
        const [s,h]=edge.a.v<other.a.v?[edge,other]:[other,edge];
        if(h.a.v-s.a.v<1||s.sign!==-h.sign||s.a.y*s.sign<=27)continue;
        if(!matching(s.a,h.a)||!matching(s.c,h.c))continue;
        // Reject intersecting fairings, wings and the narrow tail cap.
        if(s.a.u<340||s.c.u>3878||(s.c.u>2018&&s.a.u<2870))continue;
        if(!(s.sign>0?s.a.v<172&&h.a.v>2250:s.a.v>1819&&h.a.v>1885))continue;
        pairs.push({s,h});
      }
      list.push(edge);byEdge.set(key,list);
    }
  }
  assert.equal(pairs.length,70,'Unexpected fuselage UV layout');
  return pairs;
}

// The roof and side used matching painted U positions, but the mesh starts
// the roof 1.78 and 0.76 texels farther forward at two vertical skin joints.
// Move the roof joints to their correct material positions. The translation
// is exact through the groove and falls to zero in the surrounding plain paint.
// Keep the profile, occlusion and response to light registered with the paint.
function registerJoints({color,norm,mat,painted},pairs){
  let marked=0;
  function row(u,y,srcY,du,inner,outer){
    for(const [map,scale,channels,copy] of [[color,2,4,3],[norm,1,2,2],[mat,1,4,3]]){
      const x0=Math.floor((u-outer)*scale),x1=Math.ceil((u+outer)*scale);
      for(let r=0;r<scale;r++){
        const src=((srcY*scale+r)*N*scale+x0)*channels;
        const dst=((y*scale+r)*N*scale+x0)*channels;
        // Snapshot the row for cubic interpolation through a subpixel offset.
        const strip=Int16Array.from(map.subarray(src-4*scale*channels,src+(x1-x0+4*scale)*channels));
        for(let x=x0;x<x1;x++){
          const w=smooth((outer-Math.abs((x+.5)/scale-u))/(outer-inner));
          if(!w)continue;
          const i=dst+(x-x0)*channels;
          const s=(x-x0+4*scale)-du*scale*(srcY===y?w:1),left=Math.floor(s);
          const a=left*channels,t=s-left;
          for(let c=0;c<copy;c++){
            const l=strip[a+c],right=strip[a+c+channels];
            const v=lerp(l,right,t)+.5*t*(1-t)*((1-t)*(2*l-right-strip[a+c-channels])+t*(2*right-l-strip[a+c+2*channels]));
            const value=Math.round(srcY===y?v:lerp(map[i+c],v,w));
            map[i+c]=map===norm?clamp(value,127):Math.max(0,Math.min(255,value));
          }
          const k=y*N+Math.floor(x/scale);
          if(!painted[k])marked++;
          painted[k]=1;
        }
      }
    }
  }
  function join(u,sign){
    const {s,h}=pairs.find(({s})=>s.sign===sign&&s.a.u<=u&&u<s.c.u);
    const t=(u-s.a.u)/(s.c.u-s.a.u);
    return {x:lerp(h.a.u,h.c.u,t),y:lerp(h.a.v,h.c.v,t)};
  }
  for(const u of [3310,3795]){
    const lo=join(u,-1),hi=join(u,1),shift=lo.x-u;
    assert.equal(shift,hi.x-u);
    for(let y=Math.floor(lo.y);y<Math.floor(hi.y);y++){
      // Correct the ends and ease out before either joint reaches
      // the central longitudinal strips or the white dorsal markings.
      const depth=Math.min(y+.5-lo.y,hi.y-y-.5);
      const move=shift*smooth((68-depth)/50);
      if(move)row(u+move,y,y,move,4,u===3310?10:8);
    }
    // Carry the groove through the gutters sampled by bilinear filtering.
    for(let i=0;i<4;i++){
      row(u+shift,Math.floor(lo.y)-1-i,Math.floor(lo.y)+1,0,2,4);
      row(u+shift,Math.floor(hi.y)+i,Math.floor(hi.y)-2,0,2,4);
    }
  }
  // A missing run on the curved roof border at the front of the wing.
  // Extend the actual adjacent groove, respecting the rivets next to it.
  for(let y=2416;y<=2426;y++)row(2910,y,2413+(y-2416)%3,0,1.5,3);
  for(let y=1925;y<=1928;y++)row(2910,y,1930+y%2,0,1.5,3);
  // The curved lap at the fairing is less than one texel out at its ends.
  // Keep its angle and protect the short perpendicular line 4 texels in.
  for(const sign of [-1,1]){
    const end=join(3128,sign).y;
    for(let d=0;d<6;d++){
      const y=end-(sign>0?d+1:-d);
      row(3128.1+d*.28,y,y,-.75*smooth((6-d)/5),1.55,2.7);
    }
    for(let d=0;d<2;d++)row(3127.6,end+(sign>0?d:-1-d),end-(sign>0?1:0),-.32*(d+1),1.4,2.6);
  }
  // Continue missing ends into the two-texel border at the joint. Extend
  // each line by borrowing the cross-section from its nearest intact row.
  row(2910,131,132,0,1,2.5);
  row(3127.8,155,156,.3,1,2);
  row(3127.7,1855,1854,.42,1,2);
  for(let j=0;j<2;j++){
    row(3871+j,2266+j,2265,.82*(j+1),1.3,2.3);
    row(3872+j,2086-j,2087,.76*(j+1),1.3,2.3);
    row(3874.9-j,141-j,142,-.92*(j+1),1.25,2.5);
    row(3875.4-j,1870+j,1869,-.84*(j+1),1.25,2.5);
  }
  return marked;
}
module.exports=({color,norm,mat,painted,model})=>{
  assert(color.length===4*(2*N)**2&&norm.length===2*N*N&&mat.length===4*N*N&&painted.length===N*N);
  const pairs=pairedEdges(model);
  // A clean painted sample can inform the continuation. Details such as
  // non-skid strips, markings, screws, laps and their normal relief cannot.
  function finish(k,i){
    const y=color[i+1],chroma=color[i+2]-color[i];
    return smooth((21-Math.abs(108-y))/8)*smooth((16-Math.abs(chroma-16))/6)*
      smooth((mat[4*k]-246)/7)*smooth((19-mat[4*k+2])/12)*
      smooth((11-Math.max(Math.abs(norm[2*k]),Math.abs(norm[2*k+1])))/8);
  }
  function sample(x,y){
    const k=Math.floor(y)*N+Math.floor(x),i=4*(Math.floor(2*y)*2*N+Math.floor(2*x));
    return [color[i],color[i+1],color[i+2],mat[4*k+1],finish(k,i)];
  }
  let touched=registerJoints({color,norm,mat,painted},pairs);
  for(const dir of [1,-1]){
    const columns=[];
    for(const {s,h} of pairs){
      if(h.sign!==dir)continue;
      for(let x=Math.ceil(h.a.u-.5);x<h.c.u-.5;x++){
        const f=(x+.5-h.a.u)/(h.c.u-h.a.u);
        const sx=lerp(s.a.u,s.c.u,f),sy=lerp(s.a.v,s.c.v,f),hy=lerp(h.a.v,h.c.v,f);
        const z=[0,0,0,0,0];
        for(const [depth,weight]of [[.5,4],[1.5,3],[3.5,2],[6.5,1],[10.5,.55]]){
          const a=sample(sx,sy-dir*depth),b=sample(x+.5,hy+dir*depth);
          const w=weight*a[4]*b[4];
          for(let k=0;k<4;k++)z[k]+=w*clamp(a[k]-b[k],k===3?28:14);
          z[4]+=w;
        }
        columns[x]={sx,sy,hy,z};
      }
    }
    for(let x=0;x<columns.length;x++){
      const col=columns[x];if(!col)continue;
      const {sx,sy,hy}=col;
      const broad=[0,0,0,0],fine=[0,0,0,0];let total=0,local=0;
      // Split the correction into a slowly changing tone and a short-range
      // residual. This carries paint across the join without blurring detail.
      for(let j=-15;j<=15;j++){
        const t=columns[x+j];if(!t)continue;
        const w=(1-Math.abs(j)/16)**2,q=Math.max(0,1-Math.abs(j)/4);
        for(let k=0;k<4;k++){broad[k]+=w*t.z[k];fine[k]+=q*t.z[k];}
        total+=w*t.z[4];local+=q*t.z[4];
      }
      for(let k=0;k<4;k++){
        broad[k]/=total+1.6;
        fine[k]=(fine[k]+broad[k]*.55)/(local+.55);
      }
      const end=Math.min(1,Array.from({length:13},(_,i)=>+!!columns[x+i-6]).reduce((a,b)=>a+b,0)/13);
      const width=dir<0?54:49;
      const correction=(k,d,v,a)=>{
        const coarse=broad[k]*smooth((width-d)/width);
        const mid=(fine[k]-broad[k])*smooth((16-d)/14);
        const f=smooth((4.8-d)/3.9)*a[4];
        return end*lerp(coarse+mid,clamp(a[k]-v,k===3?28:15),f);
      };
      for(let y=Math.floor(hy)-width-1;y<=Math.ceil(hy)+width;y++){
        const d=dir*(y+.5-hy);
        if(d < -4||d > width)continue;
        const k=y*N+x,j=4*k;
        const source=sample(sx,sy-dir*Math.max(.5,Math.min(5,d)));
        const edge=smooth((d+4.5)/2.6); // edge bleed for bilinear/mip filtering
        let valid=0,changed=false;
        for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
          const i=4*((y*2+dy)*8192+x*2+dx);
          const w=finish(k,i)*edge;if(!w)continue;
          valid+=w*.25;
          const depth=d+dir*(dy-.5)*.5;
          const ref=d<5?sample(sx+(dx-.5)*.5,sy-dir*Math.max(.36,depth)):source;
          for(let c=0;c<3;c++){
            const delta=Math.round(correction(c,depth,color[i+c],ref)*w);
            if(delta){color[i+c]+=delta;changed=true;}
          }
        }
        // During tone correction only roughness is touched in the ORM map.
        const dr=Math.round(correction(3,d,mat[j+1],source)*valid);
        if(dr){mat[j+1]=Math.max(0,Math.min(255,mat[j+1]+dr));changed=true;}
        if(changed&&!painted[k]){painted[k]=1;touched++;}
      }
    }
  }
  return {pairs:pairs.length,touched};
};
module.exports.pairedEdges=pairedEdges;
