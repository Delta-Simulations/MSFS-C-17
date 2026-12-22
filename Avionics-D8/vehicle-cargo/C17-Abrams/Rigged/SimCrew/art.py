"""MSFS native indexed streams for atlas-mapped objects; no new skins."""
from pathlib import Path
from collections import defaultdict
import numpy as np
from scipy.spatial.transform import Rotation as R
from pack import FIELDS,vert,ROOT,correct
from armored import armored_model
def surface(n,stem):
    if stem in n.swatches:return n.swatches[stem]
    if stem.startswith('#'):return n.material(stem)
    if stem=='RR17_Window':
        mat=dict(name=stem,doubleSided=True,alphaMode='BLEND',
            pbrMetallicRoughness=dict(baseColorFactor=[.047,.091,.113,.38],metallicFactor=.24,roughnessFactor=.15))
    else:
        def texture(kind):
            label=stem+'_'+kind
            i=n.put('images',dict(uri=label+'.PNG.DDS',name=label,extras='ASOBO_image_converted_meta'))
            return dict(index=n.put('textures',dict(extensions={'MSFT_texture_dds':{'source':i}})))
        pbr=dict(baseColorTexture=texture('ALBD'))
        mat=dict(name=stem,pbrMetallicRoughness=pbr,doubleSided=True)
        if stem=='RR17_RAMP':pbr.update(metallicFactor=0,roughnessFactor=.83)
        else:
            c=texture('COMP')
            pbr.update(metallicRoughnessTexture=c)
            mat.update(occlusionTexture=c,normalTexture=texture('NORM'))
    n.swatches[stem]=n.put('materials',mat)
    return n.swatches[stem]
def mesh(n,name,parts):
    vo=n.g['bufferViews'][n.vi]['byteLength']+len(n.vb)
    io=n.g['bufferViews'][n.ii]['byteLength']+len(n.ib)
    assert vo%36==io%4==0
    draws=[];vc=ic=0;allpos=[]
    for key,p,norm,uv,f in parts:
        use,ix=np.unique(f,return_inverse=True)
        ix=ix.reshape(-1,3).astype(int)
        pos=np.asarray(p[use],float)
        norm=np.asarray(norm[use],float)
        v=vert(pos,norm,np.asarray(uv[use],float),ix)
        assert np.isfinite(pos).all() and np.isfinite(uv[use]).all() and len(v)>0
        allpos.append(v['p'])
        e=dict(PrimitiveCount=len(ix),VertexCount=len(v),VertexVersion=2,VertexType='VTX',UVLength=1.,UV2Length=1.)
        if vc:e.update(BaseVertexIndex=vc,StartIndex=ic)
        draws.append((surface(n,key),e))
        vc+=len(v);ic+=ix.size
        n.vb.extend(v.tobytes())
        n.ib.extend(ix[:,[0,2,1]].astype('<u2').tobytes())
    assert 0<vc<65536 and len({m for m,e in draws})==len(draws),(name,vc)
    n.ib.extend(bytes(-len(n.ib)%4))
    attr={}
    pos=np.vstack(allpos)
    for tag,(offset,ct,kind) in FIELDS.items():
        a=dict(name=name+'_vertices#0_'+tag,bufferView=n.vi,byteOffset=vo+offset,count=vc,componentType=ct,type=kind)
        if tag=='POSITION':a.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
        attr[tag]=n.put('accessors',a)
    i=n.put('accessors',dict(name=name+'_indices#0',bufferView=n.ii,byteOffset=io,count=ic,componentType=5123,type='SCALAR'))
    return n.put('meshes',dict(name=name,primitives=[dict(attributes=attr,indices=i,material=m,mode=4,
        extras={'ASOBO_primitive':e}) for m,e in draws]))
def truck(n):
    body,wheel=armored_model.make(n.lod)
    return mesh(n,'RR17_Armoured_Body',body),mesh(n,'RR17_Armoured_Tire',wheel)
