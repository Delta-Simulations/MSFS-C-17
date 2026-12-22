"""Local articulated poses in the tank's parked coordinate system (metres).
Two soldiers work each end. Each has an independent pair of grounded feet,
a pelvis, an inclined spine, a head tracking the work, and two IK arms.
"""
import numpy as np
from scipy.spatial.transform import Rotation
import chains, rigging

Y=np.array([0.,1.,0.])
U=np.arange(401)/4

def unit(v):
    return v/np.maximum(1.e-9,np.linalg.norm(v,axis=-1,keepdims=True))
def col(p):return np.asarray(p).reshape(-1,1)
def mix(a,b,t):return a+(b-a)*col(t)
def sm(a,b,u):
    t=np.clip((u-a)/(b-a),0,1)
    return t*t*(3-2*t)
def hump(t,a,b,c,d):return sm(a,b,t)*(1-sm(c,d,t))
def quat(x,y,z):
    q=Rotation.from_matrix(np.stack([x,y,z],axis=2)).as_quat()
    q[1:]*=np.cumprod(np.where(np.sum(q[1:]*q[:-1],axis=1)<0,-1.,1.))[:,None]
    return q
def bone(a,b,x):
    y=unit(a-b)
    z=unit(np.cross(x,y))
    return quat(np.cross(y,z),y,z)
def joint(a,b,bend,l,r):
    d=b-a
    s=np.linalg.norm(d,axis=1,keepdims=True)
    u=unit(d)
    along=(s*s+l*l-r*r)/(2*s)
    arm=unit(bend-u*(bend*u).sum(1,keepdims=True))
    return a+along*u+arm*np.sqrt(np.maximum(0,l*l-along**2))

def handle_stroke(sign):
    t=U-(6. if sign>0 else 0.)
    return hump(t,77,78.4,80,81)+.44*hump(t,81.2,81.8,82.2,83.2)

def grip_offset(i):
    # Grip axis between palm and curled fingers, measured in glove space.
    return np.array([-.052*i,-(.100 if i>0 else .086),-.014])

