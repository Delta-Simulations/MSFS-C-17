"""Offline animation tests. Requires ConvoyReal stage and the local human package."""
import motion
import numpy as np

def check(i):
    person=(1,2,2,1)[i]
    doc=motion.load(person)
    _,_,parents=motion.rest(doc)
    tr=motion.retarget(i,person,doc=doc)
    assert set(tr)=={o['name'] for o in doc['nodes'] if 'mesh' not in o}
    old,src=motion.source(i)
    world={}
    boundary=0.
    speed=0.
    for k,par in parents.items():
        base,r=world[par] if par else (np.zeros(3),motion.I)
        t,q=tr['mixamorig:'+k if par else k]
        d=np.sum(q[:-1]*q[1:],axis=1)
        speed=max(speed,np.degrees(2*np.arccos(np.clip(d.min(),-1,1))))
        p=base+r.apply(t*(.01 if par else 1.))
        world[k]=(p,r*motion.R.from_quat(q))
        boundary=max(boundary,np.linalg.norm(p[400]-p[1200]))
    assert boundary<1e-6 and speed<35.,(boundary,speed)
    worst=0.
    for side in ('Left','Right'):
        s=side[0]
        curl=motion.R.from_quat(old['middle2_'+s,'rotation']).as_rotvec()[:,2]
        grip=np.abs(curl)>.55
        assert grip.sum()>10
        a,b=src['glove_'+s]
        target=a+b.apply([0.,-.008 if person==1 else -.018,0.])
        d=np.linalg.norm(target[grip]-world[side+'Hand'][0][grip],axis=1)
        worst=max(worst,d.max())
    assert worst<.002,worst
    print(f'worker {i}, person {person}, {len(tr)} joints: {speed:.2f} deg peak step, {boundary:.6f} m branch, {1000*worst:.3f} mm grasp target deviation')

if __name__=='__main__':
    for i in range(4):check(i)
