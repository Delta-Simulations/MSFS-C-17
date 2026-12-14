"""Run via Blender 4.5 --background --factory-startup --python tools/export.py."""
from pathlib import Path
import json, bpy, numpy as np, math, uuid
from xml.sax.saxutils import escape
root=Path(__file__).resolve().parents[1]
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(root/'art'))
from rig import lift_pose
out=root/'PackageSources/SimObjects/GroundVehicles/RR_Tunner60K/model'
airdrop='airdrop' in sys.argv
tandem=airdrop or 'tandem' in sys.argv
if tandem: out=out.parent.parent/('RR_Tunner60K_A22' if airdrop else 'RR_Tunner60K_Tandem')/'model'
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
lod=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 0
assert lod in (0,1,2)
stem='Tunner' if not lod else 'Tunner_LOD0%d'%lod
if airdrop:
    from a22 import build_a22
    build_a22(lod)
else:
    from isu import build_isus
    build_isus(lod)
if tandem: stem=stem.replace("Tunner","A22" if airdrop else "Tandem")
for f in (('lod%d'%lod,) if lod else ('tunner_lift','cargo')):
    with bpy.data.libraries.load(str(root/'art'/(f+'.blend')),link=False) as (source,dest):
        dest.objects=list(source.objects)
    for obj in dest.objects:
        bpy.context.scene.collection.objects.link(obj)
if not lod:
    from wheel_marks import add_wheel_marks
    add_wheel_marks()
# Preserve the root of the sliding shoe, extend the nose to local station +8.25.
for vert in bpy.data.objects['BridgePlate'].data.vertices:
    vert.co.y*=.76/.39
bpy.context.view_layer.update()
d={'asset':{'version':'2.0','generator':'Roadrunner88 | C17 Tunner 60K'},'scene':0,'scenes':[{'nodes':[0]}],
   'nodes':[],'meshes':[],'materials':[],'animations':[],'bufferViews':[],'accessors':[]}
blob=bytearray()
def arr(values,kind='VEC3',index=False,bounds=False):
    blob.extend(bytes((-len(blob))%4))
    v=np.array(values,dtype='<u2' if index else '<f4')
    assert np.isfinite(v).all()
    ac=dict(bufferView=len(d['bufferViews']),componentType=5123 if index else 5126,count=len(v),type=kind)
    if bounds:
        ac.update(min=np.atleast_1d(v.min(0)).tolist(),max=np.atleast_1d(v.max(0)).tolist())
    d['bufferViews'].append(dict(buffer=0,byteLength=v.nbytes,byteOffset=len(blob)))
    d['accessors'].append(ac)
    blob.extend(v.tobytes())
    return len(d['accessors'])-1
def node(name,parent=None,**args):
    idx=len(d['nodes'])
    d['nodes'].append(dict(name=name,**args))
    if parent is not None:
        d['nodes'][parent].setdefault('children',[]).append(idx)
    return idx
matmap={}
def material(m):
    key=m.name
    if key not in matmap:
        matmap[key]=len(d['materials'])
        c=list(m.diffuse_color[:3])
        spec=dict(name=key,pbrMetallicRoughness=dict(baseColorFactor=c+[1],metallicFactor=m.metallic,roughnessFactor=m.roughness))
        if m.use_nodes:
            bs=m.node_tree.nodes.get('Principled BSDF')
            if bs and bs.inputs['Emission Strength'].default_value>0:
                spec['emissiveFactor']=[min(1,x*bs.inputs['Emission Strength'].default_value) for x in c]
        d['materials'].append(spec)
    return matmap[key]
# MSFS model coordinates are left/up/forward. Blender +Y faces the airplane.
def convert(v):
    return [-float(v[0]),float(v[2]),float(v[1])]
