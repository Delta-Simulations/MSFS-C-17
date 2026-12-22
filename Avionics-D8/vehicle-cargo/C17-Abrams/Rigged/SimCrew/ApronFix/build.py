"""Rigid C-17 cargo cast with grade-sensitive support transforms. Build from SimCrew, never write Community."""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent))
import pack,wire,paths,rigcheck,workergeo,cab,ship
from pack import PKG,MODEL,NAMES,XML,read,sha,TANK,val
from wire import L,mix,sec,ground,active,crew,animation,put
from scipy.spatial.transform import Rotation as R
import numpy as np
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
from functools import lru_cache
from gait_qa import fk
BASE=ROOT.parent/'stage'
STAGE=ROOT/'stage'
@lru_cache(None)
def source_manifest():
    return read(ROOT.parent/'changes.json')
def out(path,data):
    assert not (ROOT/'backup').exists()
    ship.save(STAGE/path,data)
def old(path):
    src=BASE/path
    assert sha(src)==source_manifest()[path.as_posix()]['after']
    return src

def track(n,clip,node,kind,values):
    if kind=='rotation':values=pack.correct(values)
    n.g['nodes'][node][kind]=values[0].tolist()
    time=n.values(np.linspace(0.,100/24,len(values)))
    clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=node,path=kind)))
    clip['samplers'].append(dict(input=time,output=n.values(values),interpolation='LINEAR'))

def clip(n,tag):
    a=dict(name='RR17_'+tag,channels=[],samplers=[])
    n.put('animations',a)
    return a

def show(key,root,expr):
    return f"""
    <Component ID="RR17_{key}" Node="{root}">
      <UseTemplate Name="ASOBO_GT_Visibility">
        <VISIBILITY_CODE>{escape(expr)}</VISIBILITY_CODE>
      </UseTemplate>
    </Component>
"""
def elevation(n,name,j,expr,limit=.45):
    a=clip(n,name)
    track(n,a,j,'translation',np.array([[0.,-limit,0.],[0.,0.,0.],[0.,limit,0.]]))
    n.g['nodes'][j]['translation']=[0.,0.,0.]
    return animation(name,name,f'{expr} {limit:g} / -1 max 1 min 1 + 50 *')

def plane(key,outside):
    # Piecewise linear curve of distance to the aircraft datum. Collapse
    # the flat portions and bound expression depth in the simulator.
    pairs=list(outside)
    def code(i):
        if i==len(pairs)-1:return f'{pairs[i][1]:g}'
        t0,y0=pairs[i];t1,y1=pairs[i+1]
        slope=(y1-y0)/(t1-t0)
        branch=f'{key} {t0:g} - 0 max {slope:.8f} * {y0:g} +'
        return f'{key} {t1:g} < if{{ {branch} }} els{{ {code(i+1)} }}'
    return code(0)
def support(aft,weight):
    # z positive forward. Subtract pitch from the measured rearward apron grade.
    slope=L('MARSHAL_GRADE_HOLD')
    return (f'{ground} (A:PLANE ALT ABOVE GROUND, meters) 2.9 > and '
        f'(A:PLANE ALT ABOVE GROUND, meters) 4.5 < and if{{ '
        f'3.681984 (A:PLANE ALT ABOVE GROUND, meters) - '
        f'{mix} if{{ {slope} }} els{{ 0 }} (A:PLANE PITCH DEGREES, radians) - '
        f'-0.025 max 0.025 min {aft} * + -0.32 max 0.38 min {weight} * }} els{{ 0 }}')
def fade(key,a,b):return f'{key} {a:.4f} - {(b-a):.4f} / 0 max 1 min'
def vehicle(n,index,driver=None):
    # Insert a local suspension pivot between the existing motion and the
    # complete chassis. The wheel, steering, track and cab transforms stay together.
    tank=index==2
    name=('HMV1','HMV2','M1A1')[index]
    label='RR17_'+name
    j=n.index[label]
    main=n.g['nodes'][j]
    meshes=main.pop('mesh')
    descend=main.pop('children',[])
    lift=n.node(label+'_Suspension',j)
    pitch=n.node(label+'_Crossing',lift,mesh=meshes)
    n.g['nodes'][pitch]['children']=descend
    xml=''
    if not tank:
        who=f'RR17_CabDriver{index+1}'
        n.node(who,pitch,mesh=driver)
        xml+=show('Seated'+str(index+1),who,f'{mix} {active} and {ground} and {L("SECURE")} ! and {sec} 254 < and')
        key=sec
        axle=2*paths.vehicle.AXLE_Z
        data=([(9.5,28.15),(12,27.16),(16,23.86),(21,19.35),(24.7,15.95),(27,13.91)],
              [(80.5,28.15),(83,26.94),(86,24.45),(91.5,19),(95,15.59),(97,13.8)])[index]
        dates=([22.32,23.03,25.46,26.23],[92.33,93.08,95.50,96.22])[index]
    else:
        # The M1 has a 36 second apron approach and then a shared straight drive.
        key=f'{mix} if{{ {sec} 174 - 0 max 1.25 * }} els{{ {L("POS")} }}'
        axle=5.35
        tail=plane(key,[(3,23.15),(10,22.38),(15,21.12),(36,15.03),(42,13.3)])
        approach=plane(sec,[(158,32.15),(160,31.4),(164,29.1),(170,23.7),(174,23.15)])
        data=None
        dates=[19.5,23.,33.,38.8]
    aft=plane(key,data) if data else f'{mix} {sec} 174 < and if{{ {approach} }} els{{ {tail} }}'
    # Crossing begins with the lead axle. The second axle follows on the
    # apron until it reaches the ramp. Lift becomes zero inside the bay.
    one,two=fade(key,*dates[:2]),fade(key,*dates[2:])
    share=f'1 {one} {two} + 0.5 * -'
    diff=f'{one} {two} -'
    xml+=elevation(n,name+'Support',lift,support(aft,share))
    a=clip(n,name+'Pitch')
    # Local positive X rotation lowers the leading contact point.
    span=.40/axle
    track(n,a,pitch,'rotation',R.from_euler('x',np.array([[-span],[0.],[span]])).as_quat())
    n.g['nodes'][pitch]['rotation']=[0,0,0,1]
    xml+=animation(name+'Pitch',name+'Pitch',support(aft,diff)+' 0.4 / -1 max 1 min 1 + 50 *')
    return xml

