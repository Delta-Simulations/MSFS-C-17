"""Use --path-only without fixtures or --stage for the generated tracks."""
from pathlib import Path
from itertools import product
import sys
import numpy as np
from scipy.spatial.transform import Rotation
import pack
import tankturn as tt
import ramp
POSITION=(-4.,-3.682,-18.3)
from paths import truck

def path():
    secs=np.linspace(0.,tt.DURATION,2161)
    p,yaw,d=tt.approach(secs/tt.DURATION)
    assert np.allclose(p[0],[27,ramp.APRON_Y,-32.15])
    assert np.allclose(p[-1],[0.,ramp.APRON_Y,-23.15])
    assert np.allclose(yaw[[0,-1]],[-np.pi/2,0.]) and abs(d[-1])<1e-9
    assert np.all(np.diff(yaw)>=-1e-12) and np.all(np.diff(d)>0.)
    rate=60*np.diff(yaw)
    speed=60*np.diff(d)
    assert max(speed)<1.26 and max(abs(np.diff(speed)))*60<.5
    assert np.degrees(max(rate))<7.51 and max(abs(np.diff(rate)))*60<.056
    assert max(speed[0],speed[-1])<.0001 and max(abs(rate[:3]))<1e-8
    assert np.all(abs(rate[-60:])<1e-8)
    # Test for lateral slip at the midpoint of the grounded links. Tracked
    # vehicles still scrub at the ends of the contact patch during a turn.
    forward=np.c_[np.sin(yaw),np.cos(yaw)]
    right=np.c_[np.cos(yaw),-np.sin(yaw)]
    pivot=p[:,[0,2]]+tt.CONTACT_Z*forward
    for lane in tt.LANES:
        diffs=np.diff(pivot+lane*right,axis=0)
        actual=(diffs*(forward[1:]+forward[:-1])*.5).sum(1)
        lateral=(diffs*(right[1:]+right[:-1])*.5).sum(1)
        assert np.max(abs(lateral))<1.e-6
        expected=np.diff(d-lane*yaw)
        assert np.max(abs(actual-expected))<1.e-6 and min(expected)>0.
    # Use a conservative rectangular footprint, including the full overhang
    # at each corner. Check guide with an extra metre for outstretched arms.
    corners=np.array(list(product([-1.88,1.88],[-3.65,5.40])))
    box=p[:,None,[0,2]]+right[:,None,:]*corners[None,:,0,None]+forward[:,None,:]*corners[None,:,1,None]
    limits=box.min((0,1)),box.max((0,1))
    assert (limits[0]>[-5.6,-35.]).all() and (limits[1]<[33.,ramp.TOE_Z]).all()
    rel=np.asarray(POSITION)[[0,2]] - p[:,[0,2]]
    local=np.c_[(rel*right).sum(1),(rel*forward).sum(1)]
    nearest=np.linalg.norm(local-np.clip(local,[-1.88,-3.65],[1.88,5.40]),axis=1).min()
    assert nearest>1.85
    # Prior to the turn, both armored vehicles drive while the tank is staged.
    # Body + wheel swept circle conservatively covers the trucks.
    for i in (0,1):
        q=truck(i,0)[0]
        assert np.max(q[:,0])+2.8<box[0,:,0].min()
        assert q[-1,2]-2.8>box[:,:,1].max()
    print('Approach bounds (X,Z m)',limits,'guide to footprint distance >= %.3f m'%nearest)
    print('Path %.2f m, speed %.3f m/s, peak yaw %.2f deg/s, yaw acceleration %.2f deg/s^2'%(
        -d[0],speed.max(),np.degrees(rate.max()),np.degrees(abs(np.diff(rate)).max()*60)))

def attrs(g,b,clips):
    out={}
    for a in g['animations']:
        if a.get('name') not in clips:continue
        assert 0<len(a['channels'])<120
        assert len(a['samplers'])==len(a['channels'])
        for ch in a['channels']:
            j=ch['target']['node']
            key=(g['nodes'][j]['name'],ch['target']['path'])
            s=a['samplers'][ch['sampler']]
            assert key not in out
            v=pack.val(g,b,s['output'])
            assert len(v)==g['accessors'][s['input']]['count']
            out[key]=v
    return out

