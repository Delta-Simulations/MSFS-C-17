from pathlib import Path
import json,numpy as np
from scipy.spatial.transform import Rotation
from functools import lru_cache
def raw(g,b,k,t,n,count=None):
    a=g['accessors'][k]; v=g['bufferViews'][a['bufferView']]
    return np.ndarray((count or a['count'],n),dtype=t,buffer=b,offset=a.get('byteOffset',0)+v.get('byteOffset',0),strides=(v.get('byteStride') or np.dtype(t).itemsize*n,np.dtype(t).itemsize))
def read(path):
    p=Path(path); g=json.loads(p.read_text('utf-8-sig'));return g,(p.parent/g['buffers'][0]['uri']).read_bytes()
def matrices(g,b,anim={}):
    trs=[dict(n) for n in g['nodes']]
    for a in g.get('animations',[]):
        name=a['name']
        f=anim.get(name,0 if name.startswith(('PARA','Ramp','Slats','Flaps','Radome','Spoiler','GPU_Door','thrust_rev')) else None)
        if f is None:continue
        for ch in a['channels']:
            tgt=ch['target'];p=tgt['path']; k=a['samplers'][ch['sampler']]['output']
            arr=raw(g,b,k,'<f',4 if p=='rotation' else 3)
            trs[tgt['node']][p]=arr[round((len(arr)-1)*f)]
    par={i:j for j,n in enumerate(trs) for i in n.get('children',[])}
    @lru_cache(None)
    def world(i):
        n=trs[i]
        a=np.eye(4)
        if 'matrix' in n:a=np.reshape(n['matrix'],(4,4)).T
        else:
            a[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()@np.diag(n.get('scale',[1,1,1]))
            a[:3,3]=n.get('translation',[0,0,0])
        return world(par[i])@a if i in par else a
    return [world(i) for i in range(len(trs))]
def walk(g,b,anim={}):
    trans=matrices(g,b,anim)
    for i,n in enumerate(g['nodes']):
        if 'mesh' not in n:continue
        a=trans[i]
        for p in g['meshes'][n['mesh']]['primitives']:
            ex=p['extras']['ASOBO_primitive'];start=ex.get('StartIndex',0);k=p['attributes']['POSITION']
            idx=raw(g,b,p['indices'],'<H',1)[start:start+3*ex['PrimitiveCount']].ravel().astype(int)+ex.get('BaseVertexIndex',0)
            u,f=np.unique(idx,return_inverse=True)
            v=raw(g,b,k,'<f',3,count=int(u.max())+1)[u]@a[:3,:3].T+a[:3,3]
            yield i,n.get('name',''),p.get('material',-1),v,f.reshape(-1,3),p,u,a
@lru_cache(None)
def scene(path):
    g,b=read(path);return [s[:5] for s in walk(g,b)]
