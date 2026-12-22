"""Prepare local M1A1 cargo materials from the provided OBJ package.

Use textures.materials() for the material contract and build(output) for the DDS
and their sidecars. PNG previews in tex/ use OpenGL normals. Source images stay
in their original raster orientation. Use glTF u,1-v and REPEAT sampling.
"""
import json
import shutil
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
MODEL = HERE/'B/model'
SRC = MODEL/'textures'
PREVIEW = HERE/'tex'
CUTOFF = .43
# Avoid duplicating the five materials sharing one turret atlas.
NAMES = {
    'm1a1_abrams_body': 'BODY',
    'm1a1_abrams_turret': 'TURRET',
    'm1a1_abrams_body_add': 'SKIRTS',
    'm1a1_abrams_gun': 'GUN',
    'm1a1_abrams_ammo_box': 'BOX',
    'mg_browning_m1919a4_ammo': 'BELT',
    'mg_browning_m2hb_ammo': 'BOX2',
    'mg_browning_m2hb': 'M2',
    'mg_m240': 'M240',
    'net_c': 'MESH_C',
    'net_l': 'MESH_L',
    'net_f': 'MESH_F',
    'headlight_glass': 'LAMP',
    'optic_glass_c': 'OPTIC',
    'smooth_barrel_a': 'SLEEVE',
    'us_m1a1_hc_abrams_phys_track': 'SHOE',
    'us_m1a1_hc_abrams_track': 'TRACK',
}


def sources():
    blocks = (MODEL/'M1A1.mtl').read_text(encoding='utf8').split('newmtl ')[1:]
    for block in blocks:
        material, *lines = block.splitlines()
        maps = dict(s.split(None, 1) for s in lines if s.startswith('map_'))
        albedo = Path(maps['map_Kd']).name
        alpha = Path(maps['map_d']).name if maps.get('map_d') else None
        # Some duplicated source blocks reference absent alternative specular
        # maps. Choose the matching atlas by albedo file instead of map_Ks.
        key, = [k for k in NAMES if albedo.startswith(k + '_c')]
        name = NAMES[key]
        if name == 'LAMP' and alpha:
            name = 'LENS'
        props = dict(stem='RR17_M1_' + name, mask=bool(alpha),
                     normal=name not in {'OPTIC','SLEEVE'})
        yield material.strip(), props, key, albedo, alpha


def materials():
    return {uid: props for uid, props, *_ in sources()}


def image(filename, mode='RGB'):
    with Image.open(SRC/filename) as im:
        return im.convert(mode)


def decimate(im, side):
    ratio = min(1., side/max(im.size))
    return im.resize(tuple(round(x*ratio) for x in im.size),Image.Resampling.LANCZOS) if ratio < 1 else im


def pixels(arr):
    return Image.fromarray(np.rint(np.clip(arr,0,255)).astype('uint8'))


def paint(albedo, category):
    # Lift the dark export's warm CARC paint for enclosed-bay light while
    # retaining rubber, graphics, dust and shading from the source.
    rgb = np.asarray(albedo, dtype=np.float32)
    red, green, blue = np.moveaxis(rgb,-1,0)
    if category in {'BODY', 'SKIRTS', 'TURRET', 'GUN'}:
        sand = np.clip((red-blue-4)/17,0,1)*np.clip((green-34)/49,0,1)
        lifted = rgb*(1.045+np.array([.475,.406,.309],dtype=np.float32)*sand[...,None])
        return pixels(lifted - .57*np.maximum(0,lifted-203))
    if category in {'MESH_C','MESH_L','MESH_F'}:
        return pixels(rgb*np.array([1.63,1.48,1.21],np.float32))
    if category in {'TRACK','SHOE'}:
        return pixels(rgb*1.12)
    return albedo


