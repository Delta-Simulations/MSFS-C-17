"""Sample the two locally installed MSFS military walk clips at the foot-plant clock.
All glTF reads resolve through the local human package. Never export source tracks.
"""
from functools import lru_cache
from scipy.spatial.transform import Rotation as R
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d as blur
import numpy as np
from motion.motion import load,rest,PEOPLE,PREF
@lru_cache(2)
def read(person):
    g=load(person)
    raw=(PEOPLE/f'ahqw Mil Gcrew USA {person} Walk'/'model'/g['buffers'][0]['uri']).read_bytes()
    a=next(a for a in g['animations'] if a['name']=='mixamo.com')
    local,bind,parents=rest(g)
    tr={}
    for c in a['channels']:
        tag=g['nodes'][c['target']['node']]['name'].removeprefix(PREF)
        pat=c['target']['path']
        acc=g['accessors'][a['samplers'][c['sampler']]['output']]
        view=g['bufferViews'][acc['bufferView']]
        tr[tag,pat]=np.frombuffer(raw,'<f4',count=acc['count']*int(acc['type'][-1]),offset=view.get('byteOffset',0)+acc.get('byteOffset',0)).reshape(acc['count'],-1).astype(float)
    world={}
    for k,par in parents.items():
        p,q=world[par] if par else (np.zeros(3),R.identity())
        v,r=local[k]
        x=tr.get((k,'translation'),v*100)*.01
        rot=R.from_quat(tr[k,'rotation']) if (k,'rotation') in tr else r
        world[k]=p+q.apply(x),q*rot
    return world,bind,parents

@lru_cache(2)
def curves(person):
    world,bind,parents=read(person)
    n=len(world['Hips'][0])-1
    assert n==30
    theta=np.arange(n+1)/n
    values={}
    def save(k,v):
        v=blur(v[:-1],.66,mode='wrap',axis=0)
        values[k]=CubicSpline(theta,np.vstack([v,v[0]]),bc_type='periodic')
    for k,p in parents.items():
        if not p: continue
        xyz,r=world[k]
        parent=world[p][1]
        q=parent.inv()*r
        # Sample around a reference orientation to avoid the +/- pi rotvec seam.
        ref=q[0]
        values['ref',k]=ref
        save(('q',k),(ref.inv()*q).as_rotvec())
        if k in ('Hips','Spine','Spine1','Spine2','Neck','Head','LeftFoot','RightFoot'):
            vec=(r*bind[k][1].inv()).as_rotvec()
            if k in ('Hips','Spine','Spine1','Spine2','Neck','Head'):
                vec-=np.mean(vec[:-1],axis=0)
            save(('d',k),vec)
    hip=world['Hips'][0]
    save('position',hip-np.mean(hip[:-1],axis=0))
    for k in ('Left','Right'):
        foot=world[k+'Foot'][0]
        # Ankle height and stride progression vary even between the two boots.
        save(('foot',k),foot-hip)
    return values

class Reference:
    def __init__(self,person,phase):
        self.cv=curves(person)
        self.phase=np.mod(phase,1.)
    def rotation(self,name,lag=0.):
        return self.cv['ref',name]*R.from_rotvec(self.cv['q',name](np.mod(self.phase-lag,1.)))
    def delta(self,name,weight,lag=0.):
        return R.from_rotvec(self.cv['d',name](np.mod(self.phase-lag,1.))*np.asarray(weight)[...,None])
    def position(self):return self.cv['position'](self.phase)

@lru_cache(4)
def swing_profile(person,side):
    cv=curves(person)
    # Swing begins after push-off. Heel strike ends it, with the sole pitched up.
    u=np.linspace(0.,1.,67)
    phase=np.mod((u-.5)*16./30.+(.5 if side=='Right' else 0.),1.)
    z=cv['foot',side](phase)[:,2]
    dist=z+(1.57 if person==1 else 1.39)*u*16./30.
    dist=(dist-dist[0])/(dist[-1]-dist[0])
    tilt=cv['d',side+'Foot'](phase)[:,0]
    toe=np.where(tilt>0, tilt/tilt.max(),tilt/(-tilt.min()))
    return (u,np.maximum.accumulate(np.clip(dist,0.,1.)),toe)

def phase_clock(event,t,back):
    # Mid-stance on the left foot occurs halfway through the native clip.
    phase=np.interp(t,event,np.arange(len(event)))
    return .5+(-1. if back else 1.)*phase
