"""Compare the staged glTF motion against each task hand pose and ramp contacts."""
import numpy as np
from gait_qa import fk,boots,size,Person
from motion.motion import source
from scipy.spatial.transform import Rotation as R
for i in range(4):
    c=Person(i)
    old,src=source(i)
    work,_=fk(c,np.arange(401),True)
    origin=work['Armature'][0]
    hands=[]
    for side in ('Left','Right'):
        s=side[0]
        curl=R.from_quat(old['middle2_'+s,'rotation'][:401]).as_rotvec()[:,2]
        grab=abs(curl)>.55
        a,r=src['glove_'+s]
        goal=a+r.apply([0.,-.008 if i in [0,3] else -.018,0.])
        delta=size((work[side+'Hand']-goal[:401]-origin)[grab])
        assert delta.max()<.002,(side,delta.max())
        hands.append(delta.max()*1e3)
    print('Worker',i+1,'grip error mm', np.round(hands,3))
    for start,d,mixed in [(400,1,True),(1200,-1,False),(1201,1,True),(1577,1,False)]:
        idx=start+d*np.arange(376)
        p,skin=fk(c,idx,mixed)
        pose,_=fk(c,np.array([400]),mixed)
        assert max(size(p[k][0]-pose[k][0]) for k in pose)<.0001
        sep=size((p['LeftFoot']-p['RightFoot'])[:,::2])
        assert sep.min()>.14,sep.min()
        gaps=np.minimum(*[boots(c,skin,s)[:,0] for s in (1,-1)])
        h=p['Hips']
        lip=np.where((h[:,2]>-17.45)&(h[:,2]<-15.05))[0]
        mid=np.array([1000*c.gap(start+d*(j+.5),mixed) for j in lip])
        print(start,'min ankle separation cm',round(sep.min()*100,1),'extreme support gap at keys and lip midpoints mm',np.round([gaps.min(),gaps.max(),mid.min(),mid.max()],1))
        assert max(abs(gaps))<6 and max(abs(mid))<10
print('PASS 4 workers, 16 route checks, grasp targets and work/walk transitions')


# Validate the emitted truck pose against the actual animation keys, independent
# of the source IK. The grip is on the local +Y axis of each rig's hand.
from trucklocks import TIME,job
for i in range(4):
    c=Person(i)
    p,skin=fk(c,np.arange(1953,2354),True)
    world=skin@np.linalg.inv(c.bind)
    support=np.minimum(boots(c,skin,1)[:,0],boots(c,skin,-1)[:,0])
    assert np.max(np.abs(support))<4.,(i,support.min(),support.max())
    for j in range(2):
        data=job(i,j)
        name='Left' if data['d']*data['sign']==1 else 'Right'
        idx=next(k for k,t in enumerate(c.skeleton) if c.n[t]['name']=='mixamorig:'+name+'Hand')
        axis=world[:,idx,:3,1]
        palm=p[name+'Hand']+axis/size(axis)[:,None]*(.09 if i in (0,3) else .086)
        grab=(data['t']>=.12)&(data['t']<=6.35)
        gap=size((palm-data['grip'])[grab]).max()
        assert gap<.002,(i,j,gap)
        for a,b in (('Arm','ForeArm'),('ForeArm','Hand')):
            length=size(p[name+a]-p[name+b])
            assert length.min()>.20 and length.max()<.31,(i,name,a,length.min(),length.max())
    assert max(size(np.diff(p[s+'Hand'],axis=0)).max() for s in ('Right','Left'))<.17
    low=min(min(x[:,1].min() for x in c.points(k)) for k in range(1953,2354))
    assert low>=-1.704,(i,low)
    print('PASS truck handler',i,'both grip traces, arm lengths and deck clearance mm',round((low+1.701824)*1e3,2))
