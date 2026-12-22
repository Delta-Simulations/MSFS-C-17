"""Offline measurement of animated pad clearance against each segment of the ramp."""
import numpy as np
import ramp,treads
def spin(y,z,a):
    c=np.cos(a);s=np.sin(a)
    return y*c-z*s,y*s+z*c
def measure(xyz,ang,dist):
    deck=np.array(ramp.profile())
    p=np.vstack([p for p,*_ in treads.geometry()])
    pts=np.unique(p[:,1:],axis=0)
    low=pts[pts[:,0]<-.030]
    pieces=list(treads.poses(dist))
    xy=np.array([p for p,a in pieces]).transpose(1,0,2)
    theta=np.array([a for p,a in pieces]).T
    y,z=spin(*low.T,theta[:,:,None]);y+=xy[:,:,1,None];z+=xy[:,:,2,None]
    y,z=spin(y,z,ang[:,None,None]);y+=xyz[:,1,None,None];z+=xyz[:,2,None,None]
    return (y-np.interp(z,*deck.T)).min((1,2))
if __name__=='__main__':
    import vehicle
    from scipy.ndimage import gaussian_filter1d
    xyz,ang,dist=vehicle.motion()
    g=measure(xyz,ang,dist)
    print(g.min(),g.max(),g[-1])
    for sigma in [0.5,.7,1,1.3,1.8]:
        pos=xyz.copy()
        rel=np.where(xyz[:,2]<-5.7,g,0)
        pos[:,1]-=gaussian_filter1d(rel,sigma)
        delta=np.r_[0,np.linalg.norm(np.diff(pos,axis=0),axis=1).cumsum()]
        real=measure(pos,ang,delta)
        print(sigma,real.min(),real[pos[:,2]<-5.7].max(),abs(np.diff(pos[:,1],2)).max(),abs(np.diff(xyz[:,1],2)).max())
