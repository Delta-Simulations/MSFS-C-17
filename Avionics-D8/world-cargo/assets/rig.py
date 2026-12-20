"""Single cloth track. The world object owns the entire descent."""
from copy import deepcopy
import json
from math import sin, cos, tau
from xml.etree import ElementTree as ET
import numpy as np
from mesh import Mesh, PALETTE, normalize, model, GUARD, payload, visibility, save
from vtx2 import _decode_mesh, FORMAT
from packed import bag

DIR, NAME=model('Chute')
CLOTH='RR17_Cloth116'
DROP='RR17_Drop115'
TRACKS=((CLOTH,85),)
ANCHOR, SKIRT = 1.98, 14.60
LENGTH = SKIRT - ANCHOR
GROUPS = ('Payload','Payout','Streamer','Canopy','Fold','Bridle','Slack','Pack')
FACES = {'Payout':1, 'Streamer':2, 'Nylon':3, 'Seams':3, 'Lines':3, 'Fold':4, 'Risers':5, 'Slack':6, 'SlackRisers':6, 'Bundle':7, 'Binding':7}
MESH_NODES = (1, 3, 4, 5, 6, 7, 8, 9)
FOLD_CENTER = np.array([.6,0.,-4.14])


def smooth(t):
    x = np.clip(t, 0, 1)
    return x*x*(3 - 2*x)


def bounds(pose):
    low,high=[],[]
    for p,n,idx,rgb,both,name in pose:
        low.append(p.min(0)); high.append(p.max(0))
    return np.min(low,axis=0),np.max(high,axis=0)


def canopy_motion():
    t = np.minimum(np.arange(85)/36, 1)
    c = np.maximum((np.arange(85)-36)/48, 0)
    zeros = np.zeros_like(t)
    def xyz(y=0, z=0, x=0):
        return np.column_stack([zeros+x, zeros+y, zeros+z])
    def uniform(scale):
        return np.column_stack([scale]*3)

    # Start flaring as soon as there is enough free line. Broadening the
    # streamer and overlapping its retraction with inflation keep the nylon
    # legible at the first two LOD transitions without snapping to a dome.
    reach = .003 + .997*smooth(t/.40)
    sail = .001 + .999*smooth((t-.10)/.90)
    tail = .001 + .999*smooth(t/.18)*smooth((.49-t)/.24)
    # After contact the skirt spills to one side. Keep the flying fabric and
    # shrouds together under uniform scale (MSFS). Preserve a broad canopy
    # through the first lean, then recover the gathering lines at the crate.
    fan = sail*(1-.47*smooth(c/.66)-.5299*smooth((c-.49)/.40))
    bridle = 1-.999*smooth((c-.21)/.36)
    joint = 1.32 + (ANCHOR-1.32)*bridle
    payout = np.maximum(.0001,reach-sail) + .35*(1-fan)*smooth((c-.62)/.25)
    payout *= 1-.999*smooth((c-.88)/.12)
    # Stop rotating when the lower rim touches down. A slightly oversized
    # skirt radius accounts for billows, binding and key interpolation.
    reach_m, radius = LENGTH*(payout+fan), 4.89*fan
    contact = (np.arccos(np.clip((.035-joint)/np.hypot(reach_m,radius),-1.,1.))
               - np.arctan2(radius,reach_m))
    spill = np.deg2rad(102*smooth(c/.91))
    half = -.5*(np.deg2rad(68*(1-smooth(t+.07))) + np.minimum(spill,contact))

    # Let the loose lines lead the cloth. A second surface rolls out from
    # its far hem, held upright by the last trapped air. As the bell drains
    # the hem slides along the ground and the folds spread toward the load.
    slack = .0001+.9999*smooth((c-.42)/.35)
    fold = .0001+.9999*smooth((c-.58)/.26)
    roll = np.deg2rad(38*(1-smooth((c-.61)/.34)))*smooth(c/.55)
    hem = 2.72
    gathered = FOLD_CENTER + xyz(
        y=hem*fold*np.sin(roll)+.02*np.sin(np.pi*fold),
        z=hem*fold*(1-np.cos(roll))-(.09+2.8*smooth((.72-c)/.13))*(1-fold),
        x=-.60*(1-fold))
    anchor = np.array([0.,1.32,-.49])
    return {
        (2,'rotation'): np.column_stack([np.sin(half),zeros,zeros,np.cos(half)]),
        (2,'translation'): xyz(joint),
        (3,'scale'): uniform(payout),
        (4,'translation'): xyz(LENGTH*(payout+fan)),
        (4,'scale'): uniform(tail),
        (5,'translation'): xyz(LENGTH*payout),
        (5,'scale'): uniform(fan),
        (6,'translation'): gathered,
        (6,'rotation'): np.column_stack([np.sin(roll/2),zeros,zeros,np.cos(roll/2)]),
        (6,'scale'): uniform(fold),
        (7,'scale'): uniform(bridle),
        (8,'translation'): (1-slack[:,None])*anchor,
        (8,'scale'): uniform(slack),
    }


