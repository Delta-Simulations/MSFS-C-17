"""Pack the local soldier_tac.glb PBR materials onto one MSFS material.

Source: Military tactical suit (LowPolyGameReady), DanlyVostok
https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Changes: remap UVs, consolidate material maps, bake roughness/metallic and
normal scale, filter/pad atlas edges and encode mipmapped MSFS textures.
No source model is written or modified. Run python soldier_tex.py to create
the previews in tex/ and the DDS assets plus matching sidecars in test_tex/.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import struct
import json
import io

import numpy as np
from PIL import Image
import textures

ROOT=Path(__file__).resolve().parent
SOURCE=ROOT/'soldier_tac.glb'
SIZE=2048
STEM='RR17_M1_TAC'
NAMES=('Mil_Suit_R5_Head','Mil_Suit_Pads__R5','Mil_Suit_R5_Puches',
       'Mil_Suit_R5__Plate','Mil_Suit_R5','GreenCap','HeadphonesT')
# Local UV ranges in this GLB fit in 0..1 across all 15 primitives. Keep
# dense cloth and face UVs in the highest precision region of half-float UVs.
# Slots contain a replicated 12 pixel border to isolate adjacent mip chains.
SLOTS=((0,1024,1024), (1024,1024,512), (1536,1024,512),
       (1024,0,1024), (0,0,1024), (1024,1536,512), (1536,1536,512))
PAD=12


def material(i,uv):
    """Return a Packer material and an independent, remapped glTF Nx2 UV array."""
    i=int(i)
    if not 0<=i<len(SLOTS):
        raise IndexError(f'Unknown soldier material index {i}')
    uv=np.asarray(uv,dtype=float)
    if uv.ndim!=2 or uv.shape[1]!=2 or not np.isfinite(uv).all():
        raise ValueError('Expected a finite Nx2 glTF UV array')
    if (uv < -1.e-6).any() or (uv > 1+1.e-6).any():
        raise ValueError('Soldier UVs require repeat sampling outside a single atlas tile')
    x,y,width=SLOTS[i]
    mapped=(np.array([x,y])+PAD+np.clip(uv,0,1)*(width-2*PAD))/SIZE
    return dict(stem=STEM,mask=False,normal=True,doubleSided=True),mapped


def source():
    raw=SOURCE.read_bytes()
    tag,version,size,js_size,kind=struct.unpack_from('<4sIII4s',raw)
    if tag!=b'glTF' or version!=2 or size!=len(raw) or kind!=b'JSON':
        raise ValueError('Expected a glTF 2.0 binary with embedded textures')
    g=json.loads(raw[20:20+js_size])
    bin_size,kind=struct.unpack_from('<I4s',raw,20+js_size)
    buf=memoryview(raw)[28+js_size:28+js_size+bin_size]
    assert kind==b'BIN\0' and len(buf)==bin_size
    assert tuple(m['name'] for m in g['materials'])==NAMES
    touched=set()
    total=0
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            a=g['accessors'][p['attributes']['TEXCOORD_0']]
            view=g['bufferViews'][a['bufferView']]
            assert a['type']=='VEC2' and a['componentType']==5126
            offset=view.get('byteOffset',0)+a.get('byteOffset',0)
            uv=np.ndarray((a['count'],2),'<f4',buffer=buf,offset=offset,strides=(view.get('byteStride',8),4))
            i=p['material']
            _,mapped=material(i,uv)
            x,y,width=SLOTS[i]
            local=mapped.astype('<f2').astype(float)*SIZE-(x,y)
            assert np.min(local)>=PAD-1 and np.max(local)<=width-PAD+1
            touched.add(i)
            total+=len(uv)
    assert len(touched)==len(SLOTS)
    print('Checked',total,'UVs across',len(touched),'materials',flush=True)
    return g,buf


def atlas(g,buf,kind):
    out=Image.new('RGB',(SIZE,SIZE))
    for m,(x,y,w) in zip(g['materials'],SLOTS,strict=True):
        pbr=m['pbrMetallicRoughness']
        length=w-2*PAD
        def pixels(info):
            if info.get('texCoord',0)!=0 or 'KHR_texture_transform' in info.get('extensions',{}):
                raise ValueError('Unexpected texture coordinates')
            tex=g['textures'][info['index']]
            src=tex.get('source',tex.get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
            view=g['bufferViews'][g['images'][src]['bufferView']]
            start=view.get('byteOffset',0)
            with Image.open(io.BytesIO(buf[start:start+view['byteLength']])) as im:
                return np.asarray(im.convert('RGB').resize((length,length),Image.Resampling.LANCZOS),np.float32)
        if kind=='ALBD':
            assert m.get('alphaMode','OPAQUE')=='OPAQUE'
            assert pbr.get('baseColorFactor',[1,1,1,1])==[1,1,1,1]
            rgb=pixels(pbr['baseColorTexture'])
        elif kind=='COMP':
            mr=pbr.get('metallicRoughnessTexture')
            rgb=pixels(mr) if mr else np.full((length,length,3),255.,np.float32)
            ao=m.get('occlusionTexture')
            if not ao:
                rgb[...,0]=255.
            else:
                if not mr or mr['index']!=ao['index']:
                    rgb[...,0]=pixels(ao)[...,0]
                rgb[...,0]=255.-ao.get('strength',1.)*(255.-rgb[...,0])
            rgb[...,1]*=pbr.get('roughnessFactor',1.)
            rgb[...,2]*=pbr.get('metallicFactor',1.)
        elif kind=='NORM':
            # GLB and Blender use +Y up. textures.encode flips green only
            # for MSFS and stores signed BC5 channels in the native DDS.
            info=m['normalTexture']
            normals=pixels(info)-127.5
            normals[...,:2]*=info.get('scale',1.)
            normals[...,2]=np.maximum(normals[...,2],.5)
            normals/=np.maximum(np.linalg.norm(normals,axis=-1,keepdims=True),1.e-6)
            rgb=(1.+normals)*127.5
        else:
            raise ValueError(kind)
        tile=np.pad(np.clip(np.rint(rgb),0,255).astype(np.uint8),
                    ((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
        assert tile.shape==(w,w,3)
        out.paste(Image.fromarray(tile),(x,y))
    return out


def build(dest=None):
    """Generate previews and DDS, returning Paths to the three DDS and sidecars."""
    if dest is None:dest=ROOT/'test_tex'
    dest=Path(dest)
    png=ROOT/'tex'
    png.mkdir(parents=True,exist_ok=True)
    dest.mkdir(parents=True,exist_ok=True)
    g,buf=source()
    def encode(kind):
        im=atlas(g,buf,kind)
        path=png/(STEM+'_'+kind+'.png')
        im.save(path,compress_level=2)
        print('Preview',path.name,flush=True)
        result=textures.encode((dest,(path,kind,im.size,False)))
        print('Verified',result[0].name,result[0].stat().st_size,flush=True)
        return result
    with ThreadPoolExecutor(max_workers=3) as pool:
        return [p for pair in pool.map(encode,('ALBD','COMP','NORM')) for p in pair]


if __name__=='__main__':
    build()
