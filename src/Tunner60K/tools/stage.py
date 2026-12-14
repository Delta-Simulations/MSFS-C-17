"""Validate the integrated aircraft build. Optionally extend vehicle culling bounds in a fresh build."""
from pathlib import Path
import hashlib
import json
import math
import argparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[3]
MODULE = Path('modules/rr88_tunner.wasm')
FLEET = [('','Tunner','',121),('_Lead','Lead',' Lead',121),('_Rear','Rear',' Rear',121),
         ('_A22','A22',' A22',113),('_A22_Rear','A22_Rear',' A22 Rear',110)]

def check(cond, message):
    if not cond:
        raise ValueError(message)

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def save(p, data):
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)+'\n', encoding='utf-8')

def read(p):
    return json.loads(p.read_bytes())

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
    # The rear truck's loads cross both decks and enter the aircraft.
    rear = 'Rear' in source.stem
    for prop, bound, combine in [('BoundingBoxMin',[-3.,-.2,-8.],min),
                                  ('BoundingBoxMax',[3.,6.,40. if rear else 33.],max)]:
        box[prop]=[combine(x,y) for x,y in zip(box[prop],bound)]
    return d,clips,sum(geometry.values())

def verify(produced,edition):
    source=ROOT/'PackageSources'
    manifest=read(produced/'manifest.json')
    check(manifest['content_type']=='AIRCRAFT' and (produced/'SimObjects/Airplanes/C17').is_dir(),'Expected a C-17 aircraft build')
    check(sha(produced/MODULE)==sha(source/'modules'/edition/MODULE.name),'Controller mismatch')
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
    actual={f.relative_to(produced).as_posix().lower() for f in
            (produced/'SimObjects/GroundVehicles').glob('RR_Tunner60K*/**/*') if f.is_file()}
    check(actual=={p.as_posix().lower() for p in expected-{MODULE}},'Missing or obsolete loader files')
    layout=read(produced/'layout.json')
    paths={r['path'].lower():r for r in layout['content']}
    check(len(paths)==len(layout['content']), 'Duplicate layout paths')
    check([x for x in paths if x.endswith('rr88_tunner.wasm')]==[MODULE.as_posix()],'Duplicate or missing Tunner controller')
    for file in expected:
        check(paths[file.as_posix().lower()]['size']==(produced/file).stat().st_size,'Layout size '+str(file))
    tablet=produced/'html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html'
    check(b'INDEPENDENT_SUPPORTED' in tablet.read_bytes(),'Missing updated Tunner tab')
    return models,details,manifest,layout,paths

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('edition',choices=['2020','2024'])
    parser.add_argument('aircraft',type=Path)
    parser.add_argument('--extend-bounds',action='store_true')
    args=parser.parse_args()
    produced=args.aircraft.resolve()
    models,details,manifest,layout,paths=verify(produced,args.edition)
    changes={k:v for k,v in models.items() if v!=read(produced/k)}
    if changes and not args.extend_bounds:
        raise SystemExit('Cargo outside default bounds. Run with --extend-bounds on a clean build before packaging.')
    if changes:
        check(not any(s.lower().startswith('community') for s in produced.parts),'Use a build outside Community')
        for path,model in changes.items():
            file=produced/path
            file.write_bytes(json.dumps(model,separators=(',',':'),allow_nan=False).encode('utf-8'))
            stat=file.stat()
            paths[path.as_posix().lower()].update(size=stat.st_size,date=116444736000000000+stat.st_mtime_ns//100)
        save(produced/'layout.json',layout)
        if 'total_package_size' in manifest:
            manifest['total_package_size']=str(sum(r['size'] for r in layout['content']))
            save(produced/'manifest.json',manifest)
        updated,*_=verify(produced,args.edition)
        check(all(read(produced/k)==v for k,v in updated.items()),'Invalid bounds')
    print('Verified MSFS',args.edition,'C-17 with',len(models),'models and',
          sum(r['channels'] for r in details.values()),'animation tracks.')

if __name__=='__main__':main()