def animate(sign,front,checks=None):
    # Down the aisle towards the vehicle in the local XZ plane.
    f=1 if front else -1
    x=np.array([f,0.,0.])
    z=np.array([0.,0.,f])
    side=sign*f
    start=0. if sign<0 else 6.
    t=U-start
    station=np.array([0.,0.,-3.604 if front else 4.045])
    a=rigging.poses(sign,front,True,U)[3]
    b=rigging.poses(sign,front,False,U)[3]
    toeA,_=chains.endpoints(sign,front,True)
    toeB,_=chains.endpoints(sign,front,False)
    # Work the nearby floor binder for the run from the opposite side.
    anchor,far=chains.endpoints(-sign,front,False)
    change=sm(36,43,t)
    grip=mix(a,b,change)
    helpgrip=mix(a+.235*unit(toeA-a),b+.189*unit(toeB-b),change)
    work=hump(t,13,19.55,34,39)+hump(t,43,49.55,64,68.5)
    binder=hump(t,72,78,82,86)
    stroke=handle_stroke(sign)
    lever=rigging.handle(-sign,front,stroke)[2]
    grip=mix(grip,lever,sm(65,72,t))
    helpgrip=mix(helpgrip,anchor+.125*unit(far-anchor)+.017*Y,sm(65,72,t))
    reach=work+binder
    # Both approaches and the retreat use planted alternating boots.
    # Deviation down the ramp begins well beyond this clear deck station.
    center=station+x*side*(.866 if front else .838)-z*(.725 if front else .81)
    aisle=center+x*side*1.08-z*(2.04 if front else 2.48)
    tension=anchor.copy()
    tension[0]=sign*.892
    tension[1]=0
    tension-=z*.555
    steps=6
    gait=np.clip((t-.4)/13.6,0,1)
    leave=np.clip((t-85)/(99.7-start-85),0,1)
    retreat=np.clip((t-65.8)/8.6,0,1)
    def steps_for(p,n,offset):
        l=p*(n+1)-offset
        k=np.clip(np.floor(l*.5),0,n/2-1)
        w=np.clip((l-2*k)/2,0,1)
        return (2*k+2*sm(.04,.96,w))/n,np.sin(np.pi*w)**2
    # Kneel to collect slack. Rise with the moving eye, with a lower
    # stance under the engine deck overhang at the far end.
    low=hump(t,12.1,19,20,32)+hump(t,42,49,50,62)
    lock=hump(t,11.5,18,35,40)+hump(t,41.5,48,65,69.6)
    down=hump(t,71.2,77.4,82,86.8)
    settle=lock-low
    sway=(.018*np.sin((t+2*sign+f)*1.27)+.009*np.cos(t*.71))*(1-.7*reach)
    face=side*(-.47*(1-sm(7,15,t))+.165*lock-.34*sm(84,96-start,t)-.17*down+.032*np.sin(.39*t+f))
    X=col(np.cos(face))*x-col(np.sin(face))*z
    Z=col(np.sin(face))*x+col(np.cos(face))*z
    # The outboard leg folds under onto its knee pad, with the heel
    # rolling up. The inboard boot supports the rise and stays flat.
    kneel=(hump(t,12.25,18.55,21,30.4)+hump(t,42.5,48.6,51,60.4) if front
           else hump(t,12.25,18.55,34,39.8)+hump(t,42.5,48.6,64,69))
    kneel+=hump(t,71.5,77.35,82.5,86.85)
    feet={};lift={};swing={}; tilt={};sole={};yaw={}
    for i in (-1,1):
        offset=int(i*side>0)
        h1,l1=steps_for(gait,steps,offset)
        h2,l2=steps_for(retreat,4,1-offset)
        h3,l3=steps_for(leave,4,offset)
        home=center+x*i*.128+z*i*side*.021
        first=aisle+x*i*.131+z*i*side*.05
        end=tension+x*i*.166+z*i*side*.05
        p=mix(first,home,h1)+col(h2)*(end-home)+col(h3)*(first-end)
        lift[i]=.084*l1+.095*l2+.08*l3
        swing[i]=(h1-gait)*2.4-(h2-retreat)*1.7-(h3-leave)*1.4
        if i*side<0:p+=side*x*col(.16*hump(t,66,68,72.8,74.5))
        # Use the actual projected sole, including the toe box on the
        # trailing leg, for the contact height throughout each pivot.
        tilt[i]=kneel*1.38 if i*side>0 else kneel*0
        from soldier import source_data
        rest,art=source_data()
        label='boot_'+('L' if i>0 else 'R')
        boot=art[-1]; local=boot[1][boot[5][:,0]==list(rest).index(label)]-rest[label][:3,3]
        sole[i]=(-np.cos(tilt[i])[:,None]*local[:,1]+np.sin(tilt[i])[:,None]*local[:,2]).max(1)
        feet[i]=p+col(sole[i]+chains.FLOOR+lift[i])*Y
    # Let the centre of mass pass smoothly over the planted boot.
    walk=mix(aisle,center,gait)+col(retreat)*(tension-center)+col(leave)*(aisle-tension)
    mid=.5*(feet[-1]+feet[1])
    walk=mix(walk,mid-mid[:,1:2]*Y,.60)
    shift=.018*lock+.038*low+.056*down
    hip=walk+col(sway+.036*(lift[-1]-lift[1])/.09)*x-col(.024+shift)*z
    height=.956-.531*low-(.198 if front else .49)*settle-.531*down
    height+=.005*np.sin(t*.88+f)-.19*(lift[-1]+lift[1])+.015*stroke
    if not front:
        height-=.045*lock
        hip-=col(.036*lock)*z
    for i in [-1,1]:
        # Step into a split stance before taking weight on the pad.
        if i*side>0:
            feet[i]+=col(kneel)*(-.246*z+i*.053*x)
        else:
            feet[i]+=col(kneel)*(.157*z-i*.023*x)
        yaw[i]=face*(1-np.clip(lock+down,0,1))+i*.095+side*.05*kneel
        dx=feet[i]-(hip+i*.098*X)
        height=np.minimum(height,feet[i][:,1]+np.sqrt(np.maximum(0,.871**2-dx[:,0]**2-dx[:,2]**2)))
    hip+=col(height)*Y
    pitch=.067+1.172*low+(.45 if front else .57)*settle+1.105*down
    pitch+=.025*np.sin(t*.81+f)+.055*hump(t,38,40,41,44)
    if not front:
        pitch-=.058*lock
    up=col(np.cos(pitch))*Y+col(np.sin(pitch))*Z
    forward=np.cross(X,up)
    head=hip+.585*up
    if not front:head-=col(.071+.054*(hump(t,13.5,15.5,16.6,18)+hump(t,43.5,45.5,46.6,48)))*z
    look=.10+.74*low+.21*settle+.84*down+.075*np.sin(.56*t+.5*f)
    glance=face+.13*np.sin(.44*t+sign)*(1-reach)+side*.095*work
    hx=col(np.cos(glance))*x-col(np.sin(glance))*z
    hz=col(np.sin(glance))*x+col(np.cos(glance))*z
    hy=col(np.cos(look))*Y+col(np.sin(look))*hz
    out={'body':('body',hip,quat(X,up,forward)),'head':('head',head,quat(hx,hy,np.cross(hx,hy)))}
    for i in (-1,1):
        suffix='_L' if i>0 else '_R'
        ankle=feet[i];leg=hip+i*.098*X
        base=Z+i*col(.29+.32*(low+down)-(.51 if i*side>0 else .63)*np.minimum(1,1.15*low))*X
        if i*side>0:
            # Select the forward knee solution even as the ankle passes
            # behind the hips. Hold each knee at the pad's deck height.
            sagittal=unit(np.cross(x,leg-ankle))
            base=mix(base,sagittal+i*.08*x,sm(.06,.78,kneel))
        else:
            base=mix(base,z-i*col(.11+.15*hump(t,46,51,57,61))*x,kneel)
        knee=joint(leg,ankle,base,.44,.435)
        if i*side>0:
            knee[:,1]=np.maximum(knee[:,1],.098 if i<0 else .095)
            knee[:,1]=knee[:,1]*(1-sm(.956,1,kneel))+(.098 if i<0 else .095)*sm(.956,1,kneel)
        foot=col(np.cos(yaw[i]))*z+col(np.sin(yaw[i]))*x
        fu=col(np.cos(tilt[i]))*Y+col(np.sin(tilt[i]))*foot
        fx=np.cross(Y,foot)
        out['thigh'+suffix]=('thigh',leg,bone(leg,knee,x))
        out['shin'+suffix]=('shin',knee,bone(knee,ankle,x))
        out['boot'+suffix]=('boot',ankle,quat(fx,fu,np.cross(fx,fu)))
        shoulder=hip+.52*up+i*.205*X
        rest=shoulder+i*.124*X-.615*Y+Z*col(.13-.63*swing[i]+.033*np.cos(.58*t+i))
        primary=side==i
        # Swap hands between the lift and the deck ratchet. The inner hand
        # works the lever as the outer one holds the base of the binder.
        goal=mix(grip,helpgrip,sm(68,72,t)) if primary else mix(helpgrip,grip,sm(68,72,t))
        contact=reach if primary else np.minimum(reach,sm(13.5,20,t))
        goal=mix(rest,goal,contact)
        goal+=Y*col(.032*hump(t,14,16,18.25,19.5))+X*i*col(.065*(hump(t,14,17.5,18.25,19.5)+hump(t,34,35,36,38)))
        if not primary:
            # Approach the next link behind the other hand, then let go first.
            goal-=z*col(.115*(hump(t,16.75,18.0,18.85,20)+hump(t,34,34.55,35.85,37.0)))
            goal+=Y*col(.021*hump(t,46,47.5,48.6,49.9))
        # Shoulder protraction while leaning. Aim the wrist at a point
        # inside the grip, not at the centre of the palm mesh.
        dist=np.linalg.norm(goal-shoulder,axis=1,keepdims=True)
        shoulder+=unit(goal-shoulder)*np.clip(dist-.646,0,.087)*col(contact)
        dist=np.linalg.norm(goal-shoulder,axis=1,keepdims=True)
        palm=shoulder+unit(goal-shoulder)*np.clip(dist,.118,.682)
        pole=X*i*.52-Z*.76-Y*.95
        spare=X*i*2.8-Z+.096*Y if not primary else X*i*.108-Z-Y*.942
        pole=mix(pole,spare,hump(t,41,48,64,69))
        elbow=joint(shoulder,palm,pole,.325,.36)
        natural=Rotation.from_quat(bone(elbow,palm,X))
        tangent=mix(unit(a-toeA),unit(b-toeB),change)
        tangent=mix(tangent,unit(lever-anchor),sm(65,72,t))
        local=natural.inv().apply(tangent)
        roll=np.arctan2(local[:,0],np.maximum(.36,local[:,2]))
        from scipy.ndimage import gaussian_filter1d
        roll=gaussian_filter1d(np.clip(roll,-1.,1.)*contact,2.3)
        g=natural*Rotation.from_rotvec(col(roll)*Y)*Rotation.from_rotvec(col(i*(.28+.13*contact))*np.array([0.,0.,1.]))
        # Turn the thumb side of the glove along the axis of each fitting.
        local=g.inv().apply(tangent)
        angle=np.arctan2(-local[:,1],np.maximum(.28,local[:,2]))
        angle=gaussian_filter1d(np.clip(angle-.17,-.55,.69)*contact,2.25)
        g=g*Rotation.from_rotvec(col(angle)*np.array([1.,0.,0.]))
        roll2=np.arctan2(local[:,0],np.maximum(.52,np.linalg.norm(local[:,1:],axis=1)))
        g=g*Rotation.from_rotvec(col(gaussian_filter1d(.88*roll2*contact,1.9))*Y)
        wrist=palm-g.apply(grip_offset(i))
        elbow=joint(shoulder,wrist,pole,.325,.275)
        out['arm'+suffix]=('arm',shoulder,bone(shoulder,elbow,X))
        out['sleeve'+suffix]=('sleeve',elbow,bone(elbow,wrist,X))
        out['glove'+suffix]=('glove',wrist,quat(g.apply([1,0,0]),g.apply(Y),g.apply([0,0,1])))
        if checks is not None and not primary:
            checks['lever_hand']=palm
        if checks is not None and primary:
            checks.update(palm=palm,grip=grip,reach=reach,hip=hip,head=head,shoulder=shoulder,
                          dist=dist.ravel(),time=t,elbow=elbow)
    return out

if __name__=='__main__':
    for s in [-1,1]:
        for f in [True,False]:
            c={}
            poses=animate(s,f,c)
            t=c['time'];err=np.linalg.norm(c['grip']-np.where(col(t>71),c['lever_hand'],c['palm']),axis=1)
            print(s,f,'max contact error (mm)',round(err[c['reach']>.999].max()*1000,2))
            for k,(art,p,q) in poses.items():
                dot=(q[1:]*q[:-1]).sum(1)
                if dot.min()<.94:print(k,'abrupt',round(dot.min(),3),t[dot.argmin()])
            for event in [20,32,50,62,81]:
                j=np.where(t==event)[0][0]
                print(event,round(err[j],3),c['grip'][j].round(2),c['shoulder'][j].round(2))
