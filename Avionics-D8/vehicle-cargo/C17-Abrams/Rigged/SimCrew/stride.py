"""Individually planted MSFS crew paths, with a dedicated forward-facing return.
The contact clock uses local 80-ms samples and the EFB's fixed 30-second window.
Time runs outwards in the stored keys, including on the inbound branches.
"""
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d as blur
from functools import lru_cache
from motion.motion import load,rest,retarget,PEOPLE,PREF,between,unit,norm,smooth,continuity
from gait2_native import Reference,phase_clock,swing_profile
from paths import ramp,MIXED_Z,SOLO_Z,ease

P=np.asarray(ramp.profile()).T
def ground(z):return np.interp(z,*P)
def mix(a,b,w):return a+(b-a)*w[:,None]
def turn(a,b,w):return a*R.from_rotvec((a.inv()*b).as_rotvec()*w[:,None])
def yaw(a):return R.from_euler('y',np.asarray(a)[...,None])
def pitch(a):return R.from_euler('x',np.asarray(a)[...,None])
def roll(a):return R.from_euler('z',np.asarray(a)[...,None])
def angle(q):
    x,y,z=q.apply([0,0,1])
    return np.arctan2(x,z)
def unwrap(a,b):return a+np.arctan2(np.sin(b-a),np.cos(b-a))
def column(a,b,c):return np.column_stack(np.broadcast_arrays(a,b,c))
def easein(x):
    z=np.clip(x,0.,1.)
    return z*z*z*(10.-15.*z+6.*z*z)
# First move, turn time, duration, average full stride, hip shift, arm swing,
# elbow carriage, toe out, separation from centerline and ramp exit radius.
PROFILE=[
 (.17,1.14,24.44,1.294,.026,.285,.304,.071,1.05,2.62),
 (.74,1.24,24.42,1.189,.023,.305,.347,.044,1.15,2.58),
 (.09,1.39,26.84,1.233,.024,.252,.385,.057,.86,2.02),
 (.72,1.24,26.65,1.338,.029,.312,.295,.080,.98,2.14)]
# Personal accents are small deviations from the recorded motion. Two
# people share each reference, but they lead turns and carry their arms
# differently. Positive arm bias advances the elbow along the path.
#                 L/R extra swing, L/R elbow bend, shoulder bias, head lead
STYLE=[
    (( .063,-.052),(-.035, .073),-.023, 3.5),  # long left swing, loose wrist
    ((-.056, .072),( .110,-.046), .071, 2.5),  # short, quick steps, left arm tucked
    (( .092,-.014),(-.080,-.009), .022, 4.1),  # long reach, looks into corners early
    ((-.048, .088),( .048, .103), .039, 3.0)]  # high right hand, measured stride
sides=[('Left',1),('Right',-1)]
t=np.arange(376)*.08
@lru_cache(None)
def soles(person):
    doc=load(person)
    raw=(PEOPLE/f'ahqw Mil Gcrew USA {person} Walk'/'model'/doc['buffers'][0]['uri']).read_bytes()
    verts=[]
    for a in doc['meshes'][0]['primitives']:
        acc=doc['accessors'][a['attributes']['POSITION']]
        view=doc['bufferViews'][acc['bufferView']]
        x=np.ndarray((acc['count'],3),'<f4',raw,offset=view.get('byteOffset',0)+acc.get('byteOffset',0),strides=(view['byteStride'],4))
        verts.append(x[:,[0,2,1]]*[.01,-.01,.01])
    v=np.vstack(verts)
    bind=rest(doc)[1]
    return {s:np.unique(v[(v[:,0]*sg>0)&(v[:,1]<.072)],axis=0)-bind[s+'Foot'][0] for s,sg in sides}
def route(i,side,start,lane,rad,mixmode):
    z=np.linspace(start[2],-18.25,1100)
    x=abs(start[0])+((2.195-abs(start[0])) if i>=2 else .018)*smooth((start[2]-z)/2.6)
    x+=(lane-x)*smooth((-5.72-z+(0 if mixmode else 1.02))/4.22)
    a=np.linspace(0,np.pi/2,201)[1:]
    x=np.r_[x,lane+rad*(1.-np.cos(a)),21.]
    z=np.r_[z,z[-1]-rad*np.sin(a),z[-1]-rad]
    d=np.r_[0.,np.cumsum(np.hypot(np.diff(x),np.diff(z)))]
    x*=side
    h=np.unwrap(np.arctan2(np.gradient(x,d),np.gradient(z,d)))
    def sample(u):
        return np.interp(u,d,x),np.interp(u,d,z),np.interp(u,d,h)
    return sample
