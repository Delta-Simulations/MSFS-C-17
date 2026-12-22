"""Model-space paths for the Delta C-17. Distances in metres. +Z into the bay."""
import sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import ramp
from armored import armored_model as vehicle
APRON=ramp.APRON_Y
KNOTS=np.linspace(0,1,401)
LANES=(-1.135,1.135)
FINAL=10.40
# Adjacent pairs of modeled floor hook rows repeat every 1.03109 to
# 1.03145 m. Move the whole mixed-load scene by one pair.
SOLO_Z=1.2
SHIFT=1.0312
MIXED_Z=SOLO_Z-SHIFT
# Interpolated native drive position at MIXED_Z. Apply the same phase
# to the hull, both sets of wheels and the independent tracks.
ENDKEY=88.778337532234
STARTS=(0,67,138)
STOPS=(64,135,254)
def smooth(t):
    x=np.clip(t,0,1)
    return x*x*(3-2*x)
def ease(t,w=.105):
    x=np.minimum(t,1-t)
    y=np.where(x<w,.5*(x-w/np.pi*np.sin(x*np.pi/w)),x-w/2)/(1-w)
    return np.where(t<.5,y,1-y)
def bend(dist,offset,lane,radius):
    # The tangent at each end of the quarter circle matches its straight.
    first=offset-lane-radius
    sweep=np.clip((dist-first)/radius,0,np.pi/2)
    angle=sweep-np.pi/2
    x=lane+radius*(1-np.sin(sweep))+np.maximum(0,first-dist)
    z=-28.15+radius*(1-np.cos(sweep))+np.maximum(0,dist-first-radius*np.pi/2)
    return x,z,angle
def tank_approach(t):
    total=22+np.pi*2.5
    d=total*ease(t,.15)
    x,z,yaw=bend(d,27.,0.,5.)
    return np.c_[x,x*0+APRON,z], yaw, d-total

def tire_center(z):
    # Dilation by the round tire cross-section bridges step edges at the toe.
    q=np.linspace(-.33,.33,111)
    h=np.interp(z[:,None]+q,*np.array(ramp.profile()).T)
    return (h+np.sqrt(vehicle.RADIUS**2-q*q)).max(axis=1)
def truck(i,lod,t=KNOTS):
    lane=LANES[i]; wb=2*vehicle.AXLE_Z
    track=vehicle.TRACK_X
    start=(10,17)[i]+wb/2
    rad=6.5
    total=start-lane-rad+np.pi*rad/2 + FINAL-wb/2+28.15-rad
    # Approach faster on the level apron, then crawl on the ramp and inside.
    u=ease(t)
    ratio=(.22,.31)[i]
    d=total*(u+ratio*np.sin(u*np.pi)/np.pi)
    x,z,yaw=bend(d,start,lane,rad)
    dx=np.sin(yaw);dz=np.cos(yaw)
    back=tire_center(z)
    pitch=np.zeros_like(x)
    for _ in range(5):
        front=tire_center(z+wb*dz*np.cos(pitch))
        pitch=np.arcsin((front-back)/wb)
    if lod:
        back+=.0315*smooth((z+7.2)/.6)
        front+=.0315*smooth((z+wb*dz*np.cos(pitch)+7.2)/.6)
        pitch=np.arcsin((front-back)/wb)
    pitch=gaussian_filter1d(pitch,.8)
    rot=R.from_euler('y',yaw[:,None])*R.from_euler('x',-pitch[:,None])
    pos=np.c_[x,gaussian_filter1d(back,.8),z]-rot.apply([0.,vehicle.RADIUS,-wb/2])
    wheels={}
    # Ackermann front steering, independent revolutions of all four wheels.
    corner=smooth((d-(start-lane-rad)+.72)/1.44)*smooth(((start-lane-rad)+np.pi*rad/2-d+.72)/1.44)
    for s in [-1,1]:
        for f in [-1,1]:
            mount=[s*track,vehicle.RADIUS,f*wb/2]
            loc=pos+rot.apply(mount)
            run=np.r_[0,np.cumsum(np.linalg.norm(np.diff(loc,axis=0),axis=1))]
            steer=corner*np.arctan2(wb,rad-s*track) if f==1 else np.zeros_like(x)
            q=R.from_euler('y',steer[:,None])*R.from_euler('x',(run/vehicle.RADIUS)[:,None])
            if s<0:q=q*R.from_euler('y',np.pi)
            wheels[s,f]=(mount,q.as_quat())
    return pos,rot.as_quat(),wheels

if __name__=='__main__':
    for i in (0,1):
        p,q,w=truck(i,0)
        print(i,p[::40].round(2))
    print(tank_approach(KNOTS)[0][::40].round(2))
