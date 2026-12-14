"""Check SDK geometry and clips against the source, then stage the loader package."""
from pathlib import Path
import hashlib
import json
import math
import shutil
import struct
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
NAME = 'rr88-c17-tunner'
MODULE = Path('modules/rr88_tunner.wasm')
FLEET = [('','Tunner','',121),('_Tandem','Tandem',' Tandem',242),('_A22','A22',' A22',223)]
VERSION = '0.2.4'

def check(cond, message):
    if not cond:
        raise ValueError(message)

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def save(p, data):
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)+'\n', encoding='utf-8')

def read(p):
    return json.loads(p.read_bytes())

def index(folder):
    return [{'path': f.relative_to(folder).as_posix(), 'size': f.stat().st_size,
             'date': 116444736000000000+f.stat().st_mtime_ns//100}
            for f in sorted(folder.rglob('*')) if f.is_file()
            and f.name.lower() not in ('manifest.json','layout.json')]

def tracks(path):
    d=read(path)
    blob=path.with_suffix('.bin').read_bytes()
    check(len(d['buffers'])==1 and d['buffers'][0]['byteLength']==len(blob) and
          d['buffers'][0]['uri'].lower()==path.with_suffix('.bin').name.lower(),'Buffer mismatch')
    for v in d['bufferViews']:
        off=v.get('byteOffset',0)
        check(v['buffer']==0 and off>=0 and v['byteLength']>0 and off+v['byteLength']<=len(blob),'Buffer range')
    def extract(i):
        a=d['accessors'][i]
        check(a['componentType']==5126 and a['count']>0, 'Animation accessor')
        view=d['bufferViews'][a['bufferView']]
        size={'SCALAR':4, 'VEC3':12, 'VEC4':16}[a['type']]
        start=view.get('byteOffset',0)+a.get('byteOffset',0)
        step=view.get('byteStride',size)
        check(step>=size and start+step*(a['count']-1)+size<=view.get('byteOffset',0)+view['byteLength'],'Animation range')
        return b''.join(blob[p:p+size] for p in range(start,start+step*a['count'],step))
    n=d['nodes']
    byname={o['name']:o for o in n}
    check(len(n)==len(byname),'Duplicate nodes')
    hierarchy={}
    for o in n:
        parent=o['name']
        for i in o.get('children',[]):
            check(n[i]['name'] not in hierarchy,'Duplicate parent')
            hierarchy[n[i]['name']]=parent
    clips={}
    for a in d['animations']:
        for c in a['channels']:
            tgt=c['target']
            j=(a['name'],n[tgt['node']]['name'],tgt['path'])
            check(j not in clips,'Duplicate channel')
            s=a['samplers'][c['sampler']]
            clips[j]=(s.get('interpolation','LINEAR'),extract(s['input']),extract(s['output']))
    shapes={}
    for k,o in byname.items():
        if 'mesh' not in o:continue
        ps=d['meshes'][o['mesh']]['primitives']
        triangles=sum(p.get('extras',{}).get('ASOBO_primitive',{}).get('PrimitiveCount',
                        d['accessors'][p['indices']]['count']//3) for p in ps)
        check(triangles>0,'Empty mesh')
        shapes[k]=triangles
    rest={k:tuple(float(x) for prop,v in [('translation',[0]*3),('rotation',[0,0,0,1]),('scale',[1]*3)]
                  for x in o.get(prop,v)) for k,o in byname.items()}
    return d,clips,hierarchy,shapes,rest

def compare(source,compiled,count):
    src,orig,parents,shapes,rest=tracks(source)
    d,clips,hierarchy,geometry,poses=tracks(compiled)
    check(orig==clips and len(clips)==count,f'Animation mismatch {compiled.name}')
    check(parents==hierarchy and rest.keys()==poses.keys(),f'Model hierarchy {compiled.name}')
    check(geometry==shapes,f'Triangle counts {compiled.name} '+str([k for k in shapes if geometry.get(k)!=shapes[k]][:6]))
    for name,p in rest.items():
        check(all(math.isclose(x,y,abs_tol=1e-5) for x,y in zip(p,poses[name])),f'Node pose {name}')
    box=d['asset']['extensions']['ASOBO_asset_optimized']
    # Keep the rear end of the second vehicle and all cargo in the culling bounds.
    for prop, bound, combine in [('BoundingBoxMin',[-3.,-.2,-23.5 if count>121 else -8.],min),
                                  ('BoundingBoxMax',[3.,6.,33.],max)]:
        box[prop]=[combine(x,y) for x,y in zip(box[prop],bound)]
    return d,clips,sum(geometry.values())

def verify(produced):
    source=ROOT/'PackageSources'
    manifest=read(produced/'manifest.json')
    check(manifest.get('package_version')==VERSION and manifest['content_type']=='MISC','Unexpected SDK version')
    check(sha(produced/MODULE)==sha(source/MODULE),'Controller mismatch')
    expected={MODULE}
    models={}
    details={}
    for suffix,name,title,count in FLEET:
        vehicle=Path('SimObjects/GroundVehicles')/('RR_Tunner60K'+suffix)
        folder=vehicle/'model'
        cfg=(produced/vehicle/'sim.cfg').read_text(encoding='utf-8-sig')
        check('title=RR88 Tunner 60K'+title in cfg.splitlines(),'SimObject title '+name)
        expected.update([vehicle/'sim.cfg',folder/'model.cfg',folder/'Tunner.xml'])
        def definition(base):
            x=ET.parse(base/folder/'Tunner.xml').getroot()
            return [(e.tag,sorted(e.attrib.items()),(e.text or '').strip()) for e in x.iter()]
        check(definition(source)==definition(produced),name+' model behaviors')
        previous=None
        for lod in ('','_LOD01','_LOD02'):
            gltf=folder/(name+lod+'.gltf')
            expected.update([gltf,gltf.with_suffix('.bin')])
            model,animation,triangles=compare(source/gltf,produced/gltf,count)
            if previous:
                check(animation==previous[0] and triangles<previous[1],'LOD mismatch '+gltf.name)
            previous=(animation,triangles)
            models[gltf]=model
            details[gltf.name]={'triangles':triangles,'channels':len(animation),'clips':len(model['animations'])}
    check({p.as_posix().lower() for p in expected}=={r['path'].lower() for r in index(produced)},'Unexpected SDK files')
    return models,details,manifest

def main():
    if len(sys.argv)!=2:raise SystemExit('python tools/stage.py <compiled rr88-c17-tunner folder>')
    produced=Path(sys.argv[1]).resolve()
    package=ROOT/'output/Community'/NAME
    check(produced!=package and not package.exists(),'Use a fresh output folder')
    models,details,manifest=verify(produced)
    shutil.copytree(produced,package)
    for gltf,d in models.items():
        (package/gltf).write_bytes(json.dumps(d,separators=(',',':'),allow_nan=False).encode('utf-8'))
    records=index(package)
    check(len(records)==28,'Package file count')
    manifest['total_package_size']=str(sum(r['size'] for r in records))
    save(package/'manifest.json',manifest)
    save(package/'layout.json',{'content':records})
    check(index(package)==read(package/'layout.json')['content'],'Layout write')
    hashes={p.relative_to(package).as_posix():sha(p) for p in sorted(package.rglob('*')) if p.is_file()}
    save(ROOT/'output/validation.json',dict(package_version=VERSION,models=details,package_sha256_by_file=hashes))
    print('Verified',len(hashes),'files,',len(models),'SDK models and',sum(r['channels'] for r in details.values()),'animation tracks.')

if __name__=='__main__':main()
