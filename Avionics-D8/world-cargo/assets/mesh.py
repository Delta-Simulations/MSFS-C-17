"""MSFS VTX2 geometry tools. Coordinates in metres, +Y up, -Z aft."""
import json
from pathlib import Path
from math import sin,cos,tau
import numpy as np
from vtx2 import encode, decode

# Linear color factors. Use a small number of opaque materials, batched per model.
PALETTE = {
    'Canvas': ([.275, .171, .081], .96, 0),
    'Struts': ([.425, .308, .163], .82, 0),
    'Harness': ([.046, .053, .032], .84, 0),
    'Hardware': ([.273, .277, .244], .47, .63),
    'Tag': ([.755, .693, .485], .89, 0),
    'Nylon': ([.155, .175, .083], .86, 0),
    'Seams': ([.099, .113, .045], .85, 0),
    'Lines': ([.472, .465, .331], .85, 0),
}


def normalize(v):
    return v / np.linalg.norm(v)


class Mesh:
    def __init__(self):
        self.faces = {}

    def face(self, color, a, b, c, d=None):
        points = [a,b,c] if d is None else [a,b,c,d]
        v = np.array(points, dtype=np.float64)
        norm = normalize(np.cross(v[1]-v[0], v[2]-v[0]))
        points, normals, indices = self.faces.setdefault(color, ([], [], []))
        n = len(points)
        points.extend(v)
        normals.extend([norm] * len(v))
        indices.extend([n, n+1, n+2])
        if d is not None:
            indices.extend([n, n+2, n+3])

    def box(self, color, center, size):
        c, r = np.array(center), np.array(size)*.5
        for axis in range(3):
            u, v, w = np.roll(np.diag(r), -axis, axis=0)
            for side in [1, -1]:
                o = c + side*u
                a = side*v
                self.face(color, o-a-w, o+a-w, o+a+w, o-a+w)

    def cord(self, color, start, end, radius, sides=3):
        p, q = np.array(start), np.array(end)
        axis = normalize(q-p)
        ref = [0,1,0] if abs(axis[1]) < .94 else [0,0,1]
        x = normalize(np.cross(axis,ref))
        y = np.cross(axis,x)
        rim = [radius*(cos(i*tau/sides)*x + sin(i*tau/sides)*y) for i in range(sides)]
        for i, a in enumerate(rim):
            b = rim[(i+1)%sides]
            self.face(color, p+a, p+b, q+b, q+a)

    def gltf(self, name):
        data = bytearray()
        root = dict(asset={'version':'2.0','generator':'RR17 original cargo visuals'},
                    scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=name,mesh=0)],
                    meshes=[dict(name=name,primitives=[])], materials=[], accessors=[], bufferViews=[])
        def pack(array, indices=False, bounds=False):
            a = np.array(array, dtype='<u2' if indices else '<f4')
            assert np.isfinite(a).all()
            data.extend(b'\0'*(-len(data)%4))
            root['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes,
                                            target=34963 if indices else 34962))
            data.extend(a.tobytes())
            item = dict(bufferView=len(root['bufferViews'])-1,componentType=5123 if indices else 5126,
                        count=len(a), type='SCALAR' if indices else 'VEC3')
            if bounds:
                item.update(min=a.min(0).tolist(), max=a.max(0).tolist())
            root['accessors'].append(item)
            return len(root['accessors'])-1
        for color,(points,normals,indices) in self.faces.items():
            assert max(indices) < len(points) <= 65535
            tint,rough,metal = PALETTE[color]
            root['materials'].append(dict(name=color,doubleSided=color in ('Nylon','Seams'),
                pbrMetallicRoughness=dict(baseColorFactor=tint+[1],roughnessFactor=rough,metallicFactor=metal)))
            root['meshes'][0]['primitives'].append(dict(
                attributes={'POSITION':pack(points,bounds=True),'NORMAL':pack(normals)},
                indices=pack(indices,indices=True),material=len(root['materials'])-1,mode=4))
        data.extend(b'\0'*(-len(data)%4))
        root['buffers'] = [dict(byteLength=len(data),uri=name+'.bin')]
        return encode(root, data)

    def quantized(self):
        # Bake intermediate positions to float32 and normals to signed bytes.
        # The rig and the deployed payload share this exact coordinate space.
        result = Mesh()
        g, blob = self.gltf("intermediate")
        for pos,normal,tri,k in decode(g,blob):
            result.faces[g["materials"][k]["name"]] = pos,normal,tri.ravel().tolist()
        return result


