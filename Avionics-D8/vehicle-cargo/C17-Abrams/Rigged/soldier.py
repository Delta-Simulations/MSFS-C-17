"""Retarget DanlyVostok's CC-BY-4.0 soldier to the timed C-17 tie down.
See CREDITS.md for sources and license. Axes X left, Y up, Z forward.
"""
import numpy as np
from scipy.spatial.transform import Rotation
from pathlib import Path
import json, struct, hashlib
from functools import lru_cache
from crew_motion import unit, quat, col, U, hump, sm
ROOT=Path(__file__).resolve().parent
class Source:
    def __init__(self):
        b=(ROOT/'soldier_tac.glb').read_bytes()
        assert hashlib.sha256(b).hexdigest()=='1e0af96221ee96ac673cca6a57b6e3cd70060e85a4f496a62ef8b0e03e204100'
        size=struct.unpack_from('<I',b,12)[0]
        g=self.g=json.loads(b[20:20+size]); self.buf=b[28+size:]
        self.world={}
        def visit(i,p):
            n=g['nodes'][i];m=np.eye(4)
            if 'matrix' in n:m=np.array(n['matrix']).reshape(4,4).T
            else:
                m[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()*n.get('scale',[1,1,1])
                m[:3,3]=n.get('translation',[0,0,0])
            self.world[i]=p@m
            for j in n.get('children',[]):visit(j,p@m)
        for i in g['scenes'][g.get('scene',0)]['nodes']: visit(i,np.eye(4))
        skin,=g['skins'];self.ids=np.array(skin['joints'])
        self.ib=self.read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        self.bind={int(j):m for j,m in zip(self.ids,np.linalg.inv(self.ib))}
    def read(self,i):
        a=self.g['accessors'][i];v=self.g['bufferViews'][a['bufferView']]
        dt=np.dtype({5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']])
        cols={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.ndarray((a['count'],cols),dt,self.buf,v.get('byteOffset',0)+a.get('byteOffset',0),
                          (v.get('byteStride',dt.itemsize*cols),dt.itemsize)).astype(float if dt.kind=='f' else int)
    def primitives(self):
        for i,n in enumerate(self.g['nodes']):
            if 'mesh' not in n:continue
            for pr in self.g['meshes'][n['mesh']]['primitives']:
                a={k:self.read(j) for k,j in pr['attributes'].items()}
                yield i,pr['material'],a,self.read(pr['indices']).reshape(-1,3)


S=.906
EX=np.array([1.,0.,0.])
EY=np.array([0.,1.,0.])

def frame(y,x=EX):
    y=unit(y);z=unit(np.cross(x,y))
    return np.column_stack([np.cross(y,z),y,z])

def mat(p,r=None):
    m=np.eye(4);m[:3,3]=p
    if r is not None:m[:3,:3]=r
    return m

def layout(src):
    # Use the original common A pose rather than the bent weapon-ready frame.
    # The source's geometry is in millionths of a model unit. Pivots refer
    # to the upper femur, ankle, shoulder socket, elbow and base of the neck.
    P={i:m[:3,3]*S*1.e-6 for i,m in src.bind.items()}
    p0=np.array([0.,1.03424,0])*S
    rest={'body':mat(p0),'pelvis':mat(p0),'spine':mat(p0),'head':mat([0,1.694*S,-.027*S])}
    remap={7:'pelvis',8:'spine',9:'body',10:'body',11:'head',12:'head',13:'head',16:'body',41:'body'}
    for j in range(78,96):remap[j]='pelvis'
    for s,leg,arm,mid,idx,digits in [(1,72,42,53,49,[49,53,57,61]),(-1,66,17,24,36,[36,24,28,32])]:
        m='_L' if s>0 else '_R'
        def bind(key,p,r,nodes):
            rest[key+m]=mat(p,r)
            for i in nodes:remap[i]=key+m
        bind('thigh',P[leg],frame(P[leg]-P[leg+1]),[leg])
        bind('shin',P[leg+1],frame(P[leg+1]-P[leg+2]),[leg+1])
        bind('knee',P[leg+1],frame(P[leg]-P[leg+2]),[leg+5])
        bind('boot',P[leg+2],None,range(leg+2,leg+5))
        bind('arm',P[arm],frame(P[arm]-P[arm+1]),[arm])
        bind('sleeve',P[arm+1],frame(P[arm+1]-P[arm+2]),[arm+1])
        bind('elbow',P[arm+1],frame(P[arm]-P[arm+2]),[arm+23])
        # Thumb and two rows of finger joints roll onto each fitting.
        wrist=P[arm+2]
        palm=frame(wrist-P[mid])
        bind('glove',wrist,palm,[arm+2])
        bind('thumb',P[arm+3],palm,[arm+3])
        bind('thumbtip',P[arm+4],palm,range(arm+4,arm+7))
        for j,label in zip(digits,('index','middle','ring','pinky')):
            bind(label+'1',P[j],palm,[j])
            bind(label+'2',P[j+1],palm,[j+1])
            bind(label+'3',P[j+2],palm,[j+2,j+3])
    return rest,remap

@lru_cache(None)
def source_data():
    import soldier_tex
    src=Source()
    rest,keys=layout(src)
    ids=list(rest)
    table=np.array([ids.index(keys.get(i,'body')) for i in src.ids])
    data=[]
    for i,material,a,f in src.primitives():
        p=a['POSITION']*S*1.e-6
        n=a['NORMAL'].copy()
        if i==15:
            # The eyes come from a non-skinned attachment on the head.
            h=src.bind[12]@np.linalg.inv(src.world[12])@src.world[15]
            p=p@h[:3,:3].T+h[:3,3]*S*1.e-6
            n=unit(n@np.linalg.inv(h[:3,:3]))
            j=np.full((len(p),4),ids.index('head'),int)
            w=np.zeros((len(p),4));w[:,0]=1
        else:
            j=table[a['JOINTS_0']]
            w=a['WEIGHTS_0'].copy()
            if i==103:
                # Original ear cups are parked above the cap in the source.
                p[:,1]-=.248*S
                p[:,2]+=.013*S
            if i==102 or i==103 or i==96:
                j[:]=ids.index('head')
            if i==109:
                # Make the shoe solid below the ankle. Fade up to shin
                # weights in the boot shaft, so the laces move with the leg.
                q=sm(.104,.225,p[:,1])*.77
                j[:,0]=np.where(p[:,0]>0,ids.index('boot_L'),ids.index('boot_R'))
                j[:,1]=np.where(p[:,0]>0,ids.index('shin_L'),ids.index('shin_R'))
                w[:]=0;w[:,0]=1-q;w[:,1]=q
            # Consolidate weights of the source's many auxiliary joints.
            for k in range(3,0,-1):
                for l in range(k):
                    same=j[:,k]==j[:,l]
                    w[same,l]+=w[same,k];w[same,k]=0
            w/=w.sum(1,keepdims=True)
        m,uv=soldier_tex.material(material,a['TEXCOORD_0'])
        data.append((m,p,unit(n),uv,f,j,w))
    return rest,data

def blend_rot(a,b,t):
    diff=(a.inv()*b).as_rotvec()
    return a*Rotation.from_rotvec(diff*(col(t) if np.ndim(t)>0 else float(t)))

def poses(sign,front,rest):
    import crew_motion as cm
    t=U-(6. if sign>0 else 0.)
    tracks=cm.animate(sign,front)
    def get(k):
        return tracks[k][1],Rotation.from_quat(tracks[k][2])
    def add(k,p,r):
        q=r.as_quat()
        q[1:]*=np.cumprod(np.where(np.sum(q[1:]*q[:-1],axis=1)<0,-1.,1.))[:,None]
        tracks[k]=k,p,q
    hip,body=get('body')
    X=body.apply(EX)
    upright=Rotation.from_matrix(np.stack((X,np.tile(EY,(len(U),1)),np.cross(X,EY)),axis=2))
    add('pelvis',hip,blend_rot(upright,body,.28))
    add('spine',hip,blend_rot(upright,body,.69))
    shut=hump(t,17.8,19.9,34.4,37.2)+hump(t,47.8,49.9,64.4,66.9)+hump(t,75.2,77.9,82,84.5)
    for s in (-1,1):
        m='_L' if s>0 else '_R'
        leg,thigh=get('thigh'+m);k,shin=get('shin'+m)
        el,fore=get('sleeve'+m);shoulder,arm=get('arm'+m)
        add('knee'+m,k,blend_rot(thigh,shin,.52))
        add('elbow'+m,el,blend_rot(arm,fore,.50))
        wr,g=get('glove'+m)
        def curl(angle):
            return Rotation.from_rotvec(col(-s*angle)*np.array([0.,0.,1.]))
        def local(a,b):
            return (np.linalg.inv(rest[a+m])@rest[b+m])[:3,3]
        for digit,label in enumerate(('index','middle','ring','pinky')):
            # A progressive grip: the smaller fingers turn in first,
            # distal joints finish wrapping once the palm takes the load.
            d=np.clip(shut*(1+.045*digit),0,1)
            base=wr+g.apply(local('glove',label+'1'))
            r1=g*curl(.09+((.15,.23,.20,.09)[digit]+.16*sm(71,77,t))*d)
            mid=base+r1.apply(local(label+'1',label+'2'))
            r2=r1*curl(.25+(.57+.01*digit+.16*sm(71,77,t))*d)
            tip=mid+r2.apply(local(label+'2',label+'3'))
            r3=r2*curl(.13+.66*d)
            add(label+'1'+m,base,r1)
            add(label+'2'+m,mid,r2)
            add(label+'3'+m,tip,r3)
        base=wr+g.apply(local('glove','thumb'))
        opposition=g*Rotation.from_rotvec(col(shut)*[.18,0.,-.02*s])
        add('thumb'+m,base,opposition)
        add('thumbtip'+m,base+opposition.apply(local('thumb','thumbtip')),
            opposition*Rotation.from_rotvec(col(shut)*[.55,0.,-.19*s]))
    assert set(rest)==set(tracks)
    return tracks

def create(pack,root,lod,prefix):
    import skin_pack
    rest,data=source_data()
    if lod:
        from soldier_lod import simplify
        data=simplify(data)
    mi=skin_pack.mesh(pack,prefix+'_Loadmaster',data)
    src=dict(Source().g['asset']['extras'])
    src.update(changes='Rebound to custom cargo rig, repositioned headset, articulated finger controls, fitted footwear, baked material atlas, lower LOD, animated for cargo work.',license_url='https://creativecommons.org/licenses/by/4.0/',intermediate='https://github.com/cktang88/3d-fps/tree/73c9d0827fada841ac53b426867962932931c12c')
    pack.g['meshes'][mi]['extras']={'attribution':src}
    binds=np.linalg.inv(np.stack(list(rest.values())))
    for i,(side,front) in enumerate([(-1,True),(1,True),(-1,False),(1,False)]):
        animation=poses(side,front,rest)
        name=prefix+f'_Soldier_{i}_'
        joints=[]
        for key in rest:
            _,tr,q=animation[key]
            j=pack.node(name+key,None,tr[0],root)
            pack.channel(j,'translation',tr);pack.channel(j,'rotation',q)
            joints.append(j)
        node=pack.node(name+'Skin',mi,[0,0,0],root)
        skin_pack.skin(pack,node,joints,binds)
