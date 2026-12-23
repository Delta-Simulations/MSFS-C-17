"""Continuous apron steering and independent tracks for the C17 mixed load.

The model points nose-out when aligned with the C17. Its turret is stowed
over the back, +Z is the direction of travel. The signed run of each track
is zero at the join to the aircraft's pre-existing straight ramp clip.
"""
from copy import deepcopy
from pathlib import Path
import numpy as np
from scipy.integrate import cumulative_trapezoid
from scipy.spatial.transform import Rotation

TANK = 'RR17_M1A1'
CLIPS = tuple(TANK + s for s in ('_Load','_RunningGear','_TrackA','_TrackB'))
LANES = (-1.420, 1.422)
DURATION = 36.
APRON_KEYS = 200
STAGE_X, STAGE_Z = 27., -32.15
RAMP_Z = -23.15
CONTACT_Z = .49  # midpoint of the bottom run in model coordinates
RADIUS = 6.8
BLEND = 3.3

def _ease_integral(x, width):
    """Integral in metres/seconds of a 0..1 half cosine with clamped tails."""
    u = np.clip(x,0.,width)
    return np.maximum(0.,x-width) + .5*(u - width/np.pi*np.sin(u*np.pi/width))

def _distance(seconds):
    # Accelerate, ease the speed off before the turn, crawl to the ramp.
    return (_ease_integral(seconds,4.)
            - .29*_ease_integral(seconds-12.,6.)
            - .71*_ease_integral(seconds-31.6,4.4))

def _heading(s):
    # Smooth curvature transitions into and out of the circular segment.
    return (_ease_integral(s,BLEND) - _ease_integral(s-RADIUS*np.pi*.5,BLEND))/RADIUS

def approach(t):
    """Return hull XYZ m, yaw rad and signed track-centre stations for t=0..1."""
    import ramp
    t = np.clip(np.asarray(t,dtype=float).reshape(-1),0.,1.)
    length = RADIUS*np.pi*.5 + BLEND
    knots = np.linspace(0.,length,4097)
    turn = _heading(knots)
    curve = cumulative_trapezoid(np.c_[np.cos(turn),np.sin(turn)],knots,axis=0,initial=0.)
    dx,dz = curve[-1]
    first = STAGE_X - CONTACT_Z - dx
    final = RAMP_Z + CONTACT_Z - STAGE_Z - dz
    assert first>0. and final>.8
    total = first + length + final
    run = total*(_distance(t*DURATION)/_distance(DURATION))
    local = np.clip(run-first,0.,length)
    yaw = _heading(local) - .5*np.pi
    x = np.maximum(0.,first-run) + dx - np.interp(local,knots,curve[:,0])
    z = STAGE_Z + np.interp(local,knots,curve[:,1]) + np.maximum(0.,run-first-length)
    # Place the reference point *behind* the instantaneous footprint centre.
    # Rotating from the OBJ origin would swing the tracks sideways too early.
    xyz = np.c_[x-CONTACT_Z*np.sin(yaw),np.full(len(x),ramp.APRON_Y),z-CONTACT_Z*np.cos(yaw)]
    return xyz,yaw,run-total

def _read(native,i):
    a = native.g['accessors'][i]
    v = native.g['bufferViews'][a['bufferView']]
    assert a['componentType']==5126 and a['type'] in ('VEC3','VEC4')
    dim = int(a['type'][-1])
    return np.ndarray((a['count'],dim),'<f4',native.b,
        a.get('byteOffset',0)+v.get('byteOffset',0),
        (v.get('byteStride',dim*4),4)).copy()

def _separate(native,source,side):
    """Repack one half of the shared link mesh, preserving its native attributes."""
    g = native.g
    views = g['bufferViews']
    mesh = deepcopy(g['meshes'][source])
    mesh['name'] += '_Left' if side==0 else '_Right'
    first = mesh['primitives'][0]
    v = g['accessors'][first['attributes']['POSITION']]
    i = g['accessors'][first['indices']]
    assert (v['bufferView'],i['bufferView'])==(native.vi,native.ii)
    vb,ib = views[native.vi],views[native.ii]
    vs = vb['byteOffset']+v['byteOffset']
    assert vb['byteStride']==36
    raw = np.frombuffer(native.b,'V36',v['count'],vs)
    x = _read(native,first['attributes']['POSITION'])
    index = np.frombuffer(native.b,'<u2',i['count'],ib['byteOffset']+i['byteOffset'])
    remap=[];indices=[]
    nv=ni=0
    for p in mesh['primitives']:
        assert first['attributes']==p['attributes'] and first['indices']==p['indices']
        e=p['extras']['ASOBO_primitive']
        start,base=e.get('StartIndex',0),e.get('BaseVertexIndex',0)
        tris=index[start:start+3*e['PrimitiveCount']].astype(int).reshape(-1,3)+base
        left = x[tris,0]<0
        assert np.all(left[:,0]==left[:,1]) and np.all(left[:,0]==left[:,2])
        chosen = tris[left[:,0] if side==0 else ~left[:,0]]
        src,dst=np.unique(chosen.ravel(),return_inverse=True)
        assert 2*len(chosen)==e['PrimitiveCount'] and 2*len(src)==e['VertexCount']
        remap.extend(src);indices.extend(dst)
        e.update(PrimitiveCount=len(chosen),VertexCount=len(src))
        if nv:e.update(StartIndex=ni,BaseVertexIndex=nv)
        nv+=len(src);ni+=chosen.size
    vo=vb['byteLength']+len(native.vb)
    io=ib['byteLength']+len(native.ib)
    assert vo%36==0 and io%4==0
    native.vb.extend(raw[remap].tobytes())
    native.ib.extend(np.array(indices,dtype='<u2').tobytes())
    native.ib.extend(bytes(-len(native.ib)%4))
    attrs={}
    for tag,idx in first['attributes'].items():
        a=dict(g['accessors'][idx])
        a.update(byteOffset=vo+a['byteOffset']-v['byteOffset'],count=nv,
                 name=mesh['name']+'_vertices#0_'+tag)
        if tag=='POSITION':
            a.update(min=x[remap].min(0).tolist(),max=x[remap].max(0).tolist())
        attrs[tag]=native.put('accessors',a)
    idx=native.put('accessors',dict(i,byteOffset=io,count=ni,name=mesh['name']+'_indices#0'))
    for p in mesh['primitives']:p.update(indices=idx,attributes=attrs)
    return native.put('meshes',mesh)

