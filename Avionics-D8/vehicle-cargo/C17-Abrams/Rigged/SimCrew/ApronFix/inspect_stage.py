"""Contact and seating regressions on both exported LODs, including live-sampled attitude."""
import sys
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from build import *
from tankturn_test import attrs
from trucklocks import job
from scipy.spatial.transform import Rotation
from gait_qa import size
import math
data=np.asarray(read(here/'support.json'))
slope=(.0843-4*np.sin(np.deg2rad(-.13978)))/18.3+np.deg2rad(.11969)
def ground_at(z):return -3.69445-slope*z
def lerp(v,t):
    k=np.minimum(np.floor(t).astype(int),len(v)-2)
    a=(t-k)[:,None]
    return v[k]*(1-a)+v[k+1]*a
def run(lod):
    g=read(STAGE/MODEL/NAMES[lod])
    b=(STAGE/MODEL/g['buffers'][0]['uri']).read_bytes()
    nodes=g['nodes']
    names={o.get('name'):j for j,o in enumerate(nodes)}
    parent={kid:j for j,n in enumerate(nodes) for kid in n.get('children',[])}
    xml=ET.parse(STAGE/XML)
    anims=[a['name'] for a in g['animations'][-25:]]
    anim=attrs(g,b,anims)
    for k in anims:assert sum(v.text==k for v in xml.iter('ANIM_NAME'))==1,k
    assert b'RR17_Aircrew_' not in (STAGE/ship.WASM).read_bytes()
    for i in range(2):
        label='RR17_HMV'+str(i+1)
        j=names['RR17_CabDriver'+str(i+1)]
        assert parent[j]==names[label+'_Crossing'] and parent[parent[parent[j]]]==names[label]
        assert sum(n.get('mesh')==nodes[j]['mesh'] for n in nodes)==1
        assert 'skin' not in nodes[j]
        t=np.clip((data[:,0]-paths.STARTS[i])/(paths.STOPS[i]-paths.STARTS[i]),0,1)*400.
        pitch=(data[:,2+2*i]/50-1)*.4/(2*paths.vehicle.AXLE_Z)
        pos=lerp(anim[label,'translation'],t)
        rot=R.from_quat(lerp(anim[label,'rotation'],t))
        axis=rot*R.from_euler('x',pitch[:,None])
        center=pos+rot.apply(np.c_[t*0.,data[:,1+2*i],t*0.])
        for tag in ('LF','LR','RF','RR'):
            j=names[label+'_'+tag]
            assert parent[j]==names[label+'_Crossing']
            p=center+axis.apply(nodes[j]['translation'])
            over=p[:,1]-paths.vehicle.RADIUS-ground_at(p[:,2])
            onApron=p[:,2]<-16.8
            print(lod,label,tag,'apron residual mm',np.round(np.percentile(over[onApron],[0,50,100])*1000,1))
            assert max(abs(over[onApron]))<.035
            assert np.allclose(center[t==400],pos[t==400],atol=1e-6)
    for i in range(4):
        head='RR17_DeckCrew'+str(i)
        expected=animation_pose(i)
        labels=[nodes[j]['name'] for j in nodes[names[head+'_Step']]['children']]
        assert 16<=len(labels)<=18
        for label in labels:
            k=label[len(head)+1:]
            assert 'mesh' in nodes[names[label]] and 'skin' not in nodes[names[label]]
            p=anim[label,'translation']
            r=R.from_quat(anim[label,'rotation'])
            assert len(p)==2354
            assert np.max(abs(p-expected[k][:,:3,3]))<.00001
            assert np.max(abs(r.as_matrix()-R.from_matrix(expected[k][:,:3,:3]).as_matrix()))<.000001
        for end in range(2):
            info=job(i,end)
            side='Left' if info['sign']*info['d']==1 else 'Right'
            label=head+'_'+side+'Hand'
            p=anim[label,'translation'][1953:]
            q=R.from_quat(anim[label,'rotation'][1953:])
            glove=p+q.apply([0,.09 if i in (0,3) else .086,0])
            act=(info['t']>=.12)&(info['t']<=6.35)
            assert np.max(size(glove[act]-info['grip'][act]))<.002
        assert np.ptp(anim[head+'_Hips','translation'][400:776,2])>12
    print('PASS both seats, articulated workers and all 8 hand targets, LOD',lod)
if __name__=='__main__':
    for i in [0,1]:run(i)
