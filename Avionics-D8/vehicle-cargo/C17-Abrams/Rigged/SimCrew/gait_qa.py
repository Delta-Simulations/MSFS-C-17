"""Read-only QA of staged C17 cargo crew tracks. Run python -B gait_qa.py."""
import numpy as np
from pathlib import Path
from rigcheck import Person, R, ramp
from scipy.ndimage import gaussian_filter1d as smooth

RATE=12.5
profile=np.asarray(ramp.profile()).T
def deck(z):return np.interp(z,*profile)
def size(x):return np.linalg.norm(x,axis=-1)
def angle(a,b):
    return np.rad2deg(np.arccos(np.clip((a*b).sum(-1)/(size(a)*size(b)),-1.,1.)))
def pct(a,which=(5,50,95)):
    if len(a)==0:return 'n/a'
    return '/'.join(f'{v:.1f}' for v in np.percentile(a,which))

def fk(c,keys,mixed):
    mats={}
    tracks={(j,k):v for j,k,v in c.tracks}
    for j,p in c.links:
        n=c.n[j]
        def values(k,default):
            v=tracks.get((j,k))
            if v is None:return np.tile(n.get(k,default),(len(keys),1))
            if len(v)==2:return np.tile(v[int(mixed)],(len(keys),1))
            return v[keys]
        M=np.tile(np.eye(4),(len(keys),1,1))
        M[:,:3,3]=values('translation',[0]*3)
        M[:,:3,:3]=R.from_quat(values('rotation',[0,0,0,1])).as_matrix()*values('scale',[1]*3)[:,None,:]
        mats[j]=mats[p]@M if p>=0 else M
    xyz={c.n[j]['name'].removeprefix('mixamorig:'):m[:,:3,3] for j,m in mats.items()}
    return xyz,np.stack([mats[j] for j in c.skeleton],1)@c.bind

def boots(c,skin,sign):
    cloud=[]
    for part in c.parts:
        x=part['pos']
        mask=(x[:,1]<.19)&(sign*x[:,0]>0.)
        if mask.any():
            cloud.append(np.column_stack([x[mask],part['joints'][mask],part['weights'][mask]]))
    a=np.unique(np.vstack(cloud),axis=0)
    heel,toe=np.percentile(a[:,2],[32,68])
    gaps=[]
    for batch in np.array_split(skin,16):
        m=np.zeros((len(batch),len(a),3,4))
        for j in range(4):
            m+=batch[:,a[:,3+j].astype(int),:3,:]*a[:,7+j,None,None]
        world=np.einsum('ntij,tj->nti',m,np.c_[a[:,:3],np.ones(len(a))])
        dy=world[:,:,1]-deck(world[:,:,2])
        gaps.append(np.stack([dy.min(1),dy[:,a[:,2]<=heel].min(1),dy[:,a[:,2]>=toe].min(1)],1))
    return np.vstack(gaps)*1000

def baseline():
    report=Path(__file__).with_name('baseline_gait.txt')
    result={}
    if not report.is_file():return result
    raw=report.read_bytes()
    text=raw.decode('utf-16' if raw[:2]==b'\\xff\\xfe' else 'utf-8-sig')
    for line in text.splitlines():
        if 'flat frames' in line:
            k=tuple(line.split()[:2])
            values=result[k]=[float(line.split()[-6]),float(line.split()[-1])]
        elif 'contact n' in line:
            parts=line.split()
            slip,arm,elbow,knee=[list(map(float,parts[j].split('/'))) for j in (7,9,11,13)]
            values.extend([slip[1],arm[2],elbow[2],knee[0]])
    return result

