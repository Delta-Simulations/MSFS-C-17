"""Local Mixamo retarget for MSFS C-17 cargo work. No source geometry imported.

retarget(i, person, lod=0) returns native node name -> (xyz, xyzw) in parent
space for all 1201 frames. Keep the original hierarchy and scale properties.
Place Armature beneath RR17_M1A1_Crew using the same parent as the old rigs.
Use meters=True only if all bone scales are removed and translation units
are converted to metres. The result always inherits the original crew origin.
"""
from pathlib import Path
import json, os
from functools import lru_cache
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d as blur

HERE=Path(__file__).resolve().parent
BASE=Path(os.environ.get('C17_CARGO_FIXTURES', HERE.parents[1]/'inputs'))/'ConvoyReal/stage/deltasimulations-c17/SimObjects/Airplanes/C17/model'
PEOPLE=Path(os.environ.get('C17_CARGO_INPUT',HERE.parents[1]/'inputs'))/'human-library-animated/SimObjects/Humans'
# Left, right ankle distances to soles in native metres, from the rig's
# standing metadata and accessor bounds. ADJUST holds additional lift.
SOLES={1:(.144,.144),2:(.107,.107)}
ADJUST={1:(.0,.0),2:(.0,.0)}
SOURCE_SOLES=(.1245984,.1204401)
N=1201
I=R.identity()
PREF='mixamorig:'
def norm(x):return np.linalg.norm(x,axis=-1,keepdims=True)
def unit(x):return x/np.maximum(norm(x),1e-12)
def dot(a,b):return np.sum(a*b,-1,keepdims=True)
def smooth(t):
    x=np.clip(t,0.,1.)
    return x*x*(3.-2.*x)
def between(a,b):
    a,b=unit(a),unit(b)
    return R.from_quat(np.concatenate((np.cross(a,b),1.+dot(a,b)),axis=-1))
def blend(a,b,w):
    return a*R.from_rotvec((a.inv()*b).as_rotvec()*w)
def project(a,v):return a-v*dot(a,v)
def offset(x):return np.broadcast_to(x,(N,3)).copy()
def continuity(r):
    q=r.as_quat()
    if q.ndim==1:return np.broadcast_to(q,(N,4)).copy()
    q[1:]*=np.cumprod(np.where(dot(q[:-1],q[1:])<0.,-1.,1.),axis=0)
    return q
def load(person):
    name=f'ahqw Mil Gcrew USA {person} Walk'
    return json.loads((PEOPLE/name/'model'/(name+'.gltf')).read_bytes())
@lru_cache(maxsize=2)
def oldmeta(lod):
    fl=BASE/('C17int_LOD01.gltf' if lod else 'C17int.gltf')
    return json.loads(fl.read_bytes())
def source(i,lod=0):
    g=oldmeta(lod)
    # Map only each source animation accessor, never any model vertex data.
    filename=BASE/g['buffers'][0]['uri']
    name=f'RR17_M1A1_Soldier_{i}_'
    a,=[a for a in g['animations'] if a.get('name')==f'RR17_M1A1_Worker{i}']
    old={}
    for c in a['channels']:
        j=c['target']['node']
        tag=g['nodes'][j]['name'].removeprefix(name)
        path=c['target']['path']
        acc=g['accessors'][a['samplers'][c['sampler']]['output']]
        v=g['bufferViews'][acc['bufferView']]
        assert acc['componentType']==5126 and acc['count']==N and 'byteStride' not in v
        arr=np.memmap(filename,mode='r',dtype='<f4',shape=(N,int(acc['type'][-1])),
                      offset=v.get('byteOffset',0)+acc.get('byteOffset',0))
        old[tag,path]=np.asarray(arr,dtype=float)
    worlds={}
    def rec(j,x=0.,q=I):
        tag=g['nodes'][j]['name'].removeprefix(name)
        p=x+q.apply(old[tag,'translation'])
        r=q*R.from_quat(old[tag,'rotation'])
        worlds[tag]=(p,r)
        for k in g['nodes'][j].get('children',[]):rec(k,p,r)
    rec(next(j for j,n in enumerate(g['nodes']) if n.get('name')==name+'body'))
    return old,worlds