def motion():
    # Logical 0 is the packed state and 36 is the fully flying canopy.
    # The deployment bag rides up the bridle and feeds into the streamer.
    keys=canopy_motion()
    t=np.minimum(np.arange(85)/36,1)
    lift=smooth(t/.15)
    bridle=keys[7,'scale']*(.001+.999*lift[:,None])
    keys[7,'scale']=bridle
    keys[2,'translation'][:,1]=1.32+(ANCHOR-1.32)*bridle[:,1]
    shrink=smooth(t/.18)
    keys[9,'scale']=np.repeat((1-.9999*shrink)[:,None],3,axis=1)
    # During pay-out, follow the moving tip (same rotation as the bridle).
    q=keys[2,'rotation']
    lead=keys[4,'translation'][:,1]
    bag=keys[2,'translation'].copy()
    bag[:,1]+=(1-2*q[:,0]**2)*lead
    bag[:,2]+=2*q[:,0]*q[:,3]*lead
    start=np.array([0,1.53,0])
    # Stow the vanishing remnant *after* the visible exchange has finished.
    hand=smooth(t/.10)[:,None]
    stow=smooth((t-.18)/.05)[:,None]
    keys[9,'translation']=((1-hand)*start+hand*bag)*(1-stow)+stow*[0,1.18,0]
    return keys


def thin(p, n, cols, rows, keep):
    """Downsample the indexed radial grid without opening a seam."""
    def select(v):
        return v.reshape(-1,cols,3)[rows][:,keep].reshape(-1,3)
    u=np.arange((len(rows)-1)*len(keep)).reshape(-1,len(keep))
    v=np.roll(u,-1,axis=1)
    t=np.stack([u,v,v+len(keep), u,v+len(keep),u+len(keep)],axis=-1)
    return select(p),select(n),t.reshape(-1,3)


def ribbon(m,name,a,b,halfwidth,normal):
    d = normalize(np.array(normal,dtype=float))*halfwidth
    m.face(name,a-d,a+d,b+d,b-d)


def streamer(m,lod):
    # Open-ended tapered, twisted folds. The centre follows a slight sinuous
    # curve. The growing main dome encloses this small bundle as it opens.
    sides, rings = [(10,17),(7,9),(3,4)][lod]
    grid = []
    for t in np.linspace(0,1,rings):
        r = .018 + .165*sin(t*np.pi)**.68*(.8+.23*sin(9*t))
        cx = .12*sin(t*7.1)*t
        cz = -.19*sin(t*4.1)*t
        grid.append([(cx+r*(1+.16*sin(4*a-6*t))*cos(a), 3.70*t,
                      cz+r*(1+.17*cos(5*a+3*t))*sin(a))
                     for a in np.arange(sides)*tau/sides+1.6*t])
    pos = np.array(grid).reshape(-1,3)
    u = np.arange(sides*(rings-1)).reshape(rings-1,sides)
    v = np.roll(u,-1,axis=1)
    idx = np.stack([u,u+sides,v,v,u+sides,v+sides],axis=-1).reshape(-1,3)
    a,b,c = pos[idx].transpose(1,0,2)
    norm = np.zeros_like(pos)
    for i in idx.T:
        np.add.at(norm,i,np.cross(b-a,c-a))
    norm /= np.linalg.norm(norm,axis=1,keepdims=True)
    m.faces['Streamer'] = pos,norm,idx.ravel().tolist()