def qa(i,c,label,start,direction,mix):
    keys=start+direction*np.arange(376)
    p,skin=fk(c,keys,mix)
    junction=0 if direction>0 or label.startswith('exit') else -1
    work,_=fk(c,np.array([400]),mix)
    joins={k:size(x[junction]-work[k][0]) for k,x in p.items() if k in ('Hips','LeftHand','RightHand','LeftFoot','RightFoot','Head')}
    if max(joins.values())>.002:
        print(' WARNING work/walk join discontinuity mm',max(joins,key=joins.get),round(max(joins.values())*1000,2))
    for k in joins:
        jumps=size(np.diff(p[k],axis=0))
        limit=.17 if k in ('Hips','Head') else .35 if k.endswith('Foot') else .29
        if jumps.max()>limit:print(' WARNING abrupt step at key',keys[jumps.argmax()],k,round(jumps.max()*1000,2),'mm')
    h=p['Hips']
    v=smooth(np.gradient(h[:,::2],axis=0)*RATE,2.,axis=0)
    walk=size(v)>.85
    flat=walk&((h[:,2]<-17.5)|(h[:,2]>-5.))
    vertical=(h[:,1]-deck(h[:,2]))*1000
    print(f'{i} {label} flat frames {sum(flat)} hip bob p95-p05 mm {np.ptp(np.percentile(vertical[flat],[5,95])):.1f} hip peak step mm {max(abs(np.diff(vertical))[flat[:-1]&flat[1:]]):.1f}')
    assert walk.sum()>75 and sum(flat)>20 and np.isfinite(skin).all()
    v2=v[walk]/size(v[walk])[:,None]
    forward=p['LeftToe_End']-p['LeftFoot']+p['RightToe_End']-p['RightFoot']
    heading=(forward[walk,::2]*v2).sum(1)/size(forward[walk,::2])
    if np.percentile(heading,5)<.5:print(' WARNING toe/travel alignment',pct(heading))
    values=[np.ptp(np.percentile(vertical[flat],[5,95])),max(abs(np.diff(vertical))[flat[:-1]&flat[1:]])]
    support=[]
    for side,sign in [('Left',1),('Right',-1)]:
        foot=p[side+'Foot']
        knee=p[side+'Leg']
        elbow=p[side+'ForeArm']
        upper=elbow-p[side+'Arm']
        flex=angle(upper,p[side+'Hand']-elbow)
        kflex=angle(knee-p[side+'UpLeg'],foot-knee)
        swing=np.rad2deg(np.arctan2((upper[:,::2]*v).sum(1)/np.maximum(size(v),.001),-upper[:,1]))
        hand=p[side+'Hand']
        ankle_axis=((foot-h)[walk,::2]*v2).sum(1)
        wrist_axis=((hand-p[side+'Arm'])[walk,::2]*v2).sum(1)
        if np.corrcoef(ankle_axis,wrist_axis)[1,0]>-.5:
            print(' WARNING weak opposite arm-leg swing',side)
        gap=boots(c,skin,sign)
        support.append(gap[:,0])
        contact=walk&(gap[:,0]<9)&(gap[:,1]<15)&(gap[:,2]<15)
        drift=size(np.diff(foot,axis=0))[contact[1:]&contact[:-1]]*1000
        assert len(drift)>10, 'Missing full-foot ground support'
        values.extend([np.percentile(drift,90),np.percentile(swing[walk],95),np.percentile(flex[walk],95),np.percentile(kflex[walk],5)])
        if max(drift)>50 or max(flex[walk])>100 or max(kflex[walk])>105:
            print(f' WARNING {side}: max ankle drift {max(drift):.1f} mm, max elbow {max(flex[walk]):.1f}, max knee {max(kflex[walk]):.1f}')
        print(f' {side[0]} contact n {len(drift)} slip mm med/p90/max {pct(drift,[50,90,100])} upper {pct(swing[walk])} elbow {pct(flex[walk])} knee {pct(kflex[walk])}')
    print(' support min/median/max gap mm',pct(np.min(support,0),[0,50,100]))

    if np.any(abs(np.min(support,0))>15):print(' WARNING supporting boot beyond 15 mm from surface')
    return values

if __name__=='__main__':
    before=baseline()
    after={}
    print('Staged glTF world FK. 12.5 Hz. Joint angles in degrees p05/p50/p95, flexion 0 = straight.')
    print('Support requires ground gap <9 mm and heel and toe both <15 mm at both samples; walking >.85 m/s.')
    for i in range(4):
        c=Person(i)
        count=max(len(x[2]) for x in c.tracks)
        assert count in (1201,1953,2354),count
        print(f'{i} keys {count}')
        for label,start,d,mix in [('exit-mix',400,1,True),('exit-solo',1200,-1,False),('in-mix',1576,-1,True),('in-solo',1952,-1,False)]:
            if start<count:after[i,label]=qa(i,c,label,start,d,mix)
    if before:
        print('Change vs baseline (current minus old). Hip bob and max vertical step in mm. Per side: p90 support drift mm, p95 upper arm swing, p95 elbow and p05 knee flexion in degrees.')
        for (i,label),values in after.items():
            if (str(i),label) in before:
                changes=np.array(values)-before[str(i),label]
                print(f'{i} {label} '+ ' '.join(f'{x:+.1f}' for x in changes))