def rest(doc):
    nodes=doc['nodes']
    local={};global_={};parents={}
    def visit(i,par,x,r):
        n=nodes[i]
        k=n['name'].removeprefix(PREF)
        v=np.array(n.get('translation',[0.]*3))*.01
        q=R.from_quat(n.get('rotation',[0.,0.,0.,1.]))
        local[k]=(v,q);parents[k]=par
        p=x+r.apply(v);rot=r*q
        global_[k]=(p,rot)
        for j in n.get('children',[]):visit(j,k,p,rot)
    visit(next(j for j,n in enumerate(nodes) if n['name']=='Armature'),None,np.zeros(3),I)
    return local,global_,parents

def limbs(a,b,c,start,end,length1,length2):
    # Transfer the original bend plane to the adjusted shoulder/hip axis.
    old_axis=unit(c-a)
    axis=unit(end-start)
    pole=between(old_axis,axis).apply(unit(project(b-a,old_axis)))
    length=norm(end-start)
    # Ease into the extension limit; a sharp clamp makes elbows and knees
    # snap straight over a single frame as the target passes max reach.
    reach=length/((length1+length2)*.996)
    gain=1.+np.logaddexp(0.,(reach-1.)*65.)/65.
    l1=length1*gain
    l2=length2*gain
    along=(length**2+l1*l1-l2*l2)/(2.*np.maximum(length,.0001))
    return start+axis*along+pole*np.sqrt(np.maximum(.000001,l1*l1-along*along))

