"""Extend CrewRigid's native typed streams without renumbering any stock references."""
from pathlib import Path
from collections import defaultdict
import json, hashlib, sys, os
import numpy as np
from scipy.spatial.transform import Rotation
import paths
import treads
from package_model import FIELDS, vert, qx
ROOT=Path(__file__).resolve().parent
RIG=ROOT.parent
OUT=ROOT/'stage'
FIXTURES=Path(os.environ.get('C17_CARGO_FIXTURES', RIG/'inputs')).resolve()
SRC=FIXTURES/'CrewRigid'/'stage'
FULL=FIXTURES/'FullRecovery'/'stage'
PKG=Path('deltasimulations-c17')
AIR=PKG/'SimObjects/Airplanes/C17'
MODEL=AIR/'model'
XML=MODEL/'C17INT.xml'
EFB=PKG/'html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html'
LAY=PKG/'layout.json'
TANK='RR17_M1A1'
NAMES=('C17int.gltf','C17int_LOD01.gltf')
def read(f):return json.loads(f.read_bytes())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def save(f,data):
    if isinstance(data,(dict,list)):data=json.dumps(data,allow_nan=False,ensure_ascii=False,separators=(',',':')).encode()
    assert __debug__ and not (ROOT/'backup').exists() and ROOT in f.resolve().parents and not f.is_symlink()
    f.parent.mkdir(exist_ok=True,parents=True)
    if not f.exists() or f.read_bytes()!=data:f.write_bytes(data)
def val(g,b,i):
    a=g['accessors'][i];view=g['bufferViews'][a['bufferView']]
    assert a['componentType']==5126
    dim=1 if a['type']=='SCALAR' else int(a['type'][-1])
    return np.ndarray((a['count'],dim),'<f4',b,view.get('byteOffset',0)+a.get('byteOffset',0),
                      (view.get('byteStride',dim*4),4)).copy()
def correct(q):
    q=q.copy()
    q[1:]*=np.cumprod(np.where((q[1:]*q[:-1]).sum(1)<0,-1.,1.))[:,None]
    assert np.allclose((q*q).sum(1),1,atol=1e-5)
    return q
