"""Append VTX surfaces and keyframes to Delta's optimized MSFS exterior."""
from delta_mesh import *
from scipy.spatial.transform import Slerp
from collections import defaultdict
import struct
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1.e-13)
def srgb(col):
    return [float(round(c/3294.6 if c<=10.31475 else ((c/255+.055)/1.055)**2.4,7)) for c in col]+[1.]
def mtl(name,key):
    col,met,rough=key
    return dict(name=name,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=srgb(col),metallicFactor=met,roughnessFactor=rough))
def packed(v,n,cs):
    t=np.cross(n,np.where(abs(n[:,1:2])<.9,np.array([0.,1.,0.]),np.array([1.,0.,0.])))
    a=np.zeros(len(v),dtype=[('pos','<3f'),('tan','4i1'),('norm','4i1'),('uv','<4e'),('color','<4e')])
    a['pos']=v;a['tan'][:,:3]=np.rint(127*unit(t));a['tan'][:,3]=-127
    a['norm'][:,:3]=np.rint(127*n);a['norm'][:,3]=127;a['color']=cs
    assert a.itemsize==36
    return a.tobytes()
class Mesh:
    def __init__(self):
        self.items=defaultdict(lambda:defaultdict(list));self.motion={};self.part='Roof'
    def add(self,name,rgb,verts,faces,smooth=False,group=None,metallic=0.0,roughness=0.6):
        v=np.asarray(verts,float);f=np.asarray(faces,int)
        assert np.isfinite(v).all() and f.max()<len(v) and f.min()>=0 and v.shape[1]==f.shape[1]==3,name
        a,b,c=v[f].transpose(1,0,2);cp=np.cross(b-a,c-a)
        ok=np.linalg.norm(cp,axis=1)>1.e-12;cp=cp[ok];f=f[ok]
        if not len(f):return
        if smooth:
            normals=np.zeros_like(v)
            for idx in f.T:np.add.at(normals,idx,cp)
            u,loc=np.unique(f,return_inverse=True)
            normals=unit(normals[u]);v=v[u];f=loc.reshape(-1,3)
            bad=np.linalg.norm(normals,axis=1)<.5
            if bad.any():normals[bad]=[0,1,0]
        else:
            coords=np.c_[v[f.ravel()],np.repeat(unit(cp).round(6),3,axis=0)]
            coords,loc=np.unique(coords,axis=0,return_inverse=True)
            v,normals=coords[:,:3],coords[:,3:];f=loc.reshape(-1,3)
        key=(tuple(rgb),metallic,roughness)
        # Vary pivot finishes with linear vertex colors so each moving carrier
        # fits one draw call and keeps its own animated pivot.
        base=key
        if self.part=='Deflector':
            if metallic>.42:base=((187,190,191),.74,.31)
            elif group and 'Shield' in group:base=key
            else:base=((174,180,181),.08,.57)
        color=np.ones(4) if base==key else np.asarray(srgb(rgb))/np.asarray(srgb(base[0]))
        self.items[group or self.part][base].append((name,v,normals,f,color))
    def animate(self,group,side,frames):
        assert side in ('L','R') and group not in self.motion
        self.motion[group]=(side,np.asarray(frames,float))
    def batches(self,group):
        for key,chunks in self.items[group].items():
            V=[];N=[];F=[];start=0
            for name,v,n,f,color in chunks:
                V.append(v);N.append(n);F.append(f+start);start+=len(v)
            yield key,np.vstack(V),np.vstack(N),np.vstack(F)
def motion(trans,centre):
    # Around the individual component centre, for minimal interpolation error.
    tt=trans[:,:3,3]+trans[:,:3,:3]@centre
    scale=np.linalg.norm(trans[:,:3,:3],axis=1)
    rot=trans[:,:3,:3]/scale[:,None,:]
    if (np.linalg.det(rot)<0).all():rot[:,:,0]*=-1;scale[:,0]*=-1
    assert np.allclose(np.linalg.det(rot),1,atol=.0005)
    time=np.linspace(0,1,len(trans));steps=np.linspace(0,1,101)
    def lerp(ar):return np.asarray([np.interp(steps,time,c) for c in ar.T]).T
    q=Slerp(time,Rotation.from_matrix(rot))(steps).as_quat()
    for j in range(1,len(q)):
        if q[j-1]@q[j]<0:q[j]*=-1
    return {'translation':lerp(tt),'rotation':q,'scale':lerp(scale)}