def mesh(o):
    m=o.data
    if not o.parent or o.parent.name!='LIFT':
        assert max(abs(i-1) for i in o.scale)<1e-5 and max(map(abs,o.rotation_euler))<1e-5, o.name
    m.calc_loop_triangles()
    faces=np.empty(len(m.loop_triangles)*3,np.int32)
    m.loop_triangles.foreach_get('loops',faces)
    faces=faces.reshape((-1,3))
    mi=np.empty(len(faces),np.int32)
    m.loop_triangles.foreach_get('material_index',mi)
    vn=np.empty(len(m.loops),np.int32)
    m.loops.foreach_get('vertex_index',vn)
    pos=np.empty(len(m.vertices)*3,np.float32)
    m.vertices.foreach_get('co',pos)
    pos=pos.reshape((-1,3))[vn][:,[0,2,1]]
    pos[:,0]*=-1
    nrm=np.empty(len(m.loops)*3,np.float32)
    m.corner_normals.foreach_get('vector',nrm)
    nrm=nrm.reshape((-1,3))[:,[0,2,1]]
    nrm[:,0]*=-1
    a=np.hstack((pos,nrm))
    primitives=[]
    for slot in np.unique(mi):
        flat=faces[mi==slot].ravel()
        for frag in range(0,len(flat),63000):
            v,ix=np.unique(a[flat[frag:frag+63000]],axis=0,return_inverse=True)
            assert len(v)<65535
            primitives.append(dict(attributes=dict(POSITION=arr(v[:,:3],bounds=True),NORMAL=arr(v[:,3:])),
                indices=arr(ix.ravel(),'SCALAR',True),material=material(m.materials[slot])))
    d['meshes'].append(dict(name=o.name,primitives=primitives))
    return len(d['meshes'])-1
codes={}
def keys(tag,expr,idx,prop,values):
    if tag not in codes:
        d['animations'].append(dict(name=tag,samplers=[],channels=[]))
        codes[tag]=expr
    a=next(a for a in d['animations'] if a['name']==tag)
    t=arr(np.linspace(0,100/30,len(values)),'SCALAR',bounds=True)
    sampler=dict(input=t,output=arr(values,'VEC4' if prop=='rotation' else 'VEC3'),interpolation='LINEAR')
    a['channels'].append(dict(sampler=len(a['samplers']),target=dict(node=idx,path=prop)))
    a['samplers'].append(sampler)
def slide(name,expr,idx,values):
    keys(name,expr,idx,'translation',values)
travel='(L:RR_C17_TUNNER_APPROACH, number) 100 *'
transfer='(L:RR_C17_TUNNER_TRANSFER, number) 100 *'
lift='(L:RR_C17_TUNNER_DECK_M, number) 1.4 - 1.2 / 100 * 0 max 100 min'
r=node('RampService')
truck=node('VehicleOrigin',r)  # Travel happens on the SimObject, never in the model.
level=node('Elevator',truck,translation=[0,-.22,0])
slide('Tunner_Elevate',lift,level,[[0,-.22,0],[0,.98,0]])
def wheel(o,parent):
    # The vehicle starts to the right, joins the centerline over 19 m and
    # travels straight for the final 5 m. Integrate the path of each wheel.
    x,z,_=o.location
    pivot=node('Steer_'+o.name,parent,translation=convert(o.location))
    idx=node(o.name,pivot)
    rolls=[]; turns=[]; angle=0.; last=None
    for d0 in np.linspace(0.,24.,241):
        u=min(1.,d0/19.)
        slope=-1.65/19.*30*u*u*(1-u)**2
        k=(-1.65/19.**2*60*u*(1-u)*(1-2*u))/(1+slope*slope)**1.5
        if tandem: slope=k=0.
        yaw=-math.atan2(z*k,1-x*k)
        speed=math.hypot(1.,slope)*math.hypot(1-x*k,z*k)
        if last is not None:angle+=.05*(last+speed)/.525
        turns.append([0.,math.sin(yaw/2),0.,math.cos(yaw/2)])
        rolls.append([math.sin(angle/2),0.,0.,math.cos(angle/2)])
        last=speed
    keys('Tunner_Wheels',travel,pivot,'rotation',turns)
    keys('Tunner_Wheels',travel,idx,'rotation',rolls)
    return idx
