"""Local seat poses for the two installed military ground crew characters.

For the user-supplied armoured vehicle, seated(1), seated(2) return local translations and xyzw rotations in glTF basis.
Keep all original local scales. Apply scale(person) once at an enclosing parent,
around the truck origin, i.e. the translations are scaled too. The driver faces +Z.
Only node metadata is read. No borrowed mesh, animation, texture or buffer data.
"""
import json
import os
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rot

EYES = np.array([.389, 1.590, .219])
HUB = np.array([.389, 1.385, .416])
RIM = .138
UP = np.array([0., .923, .384])
AXIS = np.array([0., -.384, .923])
RIGHT = np.array([1.,0.,0.])

def scale(person):
    # Match the scaled driver's seat cushion at ~1.055 m and floor at .832 m.
    return {1:.628, 2:.731}[person]

def unit(v):
    return np.asarray(v)/np.linalg.norm(v)

def frame(y,x):
    # Keep the long axis of each Mixamo bone on its local +Y.
    y=unit(y)
    z=unit(np.cross(x,y))
    return Rot.from_matrix(np.column_stack([np.cross(y,z),y,z]))

def two_bone_joint(a,c,d1,d2,pole):
    along=unit(c-a)
    d=np.linalg.norm(c-a)
    assert abs(d1-d2)<d<d1+d2
    projected=(d*d+d1*d1-d2*d2)/(2*d)
    return a + projected*along + np.sqrt(d1*d1-projected**2)*unit(pole-along*np.dot(along,pole))

def _nodes(person):
    root=Path(os.environ.get('C17_CARGO_INPUT',Path(__file__).resolve().parents[2]/'inputs'))/'human-library-animated/SimObjects/Humans'
    title=f'ahqw Mil Gcrew USA {person} Walk'
    return json.loads((root/title/'model'/(title+'.gltf')).read_text(encoding='utf-8-sig'))['nodes']

def seated(person:int):
    factor=scale(person)
    nodes=_nodes(person)
    names=[n['name'].removeprefix('mixamorig:') for n in nodes]
    parent={names[i]:names[k] for k,n in enumerate(nodes) for i in n.get('children',[])}
    local={names[k]:np.array(n.get('translation',[0.,0.,0.])) for k,n in enumerate(nodes)}
    q={names[k]:Rot.from_quat(n.get('rotation',[0.,0.,0.,1.])) for k,n in enumerate(nodes)}
    assert np.allclose(nodes[names.index('Armature')]['scale'],.01)
    def world(n):
        if n=='Armature':return local[n]*factor,q[n]
        p,r=world(parent[n])
        return p+r.apply(local[n])*(.01*factor),r*q[n]
    def face(n,r):
        q[n]=world(parent[n])[1].inv()*r
    def length(n):
        return np.linalg.norm(local[n])*.01*factor
    # Eye offsets measured in head space. A slight recline clears the
    # backrest and keeps both drivers visible through the front glass.
    eyes={1:[.001,.112,.103],2:[0.,.097,.118]}[person]
    face('Hips',Rot.identity())
    face('Spine',Rot.from_euler('x',-20,degrees=True))
    face('Spine1',Rot.from_euler('x',-17,degrees=True))
    face('Spine2',Rot.from_euler('x',-9,degrees=True))
    face('Neck',Rot.from_euler('x',6,degrees=True))
    face('Head',Rot.identity())
    local['Hips']+=q['Armature'].inv().apply(EYES-world('Head')[0]-np.array(eyes)*factor)*100/factor
    for side,sgn in [('Left',1),('Right',-1)]:
        # Closed hand grips toward ten and two o'clock, with the wrist
        # behind the steering rim, the elbows down and slightly outboard.
        u=side+'Arm'; f=side+'ForeArm'; h=side+'Hand'
        grip=HUB+RIM*(sgn*RIGHT*np.cos(.37)+UP*np.sin(.37))
        down=np.array([0.,-.945,.327])*sgn
        palm=frame([0.,.327,.945],down)
        wrist=grip-palm.apply([0.,.075,.036])*factor
        shoulder=world(u)[0]
        elbow=two_bone_joint(shoulder,wrist,length(f),length(h),np.array([sgn*.22,-1.,-.20]))
        face(u,frame(elbow-shoulder,[0.,0.,-sgn]))
        face(f,frame(wrist-elbow,down))
        face(h,palm)
        for digit in ('Index','Middle','Ring','Pinky'):
            for i,flex in enumerate((42,57,43),1):
                bone=h+digit+str(i)
                if bone in q:q[bone]=Rot.from_euler('x',flex,degrees=True)
        # Knees clear the steering column. Feet point forward with the
        # right shin slightly advanced towards the pedals.
        hip=side+'UpLeg';shin=side+'Leg';foot=side+'Foot'
        thigh=world(hip)[0]
        heel=np.array([EYES[0]+sgn*.103, .833+(.14 if person==1 else .11)*factor, .581-.013*sgn])
        knee=two_bone_joint(thigh,heel,length(shin),length(foot),np.array([sgn*.225,1.,.36]))
        face(hip,frame(knee-thigh,[-1.,0.,0.]))
        face(shin,frame(heel-knee,[-1.,0.,0.]))
        face(foot,frame([sgn*.05,-.54,.84],[-1.,0.,0.]))
        face(side+'ToeBase',frame([sgn*.06,0.,1.],[-1.,0.,0.]))
    return {n['name']:(local[key].tolist(),q[key].as_quat().tolist())
            for n,key in zip(nodes,names) if key in parent or key=='Armature'}