def split(native):
    """Call *before* native.repack(). Distant model has no individual tread shoes."""
    if native.lod:return
    import treads
    nodes=native.g['nodes']
    names=[f'{TANK}_Shoe_{i:03d}' for i in range(treads.COUNT)]
    source,={nodes[native.index[k]]['mesh'] for k in names}
    left,right=(_separate(native,source,k) for k in (0,1))
    for name in names:
        j=native.index[name]
        nodes[j]['mesh']=left
        native.node(name.replace('_Shoe_','_Shoe_R_'),native.index[TANK],mesh=right)
    assert not any(n.get('mesh')==source for n in nodes)

def _qx(angle):
    h=.5*np.asarray(angle)
    return np.column_stack([np.sin(h),0*h,0*h,np.cos(h)])

def apply(native):
    """Replace only the drive and wheel animation setup after native.repack()."""
    import treads
    nodes=native.g['nodes']
    clips={c['name']:c for c in native.g['animations'] if c.get('name') in CLIPS}
    assert set(clips)==set(CLIPS[:2])
    extra=[dict(name=k,channels=[],samplers=[]) for k in CLIPS[2:]]
    alt=native.values(np.linspace(0,100/24,APRON_KEYS+401))
    p,yaw,dist=approach(np.linspace(0.,1.,APRON_KEYS+1))
    rot=Rotation.from_euler('y',yaw[:,None]).as_quat()
    shoes=[] if native.lod else [list(treads.poses(dist-lane*yaw)) for lane in LANES]
    def emit(dst,j,key,pre,old):
        if key=='rotation':
            assert abs(pre[-1]@old[0])>.99999
            if pre[-1]@old[0]<0:pre=-pre
        else:assert np.allclose(pre[-1],old[0],atol=1e-5)
        values=np.vstack((pre[:-1],old))
        if key=='rotation':
            values[1:]*=np.cumprod(np.where((values[1:]*values[:-1]).sum(1)<0,-1.,1.))[:,None]
            assert np.allclose((values*values).sum(1),1,atol=1e-5)
        nodes[j][key]=values[0].tolist()
        dst['channels'].append(dict(sampler=len(dst['samplers']),target=dict(node=j,path=key)))
        dst['samplers'].append(dict(input=alt,output=native.values(values),interpolation='LINEAR'))
    for half,source in enumerate(CLIPS[:2]):
        clip=clips[source]
        old_s=clip['samplers'];old_c=clip['channels']
        clip.update(samplers=[],channels=[])
        for ch in old_c:
            j=ch['target']['node']; key=ch['target']['path']
            old=_read(native,old_s[ch['sampler']]['output'])
            node=nodes[j];name=node['name']
            if name==TANK:
                emit(clip,j,key,p if key=='translation' else rot,old)
            elif '_wheel_' in name:
                # Use the actual pin path on each side. A positive yaw rate
                # places the +X run on the inside of the bend.
                lane=LANES[int(node['translation'][0]>0)]
                pathlen=dist-lane*yaw
                pre=_qx(pathlen/(.403 if 'drive' in name else .321))
                # Keep all four XML bindings live on LOD1 too.
                dst=extra[half] if native.lod and ('_drive_' in name or '_front_' in name) else clip
                emit(dst,j,key,pre,old)
            else:
                assert '_Shoe_' in name and not native.lod
                r=native.index[name.replace('_Shoe_','_Shoe_R_')]
                for side,k,dst in ((0,j,clip),(1,r,extra[half])):
                    shoe,angle=shoes[side][int(name[-3:])]
                    emit(dst,k,key,shoe if key=='translation' else _qx(angle),old)
    for c in extra:native.put('animations',c)
    assert all(0<len(c['channels'])<120 for c in [*clips.values(),*extra])