def crate(m):
    # One common shell for all three stages so the orientation and base never change.
    for x in [-.495,0,.495]:
        m.box('Harness',(x,.046,0),(.152,.092,1.197))
    m.box('Hardware',(0,.112,0),(1.24,.04,1.24))
    m.box('Harness',(0,.164,0),(1.218,.064,1.218))
    m.box('Canvas',(0,.755,0),(1.124,1.118,1.124))
    m.box('Struts',(0,1.332,0),(1.152,.036,1.152))
    for x in [-.53,.53]:
        for z in [-.53,.53]:
            m.box('Struts',(x,.755,z),(.096,1.118,.096))
    for y in [.245,.74,1.265]:
        m.box('Struts',(0,y,0),(1.152,.069,1.152))
    for y in [.462,1.05]:
        m.box('Harness',(0,y,0),(1.17,.035,1.17))
    for offset in [-.335,.335]:
        # Two webbing loops each way, with stainless ratchet plates.
        m.box('Harness',(offset,.751,0),(.065,1.238,1.184))
        m.box('Harness',(0,.756,offset),(1.184,1.248,.065))
        for s in [-1,1]:
            m.box('Hardware',(offset,.62,s*.597),(.082,.126,.018))
            m.box('Hardware',(s*.597,.62,offset),(.018,.126,.082))
            for y in [.606,.643]:
                m.box('Harness',(offset,y,s*.607),(.059,.017,.007))
                m.box('Harness',(s*.607,y,offset),(.007,.017,.059))
    for side in [-1,1]:
        m.box('Tag',(.04,.923,side*.567),(.345,.177,.008))
        for i,w in enumerate([.241,.19,.259]):
            m.box('Harness',(.018,.967-i*.045,side*.573),(w,.015,.005))
        for i in [-1,1]:
            m.cord('Harness',(side*.584,.21,i*.53),(side*.584,1.28,-i*.53),.015,4)
            m.cord('Harness',(i*.53,.21,side*.584),(-i*.53,1.28,side*.584),.015,4)


def shell(m, lod):
    # Preserve the same footprint, skid plane, top and readable straps in flight
    # and after landing. A strap across the crown also reads from overhead.
    m.box('Canvas', (0, .674, 0), (1.205, 1.348, 1.205))
    if lod == 2:
        # Share the side and floor corners, but split off the four roof
        # normals so a sunlit roof stays bright at the far switch.
        points, normals, indices = m.faces['Canvas']
        roof = np.asarray(normals)[:, 1] > .5
        corners = np.column_stack([points, roof])
        unique, inverse = np.unique(corners, axis=0, return_inverse=True)
        p = unique[:, :3]
        n = p - [0, .674, 0]
        n[:, 1] = np.minimum(0, n[:, 1])
        n[unique[:, 3] > 0] = [0, 1, 0]
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        m.faces['Canvas'] = p, n, inverse.ravel()[indices].tolist()
    for axis in (0, 2):
        radius = np.eye(3)[axis] * .62
        half = np.cross([0, 1, 0], radius) * .144
        top = np.array([0, 1.38, 0])
        for side in (-1, 1):
            a, b = side * (radius - half), side * (radius + half)
            m.face('Harness', a, b, b + top, a + top)
    m.face('Harness', (-.09,1.38,-.62), (-.09,1.38,.62),
                      (.09,1.38,.62), (.09,1.38,-.62))


GUARD = 'RR17_ViewBounds'
HIDDEN = 'ASOBO_material_invisible'
def model(state):
    name = 'RR17_Pallet_' + state
    return Path('SimObjects/Misc') / name / 'model', name


def write_json(path, data):
    path.write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8',newline='\n')



PALETTE[GUARD] = ([0,0,0],1,0)


def payload(lod):
    m = Mesh()
    if lod == 0:
        crate(m)
    else:
        shell(m, lod)
    return m


def visibility(g, name=None):
    if name:
        g['extensionsUsed'].append('ASOBO_unique_id')
        g['nodes'][0].update(name=name,extensions={'ASOBO_unique_id':{'id':name}})
    for mat in g['materials']:
        if mat['name']==GUARD:
            g['extensionsUsed'].append(HIDDEN)
            mat.update(alphaMode='MASK',alphaCutoff=.5,extensions={HIDDEN:{}})
            mat['pbrMetallicRoughness']['baseColorFactor']=[0,0,0,0]


def save(folder, stem, g, data):
    folder.mkdir(parents=True, exist_ok=True)
    assert g['buffers']==[dict(byteLength=len(data),uri=stem+'.bin')]
    (folder/(stem+'.bin')).write_bytes(data)
    write_json(folder/(stem+'.gltf'),g)
