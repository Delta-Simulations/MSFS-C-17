"""RR17 geometry encoding for MSFS 4.8. Per-mesh vertex streams and local uint16 indices.

No external mesh or texture inputs. Each material has its own contiguous submesh. The API
produces legacy glTF with ASOBO_asset_optimized metadata, not a general Khronos interchange file.
"""
from copy import deepcopy
from struct import Struct

import numpy as np

FORMAT = 'ASOBO_asset_optimized'
VERTEX = Struct('<3f4b4b4e4e')
assert VERTEX.size == 36


def encode(g, blob):
    """Transcode a raw, untextured RR17 glTF in memory and verify every output triangle."""
    assert len(g['meshes']) == len(g['nodes']) == len(g['buffers']) == 1
    assert len(blob) == g['buffers'][0]['byteLength']
    name = g['meshes'][0]['name']
    out = deepcopy(g)
    out['extensionsUsed'] = [FORMAT]
    vertices, indices = bytearray(), bytearray()
    source = []

    def unpack(i, dtype, components):
        a = g['accessors'][i]
        view = g['bufferViews'][a['bufferView']]
        assert not a.get('byteOffset') and not view.get('byteStride')
        return np.frombuffer(blob, dtype, a['count']*components, view['byteOffset']).reshape(-1,components)

    attributes = {'POSITION':0, 'TANGENT':1, 'NORMAL':2, 'TEXCOORD_0':3, 'TEXCOORD_1':4, 'COLOR_0':5}
    primitives = out['meshes'][0]['primitives']
    for p in primitives:
        assert p['mode'] == 4
        pos = unpack(p['attributes']['POSITION'], '<f4', 3)
        normal = unpack(p['attributes']['NORMAL'], '<f4', 3)
        tri = unpack(p['indices'], '<u2', 1).reshape(-1,3)
        assert tri.max() < len(pos) == len(normal) <= 65535
        source.append((pos,normal,tri,p['material']))
        details = dict(PrimitiveCount=len(tri), VertexCount=len(pos),
                       UVLength=0, UV2Length=0, VertexType='VTX', VertexVersion=2)
        if vertices:
            details.update(BaseVertexIndex=len(vertices)//36, StartIndex=len(indices)//2)
        p.update(attributes=attributes, indices=6, extras={'ASOBO_primitive':details})
        # Use the least-aligned cardinal axis to avoid ill-conditioned tangent frames.
        ref = np.eye(3)[np.abs(normal).argmin(axis=1)]
        tangent = np.cross(ref,normal)
        tangent /= np.linalg.norm(tangent,axis=1,keepdims=True)
        for xyz, t, n in zip(pos,np.rint(127*tangent).astype('i1'),np.rint(127*normal).astype('i1')):
            vertices.extend(VERTEX.pack(*xyz,*t,127,*n,127,0,0,0,0,1,1,1,1))
        # ASOBO render triangles use opposite winding from standard glTF.
        indices.extend(tri[:,[0,2,1]].tobytes())

    xyz = np.vstack([s[0] for s in source])
    lo, hi = xyz.min(0).tolist(), xyz.max(0).tolist()
    out['asset']['extensions'] = {FORMAT:dict(MajorVersion=4, MinorVersion=8,
        BoundingBoxMin=lo, BoundingBoxMax=hi,
        UseCheckerboardMaterialForMissingTextures=True, UseOnlyFilenameForImageURI=True)}
    out['bufferViews'] = [
        dict(buffer=0,byteLength=len(vertices),byteStride=36,target=34962,name='BufferViewVertexND'),
        dict(buffer=0,byteLength=len(indices),byteOffset=len(vertices),target=34963,name='BufferViewIndexU16')]
    out['accessors'] = []
    for semantic,offset,kind,shape in [
        ('POSITION',0,5126,'VEC3'),('TANGENT',12,5120,'VEC4'),('NORMAL',16,5120,'VEC4'),
        ('TEXCOORD_0',20,5122,'VEC2'),('TEXCOORD_1',24,5122,'VEC2'),('COLOR_0',28,5123,'VEC4'),
    ]:
        a = dict(bufferView=0,componentType=kind,count=len(xyz),type=shape,name=name+'_vertices#0_'+semantic)
        if offset:
            a['byteOffset'] = offset
        else:
            a.update(min=lo,max=hi)
        out['accessors'].append(a)
    out['accessors'].append(dict(bufferView=1,componentType=5123,count=len(indices)//2,
                                 type='SCALAR',name=name+'_indices#1'))
    packed = bytes(vertices+indices)
    out['buffers'][0]['byteLength'] = len(packed)
    assert g['materials'] == out['materials']
    for raw, result in zip(source, decode(out,packed),strict=True):
        xyz, normal, tri, mat = raw
        pos, nrm, idx, material = result
        assert mat == material and np.array_equal(tri,idx) and np.array_equal(xyz,pos)
        assert np.max(abs(normal-nrm)) <= .007
    return out,packed


def decode(g,blob):
    """Independent readback. Turn the local clockwise indices back into glTF winding."""
    ext = g['asset']['extensions'][FORMAT]
    assert FORMAT in g['extensionsUsed'] and (ext['MajorVersion'],ext['MinorVersion']) == (4,8)
    assert len(g['buffers']) == 1 and len(blob)==g['buffers'][0]['byteLength']
    vb,ib = g['bufferViews'][:2]
    assert vb['buffer'] == ib['buffer'] == 0 and vb['target'] == 34962 and ib['target'] == 34963
    assert vb.get('byteOffset',0)==0 and vb['byteStride']==36 and vb['byteLength']==ib['byteOffset']
    assert len(g['meshes'])==len(g['nodes'])==1 and len(g['bufferViews'])==2
    assert len(g['accessors'])==7 and ib['byteOffset']+ib['byteLength']==len(blob)
    dtype = np.dtype([('pos','<f4',3),('tan','i1',4),('norm','i1',4),
                      ('uv','<f2',4),('color','<f2',4)])
    v = np.frombuffer(blob,dtype,count=vb['byteLength']//36)
    i = np.frombuffer(blob,'<u2',count=ib['byteLength']//2,offset=ib['byteOffset'])
    assert len(v)*36 == vb['byteLength'] and len(i)%3==0 and np.isfinite(v['pos']).all()
    assert np.all(v['uv']==0) and np.all(v['color']==1)
    assert np.all(v['tan'][:,3]==127) and np.all(v['norm'][:,3]==127)
    tan = v['tan'][:,:3].astype('f4')/127
    nrm = v['norm'][:,:3].astype('f4')/127
    assert np.max(abs((tan*nrm).sum(axis=1)))<.012
    for vectors in [tan,nrm]:
        assert np.max(abs(np.linalg.norm(vectors,axis=1)-1))<.007
    nrm /= np.linalg.norm(nrm,axis=1,keepdims=True)
    assert ext['BoundingBoxMin']==v['pos'].min(0).tolist()
    assert ext['BoundingBoxMax']==v['pos'].max(0).tolist()
    vertex = index = 0
    for n, mesh in enumerate(g['meshes']):
        a = g['accessors'][7*n:7*n+7]
        nv, ni = a[0]['count'], a[6]['count']
        assert [r.get('byteOffset',0) for r in a]==[36*vertex+d for d in (0,12,16,20,24,28)]+[2*index]
        yield from _decode_mesh(mesh, a, 7*n, v[vertex:vertex+nv], nrm[vertex:vertex+nv],
                                i[index:index+ni], len(g['materials']))
        vertex += nv
        index += ni
    assert vertex==len(v) and index==len(i)


def _decode_mesh(mesh,a,offset,v,nrm,i,materials):
    assert a[0]['min']==v['pos'].min(0).tolist() and a[0]['max']==v['pos'].max(0).tolist()
    assert [r['bufferView'] for r in a]==[0]*6+[1]
    assert [r['componentType'] for r in a]==[5126,5120,5120,5122,5122,5123,5123]
    assert [r['type'] for r in a]==['VEC3','VEC4','VEC4','VEC2','VEC2','VEC4','SCALAR']
    assert [r['count'] for r in a]==[len(v)]*6+[len(i)]
    base = start = 0
    for p in mesh['primitives']:
        assert p['mode']==4 and p['indices']==offset+6 and 0<=p['material']<materials
        assert p['attributes']==dict(zip(('POSITION','TANGENT','NORMAL','TEXCOORD_0','TEXCOORD_1','COLOR_0'),
                                        range(offset,offset+6)))
        meta = p['extras']['ASOBO_primitive']
        assert meta['VertexType']=='VTX' and meta['VertexVersion']==2
        assert meta.get('StartIndex',0)==start and meta.get('BaseVertexIndex',0)==base
        end = start + 3*meta['PrimitiveCount']
        limit = base + meta['VertexCount']
        assert start<end<=len(i) and base<limit<=len(v)
        idx = i[start:end].reshape(-1,3)
        assert idx.min()==0 and idx.max()==limit-base-1
        yield v['pos'][base:limit],nrm[base:limit],idx[:,[0,2,1]],p['material']
        base,start = limit,end
    assert start==len(i) and base==len(v)