def timed(i,idx,nominal,course,stance,foot0,heading0,ball,sg,person,heel,back):
    """Heel strike and toe release on fixed world-space footprints."""
    side=(-1,1)[i%2]
    first,pivot,travel,stride,_,_,_,toe,_,_=PROFILE[i]
    moving=sg==side if not back else sg!=side
    c0=first+(.00 if moving else .485)*pivot
    c1=c0+.51*pivot
    if moving:c1=first+.56*pivot
    # Staggering the turns keeps one boot on deck. Each step travels on an arc.
    x,z,h=course(nominal)
    h=unwrap(heading0,h+(np.pi if back else 0))
    h=np.unwrap(h)
    toeout=sg*toe
    h+=toeout
    w=(.091 if person==1 else .084)+.006*np.sin(2.12*nominal+i)
    # On the apron the inner boot follows a tighter radius. Widen its
    # track on a turn so the outside leg can swing past on a chord.
    offset=sg*(w+.036*smooth((-z-17.7)/1.35)*smooth((z+21.65)/1.18))
    x+=np.cos(h-toeout)*offset
    z-=np.sin(h-toeout)*offset
    if moving and not back and i>=2:
        # Step the leading boot toward the ramp before swinging the
        # trailing one around. Turning both toes in place crosses the feet.
        z[0]-=.180
        x[0]+=side*.043
    if moving and back and i==0:z[0]+=.114
    swing=np.zeros_like(t)
    tilt=np.zeros_like(t)
    phase=smooth((t-c0)/(c1-c0))
    xx=foot0[0]+(x[0]-foot0[0])*phase
    zz=foot0[2]+(z[0]-foot0[2])*phase
    hh=heading0+(h[0]-heading0)*phase
    swing+=.062*np.sin(np.pi*phase)
    # Each step covers two contacts. Transfer pressure from heel to ball
    # before lifting the trailing toe clear of the ramp.
    u,walkdist,walktilt=swing_profile(person,idx)
    for j in range(1,len(nominal)):
        ta,tb=stance[j-1],stance[j]
        rampstep=smooth((-min(z[j-1],z[j])-6.25)/1.4)*smooth((max(z[j-1],z[j])+17.15)/1.35)
        lip=np.exp(-((z[j]+16.38)/.48)**2)
        lo=ta+(.263-.005*rampstep)*(tb-ta)
        hi=tb-(.263-.005*rampstep-.030*lip)*(tb-ta)
        raw=(t-lo)/(hi-lo)
        f=1.-raw if back else raw
        captured=np.interp(f,u,walkdist)
        s=.42*(1.-captured if back else captured)+.58*smooth(raw)
        thru=np.sin(np.pi*s)
        xx+=(x[j]-x[j-1])*s+sg*.013*thru*np.cos(h[j])
        zz+=(z[j]-z[j-1])*s-sg*.013*thru*np.sin(h[j])
        hh+=(h[j]-h[j-1])*s
        lift=(.035,.042,.038,.035)[i]*(1.+.12*np.cos(i*3+j*1.6))
        lift+=rampstep*(.017 if back else .004)
        if min(z[j],z[j-1])<-15.6 and max(z[j],z[j-1])>-16.9:lift+=.009
        strength=np.clip(abs(nominal[j]-nominal[j-1])/.94,0,1)
        swing+=lift*thru*(.55+.45*strength)
        profile=np.interp(f,u,walktilt)
        pitchup=.294-.134*rampstep
        pitchdown=.517-.177*rampstep
        ease=smooth((f+.146)/.12)*(1.-smooth((f-.969)/.235))
        tilt+=strength*ease*profile*np.where(profile>0,pitchdown,pitchup)
    if moving and not back and i>=2:
        zz-=.058*np.sin(np.pi*phase)
    up=ground(zz+np.cos(hh)*.16)
    down=ground(zz-np.cos(hh)*.09)
    grade=np.clip(-np.arctan((up-down)/.25),-.29,.29)
    q=yaw(hh)*pitch(grade+tilt)
    # Roll about the ball at push-off, the heel on arrival.
    pivot=column(0,-heel,np.where(tilt>0,ball,-.054))
    delta=(yaw(hh)*pitch(grade)).apply(pivot)-q.apply(pivot)
    xx+=delta[:,0];zz+=delta[:,2]
    cloud=soles(person)[idx]
    corners=cloud@q.as_matrix().transpose(0,2,1)
    base=(ground(zz[:,None]+corners[:,:,2])-corners[:,:,1]).max(1)
    # A lifting boot clears small ramp lips without an abrupt vertical step.
    follow=blur(base,.88)
    yy=base+.0015+swing+np.maximum(0.,follow-base)*smooth(swing/.011)
    yy+=np.maximum(0.,blur(yy,.67)-yy)*smooth(swing/.007)
    # Protect the raised ramp toe between the 80 ms animation samples.
    # Extra clearance is confined to the unweighted boot.
    lip=np.exp(-((zz+16.34)/.150)**2)
    yy+=.046*lip*smooth(swing/.009)
    return column(xx,yy,zz),q,swing