def attach(o,parent):
    child=wheel(o,parent) if o.name.startswith('WHEEL_') else node(o.name,parent,translation=convert(o.location))
    if o.type=='MESH':
        d['nodes'][child]['mesh']=mesh(o)
    if o.name=='BridgePlate':
        d['nodes'][child]['translation']=[0,1.525,6.72]
        slide('Tunner_Bridge','(L:RR_C17_TUNNER_BRIDGE, number) 100 *',child,[[0,1.525,6.72],[0,1.602,7.49]])
    if o.parent and o.parent.name=='LIFT':
        poses=[lift_pose(o.name,h) for h in np.linspace(1.40,2.60,61)]
        pos=[convert(q[0]) for q in poses]
        rot=[[-math.sin(q[1]/2),0,0,math.cos(q[1]/2)] for q in poses]
        scales=[[x,z,y] for _,_,(x,y,z) in poses]
        for j in range(1,len(rot)):
            if np.dot(rot[j-1],rot[j])<0: rot[j]=[-v for v in rot[j]]
        d['nodes'][child].update(translation=pos[0],rotation=rot[0],scale=scales[0])
        for prop,channel in [('translation',pos),('rotation',rot),('scale',scales)]:
            if channel[0]!=channel[-1]:
                keys('Tunner_Elevate',lift,child,prop,channel)
    for sub in o.children:
        attach(sub,child)
for name,parent in [('DECK',level),('CHASSIS',truck),('LIFT',truck)]:
    attach(bpy.data.objects[name],parent)
# Both truck chassis share geometry and have independent wheel and lift nodes.
# SimConnect drives the coupled pair as one rigid formation.
if tandem:
    from copy import deepcopy
    indices={}
    def duplicate(old,parent):
        obj=d['nodes'][old]
        i=node('Rear_'+obj['name'],parent,**{k:deepcopy(v) for k,v in obj.items() if k not in ('children','name')})
        indices[old]=i
        for child in obj.get('children',[]):duplicate(child,i)
        return i
    back=duplicate(truck,r)
    d['nodes'][back]['translation']=[0.,0.,-15.3]
    for clip in d['animations']:
        for chan in list(clip['channels']):
            n=chan['target']['node']
            if n in indices:
                dupe=deepcopy(chan)
                dupe['target']['node']=indices[n]
                clip['channels'].append(dupe)

def smooth(x):
    x=max(0,min(1,x))
    return x*x*(3-2*x)

