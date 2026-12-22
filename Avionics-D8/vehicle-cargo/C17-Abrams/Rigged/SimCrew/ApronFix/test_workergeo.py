import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from workergeo import *
import pack
import cab
from test_cab import stream
from package_model import VTX
n=pack.Native(pack.NAMES[1],1)
for i in range(2):cab.build(n,i)
results=[build(n,i) for i in range(4)]
assert results[0] is results[3] and results[1] is results[2]
n.repack()
for i in range(4):
 c=Person(i)
 mids=results[i]
 keys=np.r_[400:776,1953:2354]
 _,skin=fk(c,keys,True)
 world=skin@np.linalg.inv(c.bind.astype(float))
 world[:,:,:3,:3]*=100
 from gait_qa import deck
 orig=[c.n[j]['name'].removeprefix('mixamorig:') for j in c.skeleton]
 lows=[]
 for name,parts in geometry((0,1,1,0)[i]).items():
  p=[]
  for pr in n.g['meshes'][mids[name]]['primitives']:
   data=pr['extras']['ASOBO_primitive']
   a=data.get('BaseVertexIndex',0);b=data.get('StartIndex',0)
   verts=stream(n,pr['attributes']['POSITION'],VTX)[a:a+data['VertexCount']]
   faces=stream(n,pr['indices'],'<u2')[b:b+3*data['PrimitiveCount']]
   assert len(verts) and len(faces) and faces.max()<len(verts)
   assert np.max(abs(np.linalg.norm(verts['n'][:,:3].astype(float)/127,axis=1)-1))<.008
   assert np.isfinite(verts['uv']).all()
   assert 'RR17_CAB' in n.g['materials'][pr['material']]['name']
   p.append(verts['p'])
  if 'Foot' not in name:continue
  pts=np.vstack(p)
  mat=world[:,orig.index(name)]
  Y=pts@mat[:,1,:3].T+mat[:,1,3]
  Z=pts@mat[:,2,:3].T+mat[:,2,3]
  lows.append((Y-deck(Z)).min(0))
 assert np.max(abs(np.minimum(*lows)))<.006
 print(i,len(mids),np.round(np.percentile(np.minimum(*lows),[0,10,50,90,100])*1000,2))
