"""Resolve Delta's two livery fallback chains from the local aircraft copy."""
import copy,struct,os,json
from pathlib import Path
from functools import lru_cache
import numpy as np
from ship import COMMUNITY
UH=COMMUNITY/'deltasimulations-uh60/SimObjects/Airplanes/UH60'
SOURCE=UH/'model/UH60M_LOD00.gltf'
PREFIX='RR17_H60_'
GLASS={37,42,43}
G= json.loads(SOURCE.read_bytes())
def texture(id):
    tx=G['textures'][id]
    assert tx.get('sampler',0)==0
    return tx['extensions']['MSFT_texture_dds']['source']
@lru_cache(None)
def file(k,variant='dap'):
    uri=G['images'][k]['uri']
    assert Path(uri).name==uri and uri.endswith('.DDS')
    dirs=['texture.160th','texture']
    if variant=='dap':dirs.insert(0,'texture.160thDap')
    source=next(UH/d/uri for d in dirs if (UH/d/uri).is_file())
    return source
def filename(k):
    return PREFIX+G['images'][k]['uri'].upper()
def encode(k):
    # Reuse the simulator's original BC mip levels, no recompression.
    p=file(k)
    assert file(k,'soar')==p
    data=p.read_bytes()
    assert data[:4]==b'DDS ' and len(data)>128
    flags=json.loads(Path(str(p)+'.json').read_bytes())
    assert flags['Version']==2
    w,h,pitch=struct.unpack_from('<III',data,12)
    assert w==h and (w&(w-1))==0
    count=struct.unpack_from('<I',data,28)[0]
    assert count==w.bit_length()
    bc=data[84:88]
    header=148 if bc==b'DX10' else 128
    if header==148:assert struct.unpack_from('<5I',data,128)==(98,3,0,1,0)
    block={b'DX10':16,b'DXT1':8,b'DXT5':16,b'BC5S':16,b'BC5U':16,b'ATI2':16}[bc]
    limit=2048 if k in (2,5,33,35,36,38,39) else 1024
    chunks=[max(1,w>>(j+2))**2*block for j in range(count)]
    assert len(data)==header+sum(chunks) and pitch==chunks[0],(p,len(data),chunks)
    skip=max(0,w.bit_length()-limit.bit_length())
    new=bytearray(data[:header])
    struct.pack_into('<III',new,12,w>>skip,w>>skip,chunks[skip])
    struct.pack_into('<I',new,28,count-skip)
    new.extend(data[header+sum(chunks[:skip]):])
    return new,Path(str(p)+'.json').read_bytes()
def mat(m):
    if m>=200:
        import covers, hardware
        label,srgb,metal,rough=(covers.MATERIALS if m>=220 else hardware.MATERIALS)[m]
        x=np.asarray(srgb)/255.
        linear=np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
        return dict(name=PREFIX+'Mat%03d'%m,doubleSided=True,
                    pbrMetallicRoughness=dict(baseColorFactor=linear.tolist()+[1.],
                        metallicFactor=metal,roughnessFactor=rough))
    src=copy.deepcopy(G['materials'][m])
    src['name']=PREFIX+'Mat%03d'%m
    # Avoid inheriting pilot rain FX or lit navigation bulbs inside the bay.
    src.pop('emissiveTexture',None);src.pop('emissiveFactor',None)
    src.pop('extras',None)
    if m in GLASS:
        src.update(alphaMode='BLEND',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.035,.057,.074,.47],metallicFactor=.12,roughnessFactor=.14))
    for block in [src,src.get('pbrMetallicRoughness',{})]:
        for key,d in list(block.items()):
            if key.endswith('Texture'):
                d['index']=texture(d['index'])
                assert d.get('texCoord',0)==0
    return src
def register(n,mats):
    ids={}
    for m in sorted(mats):
        a=mat(m)
        for block in [a,a.get('pbrMetallicRoughness',{})]:
            for key,d in list(block.items()):
                if not key.endswith('Texture'):continue
                k=d['index']
                if k not in ids:
                    name=filename(k)
                    i=n.put('images',dict(uri=name,name=name.split('.')[0],extras='ASOBO_image_converted_meta'))
                    ids[k]=n.put('textures',dict(extensions={'MSFT_texture_dds':{'source':i}}))
                d['index']=ids[k]
        for ext in a.get('extensions',{}):
            assert ext in G['extensionsUsed']
            if ext not in n.g['extensionsUsed']: n.g['extensionsUsed'].append(ext)
        n.swatches[m]=n.put('materials',a)
    return set(ids)
