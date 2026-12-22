from pathlib import Path
from scipy.spatial.transform import Rotation
import numpy as np
import json,sys,os,hashlib,shutil,struct
import xml.etree.ElementTree as ET
import surfaces,ship,geo,clearance
ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent/'C17-Abrams/Rigged/SimCrew'
sys.path.insert(0,str(BASE))
import pack,art
from pack import MODEL,AIR,XML
COMMUNITY=ship.COMMUNITY
STAGE=ship.STAGE
PAINT=AIR/'Texture'
PREFIX=surfaces.PREFIX
M1='(L:RR17_M1_ACTIVE, bool)'
LOAD='(L:RR17_H60_LOAD, number)'
CH=LOAD+' 0 !='
def gate_for(name):
    preset=1 if '_DAP_' in name else 2
    return (f'{LOAD} {preset} == {M1} ! and '
            '(A:PAYLOAD STATION WEIGHT:3, pounds) 12511 - abs 1 < and '
            '(A:PAYLOAD STATION WEIGHT:4, pounds) 12511 - abs 1 < and')

BEGIN = '<!-- RR17 M1A1 cargo -->'
END = '<!-- /RR17 M1A1 cargo -->'

def write(dest,rel,data):
    f=dest/rel
    assert ROOT in f.parents and dest in f.parents and f.resolve()==f and not f.is_symlink()
    f.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data,dict):
        data=json.dumps(data,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
    if not f.is_file() or f.read_bytes()!=data:
        f.write_bytes(data)

def baseline():
    assert __debug__ and not (ROOT/'backup').exists(), 'Never overwrite an previous build'
    for name in ('C17int.gltf','C17int_LOD01.gltf','C17int_LOD01.bin','RR17Cockpit.bin','C17INT.xml'):
        path=MODEL/name
        if pack.sha(COMMUNITY/path)!=ship.MODELS[path.as_posix()]:
            raise RuntimeError(f'Offline ApronFix baseline changed: {path}')

def visibility(names):
    content=(COMMUNITY/XML).read_bytes().decode('utf-8')
    before,separator,rest=content.partition(BEGIN)
    model,ending,after=rest.partition(END)
    assert separator and ending and BEGIN not in after and CH not in content
    assert (before+after).count(M1+' !')==58
    def gate(body):
        return body.replace(M1+' !', M1+' '+CH+' or !')
    # A quick placement reserves ACTIVE before the station writes. Never
    # draw vehicles at their animated start points during these few frames.
    quick='(L:RR17_M1_QUICK, bool)'
    assert model.count('</VISIBILITY_CODE>')==12
    model=model.replace('</VISIBILITY_CODE>',' '+quick+' ! and</VISIBILITY_CODE>')
    native='(A:SIM ON GROUND, bool) and (&gt;L:RR17_M1_NATIVE, number)'
    assert model.count(native)==1
    model=model.replace(native,quick+' ! and '+native)
    start=M1+' (L:RR17_M1_SECURE, number) ! and'
    assert model.count(start)==1
    model=model.replace(start,start+' '+quick+' ! and')

    entries=''.join(f'''    <Component ID="{name}" Node="{name}">
      <UseTemplate Name="ASOBO_GT_Visibility">
        <VISIBILITY_CODE>{gate_for(name).replace('<','&lt;')}</VISIBILITY_CODE>
      </UseTemplate>
    </Component>
''' for name in names)
    out=gate(before)+BEGIN+model+END+'\r\n'+entries.replace('\n','\r\n')+gate(after)
    root=ET.fromstring(out)
    assert [e.attrib['Node'] for e in root.iter('Component') if e.get('Node','').startswith(PREFIX)]==names
    assert out.count(M1+' '+CH+' or !')==58
    return out.encode('utf-8')


def check_lod(g,b,lod,plan):
    names=list(plan)
    # Verify every native triangle against source geometry and every previous
    # accessor's bytes, including the original animations, after repacking.
    old=pack.read(COMMUNITY/MODEL/pack.NAMES[lod])
    original=(COMMUNITY/MODEL/old['buffers'][0]['uri']).read_bytes()
    for k in ('nodes','meshes','accessors','textures','materials','images'):
        assert g[k][:len(old[k])]==old[k],k
    assert g['animations']==old['animations'] and len(g['bufferViews'])==len(old['bufferViews'])
    assert len(b)==g['buffers'][0]['byteLength'] and len(b)%4==0
    for prev,cur in zip(old['bufferViews'],g['bufferViews']):
        i=prev.get('byteOffset',0);j=cur.get('byteOffset',0);size=prev['byteLength']
        assert size<=cur['byteLength'] and j+cur['byteLength']<=len(b)
        assert original[i:i+size]==b[j:j+size]
    def array(i,dt,size):
        a=g['accessors'][i]
        view=g['bufferViews'][a['bufferView']]
        stride=view.get('byteStride',np.dtype(dt).itemsize*size)
        return np.ndarray((a['count'],size),dt,b,view.get('byteOffset',0)+a.get('byteOffset',0),
                          strides=(stride,np.dtype(dt).itemsize))
    idx={node['name']:j for j,node in enumerate(g['nodes']) if node.get('name','').startswith(PREFIX)}
    assert list(idx)==names
    assert list(idx.values())==g['scenes'][0]['nodes'][-len(names):]
    prevmesh={}
    for key,(origin,rot,tag,parts) in plan.items():
        node=g['nodes'][idx[key]]
        assert node['translation']==origin and node['rotation']==rot and node['extensions']['ASOBO_unique_id']['id']==key
        if tag in prevmesh:
            assert node['mesh']==prevmesh[tag]
            continue
        prevmesh[tag]=node['mesh']
        mesh=g['meshes'][node['mesh']]
        for p,(m,v,normals,uv,faces) in zip(mesh['primitives'],parts,strict=True):
            e=p['extras']['ASOBO_primitive']
            assert e['VertexType']=='VTX' and e['VertexCount']==len(v)<=65535
            begin=e.get('BaseVertexIndex',0); start=e.get('StartIndex',0)
            a=p['attributes']
            indices=array(p['indices'],'<u2',1)[start:start+e['PrimitiveCount']*3].reshape(-1,3)
            assert np.array_equal(indices,faces[:,[0,2,1]])
            assert g['accessors'][a['POSITION']]['count']<=65535
            xyz=array(a['POSITION'],'<f4',3)[begin:begin+len(v)]
            assert np.allclose(xyz,v,rtol=1.e-6,atol=1.e-6)
            u=array(a['TEXCOORD_0'],'<f2',2)[begin:begin+len(v)]
            assert np.array_equal(u,uv.astype('<f2'))
            normalsOut=array(a['NORMAL'],'i1',4)[begin:begin+len(v),:3]/127.
            assert np.allclose(np.linalg.norm(normalsOut,axis=1),1,atol=.008)
            expected=surfaces.mat(m)
            result=g['materials'][p['material']]
            assert expected['name']==result['name']
            for left,right in [(expected,result),(expected['pbrMetallicRoughness'],result['pbrMetallicRoughness'])]:
                for k,a in left.items():
                    if k.endswith('Texture'):
                        s=g['textures'][right[k]['index']]['extensions']['MSFT_texture_dds']['source']
                        assert g['images'][s]['uri']==surfaces.filename(a['index'])
    assert len(prevmesh)==len(g['meshes'])-len(old['meshes'])
    assert len(set(prevmesh.values()))==len(prevmesh)
    print('PASS',pack.NAMES[lod],len(plan),'nodes,',len(prevmesh),'unique meshes, existing streams and animation channels preserved',flush=True)
def plan_for(batches):
    plan={}
    for variant in ('dap','soar'):
        poses=clearance.poses(variant)
        assert len(poses)==2
        for slot,(xyz,yaw) in enumerate(poses,1):
            idx=0
            for group in ['common',variant,variant+'Tiedown'+str(slot)]:
                for j,batch in enumerate(batches[group]):
                    rot=Rotation.from_euler('y',yaw,degrees=True).as_quat().tolist()
                    name=PREFIX+variant.upper()+'_%d_%02d'%(slot,idx)
                    plan[name]=(list(map(float,xyz)),rot,(group,j),batch)
                    idx+=1
    return plan
def stage(lod,batches):
    plan=plan_for(batches)
    pack.SRC=COMMUNITY
    n=pack.Native(pack.NAMES[lod],lod)
    g=n.g
    bounds=g['asset']['extensions']['ASOBO_asset_optimized']
    mats={r[0] for xyz,rot,tag,rows in plan.values() for r in rows}
    images=surfaces.register(n,mats)
    mesh={}
    for name,(xyz,rot,tag,rows) in plan.items():
        if tag not in mesh:
            mesh[tag]=art.mesh(n,PREFIX+tag[0].upper()+'_Geo%02d'%tag[1],rows)
        n.node(name,mesh=mesh[tag],translation=xyz,rotation=rot)
        pts=Rotation.from_quat(rot).apply(np.vstack([row[1] for row in rows]))+xyz
        bounds['BoundingBoxMin']=np.minimum(bounds['BoundingBoxMin'],pts.min(0)).tolist()
        bounds['BoundingBoxMax']=np.maximum(bounds['BoundingBoxMax'],pts.max(0)).tolist()
    n.repack()
    g['buffers'][0]['byteLength']=len(n.b)
    check_lod(g,n.b,lod,plan)
    write(STAGE,MODEL/pack.NAMES[lod],g)
    write(STAGE,MODEL/g['buffers'][0]['uri'],n.b)
    return list(plan),images
def validate(levels):
    names=None
    for lod,batches in enumerate(levels):
        plan=plan_for(batches)
        if names is None:names=list(plan)
        assert names==list(plan)
        g=pack.read(STAGE/MODEL/pack.NAMES[lod])
        check_lod(g,(STAGE/MODEL/g['buffers'][0]['uri']).read_bytes(),lod,plan)
    xml=ET.parse(STAGE/XML)
    gates={e.attrib['Node']:e.find('.//VISIBILITY_CODE').text for e in xml.iter('Component') if e.get('Node','').startswith(PREFIX)}
    assert gates=={name:gate_for(name) for name in names}
    assert (STAGE/XML).read_bytes()==visibility(names)
    print('PASS placement, load selection and readback on both model levels.')
def build():
    baseline()
    levels=geo.lods()
    groups=[stage(lod,batches) for lod,batches in enumerate(levels)]
    assert groups[0]==groups[1]
    names,images=groups[0]
    for k in sorted(images):
        texture=PAINT/surfaces.filename(k)
        assert not (COMMUNITY/texture).exists()
        data,meta=surfaces.encode(k)
        write(STAGE,texture,data)
        write(STAGE,Path(str(texture)+'.json'),meta)
        assert (STAGE/texture).read_bytes()==data
    write(STAGE,XML,visibility(names))
    baseline()
    print('Staged',len(images),'DDS mip chains and metadata')
    validate(levels)
if __name__=='__main__':build()