def single(i,person,old,mixmode,back):
    local,bind,parents=rest(load(person))
    origin=np.array([0,-1.686824,MIXED_Z if mixmode else SOLO_Z])
    pose0={}
    for k,par in parents.items():
        o,q=pose0[par] if par else (origin,R.identity())
        a,r=old[PREF+k if par else k]
        pose0[k]=(o+q.apply(a[400]*(.01 if par else 1)),q*R.from_quat(r[400]))
    side=(-1,1)[i%2]
    first,pivot,travel,stride,sway,swing,flex,toe,lane,rad=PROFILE[i]
    start=(pose0['LeftUpLeg'][0]+pose0['RightUpLeg'][0])*.5
    h0=angle(pose0['Hips'][1])
    course=route(i,side,start,lane,rad,mixmode)
    begin=first+pivot
    speed=(1.113,1.134,1.205,1.183)[i]
    w=1.16
    period=stride/speed
    def travel_at(q):
        u=np.clip((q-begin)/travel,0.,1.)
        dist=speed*(travel-w)*ease(u,w/travel)
        # Vary pace between steps, with zero displacement at both marks.
        pulse=(.026,.030,.023,.029)[i]*np.sin((2.15,2.30,2.27,1.94)[i]*dist+.47*i)
        return dist+pulse*np.sin(np.pi*u)**2
    dist=travel_at(t)
    pace=smooth((t-begin+.08)/w)*smooth((begin+travel+.05-t)/w)
    x,z,th=course(dist)
    h=unwrap(h0,th+(np.pi if back else 0))
    h=np.unwrap(h)
    phase=(t-first)/pivot
    facing=h0+(h-h0)*smooth(phase)
    turns=smooth(phase)
    extras,bends,bias,lead=STYLE[i]
    blend=smooth((t-first+.05)/.68)
    aisle=smooth((z+6)/1.25)*smooth((7.65-z)/1.1)
    boots={}
    for side_name,sg in sides:
        leading=(sg==side if not back else sg!=side)
        grid=np.linspace(begin,begin+travel,3001)
        _,zz,_=course(travel_at(grid))
        recent=smooth((-zz-6.5)/1.3)*smooth((zz+17.)/1.3)
        phase_time=np.cumsum(np.r_[0.,np.diff(grid)*(1.+.125*recent[:-1])])
        event=np.interp(np.arange((.03 if leading else .53)*period,phase_time[-1]-.08,period),phase_time,grid)
        event+=.022*np.sin(event*1.51+i*2.1)+.012*np.sin(event*2.48-i)+.011*sg*np.cos(.8*event+i)
        event=np.r_[event,begin+travel+.21] if event[-1]<begin+travel-.49 else event
        positions=travel_at(event)
        positions[0]=0.
        if event[-1]-event[-2]<.74*period:event=event[:-1];positions=positions[:-1]
        positions[-1]=travel_at(begin+travel)
        if sg==1:
            native=Reference(person,phase_clock(event,t,back))
        f=pose0[side_name+'Foot']
        source_angle=angle(f[1]*bind[side_name+'Foot'][1].inv())
        heel=-soles(person)[side_name][:,1].min()
        boots[side_name]=timed(i,side_name,positions,course,event,f[0],source_angle,.15 if person==1 else .12,sg,person,heel,back)
    # Phase the weight shift and spinal rotation from the actual
    # separation of the planted boots. Suppress sideways drift around corners.
    frame=yaw(facing)
    stride_vec=frame.inv().apply(boots['Left'][0]-boots['Right'][0])[:,2]
    cycle=np.clip(blur(stride_vec,1.04)/(.397*stride),-1.04,1.04)*pace
    weight=blur((boots['Right'][2]-boots['Left'][2])/.051,.90)*pace
    weight+=side*(1 if not back else -1)*np.sin(phase*2*np.pi)*np.sin(np.pi*turns)*.63
    # The source skeleton shifts over each planted boot. Retain its asymmetric
    # pelvic rotation including a little of the original forward/backward travel.
    recorded=native.position()*pace[:,None]
    hips=yaw(facing-.019*cycle)*roll(-.008*weight)*native.delta('Hips',.88*pace)
    lateral=.32*sway*weight+.89*recorded[:,0]
    mid=column(x,0,z)+frame.apply(column(lateral,0,.008*pace+.53*recorded[:,2]))
    sockets=(local['LeftUpLeg'][0]+local['RightUpLeg'][0])*.5
    soft=ground(z)
    floor=blur(soft,1.55)
    span=sum(np.linalg.norm(local['Left'+k][0]) for k in ['Leg','Foot'])
    high=span+(.14 if person==1 else .106)-.016
    y=floor+high-.012*cycle**2-.017*np.sin(np.pi*turns)**2
    y+=.39*recorded[:,1]-.003*pace
    for name,sg in sides:
        v=boots[name][0]
        socket=hips.apply(local[name+'UpLeg'][0]-sockets)
        horiz=((mid[:,::2]+socket[:,::2]-v[:,::2])**2).sum(1)
        y=np.minimum(y,v[:,1]-socket[:,1]+np.sqrt(np.maximum(.09,(.995*span)**2-horiz)))
    # Anticipate the step down before the ramp lip. A follower clamped to
    # each ankle separately would let the hips snap down at heel strike.
    limits=y.copy()
    # Use the smooth lower envelope of the leg extension limits. Bias
    # small on the ramp so the knees absorb the step before the foot lands.
    tol=.0069-.0045*smooth((-6.5-z)/1.1)*smooth((17.35+z)/1.0)
    for _ in range(39):
        y=np.minimum(limits, .5*y+.25*(np.r_[y[0],y[:-1]]+np.r_[y[1:],y[-1]])+.25*tol)
    y=blur(y,1.02)
    # Move the smooth arc down just enough to clear each limiting foot.
    error=np.maximum(0.,y-limits)
    for _ in range(5):error=np.maximum(error,.82*np.maximum(np.r_[error[0],error[:-1]],np.r_[error[1:],error[-1]]))
    mid[:,1]=y-error-.015*np.exp(-((z+16.09)/.44)**2)
    out={};pose={}
    def setbone(k,p=None,q=None):
        par=parents[k]
        v,r=pose[par] if par else (origin,R.identity())
        a=local[k][0] if p is None else r.inv().apply(p-v)
        if a.ndim==1:a=np.tile(a,(376,1))
        rot=local[k][1] if q is None else r.inv()*q
        if rot.single:rot=R.from_quat(np.tile(rot.as_quat(),(376,1)))
        pose[k]=(v+r.apply(a),r*rot)
        key=PREF+k if par else k
        a=a*100 if par else a
        b,c=old[key]
        transition=blend
        if k.endswith(('Arm','Hand','Shoulder')):transition=smooth((t-first+.04)/.78)
        out[key]=(mix(b[400],a,transition),continuity(turn(R.from_quat(c[400]),rot,transition)))
    setbone('Armature')
    setbone('Hips',mid-hips.apply(sockets),hips)
    for name,sg in sides:
        startleg=pose['Hips'][0]+hips.apply(local[name+'UpLeg'][0])
        goal,foot,_=boots[name]
        length=norm(goal-startleg)
        a=unit(goal-startleg)
        # Follow the knee's yaw from the local recording and preserve the
        # ankle contact. Do not let either knee twist through the stance leg.
        qref=hips*native.rotation(name+'UpLeg')
        lateral=qref.apply([0,1,0])
        bend=np.clip(frame.inv().apply(lateral)[:,0],-.15,.15)
        pole=frame.apply(column(sg*.050+.46*bend*pace,0.,1.))
        pole=unit(pole-(pole*a).sum(1)[:,None]*a)
        l1,l2=[np.linalg.norm(local[name+k][0]) for k in ('Leg','Foot')]
        reach=(l1*l1-l2*l2+length**2)/(2*length)
        knee=startleg+a*reach+pole*np.sqrt(np.maximum(.00001,l1*l1-reach**2))
        for k,b,v in [('UpLeg',startleg,knee),('Leg',knee,goal)]:
            d=unit(v-b)
            j=unit(np.cross(d,frame.apply([1,0,0])))
            q=R.from_matrix(np.stack((np.cross(d,j),d,j),axis=2))
            setbone(name+k,b,q)
        setbone(name+'Foot',goal,foot*bind[name+'Foot'][1])
        setbone(name+'ToeBase');setbone(name+'Toe_End')
    direction=-1 if back else 1
    rate=blur(np.gradient(facing),1.5)*direction
    slope=np.arctan((ground(z+.48)-ground(z-.48))/.96)
    # A turn starts with a glance. Each person scans a different side of
    # the aisle before refocusing on the break in the ramp ahead.
    heading=blur(facing,1.5)
    breath=.013*np.sin(1.61*t+1.11*i)
    tilt=(.032,.079,.045,.062)[i]+breath+.013*pace+(.30 if back else -.073)*slope
    torso=yaw(heading+.59*rate)*pitch(tilt)*roll(-.49*rate)
    for k,r in [('Spine',.52),('Spine1',.78),('Spine2',1.)]:
        ref=torso*native.delta(k,pace)*bind[k][1]
        # Turn the lumbar spine in stages. Native spine offsets are absolute
        # (the lumbar rotation has already been inherited in the source).
        setbone(k,q=turn(hips*bind[k][1],ref,np.full(len(t),r)))
    chest=pose['Spine2'][1]*bind['Spine2'][1].inv()
    def glance(start,duration):
        return smooth((t-start)/.39)*(1.-smooth((t-start-duration)/.51))
    # Glance at a partner, check the deck, or look up to the apron.
    # Offsets and durations in seconds from the end of the initial turn.
    checks=[[(.94,.76,.24),(6.1,1.17,-.13),(11.1,.8,.07)],
            [(1.9,1.35,-.11),(5.8,.61,.26),(12.4,1.1,-.17)],
            [(2.1,.58,.10),(8.8,.98,-.09),(12.1,.79,.26),(21.2,.84,-.09)],
            [(1.5,1.26,-.06),(7.45,1.24,.18),(15.8,.86,-.16)]]
    lookaside=side*sum(a*glance(begin+s,d) for s,d,a in checks[i])
    lip_time=np.interp(-16.3,-z,t)
    watch=glance(lip_time-(1.6,2.15,1.93,1.37)[i],(1.34,2.06,1.54,1.16)[i])
    scan=lookaside+.024*np.sin(.95*t+i*1.63)+.013*np.sin(2.4*t+i)
    look=yaw(heading+np.clip(rate*lead,-.40,.40)+scan)*pitch((.04,.092,.048,.072)[i]+blur(slope,4.4)*(.46 if not back else .24)+(.071,.147,.116,.084)[i]*watch+.017*np.sin(2*t+i))*roll(-.34*rate)
    setbone('Neck',q=turn(chest,look,np.full(len(t),.48))*native.delta('Neck',.56*pace)*bind['Neck'][1])
    setbone('Head',q=look*native.delta('Head',.75*pace)*bind['Head'][1]);setbone('HeadTop_End')
    # Local native rotation tracks preserve timing of the two shoulders, flexion
    # of each elbow and the individual wrists. Blend nearer the hips in the
    # narrow aisle and relax the arms on start and stop.
    amplitude=pace*(.93-.40*aisle)*(.95+.05*np.sin(t*1.72+1.19*i))
    for name,sg in sides:
        arm=0 if sg==1 else 1
        lag=(.004,-.017,.020,.009)[i]+.012*sg
        # Ease the offset while squeezing past the parked vehicle. The
        # camera sees distinct carriage again as the aisle opens onto the ramp.
        accent=pace*(1.-.83*aisle)
        drive=bias-extras[arm]*sg*cycle
        def arc(change):
            return frame*pitch(-change*accent)*frame.inv()
        upper_delta=arc(drive)
        fore_delta=arc(drive+bends[arm]+.016*np.cos(1.3*t+i+sg))
        bend=flex-.028*sg*cycle+.032*pace+.018*np.sin(1.7*t+sg+i)
        delayed=np.interp(t-.07*direction,t,cycle)
        ups=-.104-sg*swing*cycle*(1.-.21*aisle)
        fore=-.104-sg*swing*delayed*(1.-.21*aisle)+bend
        collar=name+'Shoulder'
        source=bind[name+'Arm'][0]-bind[collar][0]
        dest=chest.apply(column(sg*.116,-.041-.01*(person==1),.002-sg*.01*cycle))
        target=between(chest.apply(source),dest)*chest*bind[collar][1]
        basis=R.from_matrix([[0,0,-sg],[0,-1,0],[-sg,0,0]])
        upper=frame*roll(sg*(.14-.06*aisle))*pitch(-ups)*basis
        lower=frame*roll(sg*(.06-.055*aisle))*pitch(-fore)*basis
        for k,resting,gain in [(collar,target,.91),(name+'Arm',upper,.91),(name+'ForeArm',lower,.75),(name+'Hand',lower*roll(-sg*(.092+.033*cycle)),.69)]:
            r=pose[parents[k]][1]*native.rotation(k,lag)
            authored=turn(resting,r,amplitude*gain)
            # The lower arm has already inherited the shoulder's offset
            # through its native parent. Add only the residual bend.
            if k==name+'Arm':
                authored=upper_delta*authored
            if k==name+'ForeArm':
                authored=turn(fore_delta,fore_delta*upper_delta.inv(),amplitude*gain)*authored
            setbone(k,q=authored)
    for k in parents:
        if k not in pose:
            q=R.from_quat(old[PREF+k][1][400])
            hand=turn(q,native.rotation(k),pace*.49)
            setbone(k,q=pose[parents[k]][1]*hand)
    return out

