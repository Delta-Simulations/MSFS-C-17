"""Additional mixed-only action keys for the four native ground crew.
Each worker hooks and tightens one run, changes footing and repeats at the next socket.
"""
import numpy as np
from scipy.spatial.transform import Rotation as R
from motion.motion import rest,load,PREF,norm,unit,between,project,smooth,continuity
from stride import mix,yaw,pitch,soles
from paths import MIXED_Z
from trucklocks import job,TIME,DECK

def task(i,person,base,diagnostics=False):
    loc,bind,parents=rest(load(person))
    a,b=job(i,0),job(i,1)
    d=a['d']
    side=a['sign']
    time=a['t']
    def up(a,b):return smooth((time-a)/(b-a))
    def localjob(data):
        u=data['step']
        work=u(-2.6,-.58)-u(7.24,9.06)
        hold=u(-.72,.12)-u(6.35,7.06)
        high=u(.24,1.7)-u(2.37,3.54)
        # Outside knee stays low, rise a little as the hook is brought up.
        key=45.+(32.+(1.8 if i==1 else 0.))*work-4.1*high
        floor=data['floor']
        eye=data['eye']
        x=(.74*floor[0]+.26*eye[0])-data['sign']*.19
        z=floor[2]-d*(.535 if d<0 and data is a else .335)
        root=np.broadcast_to([x,0.,z],(401,3)).copy()
        return work,hold,high,key,root
    w0,h0,r0,k0,root0=localjob(a)
    w1,h1,r1,k1,root1=localjob(b)
    change=up(9.03,10.8)
    key=(k0+k1-45.)[:,0]+24*(i%2)
    h=(h0+h1)[:,0];w=(w0+w1)[:,0];r=(r0+r1)[:,0]
    frame=yaw(np.full_like(TIME,0 if d>0 else np.pi))
    root=mix(root0,root1,change)
    root-=np.array([0.,0.,MIXED_Z])
    # Sample the original crouch and stand clips in skeletal space.
    ix=key.astype(int);alpha=(key-ix)[:,None]
    tr={};src={}
    for k,par in parents.items():
        tag=PREF+k if par else k
        pp,qq=base[tag]
        def sample(v):return v[ix]+(v[ix+1]-v[ix])*alpha
        p,q=sample(pp),R.from_quat(sample(qq))
        tr[tag]=(p,continuity(q))
        fp,fq=src[par] if par else (np.zeros(3),R.identity())
        src[k]=(fp+fq.apply(p*(.01 if par else 1)),fq*q)
    orig,rot=src['Hips']
    look=rot.apply([0,0,1])
    corr=frame*yaw(-np.arctan2(look[:,0],look[:,2]))
    # Orient into the bay at each end. Keep body weight mainly over the planted leg.
    hip=root.copy()
    hip[:,1]=orig[:,1]-.032*np.sin(np.pi*w)-.019*np.sin(change*np.pi)**2+.006*np.sin(2.3*TIME+.42*i)*w
    hip[:,2]+=d*(.095*r-.054*(1.-w))
    hip[:,0]+=side*.034*np.sin(change*2*np.pi)
    # Slight weight transfer before each knee bend and an individual idle breath.
    hip[:,0]+=.009*side*np.sin(TIME*1.45+i)*(1.-w)
    hip[:,1]+=.0035*np.cos(TIME*1.87+.8*i)*(1.-w)
    world={}
    def put(k,pos,q):
        par=parents[k]
        fp,fq=world[par]
        tr[PREF+k]=(100*fq.inv().apply(pos-fp),continuity(fq.inv()*q))
        world[k]=(pos,q)
    world['Armature']=src['Armature']
    put('Hips',hip,corr*rot)
    def inherit(k):
        p,q=tr[PREF+k]
        fp,fq=world[parents[k]]
        world[k]=(fp+fq.apply(p*.01),fq*R.from_quat(q))
    def get(k):return hip+corr.apply(src[k][0]-orig)
    # A short side step, transferring support before lifting the trailing foot.
    for name,sg in [('Left',1),('Right',-1)]:
        fk=name+'Foot';uk=name+'UpLeg';lk=name+'Leg'
        first=(sg*d==-side)
        stage=up(9.02,9.89) if first else up(9.94,10.81)
        foot=get(fk)+mix(root0,root1,stage)-mix(root0,root1,change)

        boot=corr*src[fk][1]
        bottom=np.einsum('ij,kj->ik',(boot*bind[fk][1].inv()).as_matrix()[:,1],soles(person)[name]).min(1)
        foot[:,1]=-.013-bottom+.072*np.sin(np.pi*stage)
        # Hold boot centres in place through the pull. Rock over the toe of
        # the trailing boot as the knee descends. Allow a step into the crouch.
        weight=smooth((w-.38)/.52)
        for col in (0,2):
            pivot=foot[:,col]-mix(root0,root1,stage)[:,col]
            off=np.interp(.5,[0,1],[pivot[0],pivot[-1]])
            fixed=np.mean(pivot[(w>.997)&(r<.02)])
            foot[:,col]+=off+(fixed-off)*weight-pivot
        foot[:,1]+=.028*np.sin(np.pi*weight) if sg*d==-side else 0.

        x=get(uk)
        pole=unit(project(.65*(get(lk)-x)+.35*np.array([.035*sg*d,0,.39*d]),unit(foot-x)))
        l1,l2=[np.linalg.norm(loc[k][0]) for k in (lk,fk)]
        length=norm(foot-x)
        u=(length**2+l1*l1-l2*l2)/(2.*length)
        knee=x+unit(foot-x)*u+pole*np.sqrt(np.maximum(.00016,l1*l1-u*u))
        put(uk,x,between(get(lk)-x,knee-x)*corr*src[uk][1])
        put(lk,knee,between(get(fk)-get(lk),foot-knee)*corr*src[lk][1])
        put(fk,foot,boot)
    # Look from the socket to the vehicle eye before the hand lifts the hook.
    aim=side*(1.-change*2)*d
    for k in ['Spine','Spine1','Spine2','Neck','Head']:
        inherit(k)
        if k in ('Spine1','Neck','Head'):
            x,q=world[k]
            amount={'Spine1':.09,'Neck':.115,'Head':.12}[k]
            tilt=(.065*w-.165*np.roll(r,-3)) if k!='Spine1' else .034*w
            put(k,x,frame*yaw(amount*aim*w)*pitch(tilt)*frame.inv()*q)
    # Both hands use the same clock as the chain geometry.
    origin=np.array([0.,DECK+.015,MIXED_Z])
    grip=mix(a['grip'],b['grip'],change)-origin
    tool=mix(a['foot'],b['foot'],change)-origin
    for name,sg in [('Left',1),('Right',-1)]:
        collar=name+'Shoulder';pk=name+'Arm';fk=name+'ForeArm';hk=name+'Hand'
        inherit(collar);inherit(pk)
        shoulder,_=world[pk]
        sign=sg*d
        main=1.-change if sign==side else change
        l1,l2=[np.linalg.norm(loc[k][0]) for k in (fk,hk)]
        def elbow_basis(q):return q*R.from_matrix([[0,0,-sg],[0,-1,0],[-sg,0,0]])
        relaxed=shoulder+frame.apply(np.array([sg*.094,-.52,.121]))
        brace=get(name+'Leg')+np.array([sign*.043,.066,.025*d])
        brace[:,1]=np.clip(brace[:,1],.25,shoulder[:,1]-.25)
        brace[:,0]+=sign*.037
        brace=mix(brace,tool+[sign*.134,.053,-.012*d],.57*h*(1.-r))
        contact=mix(brace,grip,main)
        target=mix(relaxed,contact,w*(1.-main)+h*main)
        # Give the glove room to curl around the handle at the contact point.
        target[:,1]=np.maximum(target[:,1],.107-.029*h*main*(1.-r))
        # Forearms cannot collapse to zero length directly beneath a
        # shoulder. Shift the shoulder back as the hand crosses the body.
        prox=unit(target-shoulder)*np.minimum(norm(target-shoulder)-.237,0.)
        direction=unit(target-shoulder)
        palm=.09 if person==1 else .086
        adjust=prox+direction*np.clip(norm(target-shoulder)-(l1+l2+palm)*.977,0.,.064)
        x,q=world[collar];put(collar,x+adjust,q)
        shoulder=shoulder+adjust
        length=norm(target-shoulder)
        wrist=shoulder+direction*np.clip(length-palm,.137,(l1+l2)*1.065)
        length=norm(wrist-shoulder)
        pole=unit(project(np.array([.93*sign,-.62,-.95*d]),direction))
        u=(length**2+l1*l1-l2*l2)/(2.*np.maximum(.01,length))
        elbow=shoulder+direction*u+pole*np.sqrt(np.maximum(.00023,l1*l1-u*u))
        neutral=elbow_basis(frame*pitch(-.46))
        def orient(axis):return between(neutral.apply([0.,1.,0.]),axis)*neutral
        put(pk,shoulder,orient(elbow-shoulder))
        put(fk,elbow,orient(wrist-elbow))
        put(hk,wrist,orient(direction)*yaw(sg*(.12+.43*w)))
        if diagnostics:
            check=(main*h>.995)
            err=norm(wrist+direction*palm-grip)[check,0]
            print(i,name,'peak mm',round(err.max()*1000,2),'at',TIME[check][err.argmax()])
        for finger in ('Index','Middle','Ring','Pinky','Thumb'):
            for j in range(1,4):
                k=hk+finger+str(j)
                if k not in loc or finger=='Thumb':continue
                v,_=tr[PREF+k]
                curl=(.28+.37*w+.39*main*h)*(.76 if j==3 else 1)
                tr[PREF+k]=(v,continuity(loc[k][1]*pitch(curl)))
    return tr
if __name__=='__main__':
    from stride import walking
    for i,p in enumerate([1,2,2,1]):
        task(i,p,walking(i,p),True)
