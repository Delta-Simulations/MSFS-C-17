"""Validate the three SDK-compiled models, then stage a Community package.

Usage: python tools/stage.py <path/to/compiled/rr88-c17-tunner>
The SDK-compiled inputs and the simulator's Community folder are read-only here.
"""
from pathlib import Path
from itertools import combinations
import hashlib
import json
import math
import shutil
import struct
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
NAME = 'rr88-c17-tunner'
VERSION = '0.2.3'
MODEL = Path('SimObjects/GroundVehicles/RR_Tunner60K/model')
MODULE = Path('modules/rr88_tunner.wasm')
STEMS = ('Tunner', 'Tunner_LOD01', 'Tunner_LOD02')
LIMITS = (35, 10, 0)
BOUNDS = [[-3., -.1, -8.], [3., 5., 32.]]
RAMP_LIP = 21.50 - 13.718  # local station of the measured level C-17 ramp lip
SLOTS = (8.97883, 6.45867, 3.91420)
NAMES = {'Tunner_Elevate', 'Tunner_Bridge', 'Tunner_Wheels',
         'Tunner_Handoff', 'Tunner_Transfer'} | {f'Tunner_Grade_{i}' for i in range(1, 7)}
WHEELS = {f'WHEEL_{s}{i}' for i in range(1, 6) for s in 'LR'}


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
            and f.name.lower() not in ('manifest.json', 'layout.json')]


def same(a, b, eps=2e-5):
    return len(a) == len(b) and all(abs(x-y) <= eps for x, y in zip(a, b))


def verify_xml(path):
    xml = ET.parse(path).getroot()
    lods = [(r.get('ModelFile', '').lower(), float(r.get('minSize'))) for r in xml.findall('LODS/LOD')]
    check(lods == [(s.lower()+'.gltf', n) for s,n in zip(STEMS, LIMITS)], 'Wrong LOD order, names or cutoffs')
    clips = xml.findall('Animation')
    check(len(clips) == len(NAMES) and {a.get('name') for a in clips} == NAMES, 'Unexpected XML clips')
    check(len({a.attrib['guid'] for a in clips}) == len(NAMES), 'Duplicate animation GUID')
    check(all(a.get('type') == 'Sim' and a.get('typeParam') == 'AutoPlay' and
              float(a.get('length')) == 100 for a in clips), 'Animation type or length')
    behaviors = xml.find('Behaviors')
    check(behaviors is not None, 'Missing Behaviors declaration')
    check(any(x.get('ModelBehaviorFile','').replace(chr(92),'/').lower() == 'asobo/generic.xml'
              for x in behaviors.findall('Include')), 'Missing generic behavior include')
    components = behaviors.findall('Component')
    check(len(components) == len(NAMES) and {x.get('ID') for x in components} == NAMES,
          'XML behavior/clip mismatch')
    codes = {'Tunner_Elevate': 'DECK_M, number) 1.4 - 1.2 / 100 * 0 max 100 min',
             'Tunner_Bridge': 'BRIDGE, number) 100 *', 'Tunner_Wheels': 'APPROACH, number) 100 *',
             'Tunner_Transfer': 'TRANSFER, number) 100 *', 'Tunner_Handoff': 'HANDOFF, number) 100 *'}
    codes.update({f'Tunner_Grade_{i}': f'SLOPE_{i}, number) 0.65 + 1.3 / 100 * 0 max 100 min'
                  for i in range(1,7)})
    for c in components:
        tag = c.get('ID')
        template = c.find('UseTemplate')
        check(c.get('UpdateFrequencyPreset') == 'Asobo_FrequentWhenSmall', f'{tag} update preset')
        check(template is not None and template.get('Name') == 'ASOBO_GT_Anim_Code' and
              template.findtext('ANIM_NAME') == tag and float(template.findtext('ANIM_LENGTH')) == 100,
              f'{tag} template')
        check(' '.join(template.findtext('ANIM_CODE','').split()) == '(L:RR_C17_TUNNER_'+codes[tag],
              f'{tag} controller binding')
    return xml.get('guid'), {a.get('name'): a.get('guid') for a in clips}