def parts(g,b,mesh):
    triangles=[]
    for p in g['meshes'][mesh]['primitives']:
        pos=pack.val(g,b,p['attributes']['POSITION'])
        idx=g['accessors'][p['indices']]
        start=idx['byteOffset']+g['bufferViews'][idx['bufferView']]['byteOffset']
        data=np.frombuffer(b,'<u2',idx['count'],start).astype(int)
        e=p['extras']['ASOBO_primitive']
        k=e.get('StartIndex',0)
        tri=data[k:k+3*e['PrimitiveCount']].reshape(-1,3)
        assert tri.max()<e['VertexCount']
        triangles.append(pos[tri+e.get('BaseVertexIndex',0)])
    return triangles

def validate(lod):
    file=pack.NAMES[lod]
    native=pack.Native(file,lod)
    old=attrs(native.g,native.b,tt.CLIPS[:2])
    if not lod:
        source=native.g['nodes'][native.index[tt.TANK+'_Shoe_000']]['mesh']
        original=parts(native.g,native.b,source)
    if '--stage' in sys.argv:
        g=pack.read(pack.OUT/pack.MODEL/file)
        b=(pack.OUT/pack.MODEL/g['buffers'][0]['uri']).read_bytes()
    else:
        tt.split(native);native.repack();tt.apply(native)
        g=native.g;b=native.b
    node={n.get('name',''):n for n in g['nodes']}
    track=attrs(g,b,tt.CLIPS)
    assert len(track)==(20 if lod else 420)
    assert {a.get('name') for a in g['animations']}>=set(tt.CLIPS)
    position,heading,dist=tt.approach(np.linspace(0.,1.,201))
    assert np.allclose(track[tt.TANK,'translation'][:201],position,atol=1e-5)
    assert np.allclose(track[tt.TANK,'rotation'][:201],
                       Rotation.from_euler('y',heading[:,None]).as_quat(),atol=1e-6)
    for (part,attr),v in track.items():
        ref=old[(part.replace('_Shoe_R_','_Shoe_'),attr)]
        assert len(v)==601 and np.isfinite(v).all()
        assert np.allclose(node[part][attr],v[0],atol=1e-5)
        if attr=='rotation':
            assert np.allclose((v*v).sum(1),1,atol=1e-5)
            assert np.min((v[1:]*v[:-1]).sum(1))>.90
            assert np.allclose(abs((v[200:]*ref).sum(1)),1.,atol=1e-5)
        else:assert np.array_equal(v[200:],ref)
        if '_wheel_' in part:
            angle=np.unwrap(np.arctan2(v[:201,0],v[:201,3])*2.)
            roll=(angle-angle[-1])*(.403 if '_drive_' in part else .321)
            lane=tt.LANES[int(node[part]['translation'][0]>0)]
            assert np.allclose(roll,dist-lane*heading,atol=4e-5)
    print(file, 'PASS',len(track),'channels, original 401 ramp keys and wheel travel')
    if lod:return
    assert all(n.get('mesh')!=source for n in g['nodes'])
    shoes=[k for k in node if k.startswith(tt.TANK+'_Shoe_')]
    assert len(shoes)==200
    for side,lane in enumerate(tt.LANES):
        prefix=tt.TANK+('_Shoe_R_' if side else '_Shoe_')
        ids={node[prefix+f'{i:03d}']['mesh'] for i in range(100)}
        assert len(ids)==1
        pieces=parts(g,b,ids.pop())
        assert len(pieces)==len(original)
        for was,now in zip(original,pieces):
            assert np.array_equal(was[(was[:,0,0]>0)==bool(side)],now)
        station=dist-lane*heading
        counts=np.zeros(200,int)
        for idx in range(100):
            tag=prefix+f'{idx:03d}'
            pin=track[tag,'translation'][:201]
            bottom=abs(pin[:,1]-.062)<1e-5
            valid=bottom[1:]&bottom[:-1]
            # Along each straight contact, pad travel must oppose the
            # longitudinal ground motion of its own track.
            residual=np.diff(pin[:,2])+np.diff(station)
            assert np.max(abs(residual[valid]),initial=0)<2e-5
            counts+=valid
        assert counts.min()>20
        print('Side',side,'PASS 100 shoes, %.3f m travel, rolling contact verified'%(-station[0]))

if __name__=='__main__':
    if not __debug__:raise SystemExit('Assertions must be enabled')
    path()
    if '--path-only' not in sys.argv:
        validate(0)
        validate(1)
