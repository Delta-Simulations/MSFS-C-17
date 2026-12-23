"""Convert a local armoured+car.max extract to two levels of detail.
Build with Python 3 and scipy, then Blender 5.3 in background mode (decimate.py).
Coordinate frame in metres, +Z hood, +Y up. +X wheel has the exposed hub cap.
The rear-mounted spare belongs to the body.
"""
import numpy as np
from pathlib import Path
ROOT=Path(__file__).resolve().parent
SCALE=.262
TRACK_X=2.81322*SCALE
AXLE_Z=5.319028*SCALE
RADIUS=1.605025*SCALE
HEIGHT_OFFSET=2.97789*SCALE
FORWARD_OFFSET=.020893*SCALE

def to_local(raw):
    return raw[:,[0,2,1]]*[SCALE,SCALE,-SCALE]+[0,HEIGHT_OFFSET,FORWARD_OFFSET]

def prepare():
    src=np.load(ROOT.parent/'maxstudy'/'armoured.npz')
    p,f,mat,mesh,names,rgba=[src[k] for k in ['verts','faces','material','mesh','names','rgba']]

    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    P,ind=np.unique(p.round(5),axis=0,return_inverse=True)
    F=ind.ravel()[f]
    A=coo_matrix((np.ones(F.size,dtype='b'),(F.ravel(),np.roll(F,1,1).ravel())),shape=(len(P),len(P)))
    count,id=connected_components(A,directed=False)
    groups=id[F[:,0]]
    low=np.full((count,3),np.inf);high=-low
    np.minimum.at(low,id,P); np.maximum.at(high,id,P)
    mid=(low+high)/2; ext=high-low; total=np.bincount(groups)

    ax=np.where(mid[:,1]>0,5.3399205,-5.2981353)
    wheel=(np.abs(mid[:,0])>2.35)&(np.abs(mid[:,1]-ax)<1.64)&(np.abs(mid[:,2]+1.372865)<1.64)
    near=(p[f].mean(1)[:,0]>0)&(p[f].mean(1)[:,1]<0)
    # The inner rim and hub barrel have the same material as the body.
    # Test complete connected components, never cut through the suspension or axle.
    wheel &= (total!=48) | (np.abs(mid[:,0])>2.5)
    iswheel=wheel[groups]
    assert np.sum(iswheel)==4*22150
    assert np.sum((mat==6)&~iswheel)==12928
    assert np.sum((mat==4)&~iswheel)==3584
    # Fold both mirror mounts toward the door. Rotate the arm as a unit.
    pivot=2.95
    turn=(abs(P[:,0])>pivot)&(P[:,2]>1.96)&(P[:,1]>-2.1)&(P[:,1]<-.7)
    x,y=abs(P[turn,0])-pivot,P[turn,1]+1.90
    a=.18
    P[turn,0]=np.sign(P[turn,0])*(pivot+np.cos(a)*x-np.sin(a)*y)
    P[turn,1]=-1.90+np.sin(a)*x+np.cos(a)*y
    P=to_local(P)
    # Source colours are in linear RGB. Use sRGB for MSFS solid materials.
    srgb=np.where(rgba[:,:3]>.0031308,1.055*rgba[:,:3]**(1/2.4)-.055,12.92*rgba[:,:3])
    keys=np.array(['#'+bytes(row).hex() for row in np.rint(srgb*255).astype('u1')],dtype='U15')
    # Bring missing lamp texture, black steel and tire swatches into daylight range.
    keys[[3,7,17,22,24]]='#282a2a'
    keys[4]='#38393b'
    keys[6]='#30302e'
    keys[[8,10,13,18]]='#a8a8a1'
    keys[9]='#bcc4c4'
    keys[11]='RR17_Window'
    keys[[12,14,19]]='#da7a25'
    keys[[15,20]]='#a51d18'
    tags=np.linalg.norm(ext,axis=1)[groups]
    # Prune tiny isolated fasteners only on the distance model.
    data=dict(p=P.astype('f'),f=F.astype('i'),keys=keys,mat=mat,axle=iswheel,
              component=groups,use=iswheel&near,extent=tags.astype('f'))
    np.savez(ROOT/'raw.npz',**data)

def store(groups,file):
    data={}
    for j,parts in enumerate(groups):
        data['k'+str(j)]=np.array([a[0] for a in parts])
        for name,*items in parts:
            for suffix,a in zip('pnuf',items):
                data[str(j)+name+suffix]=a
    np.savez(file,**data)

def read(file):
    with np.load(file,allow_pickle=False) as src:
        return tuple([(str(k),*(src[str(j)+str(k)+s] for s in 'pnuf')) for k in src['k'+str(j)]] for j in (0,1))

def validate(groups):
    for j,parts in enumerate(groups):
        pos=np.concatenate([a[1] for a in parts])
        print(['Body','Wheel'][j],len(pos),pos.min(0),pos.max(0))
        assert len(pos)<65535
        for name,p,n,uv,f in parts:
            print('  ',name,len(p),len(f),'UV',uv.min(0),uv.max(0))
            assert f.min()==0 and f.max()==len(p)-1
            assert np.isfinite(p).all() and np.isfinite(n).all() and np.isfinite(uv).all()
            assert np.allclose(np.linalg.norm(n,axis=1),1,atol=.001)
        if j==0:
            assert np.all(abs(pos[:,0])<=1.045) and pos[:,2].min()>-2.24 and pos[:,2].max()<2.26
        else:
            assert abs(pos[:,1].min()+RADIUS)<.012


def make(lod=0):
    """Return body and wheel as two lists of (swatch, positions, normals, uv, triangles)."""
    if lod not in (0,1):
        raise ValueError('Expected LOD 0 or 1')
    import os
    cached = Path(os.environ.get('C17_CARGO_FIXTURES',ROOT.parents[1]/'inputs'))/'SimCrew/armored'/f'lod{lod}.npz'
    return read(cached if cached.is_file() else ROOT/f'lod{lod}.npz')

if __name__=='__main__':
    prepare()