def geometry(lod,air,ground):
    m=Mesh()
    for mat,(pos,norm,tri) in air.faces.items():
        idx=np.asarray(tri).reshape(-1,3)
        if mat in ('Risers','Lines'):
            continue
        if mat in ('Nylon','Seams'):
            pos = pos - [0,ANCHOR,0]
            if lod==2:
                # Preserve full height and skirt size with 12 radial strips.
                # Budget the distant LOD for streamer and bridle vertices too.
                take = np.round(np.arange(12)*20/12).astype(int)
                pos = pos.reshape(4,20,3)[:,take,:].reshape(-1,3)
                norm = norm.reshape(4,20,3)[:,take,:].reshape(-1,3)
                u = np.arange(36).reshape(3,12)
                v = np.roll(u,-1,axis=1)
                idx = np.stack([u,v,v+12,u,v+12,u+12],axis=-1)
        m.faces[mat] = pos,norm,idx.ravel().tolist()

    # The static bridle follows all four attachment points exactly.
    joint = np.array([0.,ANCHOR,0.])
    for x in (-.50,.50):
        for z in (-.49,.49):
            a = np.array([x,1.32,z])
            if lod<2:
                m.cord('Risers',a,joint,.022 if lod==0 else .032)
            else:
                ribbon(m,'Risers',a,joint,.045,[z,0,-x])

    bottom = np.zeros(3)
    top = np.array([0.,LENGTH,0.])
    if lod<2:
        m.cord('Payout',bottom,top,.042 if lod==0 else .065)
    else:
        ribbon(m,'Payout',bottom,top,.092,[1,0,1])
    streamer(m,lod)

    cols = [384,256,12][lod]
    shell = m.faces['Nylon'][0]
    if lod==0:
        for k in range(0,cols//2,24):
            m.cord('Lines',shell[k],shell[k+cols//2],.003)
    # A few wider and less reflective suspension groups replace the fine
    # high-contrast comb at distance. Keep the close-up 64-line detail.
    strands = [64,16,4][lod]
    for p in shell[-cols::cols//strands]:
        if lod==0:
            m.cord('Lines',p,bottom,.006)
        else:
            ribbon(m,'Lines',p,bottom,.023 if lod==1 else .073,
                   [p[0]-p[2],0.,p[0]+p[2]])
    PALETTE.update({
        'Risers':([.18,.17,.143],.98,0), 'Payout':([.174,.163,.13],.99,0),
        'Streamer':([.020,.022,.026],.94,0),
        'Nylon':([.017,.019,.022],.94,0),'Seams':([.005,.006,.007],.92,0),
        'Lines':([.168,.154,.129] if lod==0 else [.123,.115,.096],.99,0),
        GUARD:([0,0,0],1,0)
    })

    # Assemble the rig in the same order as the animated mesh groups.
    previous=m.quantized()
    m=Mesh()
    for name,(p,n,tri) in previous.faces.items():
        if name==GUARD:
            continue
        t=np.asarray(tri).reshape(-1,3)
        if name=='Streamer':
            # Widen the twisted black bag before the skirt unfurls. Recompute
            # its normals using the inverse transpose of the baked stretch.
            stretch=np.array([2.75,1.12,2.75])
            p=p*stretch
            n=n/stretch
            n=n/np.linalg.norm(n,axis=1,keepdims=True)
        if name=='Risers':
            p=p-[0,1.32,0]
            if lod==2:
                p,n,t=p[4:12],n[4:12],t[2:6]-4
        if name=='Seams':
            # Keep all 64 radial seams, omit two secondary hoop strips at
            # LOD0 to stay within the original budget with the folded fabric.
            p,n,t=p[:3968],n[:3968],t[:3840]
        if name=='Nylon' and lod==2:
            p,n,t=thin(p,n,12,[0,2,3],np.arange(12))
        m.faces[name]=p,n,t.ravel().tolist()

    PALETTE.update(Fold=PALETTE['Nylon'], SlackRisers=([.37,.34,.26],.91,0),
                   Slack=([.56,.53,.45],.93,0))
    for name,(p,n,tri) in ground.faces.items():
        t=np.asarray(tri).reshape(-1,3)
        if name=='Nylon':
            if lod==2:
                # Preserve all skirt points, even on the far rig. The old
                # six-sided outline changed shape when the ground mesh came in.
                rim=p[-18:]-FOLD_CENTER
                peak=p[18:36].mean(0)-FOLD_CENTER
                # Match the resting crest height as well as the skirt. A
                # mean-height apex used to rise 36 cm at the static swap.
                peak[1]=p[:,1].max()-FOLD_CENTER[1]
                p=np.vstack([rim,peak])
                n=np.tile([0.,1.,0.],(19,1))
                t=np.array([[18,(j+1)%18,j] for j in range(18)])
            else:
                p=p-FOLD_CENTER
            m.faces['Fold']=p,n,t.ravel().tolist()
        elif name in ('Risers','Lines'):
            if lod==2:
                if name=='Lines':
                    PALETTE['Slack']=([.47,.45,.4],.93,0)
                    # Two broad strokes take the place of the thin filaments.
                    for side in (-1,1):
                        ribbon(m,'Slack',np.array([side*.46,1.32,-.49]),
                               np.array([side*.59,.06,-1.96]),.04,[1,0,0])
                continue
            m.faces['Slack' if name=='Lines' else 'SlackRisers']=p,n,t.ravel().tolist()
    baked=m.quantized()
    m=Mesh()
    for name,faces in sorted(baked.faces.items(),key=lambda pair:FACES.get(pair[0],0)):
        m.faces[name]=faces
    for name,(p,n,t,rgb) in bag(lod).items():
        m.faces[name]=p-[0,1.53,0],n,t.ravel().tolist()
        PALETTE[name]=(rgb,.96,0.)
    if lod==2:
        m.faces[GUARD]=previous.faces[GUARD]
    g,blob=m.gltf(f'{NAME}_LOD{lod}')
    visibility(g,NAME)
    for mat in g['materials']:
        if mat['name'] in FACES:
            mat['doubleSided']=True
    return g,blob


def separate(g,source):
    # Each optimized mesh has seven accessors sharing the VTX2 and uint16
    # views, and each material has mesh-relative vertex/index offsets.
    vertices, indices = bytearray(), bytearray()
    ib = g['bufferViews'][1]['byteOffset']
    old = g['accessors']
    g['accessors'] = []
    [original] = g['meshes']
    g['meshes'] = []
    for group,label in enumerate(GROUPS):
        prims = []
        vo,io = len(vertices),len(indices)
        for p in original['primitives']:
            if FACES.get(g['materials'][p['material']]['name'],0)!=group:
                continue
            meta = p['extras']['ASOBO_primitive']
            a = 36*meta.pop('BaseVertexIndex',0)
            b = ib + 2*meta.pop('StartIndex',0)
            if prims:
                meta.update(BaseVertexIndex=(len(vertices)-vo)//36,
                            StartIndex=(len(indices)-io)//2)
            vertices.extend(source[a:a+36*meta['VertexCount']])
            indices.extend(source[b:b+6*meta['PrimitiveCount']])
            p['attributes'] = {k:group*7+i for k,i in p['attributes'].items()}
            p['indices'] += group*7
            prims.append(p)
        assert prims and (len(indices)-io)%4==0
        meshname = original['name'] + '_' + label
        g['meshes'].append(dict(name=meshname,primitives=prims))
        access = deepcopy(old)
        for k,a in enumerate(access):
            a['name'] = a['name'].replace(original['name'],meshname)
            a['count'] = (len(indices)-io)//2 if k==6 else (len(vertices)-vo)//36
            offset = a.get('byteOffset',0) + (io if k==6 else vo)
            if offset:
                a['byteOffset'] = offset
        xyz = np.ndarray((access[0]['count'],3),'<f4',vertices,vo,(36,4))
        access[0].update(min=xyz.min(0).tolist(),max=xyz.max(0).tolist())
        del xyz
        g['accessors'].extend(access)
    assert len(vertices)==ib and len(vertices)+len(indices)==len(source)
    return vertices+indices


def animate(g,blob):
    def attach(name,**fields):
        return dict(name=name,extensions={'ASOBO_unique_id':dict(id=name)},**fields)

    # Preserve the original node hierarchy, with a fixed pallet parent.
    # Applying displacement here as well as in SimConnect double-counts
    # the motion and inflates the LOD bounds by the old 128 m track.
    nodes = [attach(NAME,children=[1]),
             attach(DROP,mesh=0,translation=[0,0,0],children=[2,6,7,8,9]),
             attach(CLOTH,children=[3,4,5])]
    for mesh,name in enumerate(GROUPS[1:],1):
        nodes.append(attach('RR17_'+name+'116',mesh=mesh))
    nodes[7]['translation']=[0,1.32,0]
    g['nodes']=nodes
    g['animations']=[]
    def put(values,kind):
        data = np.asarray(values,dtype='<f4')
        a = dict(bufferView=len(g['bufferViews']),componentType=5126,count=len(data),type=kind)
        if kind=='SCALAR':
            a.update(min=[0],max=[float(data[-1])])
        g['accessors'].append(a)
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=data.nbytes))
        blob.extend(data.tobytes())
        return len(g['accessors'])-1
    def track(name,times,tracks):
        anim = dict(name=name,channels=[],samplers=[])
        g['animations'].append(anim)
        clock = put(times/24,'SCALAR')
        for (node,prop),values in tracks.items():
            nodes[node][prop]=values[0].tolist()
            target = put(values,'VEC4' if prop=='rotation' else 'VEC3')
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=node,path=prop)))
            anim['samplers'].append(dict(input=clock,output=target,interpolation='LINEAR'))
    # Key zero AND the unanimated glTF transforms are a flying rig. A host
    # skipping the animation should never render a bare box at distance.
    # The hidden root holds key 0. Visible keys 1..85 never traverse 0.
    track(CLOTH,np.arange(86),{k:np.vstack([v[36],v]) for k,v in motion().items()})
    g['buffers'][0]['byteLength'] = len(blob)
    return bytes(blob)