def retarget(i,person=None,lod=0,meters=False,doc=None):
    assert 0<=i<=3 and lod in (0,1)
    if person is None:person=(1,2,2,1)[i]
    if doc is None:doc=load(person)
    local,bind,parents=rest(doc)
    old,src=source(i,lod)
    tracks={};pose={}
    def attach(k,p=None,q=None):
        # p, q absolute in the original crew frame or None for native rest.
        par=parents[k]
        base,r=pose[par] if par else (np.zeros((N,3)),I)
        v,l=local[k]
        trans=offset(v) if p is None else r.inv().apply(p-base)
        orient=l if q is None else r.inv()*q
        pose[k]=(base+r.apply(trans) if p is None else p,r*orient if q is None else q)
        tracks[PREF+k if par else k]=(trans if meters or par is None else trans*100.,continuity(orient))
    attach('Armature',q=I if meters else local['Armature'][1])
    sides=[('Left','L',1),('Right','R',-1)]
    pelvis,hips=src['pelvis']
    sockets=(local['LeftUpLeg'][0]+local['RightUpLeg'][0])*.5
    # Smooth the most rapid changes near ramp joints before IK. Keep a
    # planted boot fixed even as the other leg swings.
    mid=blur(pelvis, .78, axis=0)
    targets={}
    for idx,(side,s,sign) in enumerate(sides):
        ankle,sole=src['boot_'+s]
        delta=SOLES[person][idx]-SOURCE_SOLES[idx]+ADJUST[person][idx]
        goal=ankle+sole.apply([0,delta,0])
        sole=R.from_quat(blur(continuity(sole), .61, axis=0))
        goal=blur(goal, .65, axis=0)
        offset_hip=hips.apply(local[side+'UpLeg'][0]-sockets)
        span=sum(np.linalg.norm(local[side+k][0]) for k in ('Leg','Foot'))
        dxz=mid[:,::2]+offset_hip[:,::2]-goal[:,::2]
        cap=goal[:,1]-offset_hip[:,1]+np.sqrt(np.maximum(.025,(span*.993)**2-np.sum(dxz**2,1)))
        targets[side]=(goal,sole,offset_hip)
        mid[:,1]=np.minimum(mid[:,1],cap)
    # Maintain knee flexion when one leg is near extension.
    mid[:,1]=np.minimum(mid[:,1],blur(mid[:,1],.86))
    attach('Hips',mid-hips.apply(sockets),hips)
    for side,s,sign in sides:
        goal,sole,offset_hip=targets[side]
        start=mid+offset_hip
        a,r1=src['thigh_'+s]
        knee,r2=src['shin_'+s]
        end=src['boot_'+s][0]
        l1,l2=[np.linalg.norm(local[side+k][0]) for k in ('Leg','Foot')]
        k=limbs(a,knee,end,start,goal,l1,l2)
        invert=R.from_euler('z',np.pi)
        thigh=between(knee-a,k-start)*r1*invert
        shank=between(end-knee,goal-k)*r2*invert
        attach(side+'UpLeg',start,thigh)
        attach(side+'Leg',k,shank)
        attach(side+'Foot',goal,sole*bind[side+'Foot'][1])
        attach(side+'ToeBase')
        attach(side+'Toe_End')

    # The original work poses move shoulders relative to the torso.
    # Derive a true upper torso axis from their animated centres.
    c=(src['arm_L'][0]+src['arm_R'][0])*.5
    lean=blur(smooth((old['arm_L','translation'][:,2]-.025)/.18), 1.2)[:,None]
    up=unit(c-mid+hips.apply([0,-.045,.04])*lean)
    chest=between(src['spine'][1].apply([0.,1.,0.]),up)*src['spine'][1]
    for j,k in enumerate(['Spine','Spine1','Spine2']):
        # Align the tapered torso with the back while allowing the pelvis
        # to rotate independently during strides.
        attach(k,q=blend(hips,chest,(.94,1.,1.)[j]))
    attach('Neck',q=blend(chest,src['head'][1],.6))
    attach('Head',q=src['head'][1])
    attach('HeadTop_End')
    for side,s,sign in sides:
        # Mixamo +Y points along the arm, palm inward. The older rig's
        # gloves point along -Y and its thumbs extend along +Z.
        basis=R.from_matrix([[0,0,-sign],[0,-1,0],[-sign,0,0]])
        a,r1=src['arm_'+s];b,r2=src['sleeve_'+s];end,glove=src['glove_'+s]
        collar=side+'Shoulder'
        root_p,root_r=pose['Spine2']
        socket=root_p+root_r.apply(local[collar][0])
        towards=chest.apply([.12*sign,-.038,.015])+lean*hips.apply([0,-.07,.08])
        # Preserve clavicle roll, allow protraction during a reach.
        rest_dir=chest.apply(bind[side+'Arm'][0]-bind[collar][0])
        aim=unit(towards*.67+unit(a-socket)*.039)
        clavicle=between(rest_dir,aim)*chest*bind[collar][1]
        shoulder=socket+clavicle.apply(local[side+'Arm'][0])
        hand=glove*basis
        palm=glove.apply([0,-(.008 if person==1 else .018),0])
        goal=end+palm
        w=blur(smooth((np.linalg.norm(old['arm_'+s,'translation'][:,1:2]-.52,axis=1)-.002)/.005)
               +smooth((np.abs(old['arm_'+s,'translation'][:,2])-.02)/.042),1.0)
        w=blur(np.clip(w,0,1),1.4)[:,None]
        l1,l2=[np.linalg.norm(local[side+k][0]) for k in ('ForeArm','Hand')]
        # The visual rig has shorter arms than the old chain solver.
        # Preserve its swing and original segment lengths when walking.
        offset_goal=shoulder+(b-a)*(l1/.325)+(end-b)*(l2/.275)
        goal=offset_goal+w*(goal-offset_goal)
        reach=goal-shoulder
        adjust=blur(np.clip((norm(reach)-l1-l2)*.59,0,.055)*unit(reach),1.25,axis=0)
        attach(collar,socket+adjust,clavicle)
        shoulder+=adjust
        reach=goal-shoulder
        goal=shoulder+unit(reach)*np.minimum(norm(reach),1.16*(l1+l2))
        elbow=limbs(a,b,end,shoulder,goal,l1,l2)
        upper=between(b-a,elbow-shoulder)*r1*basis
        lower=between(end-b,goal-elbow)*r2*basis
        attach(side+'Arm',shoulder,upper)
        attach(side+'ForeArm',elbow,lower)
        attach(side+'Hand',goal,hand)
        for finger in ['Index','Middle','Ring','Pinky','Thumb']:
            for n in range(1,5):
                k=side+'Hand'+finger+str(n)
                if k not in local:continue
                if n==4 or (finger=='Thumb' and n==3):attach(k);continue
                key=('thumb' if n==1 else 'thumbtip') if finger=='Thumb' else finger.lower()+str(n)
                angles=R.from_quat(old[key+'_'+s,'rotation']).as_rotvec()
                curl=angles[:,0] if finger=='Thumb' else -sign*angles[:,2]
                attach(k,q=pose[parents[k]][1]*local[k][1]*R.from_rotvec(np.c_[curl,curl*0,curl*0]))
    assert len(tracks)==len(local),set(local)-set(pose)
    for k,(p,q) in tracks.items():
        assert p.shape==(N,3) and q.shape==(N,4) and np.isfinite(p).all() and np.isfinite(q).all(),k
        assert np.allclose(norm(q),1.),k
        # The single-vehicle egress clip plays backwards from frame 1200,
        # sharing its first pose with the two-vehicle branch at frame 400.
        p[-1]=p[400]
        q[-1]=q[400]*(1. if np.dot(q[-2],q[400])>=0 else -1.)
    return tracks