def encode(g,old,mesh):
    blob=bytearray(old)
    def view(data,**extra):
        blob.extend(b'\0'*(-len(blob)%4))
        g['bufferViews'].append(dict(buffer=0,byteLength=len(data),byteOffset=len(blob),**extra))
        blob.extend(data);return len(g['bufferViews'])-1
    def acc(data):
        g['accessors'].append(data);return len(g['accessors'])-1
    def keydata(x):
        dt=len(x.shape)
        data=dict(bufferView=view(np.asarray(x,'<f').tobytes()),componentType=5126,count=len(x),type='SCALAR' if dt==1 else 'VEC'+str(x.shape[1]))
        if dt==1:data.update(min=[float(x.min())],max=[float(x.max())])
        return acc(data)
    keytime=None;anims={};mats={};meta={}
    vbuf=bytearray();ibuf=bytearray()
    # The renderer expects all primitives of a mesh to reference its shared VTX table.
    for group in mesh.items:
        name='RR17_'+group
        batches=list(mesh.batches(group))
        assert batches
        verts=np.vstack([b[1] for b in batches]);ns=np.vstack([b[2] for b in batches])
        assert len(verts)<=65535,(name,len(verts))
        centre=(verts.min(0)+verts.max(0))*.5
        verts-=centre
        node=dict(name=name,extensions={'ASOBO_unique_id':{'id':name}},mesh=len(g['meshes']),translation=centre.tolist())
        nodeid=len(g['nodes']);g['nodes'].append(node);g['scenes'][g['scene']]['nodes'].append(nodeid)
        if group in mesh.motion:
            side,tf=mesh.motion[group]
            an=anims.setdefault(side,dict(name='RR17_AirDeflector_'+side,channels=[],samplers=[]))
            if keytime is None:keytime=keydata(np.arange(101)/24)
            for prop,data in motion(tf,centre).items():
                node[prop]=data[0].tolist()
                if np.max(abs(data-data[0]))<1.e-7:continue
                an['channels'].append(dict(sampler=len(an['samplers']),target=dict(node=nodeid,path=prop)))
                an['samplers'].append(dict(input=keytime,output=keydata(data),interpolation='LINEAR'))
        attrs={}
        for semantic,off,dtype,sz in [('POSITION',0,5126,3),('TANGENT',12,5120,4),('NORMAL',16,5120,4),('TEXCOORD_0',20,5122,2),('TEXCOORD_1',24,5122,2),('COLOR_0',28,5123,4)]:
            a=dict(bufferView='vtx',byteOffset=len(vbuf)+off,componentType=dtype,count=len(verts),type='VEC'+str(sz),name=name+'_vertices#0_'+semantic)
            if semantic=='POSITION':a.update(min=verts.astype('<f').min(0).tolist(),max=verts.astype('<f').max(0).tolist())
            attrs[semantic]=acc(a)
        colors=np.vstack([np.broadcast_to(cl,(len(v),4)) for items in mesh.items[group].values() for _,v,_,_,cl in items])
        vbuf.extend(packed(verts,ns,colors))
        icount=sum(b[3].size for b in batches)
        ibuf.extend(b'\0'*(-len(ibuf)%4))
        idx=acc(dict(bufferView='idx',byteOffset=len(ibuf),componentType=5123,count=icount,type='SCALAR',name=name+'_indices#0'))
        prims=[];vstart=istart=0
        for key,v,n,f in batches:
            if key not in mats:
                mats[key]=len(g['materials']);g['materials'].append(mtl('RR17_'+str(len(mats))+'_'+''.join('%02x'%round(c) for c in key[0]),key))
            opt=dict(PrimitiveCount=len(f),VertexType='VTX',VertexVersion=2)
            if istart:opt['StartIndex']=istart
            prims.append(dict(attributes=attrs,indices=idx,material=mats[key],mode=4,extras={'ASOBO_primitive':opt}))
            # MSFS compiled triangles have reversed winding relative to glTF.
            ibuf.extend(np.ascontiguousarray(f[:,::-1]+vstart,'<H').tobytes());istart+=f.size;vstart+=len(v)
        g['meshes'].append(dict(primitives=prims,name=name))
        meta[group]=dict(vertices=len(verts),triangles=icount//3,draws=len(prims))
    # Keep original views and bytes exactly in place.
    vi=view(vbuf,name='RR17_BufferViewVertexND',target=34962,byteStride=36)
    ii=view(ibuf,name='RR17_BufferViewIndex',target=34963)
    for a in g['accessors']:
        if a['bufferView']=='vtx':a['bufferView']=vi
        elif a['bufferView']=='idx':a['bufferView']=ii
    g['animations'].extend(anims.values());g['buffers'][0]['byteLength']=len(blob)
    return g,blob,meta
def export_glb(mesh,path,group='SATCOM'):
    # Standard, standalone Y-up GLB, with the pivot at the base centre.
    batches=list(mesh.batches(group));V=np.vstack([b[1] for b in batches]);centre=(V.min(0)+V.max(0))*.5;centre[1]=V[:,1].min()
    g=dict(asset={'version':'2.0','generator':'RR17'},scene=0,scenes=[{'nodes':[0]}],nodes=[dict(name='RR17_'+group,mesh=0,extras=dict(aircraftOrigin=centre.tolist()))],meshes=[dict(name='RR17_'+group,primitives=[])],bufferViews=[],accessors=[],materials=[])
    blob=bytearray()
    def store(ar,indices=False,pos=False):
        k=len(g['accessors']);ar=np.ascontiguousarray(ar,'<I' if indices else '<f')
        desc=dict(bufferView=k,count=ar.size if indices else len(ar),componentType=5125 if indices else 5126,type='SCALAR' if indices else 'VEC3')
        if pos:desc.update(min=ar.min(0).tolist(),max=ar.max(0).tolist())
        g['accessors'].append(desc);g['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=ar.nbytes,target=34963 if indices else 34962));blob.extend(ar.tobytes());return k
    for k,(key,v,n,f) in enumerate(batches):
        g['materials'].append(mtl(group+'_'+str(k),key))
        g['meshes'][0]['primitives'].append(dict(attributes=dict(POSITION=store(v-centre,pos=True),NORMAL=store(n)),indices=store(f,True),material=k))
    g['buffers']=[dict(byteLength=len(blob))]
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(j)+len(blob)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
