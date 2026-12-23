"""Generate mesh caches without opening a Blender window."""
import sys, bpy, math
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
from armored_model import store,validate,TRACK_X,RADIUS,AXLE_Z
data=dict(np.load(root/'raw.npz'))
names=data['keys']

def build(keep,goal,wheel):
 f=data['f'][keep]
 m=data['mat'][keep].astype('i')
 good=(f!=np.roll(f,1,axis=1)).all(1)
 f,m=f[good],m[good]
 ids,f=np.unique(f,return_inverse=True)
 f=f.reshape(-1,3).astype('i')
 p=data['p'][ids]
 if wheel:p-=[TRACK_X,RADIUS,AXLE_Z]
 lower,upper=p.min(0),p.max(0)
 mesh=bpy.data.meshes.new('convert')
 mesh.vertices.add(len(p));mesh.vertices.foreach_set('co',p.ravel())
 mesh.loops.add(f.size);mesh.loops.foreach_set('vertex_index',f.ravel())
 mesh.polygons.add(len(f));mesh.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype='i'))
 for i in range(len(names)):mesh.materials.append(bpy.data.materials.new('id'+str(i)))
 mesh.polygons.foreach_set('material_index',m)
 mesh.update();mesh.polygons.foreach_set('use_smooth',np.ones(len(f),dtype='?'))
 obj=bpy.data.objects.new('convert',mesh)
 bpy.context.scene.collection.objects.link(obj);bpy.context.view_layer.objects.active=obj
 if goal<len(f):
  mod=obj.modifiers.new('collapse','DECIMATE')
  mod.ratio=goal/len(f);mod.use_collapse_triangulate=True
  bpy.ops.object.modifier_apply(modifier=mod.name)
 mesh=obj.data
 mesh.set_sharp_from_angle(angle=math.radians(62 if lod else 47))
 p=np.empty((len(mesh.vertices),3),'f');mesh.vertices.foreach_get('co',p.ravel())
 corners=np.empty(len(mesh.loops),'i');mesh.loops.foreach_get('vertex_index',corners)
 n=np.empty((len(corners),3),'f');mesh.corner_normals.foreach_get('vector',n.ravel())
 assert len(corners)==3*len(mesh.polygons)
 m=np.empty(len(mesh.polygons),'i');mesh.polygons.foreach_get('material_index',m)
 bpy.data.objects.remove(obj,do_unlink=True)
 p=np.clip(p,lower,upper)
 if wheel:p[:,1:] *= RADIUS/np.max(np.abs(p[:,1:]))
 q=p[corners].reshape(-1,3,3)
 normal=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
 area=np.linalg.norm(normal,axis=1)
 good=area>1.e-10
 normal/=np.maximum(area,1e-16)[:,None]
 n=n.reshape(-1,3,3)
 n=np.where(((normal[:,None]*n).sum(2)<.05)[:,:,None],normal[:,None],n)
 parts=[]
 for color in dict.fromkeys(names[m]):
  take=good&(names[m]==color)
  if not take.any():continue
  unique,f=np.unique(np.concatenate([q[take],n[take].round(5)],axis=2).reshape(-1,6),axis=0,return_inverse=True)
  pos=unique[:,:3].copy()
  norms=unique[:,3:].copy()
  norms/=np.linalg.norm(norms,axis=1)[:,None]
  uv=np.zeros((len(pos),2),dtype='f')
  parts.append((str(color),pos,norms,uv,f.reshape(-1,3).astype('i')))
 return parts

def group(sets):
 out={}
 for name,p,n,uv,f in sets:
  if name not in out:
   out[name]=(p,n,uv,f)
  else:
   old=out[name]
   out[name]=tuple(np.vstack([a,b]) for a,b in zip(old,(p,n,uv,f+len(old[0]))))
 return [(k,*v) for k,v in out.items()]

for lod in (0,1):
 mat=data['mat'];extent=data['extent']
 body=~data['axle']
 # Keep the transparent glazing, crew and steering wheel separate from exterior simplification.
 trim=np.isin(mat,[1,2,5,8,9,12,13,14,15,16,17,18,19,20,21,22,23])
 main=body&~trim&(mat!=11)&(extent>(.51 if lod else .078))
 print('simplifying',lod,np.sum(main),flush=True)
 if not lod:
  shell=build(main,36000,False)
 else:
  component=data['component']
  shell=[]
  # Each assembly gets its own budget so disconnected bolts and grille details
  # cannot consume faces needed for the silhouette of the hood and cabin.
  clusters=[
   (np.isin(component,[337,595]),2200),
   (component==25,1550),
   (component==42,940),
   (np.isin(component,[354]),720),
   (np.isin(component,[12,1712,13,45,1814]),1050),
   (np.isin(component,[2231,2502,2483,0,4,6]),400),
   (np.isin(mat,[7,10]),540),
   (np.isin(mat,[24,22]),320),
   (np.isin(component,[240,306,560,566,582,1873,1878,1889,1942,2009,1530,1415,1416,1625,1626,2257,2279]),540),
   (np.isin(component,[871,887,755,1017]),510),
   (np.isin(component,[307,1928]),805),
   (np.isin(component,[2242,236,341,2063]),210),
  ]
  rest=body&~trim&(mat!=11)
  for test,goal in clusters:
   use=rest&test
   if use.any():shell.extend(build(use,goal,False))
   rest &= ~test
  shell.extend(build(rest&(extent>1.48),2600,False))
 extras=build(body&trim,1140 if lod else 9000,False)
 # Glass shader is double-sided. Retain only outer faces to avoid stacking
 # two alpha surfaces and hiding the driver through the thick armour.
 glass=(mat==11)
 t=data['p'][data['f'][glass]]
 glass[glass]=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[:,1]>0
 assert glass.sum()==16
 panes=build(glass,16,False)
 rim=build(data['use'],1800 if lod else 8300,True)
 groups=group(shell+extras+panes),rim
 for parts in groups:
  print(lod,len(parts),sum(len(t[1]) for t in parts),sum(len(t[4]) for t in parts),flush=True)
 validate(groups)
 temp=root/f'new{lod}.npz'
 store(groups,temp)
 temp.replace(root/f'lod{lod}.npz')