@lru_cache(None)
def animation_pose(i):
    c=rigcheck.Person(i)
    pos,skin=fk(c,np.arange(2354),True)
    world=skin@np.linalg.inv(c.bind.astype(float))
    world[:,:,:3,:3]*=100.
    assert np.max(abs(np.linalg.det(world[:,:,:3,:3])-1))<.00002
    return {c.n[node]['name'].removeprefix('mixamorig:'):world[:,j] for j,node in enumerate(c.skeleton)}

def worker(n,i,parts,stop):
    origin=f'RR17_DeckCrew{i}'
    # The same clock controls the hooks, hands and visibility in the aircraft.
    body=n.node(origin)
    vis=ET.parse(BASE/rigcheck.PEOPLE_ROOT/rigcheck.title(i)/'model/Service.xml').find('.//VISIBILITY_CODE').text
    xml=show('M1A1_Workers'+str(i),origin,vis)
    pos=np.array([[0,0,paths.SHIFT],[0,0,0.]])
    track(n,stop,body,'translation',pos)
    root=n.node(origin+'_Step',body)
    transition=(138.3,144.6,275.4,285.3)[i]
    solo=(150.2,155.3,286.,296.2)[i]
    clock=f'{crew} 7.75 * 400 - {mix} if{{ {transition} }} els{{ {solo} }} -'
    weight=fade(clock,-3.65,5.2)
    distance=f'{clock} 0.09 * 16.30 + 16.30 max 20.65 min'
    xml+=elevation(n,'CrewStep'+str(i),root,support(distance,weight))
    pose=animation_pose(i)
    label='Handler'+str(i)
    a=clip(n,label)
    for k,mesh in parts.items():
        part=n.node(origin+'_'+k,root,mesh=mesh)
        m=pose[k]
        track(n,a,part,'translation',m[:,:3,3])
        track(n,a,part,'rotation',R.from_matrix(m[:,:3,:3]).as_quat())
    xml+=animation('M1A1_Motion'+str(i),label,wire.worker())
    return xml

def build(lod):
    f=NAMES[lod]
    old(MODEL/f)
    pack.SRC=BASE
    n=pack.Native(f,lod)
    g=n.g
    b=MODEL/g['buffers'][0]['uri']
    old(b)
    nc=len(g['animations'])
    drivers=[cab.build(n,i) for i in range(2)]
    people=[workergeo.build(n,i) for i in range(4)]
    n.repack()
    xml=''.join(vehicle(n,i,mesh) for i,mesh in enumerate(drivers))
    xml+=vehicle(n,2)
    stop=clip(n,'CrewStations')
    xml+=animation('CrewStations','CrewStations',f'{mix} if{{ 100 }} els{{ 0 }}')
    for i,parts in enumerate(people):xml+=worker(n,i,parts,stop)
    bindings=[a['name'] for a in g['animations'][nc:]]
    assert len(bindings)==len(set(bindings))==15
    assert all(0<len(a['channels'])<120 for a in g['animations'][nc:])
    assert (set(bindings)=={e.text for e in ET.fromstring('<root>'+xml+'</root>').iter('ANIM_NAME')})
    opt=g['asset']['extensions']['ASOBO_asset_optimized']
    opt['BoundingBoxMin'][1]=-4.32
    g['buffers'][0]['byteLength']=len(n.b)
    assert len(n.b)%4==0
    out(MODEL/f,g);out(b,n.b)
    print(f,len(n.b),'bytes',len(bindings),'new clips',sum(map(len,people)),'worker parts')
    return xml

def run():
    assert not (ROOT/'backup').exists()
    x=build(0)
    assert x==build(1)
    body=old(XML).read_bytes()
    p=body.index(b'<!-- /RR17 M1A1 cargo -->')
    data=body[:p]+x.encode('utf-8')+body[p:]
    ET.fromstring(data)
    out(XML,data)
if __name__=='__main__':run()