class Native:
    def __init__(self,file,lod):
        self.file,self.lod=file,lod
        self.g=g=read(SRC/MODEL/file)
        self.b=bytearray((SRC/MODEL/g['buffers'][0]['uri']).read_bytes())
        assert len(self.b)==g['buffers'][0]['byteLength'] and len(self.b)%4==0
        self.vi,=[k for k,v in enumerate(g['bufferViews']) if v.get('name')=='BufferViewVertexND']
        self.ii,=[k for k,v in enumerate(g['bufferViews']) if v.get('name')=='BufferViewIndexU16']
        self.vb,self.ib=bytearray(),bytearray()
        self.swatches={}
        self.index={o.get('name'):i for i,o in enumerate(g['nodes'])}
        self.clock=g['animations'][-5]['samplers'][0]['input']
        self.cache={}
    def put(self,tag,d):
        arr=self.g[tag];arr.append(d)
        return len(arr)-1
    def material(self,color):
        if color not in self.swatches:
            c=np.array(list(bytes.fromhex(color[1:])))/255.
            c=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
            metal,rough=.02,.74
            if np.max(c)<.04:rough=.87
            mat=dict(name='RR17_HMV_'+color[1:],doubleSided=True,pbrMetallicRoughness=dict(
                baseColorFactor=c.tolist()+[1.],metallicFactor=metal,roughnessFactor=rough))
            self.swatches[color]=self.put('materials',mat)
        return self.swatches[color]
    def mesh(self,name,art):
        v,n=self.vi,self.ii
        vo=self.g['bufferViews'][v]['byteLength']+len(self.vb)
        io=self.g['bufferViews'][n]['byteLength']+len(self.ib)
        assert vo%36==io%4==0
        draws=[];vc=ic=0;allpos=[]
        for _,color,pts,faces in art:
            tri=pts[faces].astype(float)
            norm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
            norm/=np.linalg.norm(norm,axis=1,keepdims=True)
            flat=tri.reshape(-1,3)
            vs=vert(flat,np.repeat(norm,3,axis=0),np.zeros((len(flat),2)),np.arange(len(flat)).reshape(-1,3))
            vs,ix=np.unique(vs,return_inverse=True)
            allpos.append(vs['p'])
            e=dict(PrimitiveCount=len(faces),VertexCount=len(vs),VertexVersion=2,VertexType='VTX',UVLength=1.,UV2Length=1.)
            if vc:e.update(BaseVertexIndex=vc,StartIndex=ic)
            draws.append((self.material(color),e))
            vc+=len(vs);ic+=ix.size
            self.vb.extend(vs.tobytes())
            self.ib.extend(ix.reshape(-1,3)[:,[0,2,1]].astype('<u2').tobytes())
        assert 0<vc<65536 and len({m for m,e in draws})==len(draws)
        self.ib.extend(bytes(-len(self.ib)%4))
        attr={}
        pos=np.vstack(allpos)
        for tag,(offset,ct,kind) in FIELDS.items():
            a=dict(name=name+'_vertices#0_'+tag,bufferView=v,byteOffset=vo+offset,count=vc,componentType=ct,type=kind)
            if tag=='POSITION':a.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
            attr[tag]=self.put('accessors',a)
        i=self.put('accessors',dict(name=name+'_indices#0',bufferView=n,byteOffset=io,count=ic,componentType=5123,type='SCALAR'))
        return self.put('meshes',dict(name=name,primitives=[dict(attributes=attr,indices=i,material=m,mode=4,
             extras={'ASOBO_primitive':e}) for m,e in draws]))
    def repack(self):
        views=self.g['bufferViews']
        v=views[self.vi];i=views[self.ii]
        a=v['byteOffset']+v['byteLength'];b=i['byteOffset']+i['byteLength']
        assert a==i['byteOffset']
        self.b=self.b[:a]+self.vb+self.b[a:b]+self.ib+self.b[b:]
        v['byteLength']+=len(self.vb);i['byteOffset']+=len(self.vb);i['byteLength']+=len(self.ib)
        for k,bv in enumerate(views):
            if k not in [self.vi,self.ii] and bv.get('byteOffset',0)>=b:
                bv['byteOffset']+=len(self.vb)+len(self.ib)
    def node(self,name,parent=None,**kw):
        assert name not in self.index
        j=self.put('nodes',dict(name=name,extensions={'ASOBO_unique_id':{'id':name}},**kw))
        self.index[name]=j
        if parent is None:self.g['scenes'][0]['nodes'].append(j)
        else:self.g['nodes'][parent].setdefault('children',[]).append(j)
        return j
    def values(self,x):
        x=np.asarray(x,dtype='<f4')
        assert np.isfinite(x).all()
        raw=x.tobytes()
        if raw in self.cache:return self.cache[raw]
        v=self.put('bufferViews',dict(buffer=0,byteOffset=len(self.b),byteLength=len(raw)))
        self.b.extend(raw)
        a=dict(componentType=5126,count=len(x),bufferView=v)
        if x.ndim==1:a.update(type='SCALAR',min=[0],max=[100/24])
        else:a.update(type='VEC'+str(x.shape[1]))
        self.cache[raw]=self.put('accessors',a)
        return self.cache[raw]
    def channel(self,clip,j,path,x):
        if path=='rotation':x=correct(x)
        assert len(x)==401
        self.g['nodes'][j][path]=x[0].tolist()
        clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=j,path=path)))
        clip['samplers'].append(dict(input=self.clock,output=self.values(x),interpolation='LINEAR'))
    def truck(self,i,body,wheel):
        base='RR17_HMV'+str(i+1)
        clip=dict(name=base+'_Load',channels=[],samplers=[])
        pos,rot,mounts=paths.truck(i,self.lod)
        j=self.node(base,mesh=body)
        self.channel(clip,j,'translation',pos); self.channel(clip,j,'rotation',rot)
        for (side,end),(p,q) in mounts.items():
            label=base+('_L' if side<0 else '_R')+('F' if end>0 else 'R')
            k=self.node(label,j,translation=p,mesh=wheel)
            self.channel(clip,k,'rotation',q)
        self.put('animations',clip)
    def apron(self):
        # Prepend 200 apron samples, followed by exactly the 401 proven drive
        # samples. Solo maps 0..100 to the original portion of both clips.
        # Backing toward the ramp, the hull faces out. The turret stays stowed.
        import tankturn
        tankturn.apply(self)
        # Keep the static hardware and the drive endpoint together. The
        # separate worker objects use the same two Z values in native_people.
        drive=next(a for a in self.g['animations'] if a.get('name')==TANK+'_Load')
        hull,=[ch for ch in drive['channels'] if ch['target']==dict(node=self.index[TANK],path='translation')]
        sample=drive['samplers'][hull['sampler']]
        time=val(self.g,self.b,sample['input']).ravel().astype(float)*24.
        z=val(self.g,self.b,sample['output'])[:,2]
        assert abs(np.interp((100.+2.*paths.ENDKEY)/3.,time,z)-paths.MIXED_Z)<1.e-5
        assert abs(z[-1]-paths.SOLO_Z)<1.e-5
        clip=dict(name='RR17_BayStops',channels=[],samplers=[])
        for tail in ['_Straps','_Rig']:
            idx=self.index[TANK+tail]
            base=np.array(self.g['nodes'][idx]['translation'])
            assert abs(base[2]-paths.SOLO_Z)<1.e-5
            offset=base-np.c_[np.zeros((401,2)),paths.KNOTS*paths.SHIFT]
            self.channel(clip,idx,'translation',offset)
        self.put('animations',clip)
    def remove_people(self):
        # CrewRigid appended the old workers last. Preserve all earlier native IDs.
        g=self.g; j=self.index[TANK+'_Crew']
        assert len(g['nodes'])==j+197 and all('_Soldier_' in n['name'] for n in g['nodes'][j+1:])
        assert all(a['name']==TANK+f'_Worker{i}' for i,a in enumerate(g['animations'][-4:]))
        del g['animations'][-4:]
        g['scenes'][0]['nodes'].remove(j)
        del g['nodes'][j:]
        assert all(k<j for n in g['nodes'] for k in n.get('children',[]))
        assert all('_Crew_' in m['name'] for m in g['meshes'][-48:])
        del g['meshes'][-48:]
        assert all(n.get('mesh',-1)<len(g['meshes']) for n in g['nodes'])
        self.index={n.get('name'):k for k,n in enumerate(g['nodes'])}
    def build(self):
        import art, tankturn
        self.remove_people()
        body,wheel=art.truck(self)
        tankturn.split(self)
        import trucklocks
        locks=trucklocks.meshes(self)
        self.repack()
        self.apron()
        for i in range(2):self.truck(i,body,wheel)
        trucklocks.animate(self,locks)
        opt=self.g['asset']['extensions']['ASOBO_asset_optimized']
        opt['BoundingBoxMin']=np.minimum(opt['BoundingBoxMin'],[-18.,-3.95,-35.0]).tolist()
        opt['BoundingBoxMax']=np.maximum(opt['BoundingBoxMax'],[33.,4.,19.25]).tolist()
        buff=self.g['buffers'][0];buff['byteLength']=len(self.b)
        save(OUT/MODEL/self.file,self.g);save(OUT/MODEL/buff['uri'],self.b)
        print(self.file,len(self.b),'bytes',len(self.g['nodes']),'nodes',len(self.g['animations']),'clips')
def models():
    for i,name in enumerate(NAMES):Native(name,i).build()
if __name__=='__main__':models()
