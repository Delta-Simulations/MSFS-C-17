from pathlib import Path
import struct
import numpy as np
def chunks(b):
 i=0
 while i<len(b):
  k,l=struct.unpack_from("<HI",b,i)
  h=6
  if not l:l=struct.unpack_from("<Q",b,i+6)[0];h=14
  l=l&((1<<((h-2 if h==6 else 8)*8-1))-1)
  assert h<=l<=len(b)-i,(k,l,i,len(b),b[i:i+40].hex())
  yield k,b[i+h:i+l]
  i+=l
names=[dict(chunks(t))[0x2042].decode('utf-16le') for k,t in chunks(Path("ClassDirectory3").read_bytes())]
scene=list(chunks(next(chunks(Path("Scene").read_bytes()))[1]))
def cls(i):
 k=scene[i][0];return names[k] if k<len(names) else str(k)
def desc(b):
 for k,t in chunks(b):print(hex(k),len(t),t[:56].hex(' '))
def obj(i): return dict(chunks(scene[i][1]))
def props(j):
 d=obj(j)
 if 0x2035 in d:return dict(np.frombuffer(d[0x2035],'<i4')[1:].reshape(-1,2))
 if 0x2034 in d:return dict(enumerate(np.frombuffer(d[0x2034],'<i4')))
 return {}
def floats(t):return np.frombuffer(t,'<f4')
def take(i,a,n):
 s=np.frombuffer(i,a)
 assert len(s)==struct.unpack_from('<I',i)[0]*n+1
 return s[1:].reshape(-1,n)
def mdata(i):
 a=dict(chunks(obj(i)[0x8fe]))
 return take(a[0x914],'<f4',3),take(a[0x912],'<u4',5),take(a[0x2394],'<f4',3),take(a[0x2396],'<u4',3)
def material(j):
 name=dict(chunks(obj(j)[0x4000]))[0x4001].decode('utf-16le')
 def value(b,index):
  vals=dict((int.from_bytes(t[:2],'little'),t[15:]) for k,t in chunks(scene[b][1]) if k==0x100e)
  return floats(vals[index])
 return name,value(props(props(j)[2])[0],1),value(props(j)[4],1)[0]

def convert():
 import json
 mats=[];meshindex=[];verts=[];uv=[];faces=[];smgroups=[];matids=[];edges=[];start=0
 for i in range(727,828,10):
  node=obj(i)
  name=node[0x962].decode('utf-16le')
  assert name==f'sub{(i-717)//10:02d}'
  assert np.allclose(floats(node[0x96a]),0) and np.allclose(floats(node[0x96b]),[0,0,0,1])
  assert np.allclose(floats(node[0x96c]),[1,1,1,0,0,0,1])
  tr=props(props(i)[0])
  for c,d in enumerate(([0,0,0],[0,0,0,1],[1,1,1,0,0,0,1])):
   assert np.allclose(floats(obj(tr[c])[0x2503+c]),d)
  j=props(i)[1]
  assert cls(j)=='Editable Mesh'
  v,f,tex,tidx=mdata(j)
  assert np.isfinite(v).all() and np.isfinite(tex).all() and np.array_equal(tidx,f[:,:3])
  assert f[:,:3].max()<len(v) and len(tex)==len(v)
  m=props(i)[3]
  refs=list(props(m).values())[1:] if cls(m)=='Multi/Sub-Object' else [m]
  assert all(cls(k)=='Standard' for k in refs)
  for k in refs:
   if k not in mats:mats.append(k)
  indices=np.array([mats.index(k) for k in refs],dtype=np.uint8)
  matids.append(indices[f[:,4]>>16])
  meshindex.append(np.full(len(f),len(meshindex),dtype=np.uint8))
  verts.append(v)
  smgroups.append(f[:,3])
  edges.append(f[:,4]&0xffff)
  uv.append(tex[:,:2])
  faces.append(f[:,:3].astype(np.int32)+start)
  start+=len(v)
 verts,faces,smgroups,edges,uv,matids,meshindex=(np.concatenate(k) for k in (verts,faces,smgroups,edges,uv,matids,meshindex))
 assert len(verts)==691734 and len(faces)==399055 and len(mats)==25
 names=[];rgba=[]
 for ix,j in enumerate(mats):
  name,rgb,alpha=material(j)
  assert name.replace('_','').isalnum()
  names.append(name);rgba.append([*rgb,alpha])
  v=verts[faces[matids==ix]]
  print(f'{ix:2} {name:16s} {len(v):7}',v.min((0,1)).round(3),v.max((0,1)).round(3))
 np.savez_compressed("armoured.npz",verts=verts,faces=faces,uv=uv,material=matids,names=np.asarray(names),rgba=np.array(rgba),mesh=meshindex,smoothing=smgroups,edge_flags=edges)
 md=dict(vertices=len(verts),faces=len(faces),meshes=11,materials={n:list(map(float,c)) for n,c in zip(names,rgba)},units="Max raw scene space, X lateral / Y rearward / Z up",missing_external_pngs=['clorange.png','corange.png','feuxred.png','fffrouge.png','mano.png','nbf.png'])
 Path("armoured.json").write_text(json.dumps(md,indent=2))
 with open('armoured.mtl','w') as f:
  for n,c in zip(names,rgba):
   f.write('newmtl %s\nKd %.6f %.6f %.6f\nd %.6f\n\n'%(n,*c))
 with open('armoured.obj','w') as out:
  out.write('# Raw Max coordinates / Z up / Y rearward\nmtllib armoured.mtl\n')
  np.savetxt(out,verts,fmt='v %.9g %.9g %.9g')
  np.savetxt(out,uv,fmt='vt %.9g %.9g')
  for j in range(11):
   out.write(f'o sub{j+1:02d}\n')
   for k,n in enumerate(names):
    a=(meshindex==j)&(matids==k)
    if not a.any():continue
    out.write('usemtl '+n+'\n')
    prev=-1
    for (v1,v2,v3),smooth in zip(faces[a]+1,smgroups[a]):
     if int(smooth)!=prev:
      prev=int(smooth)
      out.write('s '+(str(prev) if prev else 'off')+'\n')
     out.write('f %d/%d %d/%d %d/%d\n'%(v1,v1,v2,v2,v3,v3))
if __name__=='__main__':convert()