def approach(i,person,tr):
    # Preserve the original fastening pose and the approach foot targets.
    # Release the old braced-elbow pose on the short moves to and from the job.
    local,bind,parents=rest(load(person))
    idx=np.arange(401)
    body={}
    for k,par in parents.items():
        v,r=body[par] if par else (np.zeros(3),R.identity())
        x,q=tr[PREF+k if par else k]
        body[k]=(v+r.apply(x[:401]*(.01 if par else 1)),r*R.from_quat(q[:401]))
    u=idx-24*(i%2)
    weight=1.-smooth((u-39.)/19.)+smooth((u-338.)/15.)
    hips,rot=body['Hips']
    look=rot.apply([0,0,1])
    frame=yaw(np.unwrap(np.arctan2(look[:,0],look[:,2])))
    length=frame.inv().apply(body['LeftFoot'][0]-body['RightFoot'][0])[:,2]
    sweep=blur(np.clip(length/.33,-1.,1.),1.2)*smooth(norm(np.gradient(hips[:,::2],axis=0))[:,0]/.038)
    for name,sg in sides:
        basis=R.from_matrix([[0,0,-sg],[0,-1,0],[-sg,0,0]])
        upper=-.118-sg*(.182+.009*i)*sweep
        lower=upper+PROFILE[i][6]+.04
        q=frame*roll(.135*sg)*pitch(-upper)*basis
        r=frame*roll(.065*sg)*pitch(-lower)*basis
        w=r*roll(-sg*.093)
        for part,global_q,parent_q in [('Arm',q,body[name+'Shoulder'][1]),('ForeArm',r,q),('Hand',w,r)]:
            k=name+part
            trans,quat=tr[PREF+k]
            q0=R.from_quat(quat[:401])
            quat[:401]=continuity(turn(q0,parent_q.inv()*global_q,weight))
            if part!='Arm':trans[:401]=mix(trans[:401],local[k][0]*100,weight)
    return tr
@lru_cache(4)
def walking(i,person):
    tr=approach(i,person,retarget(i,person))
    walk=[single(i,person,tr,m,b) for m,b in [(True,False),(False,False),(True,True),(False,True)]]
    result={}
    for key,(xyz,rot) in tr.items():
        def concat(j):
            a,b,c,d=[leg[key][j] for leg in walk]
            gap=np.linspace(a[-1],b[-1],51)[1:-1] if j==0 else continuity(turn(R.from_quat(a[-1]),R.from_quat(b[-1]),np.arange(1,50)/50))
            out=np.vstack([(xyz,rot)[j][:400],a,gap,b[::-1],c,d])
            assert len(out)==1953 and np.isfinite(out).all()
            return out
        result[key]=(concat(0),continuity(R.from_quat(concat(1))))
    return result