def route(i,q,isu,aft):
    start=6.075-2.43*i
    if isu:
        x=.924032 if i%2==0 else -1.050115
        slots=(1.54317,-1.23832,-3.99767) if aft else (9.80843,7.02694,4.26759)
    else:
        x=1.08049 if i%2==0 else -1.08049
        slots=(1.33144,-1.25132,-3.85891) if aft else (8.97883,6.45867,3.91420)
    offset=15.3 if aft else 0.
    target=21.5+offset+slots[i//2]
    rem=target-start-(41 if aft else 33)*q
    gap=rem if rem>=.8 else (max(0,rem+.8)**2/3.2)
    fwd=target-gap
    return [x*smooth((fwd-offset-9.1)/4.25),1.622,fwd]

visible=[[1.]*3,[.00001]*3]
pallet_meshes={}
for aft in range(2 if tandem else 1):
    prefix='Rear_' if aft else ''
    command='REAR_' if aft else ''
    floor=indices[level] if aft else level
    handoff=node(prefix+'MovingLoads',floor)
    keys('Tunner_'+prefix+'Handoff','(L:RR_C17_TUNNER_'+command+'HANDOFF, number) 100 *',handoff,'scale',visible)
    if airdrop:
        slots=(9.031784,7.503193,5.999405,4.514254,2.980763,1.480690,
               -.016888,-1.481224,-2.973115,-4.507683,-6.066336)
        for row in range(5 if aft else 6):
            tilt=node(prefix+'Pair_'+str(row+1),handoff)
            slope=('SLOPE_' if aft else 'A22_GRADE_')+str(row+1)
            expr='(L:RR_C17_TUNNER_'+slope+', number) 0.65 + 1.3 / 100 * 0 max 100 min'
            slide('Tunner_'+prefix+'Grade_'+str(row+1),expr,tilt,[[0,-.65,0],[0,.65,0]])
            start=(3.80 if aft else 4.75)-1.90*row
            target=21.50+(15.30 if aft else 0.)+slots[row+(6 if aft else 0)]
            def line(q):
                remaining=target-start-(41 if aft else 33)*q
                return target-(remaining if remaining>=.8 else max(0,remaining+.8)**2/3.2)
            for side in range(2):
                i=row*2+side
                key='A22_Load_'+str(1+i%6)
                if key not in pallet_meshes:pallet_meshes[key]=mesh(bpy.data.objects[key])
                # Keep both bundles inside the narrow bridge and conveyor guides.
                poses=[]
                for q in np.linspace(0,1,411 if aft else 331):
                    y=line(q)
                    x=.69+.176355*smooth((y-(15.3 if aft else 0)-9.1)/4.25)
                    poses.append([(1 if side==0 else -1)*x,1.622,y])
                idx=node(prefix+'A22_'+str(i+1),tilt,mesh=pallet_meshes[key],translation=poses[0])
                slide('Tunner_'+prefix+'Transfer','(L:RR_C17_TUNNER_'+command+'TRANSFER, number) 100 *',idx,poses)
        continue
    for isu in (False,True):
        group=node(prefix+('Rigid' if isu else 'Pallets'),handoff)
        keys('Tunner_Cargo','(L:RR_C17_TUNNER_ACTIVE_CARGO, number) 100 *',group,'scale',visible[::-1] if isu else visible)
        for i in range(6):
            key=('ISU_' if isu else 'Cargo_')+str(i+1)
            if key not in pallet_meshes:pallet_meshes[key]=mesh(bpy.data.objects[key])
            tilt=node(prefix+'Level_'+key,group)
            expr='(L:RR_C17_TUNNER_SLOPE_%d, number) 0.65 + 1.3 / 100 * 0 max 100 min'%(i+1)
            if aft:
                expr='(L:RR_C17_TUNNER_PASS, number) 2 == if{ '+expr+' } els{ 50 }'
            slide('Tunner_'+prefix+'Grade_'+str(i+1),expr,tilt,[[0,-.65,0],[0,.65,0]])
            idx=node(prefix+key,tilt,mesh=pallet_meshes[key],translation=route(i,0,isu,aft))
            count=411 if aft else 331
            slide('Tunner_'+prefix+'Transfer','(L:RR_C17_TUNNER_'+command+'TRANSFER, number) 100 *',idx,
                  [route(i,q,isu,aft) for q in np.linspace(0,1,count)])
d['buffers']=[dict(uri=stem+'.bin',byteLength=len(blob))]
(out/(stem+'.bin')).write_bytes(blob)
(out/(stem+'.gltf')).write_text(json.dumps(d,separators=(',',':')),encoding='utf8')
def guid(s):
    if tandem: s=('a22.' if airdrop else 'tandem.')+s
    return '{'+str(uuid.uuid5(uuid.NAMESPACE_DNS,'rr88.cargo.'+s)).upper()+'}'
xml=['<ModelInfo version="1.1" guid="'+guid('Tunner')+'">','  <LODS>',
     '    <LOD minSize="35" ModelFile="Tunner.gltf"/>',
     '    <LOD minSize="10" ModelFile="Tunner_LOD01.gltf"/>',
     '    <LOD minSize="0" ModelFile="Tunner_LOD02.gltf"/>','  </LODS>']
if airdrop: xml=[line.replace('ModelFile="Tunner','ModelFile="A22') for line in xml]
elif tandem: xml=[line.replace('ModelFile="Tunner','ModelFile="Tandem') for line in xml]
for tag in codes:
    xml.append('  <Animation name="'+tag+'" guid="'+guid(tag)+'" type="Sim" typeParam="AutoPlay" length="100"/>')
xml.append('  <Behaviors>\n    <Include ModelBehaviorFile="Asobo\\Generic.xml"/>')
for tag,expr in codes.items():
    xml.append(f'    <Component ID="{tag}" UpdateFrequencyPreset="Asobo_FrequentWhenSmall"><UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>{tag}</ANIM_NAME><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_CODE>{escape(expr)}</ANIM_CODE></UseTemplate></Component>')
xml+=['  </Behaviors>','</ModelInfo>']
if not lod:
    (out/'Tunner.xml').write_text('\n'.join(xml))
    (out/'model.cfg').write_text('[models]\nnormal=Tunner.xml\n')
print(len(d['meshes']),'meshes',len(codes),'tracks',len(blob),'bytes')
print([n['name'] for n in d['nodes']])
