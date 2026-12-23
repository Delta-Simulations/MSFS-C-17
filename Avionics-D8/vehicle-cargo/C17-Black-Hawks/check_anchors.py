"""Check local lugs, floor fittings and clearances for each chain path.

Run python -B check_anchors.py (or --tail for fast tail checks).
Uses the offline art *sources* and the cached C-17 shell, without writes.
"""
import sys

import numpy as np
from scipy.spatial.transform import Rotation

import anchors, hawk, restraints
from clearance import distance, pairs, exact, poses, aircraft, DECK, PREVIEW, ramp, join

def socket_data():
    with np.load(PREVIEW/'aircraft.npz') as a:
        p=a['pos'][np.unique(a['tri'][a['mat']==27])]
    sel=p[np.abs(p[:,1]-DECK)<.006]
    rails=np.array([-2.428,-1.728,-.77,0.,.77,1.738,2.421])
    centers=[]
    for iz in range(-12,27):
        z=.0175+iz*.51573
        near=sel[abs(sel[:,2]-z)<.12]
        for ix,x in enumerate(rails):
            vs=near[abs(near[:,0]-x)<.075]
            if len(vs)<100: continue
            p=(vs.max(0)+vs.min(0))/2
            centers.append([ix,iz,p[0],p[2],len(vs)])
    return np.array(centers)


def scenery(variant,slot,body,shell,door):
    pos,R=pose(variant,slot)
    pos2,R2=pose(variant,3-slot)
    a,idx,names=body
    c=(a@R2.T+pos2-pos)@R
    b,j,k=shell
    keep=(j!=27)|(b[:,:,1].max(1)>DECK+.022)
    b,j=(b[keep]-pos)@R,j[keep]
    r,jr,kr=door
    t=np.vstack((a,c,b,(r-pos)@R))
    ids=np.concatenate((idx,idx+len(names),j+2*len(names),jr+2*len(names)+len(k)))
    name=names+['OTHER_'+n for n in names]+k+kr
    return t,ids,name,t.min(1),t.max(1)

def minimum(s,e,env,radius=.17):
    tr,ids,na,lo,hi=env
    valid=((lo<np.maximum(s,e)+radius)&(hi>np.minimum(s,e)-radius)).all(1)
    if not valid.any():return np.inf,''
    T=tr[valid]
    a=np.broadcast_to(np.array([s,s,e]),T.shape)
    d=exact(a,T)
    # Test intersection with all interior faces, safety against passing through a thick triangle.
    b=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])
    dt=(b@(e-s))
    q=((b*(T[:,0]-s)).sum(1))/np.where(abs(dt)>1e-12,dt,1e-12)
    hit=(q>0)&(q<1)
    if np.any(hit):
        p=s+q[:,None]*(e-s)
        da=p-T[:,0];db=p-T[:,1];dc=p-T[:,2]
        h=lambda x,y: (np.cross(x,y)*b).sum(1)>0
        d[hit&h(da,db)&h(db,dc)&h(dc,da)]=0.
    i=np.argmin(d)
    return (float(d[i]),na[ids[valid][i]])

def pose(variant,slot):
    p,y=poses(variant)[slot-1]
    return p, Rotation.from_euler("y",y,degrees=True).as_matrix()

def bodymesh(parts):
    return join((name,v[f]) for name,m,v,f,_,_ in parts if m!=71 and v[:,1].min()<1.)

def tailcheck(parts):
    a,ids,names=bodymesh(parts)
    pick=(a[:,:,2].min(1)<-6.9)
    a,ids=a[pick],ids[pick]
    env=a,ids,names,a.min(1),a.max(1)
    for variant in ("dap","soar"):
        for slot in (1,2):
            s,e=anchors.runs(variant,slot)[5]
            e=e+[0,anchors.SWIVEL_HEIGHT,0]
            x=s+.12*(e-s)/np.linalg.norm(e-s)
            print(variant,slot,"left tail run",minimum(x,e,env))

def check_eye(s, pull, env):
    # Here the chain target is inside the metal of a native eye. Validate
    # the curved hook itself instead of measuring a lug against a flat skin.
    a, ids, names, lo, hi = env
    keep = ((lo < s+.13) & (hi > s-.13)).all(1)
    near = a[keep], ids[keep], names
    center, normal = anchors.eye_frame(np.sign(s[0]))
    wire = anchors.BOOM_WIRE
    for low in (False, True):
        parts = list(restraints.boom_hook(s, pull, low))
        hook = join((name,v[f]) for name,m,v,f,n,uv in parts)
        assert not any((d < 2e-6).any() for _, _, d in pairs(hook[0], near[0], .00001))
        gap, closest = distance(hook, near)
        assert closest[:2] == ('Boom hook','Struts_M.001') and gap < .0015, (gap, closest)
        # The bend must cross the ring plane inside the opening and return
        # outside it. Check the centreline of each swept section.
        path = parts[0][2].reshape(-1, 8 if low else 12, 3).mean(1) - center
        axial = path @ normal
        crosses = np.flatnonzero(axial[:-1] * axial[1:] < 0)
        w = axial[crosses] / (axial[crosses] - axial[crosses+1])
        radii = np.linalg.norm(path[crosses] + w[:,None]*np.diff(path,axis=0)[crosses],axis=1)
        assert len(radii) == 2 and min(radii) < anchors.BOOM_RADIUS-wire and max(radii) > anchors.BOOM_RADIUS+wire
    return gap


def check(variant,body,g,shell,door):
    lines=[]
    for slot in (1,2):
        p,R=pose(variant,slot)
        env=scenery(variant,slot,body,shell,door)
        report=[]
        for i,(s,e) in enumerate(anchors.runs(variant,slot)):
            world=e@R.T+p
            offset=np.linalg.norm(g[:,2:4]-world[::2],axis=1).min()
            assert offset<=.0001 and abs(world[1]-DECK)<.000001,(i,offset)
            e=e+[0,anchors.SWIVEL_HEIGHT,0]
            u=(e-s)/np.linalg.norm(e-s)
            gap,n=minimum(s+.105*u,e,env)
            near,_=minimum(s+.06*u,s+.105*u,env)
            if i in anchors.BOOM_RUNS:
                contact,part=check_eye(s,u,env),'Struts_M.001'
            else:
                contact,part=minimum(s,s,env)
            print(variant,slot,i,part,'mount offset %.1f mm, hook and chain gaps %.1f / %.1f mm to'%(contact*1000,near*1000,gap*1000),n)
            report.append((contact<.0025 and near>.023 and gap>.04, i))
            lines.append(np.stack([s,e,e])@R.T+p)
        assert all(ok for ok,_ in report),report
    i,j=np.triu_indices(len(lines),1)
    gaps=exact(np.array(lines)[i],np.array(lines)[j])
    assert min(gaps)>.09
    print('PASS',variant,'24 lines, minimum spacing %.1f mm'%(min(gaps)*1000))

if __name__=='__main__':
    if '--tail' in sys.argv:
        tailcheck(hawk.parts('dap'))
    else:
        g=socket_data()
        shell=aircraft([-2.65,DECK+.02,-6.6],[2.65,DECK+.95,13.5])
        door=ramp()
        for variant in ('dap','soar'):
            check(variant,bodymesh(hawk.parts(variant)),g,shell,door)