def unpack(g,data):
    """Decode the optimized streams as stored, independent of the source meshes."""
    vb,ib = g['bufferViews'][:2]
    assert vb['byteStride']==36 and ib['byteOffset']==vb['byteLength'] and len(data)==g['buffers'][0]['byteLength']
    dt = np.dtype([('pos','<f4',3),('tan','i1',4),('norm','i1',4),('uv','<f2',4),('color','<f2',4)])
    verts = np.frombuffer(data,dt,count=vb['byteLength']//36)
    idx = np.frombuffer(data,'<u2',count=ib['byteLength']//2,offset=ib['byteOffset'])
    nrm = verts['norm'][:,:3].astype('f4')/127
    assert abs(np.linalg.norm(nrm,axis=1)-1).max()<.007
    nrm /= np.linalg.norm(nrm,axis=1,keepdims=True)
    assert len(g['meshes'])==8 and len(g['nodes'])==10
    assert len(g['accessors'])==72 and len(g['bufferViews'])==18
    vi=ii=0
    parts=[]
    for k,mesh in enumerate(g['meshes']):
        acc = g['accessors'][7*k:7*k+7]
        nv,ni = acc[0]['count'],acc[6]['count']
        assert [a.get('byteOffset',0) for a in acc]==[36*vi+j for j in (0,12,16,20,24,28)]+[ii*2]
        for xyz,n,tri,mid in _decode_mesh(mesh,acc,7*k,verts[vi:vi+nv],nrm[vi:vi+nv],
                                           idx[ii:ii+ni],len(g['materials'])):
            mat = g['materials'][mid]
            name = mat['name']
            assert FACES.get(name,0)==k
            if name==GUARD:
                assert mat['pbrMetallicRoughness']['baseColorFactor'][3]==0
                continue
            rgb = np.array(mat['pbrMetallicRoughness']['baseColorFactor'][:3],np.float32)
            parts.append((xyz,n,tri,rgb,mat.get('doubleSided',False),name))
        vi+=nv
        ii+=ni
    assert vi==len(verts) and ii==len(idx)
    def array(j,prop,count):
        a = g['accessors'][j]
        b = g['bufferViews'][a['bufferView']]
        assert a['componentType']==5126 and a['count']==count and not a.get('byteOffset')
        assert a['type']==dict(rotation='VEC4',translation='VEC3',scale='VEC3',t='SCALAR')[prop]
        assert b['byteOffset']%4==0 and b['byteOffset']+b['byteLength']<=len(data)
        v = np.frombuffer(data,dtype='<f4',count=b['byteLength']//4,offset=b['byteOffset']).reshape(count,-1)
        assert np.all(np.isfinite(v))
        return v
    assert len(g['animations'])==len(TRACKS)
    keys={}
    for (name,length),anim in zip(TRACKS,g['animations']):
        assert anim['name']==name
        assert len(anim['channels'])==len(anim['samplers'])==15
        times=np.arange(86)
        assert length==times[-1]
        for ch in anim['channels']:
            sampler=anim['samplers'][ch['sampler']]
            assert sampler['interpolation']=='LINEAR'
            assert np.allclose(array(sampler['input'],'t',len(times))[:,0],times/24)
            node,prop=ch['target']['node'],ch['target']['path']
            assert node > 1
            assert (node,prop) not in keys
            val=array(sampler['output'],prop,len(times))
            if prop=='scale':
                assert (val>0).all() and np.all(val==val[:,0:1]), 'Nonuniform scaling is unsupported'
            if prop=='rotation':
                assert np.allclose(np.linalg.norm(val,axis=1),1) and np.all(val[:,1:3]==0)
            assert np.allclose(val[0],g['nodes'][node][prop])
            assert np.array_equal(val[0],val[37])
            keys[node,prop]=val[1:] # logical clock starts at packed key one
    assert g['nodes'][1]['translation']==[0,0,0]
    return parts,keys


def pose(parts,keys,frame):
    """Sample the serialized animation channels in pallet-local space."""
    assert 0<=frame<=84
    i,j=int(np.floor(frame)),int(np.ceil(frame))
    def at(n,p):
        a=keys[n,p]
        return a[i]+(frame-i)*(a[j]-a[i])
    def rotation(node):
        x,_,__,w=normalize(at(node,'rotation'))
        c,s=1-2*x*x,2*x*w
        return np.array([[1,0,0],[0,c,-s],[0,s,c]],np.float32)
    R,fold=rotation(2),rotation(6)
    for pos,n,idx,rgb,two,name in parts:
        node=MESH_NODES[FACES.get(name,0)]
        if node!=1:
            pos=pos*at(node,'scale')
            if node==6:
                pos=pos @ fold.T
                n=n @ fold.T
            if node==7:
                pos=pos+np.array([0,1.32,0],np.float32)
            elif (node,'translation') in keys:
                pos=pos+at(node,'translation')
            if node in (3,4,5):
                pos=pos @ R.T + at(2,'translation')
                n=n @ R.T
        yield pos,n,idx,rgb,two,name


def extent(parts,keys):
    out=[]
    for frame in range(85):
        stage=list(pose(parts,keys,frame))
        lo,hi=bounds(stage)
        nlo,nhi=bounds([p for p in stage if p[-1] in ('Nylon','Streamer')])
        out.append(dict(frame=frame,min=lo.tolist(),max=hi.tolist(),
                        nylonMin=nlo.tolist(),nylonMax=nhi.tolist()))
    return out



def build(package,ground,air):
    outputs=[]
    low,high=[],[]
    for lod in range(3):
        g,raw=geometry(lod,air[lod],ground[min(lod+1,2)])
        data=animate(g,separate(g,raw))
        parts,keys=unpack(g,data)
        frames=extent(parts,keys)
        # One swept box for all LODs includes the existing far visibility
        # guard. This keeps the projected size stable through a LOD switch.
        box=g['asset']['extensions'][FORMAT]
        low.extend([box['BoundingBoxMin']]+[r['min'] for r in frames])
        high.extend([box['BoundingBoxMax']]+[r['max'] for r in frames])
        outputs.append((g,data))
    envelope=dict(BoundingBoxMin=(np.min(low,axis=0)-.05).astype('<f4').tolist(),
                  BoundingBoxMax=(np.max(high,axis=0)+.05).astype('<f4').tolist())
    for lod,(g,data) in enumerate(outputs):
        g['asset']['extensions'][FORMAT].update(envelope)
        save(package/DIR,f'{NAME}_LOD{lod}',g,data)
    verify(package)
    return envelope


def verify(folder):
    xml=ET.parse(folder/DIR/(NAME+'.xml'))
    gate,*ctrl=xml.findall('Behaviors/Component')
    for binding,(name,length) in zip(ctrl,TRACKS,strict=True):
        anim=binding.find('Animation')
        assert anim.get('Length')==str(length) and anim.get('Name')==name
    ref=None
    bounds_ref=None
    for lod,item in enumerate(xml.findall('LODS/LOD')):
        file=folder/DIR/item.get('ModelFile')
        g=json.loads(file.read_bytes())
        assert g['buffers'][0]['uri']==file.stem+'.bin'
        assert g['scenes'][0]['nodes']==[0]
        root,drop,pivot=g['nodes'][:3]
        assert root['name']==NAME==gate.get('Node') and root['children']==[1]
        assert drop['name']==DROP and drop['children']==[2,6,7,8,9]
        assert pivot['name']==CLOTH and pivot['children']==[3,4,5]
        assert [g['nodes'][n]['mesh'] for n in MESH_NODES]==list(range(len(GROUPS)))
        for node in g['nodes']:
            assert node['name']==node['extensions']['ASOBO_unique_id']['id']
        count=g['bufferViews'][0]['byteLength']//36
        assert count<(18000,3200,150)[lod],count
        parts,keys=unpack(g,file.with_suffix('.bin').read_bytes())
        if ref is None:
            ref=keys
        assert all(np.array_equal(val,ref[k]) for k,val in keys.items())
        assert all(np.allclose(val,keys[k]) for k,val in motion().items())
        colors={}
        for pos,n,tri,rgb,both,name in parts:
            assert np.isfinite(pos).all() and np.isfinite(n).all()
            a,b,c=pos[tri].transpose(1,0,2)
            face=np.cross(b-a,c-a)
            area=np.linalg.norm(face,axis=1)
            assert area.min()>1e-6,name
            alignment=np.min(np.sum(face*n[tri].mean(1),axis=1)/area)
            assert alignment>.1, (lod,name,alignment)
            if name in ('Fold','Nylon','Streamer'):
                assert both and .01<rgb.min() and rgb.max()<.03
            colors[name]=pos
        assert {'Risers','Lines','Payout','Nylon','Streamer','Fold','Slack'}<=colors.keys()
        width=12 if lod==0 else 4
        rings=colors['Lines'][96 if lod==0 else 0:].reshape(-1,width//4,4,3)
        upper=rings[:,:,:2].mean((1,2))
        lower=rings[:,:,2:].mean((1,2))
        assert abs(lower).max()<2e-6
        skirt=colors['Nylon'][-(384,256,12)[lod]:]
        assert np.allclose(upper,skirt[::len(skirt)//len(upper)],atol=2e-6)
        frames=extent(parts,keys)
        box=g['asset']['extensions'][FORMAT]
        if bounds_ref is None:
            bounds_ref=box
        assert box==bounds_ref
        assert box['BoundingBoxMin'][1]>-.3 and box['BoundingBoxMax'][1]<19
        for r in frames:
            assert np.all(np.array(r['min'])>=box['BoundingBoxMin'])
            assert np.all(np.array(r['max'])<=box['BoundingBoxMax'])
        # No movement of the load due to inflation, deflation, or a LOD switch.
        for name,(p,_,_) in payload(lod).faces.items():
            assert np.array_equal(colors[name],np.asarray(p,dtype='<f4'))
        initial={name:p for p,_,_,_,_,name in pose(parts,keys,0)}
        for name,(p,n,t,rgb) in bag(lod).items():
            assert np.max(abs(initial[name]-p))<2e-6
        assert np.all(np.diff(keys[9,'scale'][:,0])<=0)
        assert keys[9,'scale'][7,0]<.00011
        for frame in np.arange(0,84.01,.25):
            i,j=int(np.floor(frame)),int(np.ceil(frame))
            def sample(n,k):
                a=keys[n,k]
                return a[i]+(frame-i)*(a[j]-a[i])
            assert abs(LENGTH*sample(3,'scale')[0]-sample(5,'translation')[1])<3e-6
            assert abs(LENGTH*sample(5,'scale')[0]+sample(5,'translation')[1]-sample(4,'translation')[1])<3e-6
            assert abs(1.32+(ANCHOR-1.32)*sample(7,'scale')[0]-sample(2,'translation')[1])<2e-6
        span=np.array([a['nylonMax'][0]-a['nylonMin'][0] for a in frames])
        assert np.all(np.diff(keys[5,'scale'][:37,0])>=0)
        assert np.all(np.diff(keys[5,'scale'][36:,0])<=0)
        assert span[0]<.04 and .56<span[9]<1.5 and 3.5<span[18]<4.6 and 7<span[27]<8.5 and 9.25<span[36]<9.8,span[:37:9]
        assert frames[11]['nylonMin'][2]<-8 and frames[36]['max'][1]>18.4
        assert min(f['min'][1] for f in frames)>-.003, min(f['min'][1] for f in frames)
        assert frames[-1]['max'][1]<1.39
        settled={name:p for p,_,_,_,_,name in pose(parts,keys,84)}
        assert settled['Fold'][:,1].max()<1 and settled['Fold'][:,1].min()>=0
        assert np.ptp(settled['Fold'][:,0])>6.2 and np.ptp(settled['Fold'][:,2])>3.8
        assert settled['Fold'][:,2].max()<-1.
        # Check sub-frames of the roll-down after serialization. The old
        # shrinking dome left a gap before a separate ground pile appeared.
        # Check that the flying shell and gathering fabric visibly overlap.
        widths=[]
        fronts=[]
        for frame in np.arange(36,84.01,.25):
            stage=list(pose(parts,keys,frame))
            lo,hi=bounds(stage)
            assert lo[1]>=-.003 and np.all(lo>=box['BoundingBoxMin']), (lod,frame,lo)
            assert np.all(hi<=box['BoundingBoxMax']), (lod,frame,hi)
            fabric={name:p for p,_,_,_,_,name in stage if name in ('Nylon','Fold')}
            widths.append(max(np.ptp(p[:,0]) for p in fabric.values()))
            fronts.append(hi[1])
        assert min(widths)>2.45, min(widths)
        assert np.abs(np.diff(fronts)).max()<.6
        assert np.max(np.diff(fronts))<.03
        assert widths[48]>8 and widths[-1]>6.2
        if lod==2:
            # Ground and deployed models use the same skirt at distance.
            assert len(settled['Fold'])==19
            assert len(colors['Lines'])==16
            assert np.min(np.linalg.norm(colors['Lines'][::4]-colors['Lines'][1::4],axis=1))>.14
        print(f'PASS LOD{lod} {count} vertices. Width {span[:37:9].round(2)} m. '
              f'Settled height {frames[-1]["max"][1]:.2f} m. Fixed pallet, one cloth track.')
