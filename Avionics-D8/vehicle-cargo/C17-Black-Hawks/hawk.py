"""Read the offline Delta UH-60 exterior model into static local transport meshes."""
import json
from ship import COMMUNITY
from functools import lru_cache
import numpy as np
from scipy.spatial.transform import Rotation

ROOT=COMMUNITY/'deltasimulations-uh60/SimObjects/Airplanes/UH60/model'

@lru_cache(maxsize=1)
def _gltf():
    return json.loads((ROOT/'UH60M_LOD00.gltf').read_text('utf-8-sig'))

def model(variant):
    if variant not in ('soar','dap'):
        raise ValueError('Expected "soar" or "dap"')
    return _gltf()

def _raw(variant,gear=None,interior=False):
    g=json.loads((ROOT/"UH60Mint_LOD00.gltf").read_text("utf-8-sig")) if interior else model(variant)
    data=(ROOT/g['buffers'][0]['uri']).read_bytes()
    def attr(i):
        a=g['accessors'][i]
        b=g['bufferViews'][a['bufferView']]
        width={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        typ=np.dtype({5126:'<f4',5123:'<u2',5120:'i1',5122:'<f2'}[a['componentType']])
        return np.ndarray((a['count'],width),dtype=typ,buffer=data,
            offset=a.get('byteOffset',0)+b.get('byteOffset',0),
            strides=(b.get('byteStride',typ.itemsize*width),typ.itemsize))
    # DeltaSim_Variants_Template and MH60M / MH60MDAP model XMLs control visibility.
    omit=set(('Ski_L Ski_C Ski_R Variant_EIBF 60M_Flir HH60M_Livery_Nose 60M_SealedGunnerDoor '
         'Stock_Tail_Antenna Base_Rear_Antenna GunFiring_Flame GunFiring_Flame_2 HH60W_Static '
         'HH60W_Extended_Fuel GAU-21_L MG_MOUNT_L MG_MOUNT_R GunFiring_Flame_3 GunFiring_Flame_4 '
         'FrontChaff_MLG Nose_MWS Rear_ANAVR2_Mounts ANAVR2_MLG Bubble_Window HIRSS_Main '
         'Env_Occluder Firetank_Belly CARGO_HELPER').split())
    omit.update(['Stub_Pylon','NormalPylonStubs_MH60M'] if variant=='dap' else ['DAP_BASE'])
    pose={}
    if gear is not None:
        for anim in g['animations']:
            if anim['name'] not in ('l_gear','r_gear','c_gear'): continue
            for c in anim['channels']:
                values=attr(anim['samplers'][c['sampler']]['output'])
                u=(len(values)-1)*gear
                j=int(u)
                pose.setdefault(c['target']['node'],{})[c['target']['path']]=values[j]+(u-j)*(values[min(j+1,len(values)-1)]-values[j])
    def visit(i,P):
        node={**g['nodes'][i],**pose.get(i,{})}
        name=node['name']
        if name in omit or 'blur' in name.lower() or 'skin' in node: return
        A=np.eye(4)
        A[:3,:3]=Rotation.from_quat(node.get('rotation',(0,0,0,1))).as_matrix()*node.get('scale',1)
        A[:3,3]=node.get('translation',0.)
        A=P@A
        if 'mesh' in node and (i in _CABIN if interior else i not in _SKIP):
            B=A[:3,:3]
            for p in g['meshes'][node['mesh']]['primitives']:
                a=p['attributes']
                ext=p['extras']['ASOBO_primitive']
                start=ext.get('StartIndex',0)
                f=attr(p['indices'])[start:start+3*ext['PrimitiveCount']].astype(np.int32).reshape(-1,3)
                select,f=np.unique(f,return_inverse=True)
                f=f.reshape(-1,3)
                if np.linalg.det(B)>0:
                    f=f[:,[0,2,1]]
                v=attr(a['POSITION'])[select]@B.T+A[:3,3]
                n=attr(a['NORMAL'])[select,:3]@np.linalg.inv(B)
                n/=np.maximum(1e-10,np.linalg.norm(n,axis=1,keepdims=True))
                uv=attr(a['TEXCOORD_0'])[select].astype(np.float32)
                yield i,name,p['material'],v,f,n,uv
        for c in node.get('children',[]): yield from visit(c,A)
    for i in g['scenes'][g['scene']]['nodes']: yield from visit(i,np.eye(4))

# Blank displays and an unoccupied cabin read better behind the glazing on an airlift load.
# IDs on the left belong to UH60Mint. IDs on the right reuse the exterior palette.
_CABIN={
    1:38,2:38,8:51,10:7,23:51,24:7,25:7,27:7,91:51,95:51,96:7,97:7,98:51,100:7,
    195:7,199:7,200:7,217:51,224:7,225:51,497:7,500:7,
    1504:7,1508:7,1532:51,1542:7,1547:7,1565:51,1597:51,1609:53,1610:53,
}
# The outboard halves, their discharge wicks and formation strips fold together.
_STAB={509,511,512,514}
_SKIP={58,59,76,77,94,95,112,113,508,510,513,655,656,657,658,659}
_MATERIAL_SKIP={1,2,8,16,30,31,44,49,75,107,108}

def _surface(label,m,points,triangles):
    triangles=np.asarray(triangles,dtype=np.int32)
    xyz=np.asarray(points,dtype=np.float64)[triangles]
    n=np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
    n/=np.linalg.norm(n,axis=1,keepdims=True)
    # Box-projected UVs are sufficient for the solid dark metal finishes.
    uv=np.stack((xyz[:,:,0]+xyz[:,:,2]*.5,xyz[:,:,1]+xyz[:,:,2]*.5),axis=2)
    return label,m,xyz.reshape(-1,3),np.arange(triangles.size,dtype=np.int32).reshape(-1,3),np.repeat(n,3,0),uv.reshape(-1,2).astype(np.float32)

def _pin(label,m,a,b,r,count=10):
    direction=np.subtract(b,a)
    direction/=np.linalg.norm(direction)
    t=np.eye(3)[abs(direction).argmin()]
    u=np.cross(t,direction)
    u/=np.linalg.norm(u)
    w=np.cross(direction,u)
    theta=np.arange(count)[:,None]*2*np.pi/count
    ring=r*(np.cos(theta)*u+np.sin(theta)*w)
    pts=np.vstack((ring+a,ring+b,a,b))
    faces=[]
    for i in range(count):
        j=(i+1)%count
        faces.extend(((i,j,i+count),(j,j+count,i+count),(i,2*count,j),(i+count,j+count,2*count+1)))
    return _surface(label,m,pts,faces)

# Coordinates in the source helicopter before its weight-on-wheels attitude.
_CHORD=np.array([0.,1.,1.])/np.sqrt(2.)
def _hinge(side):
    return np.array([side*.197,.340,-9.342])

def _stow_panels(v,n,f):
    # One mesh contains BOTH panels. Hinge each about its own swept root
    # chord, leaving the centre section, actuator and tail pylon in place.
    assert np.all(np.ptp(np.sign(v[f,0]),axis=1)==0)
    for side in (-1,1):
        sel=side*v[:,0]>0
        pivot=_hinge(side)
        fold=Rotation.from_rotvec(_CHORD*np.deg2rad(side*88.)).as_matrix()
        v[sel]=(v[sel]-pivot)@fold.T+pivot
        n[sel]=n[sel]@fold.T

def _hinges():
    for side in (-1,1):
        for along in (-.27,.105):
            c=_hinge(side)+along*_CHORD
            yield _pin('Stabilator_hinge',51,c-.064*_CHORD,c+.064*_CHORD,.033)
            yield _pin('Stabilator_pin',41,c-.072*_CHORD,c+.072*_CHORD,.015,8)
            yield _pin('Stabilator_bracket',51,c+[side*.063,.008,-.008],c+[-side*.052,-.043,.043],.025,8)

def _scissor(node):
    # Two opposed pairs on the canted tail shaft. Index their yokes as
    # units, keeping the blade, grip and pitch links together in each pair.
    center=np.asarray(node['translation'])
    frame=Rotation.from_quat(node['rotation']).as_matrix()
    for second,angle in enumerate((-30.,60.)):
        turn=Rotation.from_euler('x',angle+(2.3 if second else .4),degrees=True).as_matrix()
        R=frame@turn@frame.T
        yield R,center-R@center-second*.078*frame[:,0]

def _airlift(variant):
    g=model(variant)
    if g['nodes'][525]['name']!='RearTailFold' or g['nodes'][820]['name']!='DAP_BASE':
        raise ValueError('Unexpected Delta UH60 version. Check hinge IDs before exporting.')
    hub=g['nodes'][34]
    if hub['name']!='REAR ROTOR HELPER' or g['nodes'][514]['name']!='Stab':
        raise ValueError('Unexpected Delta UH60 tail nodes')
    pairs=list(_scissor(hub))
    for i,name,m,v,f,n,uv in _raw(variant,.98):
        if i in _SKIP or m in _MATERIAL_SKIP: continue
        if i==788: uv.fill(0.)  # Untextured metal. Delta's source UVs exceed the normal tile range.
        if i==470: # Long antenna above the vertical fin, separate island on TailDetails
            keep=(v[f,1].max(axis=1)<3.)
            select,remap=np.unique(f[keep],return_inverse=True)
            v,n,uv,f=v[select],n[select],uv[select],remap.reshape(-1,3).astype(np.int32)
        if i in _STAB:
            _stow_panels(v,n,f)
        if i<32:
            turn,offset=pairs[(i//8)%2]
            v=v@turn.T+offset
            n=n@turn.T
        yield name,m,v,f,n,uv
    yield from _hinges()
    for i,name,m,v,f,n,uv in _raw(variant,interior=True):
        if i in _CABIN:
            yield 'Cabin_'+name,_CABIN[i],v,f,n,uv

def _attitude(rows):
    tires={name:v for name,m,v,f,n,uv in rows if name in ('Tire_new.001','Tire_new.002','REAR_WHEEL_STILL')}
    front=np.vstack((tires['Tire_new.001'],tires['Tire_new.002']))
    rear=tires['REAR_WHEEL_STILL']
    angle=0.
    for _ in range(5):
        att=Rotation.from_euler('x',angle).as_matrix()
        d=(front@att.T)[:,1].min()-(rear@att.T)[:,1].min()
        angle+=d/(front[:,2].mean()-rear[:,2].mean())
    return att,-(front@att.T)[:,1].min()

def parts(variant):
    """Yield name, exterior material, vertices, CCW triangles, normals, UVs. Y up, nose +Z."""
    rows=list(_airlift(variant))
    att,h=_attitude(rows)
    for name,m,v,f,n,uv in rows:
        yield name,m,v@att.T+[0.,h,0.],f,n@att.T,uv

if __name__=='__main__':
    for variant in ('soar','dap'):
        mesh=list(parts(variant))
        xyz=np.vstack([p[2] for p in mesh])
        print(variant,sum(len(p[3]) for p in mesh),xyz.min(0).round(4),xyz.max(0).round(4))
        for name,m,v,f,n,uv in mesh:
            assert np.isfinite(v).all() and np.isfinite(n).all() and np.isfinite(uv).all()
            assert f.min()>=0 and f.max()<len(v)
            if name in ('Tire_new.001','Tire_new.002','REAR_WHEEL_STILL','Tail.001') or v[:,1].max()>3.52:
                print(name,v.min(0).round(3),v.max(0).round(3))