def make_previews(spec):
    props,key,albedo,alpha = spec
    stem = props['stem']
    name = stem.removeprefix('RR17_M1_')
    base = paint(image(albedo),name)
    if alpha:
        mask=image(alpha,'L')
        assert mask.size == base.size
        base.putalpha(mask)
    images={'ALBD':base}
    ao_name=key+'_ao_ao.jpg'
    if not (SRC/ao_name).is_file():
        ao_name=key+'_n_ao.jpg'
    spec_map = decimate(image(key+'_n_s.jpg','L'),1024)
    size=spec_map.size
    ao = np.asarray(image(ao_name,'L').resize(size, Image.Resampling.BILINEAR),dtype=np.float32)
    specular=np.asarray(spec_map, dtype=np.float32)
    # COMP encodes AO, roughness, metallic in RGB. The source color already
    # carries broad cavity shading, so soften the lowest AO values.
    occ = 94 + .63*ao
    rough = 208 - .47*specular
    metal = .38*np.maximum(specular-55,0)
    if name in {'LAMP','LENS','OPTIC'}:
        rough.fill(55 if name!='LAMP' else 100)
        metal.fill(24)
    elif name in {'TRACK','SHOE','M2','M240','BELT','BOX2','SLEEVE'}:
        metal = np.clip(24 + .75*specular,25,184)
        rough = np.maximum(80,rough-17)
    elif name.startswith('MESH_'):
        rough = np.maximum(147,rough)
        metal = np.minimum(45,metal)
    images['COMP'] = pixels(np.stack((occ,rough,metal),axis=-1))
    if props['normal']:
        # Source RGB already has +Y down; normalize the JPEG and invert green
        # for Blender. The encoder restores +Y down for signed BC5.
        data=np.array(image(key+'_n_n.jpg'),dtype=np.float32)-127.5
        data[...,1]*=-1
        data[...,2]=np.maximum(data[...,2],20)
        data*=127.5/np.linalg.norm(data,axis=-1,keepdims=True)
        images['NORM']=pixels(data+127.5)
    paths=[]
    for kind,im in images.items():
        f=PREVIEW/(stem+'_'+kind+'.png')
        im.save(f,compress_level=2)
        paths.append((f,kind,im.size,props['mask'] and kind=='ALBD'))
    return paths


def verify(path,kind,size):
    data=path.read_bytes()
    w,h=size
    levels=max(w,h).bit_length()
    assert data[:4]==b'DDS ' and struct.unpack_from('<II',data,12)==(h,w)
    assert struct.unpack_from('<I',data,28)[0]==levels
    assert data[84:88]==dict(ALBD=b'DX10',COMP=b'DXT1',NORM=b'BC5S')[kind]
    if kind=='ALBD':
        assert struct.unpack_from('<I',data,128)[0]==98
    block=8 if kind=='COMP' else 16
    header=148 if kind=='ALBD' else 128
    assert len(data)-header==sum(max(1,w>>(m+2))*max(1,h>>(m+2))*block for m in range(levels))


def encode(job):
    dest,item=job
    src,kind,size,mask=item
    flags=['FL_BITMAP_COMPRESSION','FL_BITMAP_MIPMAP']
    if kind=='ALBD':
        args=['-f','BC7_UNORM','-dx10','-bc','q']
        flags+=['FL_BITMAP_QUALITY_HIGH']
        if mask:
            args+=['--keep-coverage',str(CUTOFF),'-sepalpha']
            flags+=['FL_BITMAP_MIPMAP_ALPHA_PRESERVATION']
    elif kind=='COMP':
        args=['-f','BC1_UNORM','-dx9']
        flags+=['FL_BITMAP_NO_GAMMA_CORRECTION','FL_BITMAP_METAL_ROUGH_AO_DATA']
    else:
        args=['-f','BC5_SNORM','-dx9','--invert-y']
        flags+=['FL_BITMAP_TANGENT_DXT5N','FL_BITMAP_NO_GAMMA_CORRECTION']
    out=dest/(src.stem+'.PNG.DDS')
    with TemporaryDirectory(dir=dest) as temp:
        cmd=['texconv','-y','-nologo','--ignore-srgb','--single-proc','-nogpu','-m','0',
             *args,'-o',str(temp),str(src)]
        result=subprocess.run(cmd,capture_output=True,text=True)
        if result.returncode:
            raise RuntimeError(f'{src.name} {result.stdout} {result.stderr}')
        dds=Path(temp)/(src.stem+'.dds')
        verify(dds,kind,size)
        dds.replace(out)
    meta=dict(Version=2,SourceFileDate=src.stat().st_mtime_ns//100+116444736000000000,Flags=flags)
    sidecar=Path(str(out)+'.json')
    sidecar.write_text(json.dumps(meta,separators=(',',':')),encoding='ascii')
    return out,sidecar


def build(dest,used=None):
    """Write only this model's DDS files; optionally filter by material stem."""
    dest=Path(dest)
    dest.mkdir(parents=True,exist_ok=True)
    PREVIEW.mkdir(exist_ok=True)
    if shutil.which('texconv') is None:
        raise RuntimeError('DirectXTex texconv is required in PATH')
    specs={props['stem']:(props,key,color,alpha)
           for uid,props,key,color,alpha in sources() if used is None or props['stem'] in used}
    jobs=[(dest,p) for spec in specs.values() for p in make_previews(spec)]
    with ThreadPoolExecutor(max_workers=3) as pool:
        return [p for pair in pool.map(encode,jobs) for p in pair]


if __name__=='__main__':
    results=build(HERE/'test_tex')
    print(len(materials()),'materials',len(results)//2,'textures',sum(x.stat().st_size for x in results),'bytes')