def floats(doc, blob, idx):
    a = doc['accessors'][idx]
    v = doc['bufferViews'][a['bufferView']]
    check(a['componentType'] == 5126 and a['count']>0 and 'sparse' not in a, f'Float accessor {idx}')
    count = {'SCALAR':1, 'VEC3':3, 'VEC4':4}[a['type']]
    unpack = struct.Struct('<'+'f'*count)
    stride = v.get('byteStride',unpack.size)
    offset = a.get('byteOffset',0)
    check(stride>=unpack.size and offset>=0 and offset+(a['count']-1)*stride+unpack.size<=v['byteLength'],
          f'Accessor {idx} outside buffer view')
    start = v.get('byteOffset',0)+offset
    rows = [unpack.unpack_from(blob,start+i*stride) for i in range(a['count'])]
    check(all(math.isfinite(x) for row in rows for x in row),f'Nonfinite values in accessor {idx}')
    return rows


def read_model(path):
    doc = read(path)
    blob = path.with_suffix('.bin').read_bytes()
    check(len(doc['buffers'])==1 and doc['buffers'][0]['uri'].lower()==path.with_suffix('.bin').name.lower()
          and len(blob)==doc['buffers'][0]['byteLength'],f'{path.name} external buffer')
    for v in doc['bufferViews']:
        off = v.get('byteOffset',0)
        check(v['buffer']==0 and off>=0 and v['byteLength']>0 and off+v['byteLength']<=len(blob),
              f'{path.name} buffer range')
    node_list = doc['nodes']
    nodes = {o['name']:o for o in node_list}
    check(len(nodes)==len(node_list)==76 and len(doc['meshes'])==53, f'{path.name} node or mesh count')
    check({o['mesh'] for o in node_list if 'mesh' in o} == set(range(53)), f'{path.name} missing geometry')
    root = doc['scenes'][doc.get('scene',0)]['nodes']
    check([node_list[i]['name'] for i in root]==['RampService'], f'{path.name} scene root')
    parents = {}
    for parent in node_list:
        for idx in parent.get('children',[]):
            child=node_list[idx]['name']
            check(child not in parents, f'{child} has two parents')
            parents[child]=parent['name']
    for child in nodes:
        cur=child
        for _ in nodes:
            if cur=='RampService':break
            cur=parents[cur]
        check(cur=='RampService',f'{child} unreachable')
    for child,parent in {'VehicleOrigin':'RampService','CHASSIS':'VehicleOrigin','LIFT':'VehicleOrigin',
                         'Elevator':'VehicleOrigin','DECK':'Elevator','BridgePlate':'DECK',
                         'Operator station':'DECK','Ramp operator':'DECK','MovingLoads':'Elevator'}.items():
        check(parents.get(child)==parent,f'{child} parent')
    for name in ('RampService','VehicleOrigin','CHASSIS','DECK','LIFT'):
        n=nodes[name]
        check('matrix' not in n and same(n.get('translation',[0]*3),[0]*3) and
              same(n.get('rotation',[0,0,0,1]),[0,0,0,1]) and same(n.get('scale',[1]*3),[1]*3),
              f'Unexpected root transform on {name}')
    check(len(doc['animations'])==len(NAMES) and {a['name'] for a in doc['animations']}==NAMES,
          f'{path.name} animation names')
    paths = {}
    for clip in doc['animations']:
        for c in clip['channels']:
            obj = node_list[c['target']['node']]['name']
            prop = c['target']['path']
            s=clip['samplers'][c['sampler']]
            times=floats(doc,blob,s['input'])
            keys=floats(doc,blob,s['output'])
            check(s.get('interpolation','LINEAR')=='LINEAR' and len(times)==len(keys)>1 and
                  all(len(t)==1 and abs(t[0]-i*(100/30)/(len(times)-1))<.00001
                      for i,t in enumerate(times)),f'{obj} {prop} clock')
            check(prop in ('translation','rotation','scale') and len(keys[0])==(4 if prop=='rotation' else 3),
                  f'{obj} channel shape')
            if prop=='rotation':
                check(all(abs(math.hypot(*q)-1)<1e-5 for q in keys),f'{obj} rotation norm')
            if prop=='scale':
                check(all(min(row)>0 for row in keys),f'{obj} nonpositive scale')
            check((obj,prop) not in paths and obj not in ('RampService','VehicleOrigin','CHASSIS','LIFT','DECK'),
                  f'{obj} duplicate or baked vehicle travel')
            paths[obj,prop]=(clip['name'],times,keys)
    check(len(paths)==107,f'{path.name} expected 107 distinct tracks, found {len(paths)}')
    # The SDK interleaves the per-mesh position streams. Different material
    # primitives can share an accessor, so visit every distinct one just once.
    def envelope(obj):
        primitives=doc['meshes'][nodes[obj]['mesh']]['primitives']
        ids={p['attributes']['POSITION'] for p in primitives}
        points=[p for idx in ids for p in floats(doc,blob,idx)]
        return [(min(a),max(a)) for a in zip(*points)]
    def key(obj,prop,tag,count):
        got,_,values=paths[obj,prop]
        check(got==tag and len(values)==count,f'{obj} {prop} expected {tag} × {count}')
        return values
    elev=key('Elevator','translation','Tunner_Elevate',2)
    check(same(elev[0],[0,-.22,0]) and same(elev[1],[0,.98,0]),'Lift stroke')
    parts={n for n,p in parents.items() if p=='LIFT'}
    check(len(parts)==28 and {obj for obj,prop in paths if obj in parts}==parts,'Missing articulated lift part')
    for (obj,prop),(tag,times,rows) in paths.items():
        if obj in parts:
            check(tag=='Tunner_Elevate' and len(times)==61,f'{obj} lift linkage')
    bridge=key('BridgePlate','translation','Tunner_Bridge',2)
    check(same(bridge[0],[0,1.525,6.72]) and same(bridge[-1],[0,1.602,7.49]),'Bridge actuation')
    widths,heights,extents=envelope('BridgePlate')
    reach=bridge[-1][2]+extents[1]
    stowed=bridge[0][2]+extents[1]
    deck_end=envelope('Conveyor')[2][1]
    check(2.67<widths[1]-widths[0]<2.71 and abs(extents[1]-.76)<.002 and
          stowed<=deck_end and bridge[-1][2]+extents[0]<=deck_end and
          .46<reach-RAMP_LIP<.48 and abs(bridge[-1][1]+heights[1]-1.62)<.012, 'Actual bridge geometry')
    wheel_turns=[];steer_peaks=[]
    for wh in sorted(WHEELS):
        pivot='Steer_'+wh
        check(parents[wh]==pivot and parents[pivot]=='CHASSIS', f'{wh} steering pivot')
        x,y,z=nodes[pivot]['translation']
        check(same((x,y,z),(1.675 if wh[6]=='L' else -1.675,.525,
                             [4.267,2.89,-1.52,-2.89,-4.267][int(wh[-1])-1])),f'{wh} axle')
        turns=key(pivot,'rotation','Tunner_Wheels',241)
        rolls=key(wh,'rotation','Tunner_Wheels',241)
        check(all(abs(q[0])+abs(q[2])<1e-6 for q in turns) and
              all(abs(q[1])+abs(q[2])<1e-6 for q in rolls),f'{wh} axes')
        yaw=[2*math.atan2(q[1],q[3]) for q in turns]
        check(abs(yaw[0])<1e-6 and min(yaw)<-.02 and max(yaw)>.02 and
              max(abs(v) for v in yaw[190:])<1e-6 and max(map(abs,yaw))<.2,f'{wh} steering and alignment')
        steer_peaks.append(math.degrees(max(map(abs,yaw))))
        deltas=[2*math.atan2(a[3]*b[0]-a[0]*b[3],a[3]*b[3]+a[0]*b[0]) for a,b in zip(rolls,rolls[1:])]
        check(all(.17<d<.22 for d in deltas) and 24<sum(deltas)*.525<24.25,f'{wh} rolling distance')
        wheel_turns.append(sum(deltas)/math.tau)
    hand=key('MovingLoads','scale','Tunner_Handoff',2)
    check(same(hand[0],[1]*3) and max(hand[1])<=.00002,'Pallet visibility handoff')
    loads=[]
    for i in range(6):
        obj='Cargo_'+str(i+1)
        group='Level_'+str(i+1)
        check(parents[obj]==group and parents[group]=='MovingLoads',f'{obj} parent')
        grade=key(group,'translation','Tunner_Grade_'+str(i+1),2)
        check(same(grade[0],[0,-.65,0]) and same(grade[-1],[0,.65,0]),f'{obj} pitch correction')
        p=key(obj,'translation','Tunner_Transfer',331)
        loads.append(p)
        dims=envelope(obj)
        check(all(same(pair,expect) for pair,expect in zip(dims,[(-.94,.94),(0,1.51),(-1.145,1.145)])),
              f'{obj} load envelope')
        check(same(p[0],[0,1.622,6.075-i*2.43]) and
              same(p[-1],[(-1)**i*1.08049,1.622,21.5+SLOTS[i//2]]),f'{obj} start or parked slot')
        check(all(a[2]<=b[2] and abs(a[0])<=abs(b[0]) and abs(a[1]-1.622)<1e-5
                  for a,b in zip(p,p[1:])),f'{obj} nonmonotonic route')
        check(all(-3<=x-.94 and x+.94<=3 and -8<=z-1.145 and z+1.145<=32 and
                  y+.98+.65+1.51<=5 for x,y,z in p),f'{obj} swept envelope')
    for rows in zip(*loads):
        for a,b in combinations(rows,2):
            check(abs(a[0]-b[0])>=1.88 or abs(a[2]-b[2])>=2.29,f'Pallet overlap {a} {b}')
    triangles=sum(p.get('extras',{}).get('ASOBO_primitive',{}).get('PrimitiveCount',
                  doc['accessors'][p['indices']]['count']//3) for m in doc['meshes'] for p in m['primitives'])
    details={'model':path.name,'meshes':len(doc['meshes']),'triangles':triangles,'tracks':len(paths),
             'rotation_turns':[min(wheel_turns),max(wheel_turns)],'max_steering_deg':max(steer_peaks),
             'bridge_width_m':widths[1]-widths[0],'bridge_tip_stowed_m':stowed,'bridge_tip_extended_m':reach,
             'deck_end_overlap_m':deck_end-bridge[-1][2]-extents[0],'guide_overlap_m':reach-RAMP_LIP,
             'c17_ramp_lip_m':RAMP_LIP,'c17_ramp_overlap_m':reach-RAMP_LIP,
             'bridge_surface_m':bridge[-1][1]+heights[1],
             'model_bounding_box_m':BOUNDS,'buffer_sha256':sha(path.with_suffix('.bin'))}
    return doc,parents,paths,details


def compare_tracks(reference, candidate, label):
    check(reference.keys()==candidate.keys(),f'{label} different animation targets')
    for key,(tag,times,poses) in reference.items():
        other,t2,p2=candidate[key]
        check(other==tag and times==t2 and poses==p2, f'{label} different {tag} data for {key}')


def inspect(produced):
    """Complete all checks against the current source before touching the output."""
    model=produced/MODEL
    source=ROOT/'PackageSources'/MODEL
    manifest=read(produced/'manifest.json')
    check(manifest.get('package_version')==VERSION and manifest.get('content_type')=='MISC',
          f'Expected SDK package {VERSION}')
    check((produced/MODULE).read_bytes()[:8]==b'\0asm\x01\0\0\0' and
          sha(produced/MODULE)==sha(ROOT/'PackageSources'/MODULE),'Compiled WASM does not match')
    expected={MODULE.as_posix(),(MODEL.parent/'sim.cfg').as_posix(),(MODEL/'model.cfg').as_posix(),
              (MODEL/'Tunner.xml').as_posix()} | {(MODEL/(stem+suffix)).as_posix()
                                                  for stem in STEMS for suffix in ('.bin','.gltf')}
    listing=index(produced)
    check(len(listing)==10 and {x['path'].lower() for x in listing}=={f.lower() for f in expected},
          f'Unexpected SDK files {listing}')
    sim=''.join((model.parent/'sim.cfg').read_text(encoding='utf-8-sig').lower().split())
    check('title=rr88tunner60k' in sim and 'distancetonotanimate=1500' in sim,'Vehicle title or animation distance')
    cfg=''.join((model/'model.cfg').read_text(encoding='utf-8-sig').lower().split())
    check('normal=tunner.xml' in cfg,'Vehicle model selection')
    check(verify_xml(model/'Tunner.xml')==verify_xml(source/'Tunner.xml'),'Compiled behavior GUIDs')
    docs=[]; lods=[]
    for i,stem in enumerate(STEMS):
        filename=stem+'.gltf'
        doc,parents,tracks,info=read_model(model/filename)
        _,sp,st,si=read_model(source/filename)
        check(sp==parents,f'{stem} compiled node hierarchy')
        compare_tracks(st, tracks, stem+' vs export')
        if i==0:
            base_parents=parents
            base_tracks=tracks
        else:
            check(base_parents==parents,f'{stem} node hierarchy differs')
            compare_tracks(base_tracks,tracks,stem+' vs LOD0')
        check(info['triangles']==si['triangles'] and info['triangles']>0,f'{stem} compiled triangle count')
        meta=doc['asset']['extensions']['ASOBO_asset_optimized']
        # World motion belongs to the SimObject. Compiled local bounds must
        # include the stowed tail and the entire path to both forward slots.
        for prop,bound in zip(('BoundingBoxMin','BoundingBoxMax'),BOUNDS):
            meta[prop]=bound.copy()
        info['min_size']=LIMITS[i]
        docs.append(doc)
        lods.append(info)
    check(lods[0]['triangles']>lods[1]['triangles']>lods[2]['triangles'],'LOD triangle order')
    return docs,lods,manifest


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python tools/stage.py <path to SDK-built rr88-c17-tunner>')
    produced=Path(sys.argv[1]).resolve()
    package=ROOT/'output/Community'/NAME
    check(produced.resolve()!=package.resolve() and package.resolve()==package,'Invalid staging path')
    docs,lods,manifest=inspect(produced)
    # Preserve existing kit artifacts outside this package. Never carry over
    # files from an earlier release that the new SDK build did not produce.
    expected={x['path'].lower() for x in index(produced)}
    extras={x['path'].lower() for x in index(package)}-expected
    check(not extras,f'Unexpected files in prior staging folder: {extras}')
    shutil.copytree(produced,package,dirs_exist_ok=True)
    for doc,detail in zip(docs,lods):
        f=package/MODEL/detail['model']
        f.write_bytes(json.dumps(doc,separators=(',',':'),allow_nan=False).encode('utf-8'))
        check(read(f)==doc,f'Final model write: {f.name}')
        detail['gltf_sha256']=sha(f)
    listing=index(package)
    check(len(listing)==10 and {x['path'].lower() for x in listing}==expected,'Unexpected staged files')
    for record in listing:
        f=Path(record['path'])
        if f.suffix.lower()!='.gltf':
            check(sha(package/f)==sha(produced/f),f'Changed SDK file: {f}')
    manifest['total_package_size']=str(sum(f['size'] for f in listing))
    save(package/'manifest.json',manifest)
    save(package/'layout.json',{'content':listing})
    check(read(package/'manifest.json')==manifest and index(package)==read(package/'layout.json')['content'],
          'Layout or manifest mismatch')
    hashes={p.relative_to(package).as_posix():sha(p) for p in sorted(package.rglob('*')) if p.is_file()}
    check(len(hashes)==len(listing)+2,'Package hash coverage')
    report={'package_version':VERSION,'simobject_sha256':lods[0]['buffer_sha256'],
            'module_sha256':sha(package/MODULE),'model_meshes':53,'clips':len(NAMES),'tracks':lods[0]['tracks'],
            'lods':lods,'identical_animation_tracks':True,'model_root_travel':False,'wheels':10,
            'wheel_samples_per_lod':241,'pallet_samples':331,'pairwise_checks':331*15*len(lods),
            'model_bounding_box_m':BOUNDS,'indexed_files':len(listing),'package_sha256_by_file':hashes,
            'game_test':'pending','sdk_index':'generated after compile',
            'sdk_package_bytes':manifest['total_package_size']}
    save(ROOT/'output/validation.json',report)
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    main()
