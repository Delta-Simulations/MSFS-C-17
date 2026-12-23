"""Private SimCrew build. Bake each installed seated driver into the corresponding
truck frame. Human-library materials are shared with the in-model worker meshes.
Only local texture copies are prepared. No changes to the aircraft search paths.
"""
from copy import deepcopy
from functools import lru_cache
import numpy as np
from scipy.spatial.transform import Rotation
import pack
import art
import rigcheck

VARIANT=(1,2,2,1,1,2)
_TEXTURES={
    'BEACH2HEAD.PNG.DDS':'RR17_CAB_HEAD.PNG.DDS',
    'EYEZZ.PNG.DDS':'RR17_CAB_EYE.PNG.DDS',
    'SOLDIER_BODY_DIFFUSE.PNG.DDS':'RR17_CAB_BODY.PNG.DDS',
    'USAF-DIGITAL-TIGER-STRIPE-BDU-CAMO-22-THUMB.JPG.DDS':'RR17_CAB_FABRIC.JPG.DDS',
}

def texture_files():
    """Return the eight package-relative additions and their source Paths."""
    src=rigcheck.PEOPLE/'ahqw Gal 1 Walk'/'texture'
    result={}
    for source,name in _TEXTURES.items():
        for suffix in ('','.json'):
            path=src/(source+suffix)
            assert path.is_file(),path
            result[pack.AIR/'Texture'/(name+suffix)]=path
    return result

@lru_cache(6)
def _person(i):
    assert 0<=i<len(VARIANT)
    # Person reads the installed human library and the previous SimCrew wrapper.
    manifest=pack.read(pack.ROOT/'changes.json')
    rel=rigcheck.PEOPLE_ROOT/rigcheck.title(i)/'model'
    for file in ('Service.gltf','CrewMotion.bin'):
        orig=rigcheck.OUT/rel/file
        assert pack.sha(orig)==manifest[(rel/file).as_posix()]['after'],str(orig)
    return rigcheck.Person(i)

def material(n,i,materialIndex):
    """Return an ASOBO material index for rigcheck.Person(i), i=0..5."""
    variant=VARIANT[i]
    key=f'RR17_CAB_V{variant}_M{int(materialIndex)}'
    if key in n.swatches:
        return n.swatches[key]
    c=_person(i)
    mat=deepcopy(c.g['materials'][int(materialIndex)])
    mat['name']=key
    pbr=mat['pbrMetallicRoughness']
    if 'baseColorTexture' in pbr:
        source=c.materials[int(materialIndex)][1]
        filename=_TEXTURES[source.name.upper()]
        assert texture_files()[pack.AIR/'Texture'/filename].resolve()==source
        # Leave UseOnlyFilenameForImageURI untouched on both original aircraft.
        # Reuse a texture when both uniforms reference the same camo swatch.
        lookup=('RR17_CAB_DDS',filename)
        if lookup not in n.swatches:
            image=n.put('images',dict(uri=filename,name=filename.split('.')[0],
                                       extras='ASOBO_image_converted_meta'))
            n.swatches[lookup]=n.put('textures',dict(extensions={'MSFT_texture_dds':{'source':image}}))
        pbr['baseColorTexture']['index']=n.swatches[lookup]
    idx=n.put('materials',mat)
    n.swatches[key]=idx
    return idx

def _parts(n,i):
    c=_person(4+i)
    # The cab node also contains character scale. Invert only the vehicle
    # translation and rotation to preserve this scale exactly once.
    tracks={path:v for node,path,v in c.tracks if c.n[node]['name'].endswith('_cab')}
    key=len(tracks['translation'])-1
    origin=tracks['translation'][key]
    inv=Rotation.from_quat(tracks['rotation'][key]).inv()
    skin,_=c.solve(key)
    out=[]
    for part,world in zip(c.parts,c.points(key),strict=True):
        pos=inv.apply(world-origin)
        # Normals use the inverse transpose of the blended skin matrix. This
        # keeps smooth shading, including arm and leg bends at the wheel.
        transform=(skin[part['joints'],:3,:3]*part['weights'][:,:,None,None]).sum(1)
        normal=inv.apply(np.einsum('nji,nj->ni',np.linalg.inv(transform),part['norm']))
        normal/=np.linalg.norm(normal,axis=1,keepdims=True)
        assert np.isfinite(normal).all()
        mid=int(part['mat'][0])
        assert np.all(part['mat']==mid)
        name=f'RR17_CAB_V{i+1}_M{mid}'
        idx=material(n,4+i,mid)
        assert n.swatches[name]==idx
        # The optimized source uses clockwise winding. art.mesh takes CCW
        # and restores the simulator convention as it writes its indices.
        out.append((name,pos,normal,part['uv'],part['tri'][:,[0,2,1]]))
    allpos=np.vstack([x[1] for x in out])
    assert allpos.min(0)[1]>.81 and allpos.max(0)[1]<1.70
    assert allpos[:,0].min()>.17 and allpos[:,0].max()<.61
    assert allpos[:,2].min()>.03 and allpos[:,2].max()<.78
    return out

def build(n,i):
    """Build one rigid mesh for truck i=0 or 1 before Native.repack()."""
    assert i in (0,1)
    return art.mesh(n,f'RR17_CabDriver{i+1}',_parts(n,i))
