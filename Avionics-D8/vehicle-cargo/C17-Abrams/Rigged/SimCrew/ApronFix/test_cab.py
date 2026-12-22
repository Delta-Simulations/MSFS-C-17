"""Offline check, run from SimCrew as python -B ApronFix/test_cab.py."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
from scipy.spatial.transform import Rotation
import pack,rigcheck,cab
from package_model import VTX

def stream(n,accessor,dtype):
    acc=n.g['accessors'][accessor]
    bv=n.g['bufferViews'][acc['bufferView']]
    return np.frombuffer(n.b,dtype=dtype,count=acc['count'],offset=bv.get('byteOffset',0)+acc.get('byteOffset',0))

def check(n,mi,i):
    m=n.g['meshes'][mi]
    c=rigcheck.Person(i+4)
    tracks={path:v for _,path,v in c.tracks}
    assert len(c.parts)==len(m['primitives'])
    peak=0
    for key in [0,25,105,180,236,290,335,400]:
        q=Rotation.from_quat(tracks['rotation'][key])
        p=tracks['translation'][key]
        for pr,part,target in zip(m['primitives'],c.parts,c.points(key),strict=True):
            ref=pr['extras']['ASOBO_primitive']
            base=ref.get('BaseVertexIndex',0)
            first=ref.get('StartIndex',0)
            idx=stream(n,pr['indices'],'<u2')[first:first+3*ref['PrimitiveCount']].reshape(-1,3)
            raw=stream(n,pr['attributes']['POSITION'],VTX)[base:base+ref['VertexCount']]
            assert np.max(idx)<len(raw)
            assert np.isfinite(raw['p']).all()
            assert np.max(abs(np.linalg.norm(raw['n'][:,:3].astype(float)/127,axis=1)-1))<.008
            assert np.max(abs(np.linalg.norm(raw['t'][:,:3].astype(float)/127,axis=1)-1))<.008
            assert np.array_equal(raw['uv'][idx],part['uv'][part['tri']])
            delta=q.apply(raw['p'])+p
            peak=max(peak,np.max(abs(delta[idx]-target[part['tri']])))
            mat=n.g['materials'][pr['material']]
            pbr=mat['pbrMetallicRoughness']
            if 'baseColorTexture' in pbr:
                tx=n.g['textures'][pbr['baseColorTexture']['index']]
                uri=n.g['images'][tx['extensions']['MSFT_texture_dds']['source']]['uri']
                assert cab.texture_files()[pack.AIR/'Texture'/uri].resolve()==c.materials[part['mat'][0]][1]
    assert peak<1.e-6
    print('PASS',n.file,m['name'],len(c.parts),'primitives, seated geometry peak error mm',round(peak*1.e3,6))

def test():
    for lod,file in enumerate(pack.NAMES):
        n=pack.Native(file,lod)
        # Mirror the packed build order with or without crew materials prepared.
        if lod:
            for worker in range(4):
                for idx in range(len(rigcheck.Person(worker).materials)):
                    cab.material(n,worker,idx)
        old=len(n.g['images'])
        ids=[cab.build(n,i) for i in range(2)]
        if not lod:assert len(n.g['images'])-old==4
        else:assert len(n.g['images'])==old
        n.repack()
        for i,mi in enumerate(ids):
            check(n,mi,i)
    assert len(cab.texture_files())==8

if __name__=='__main__':test()
