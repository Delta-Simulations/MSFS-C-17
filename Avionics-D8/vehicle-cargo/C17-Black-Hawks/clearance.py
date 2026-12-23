"""Check parked pairs against each other and the C-17 shell geometry cache.

python -B clearance.py stock           # original pair from offline interior
python -B clearance.py dap soar        # both replacement pairs
python -B clearance.py dap --staged 1  # compiled lower-detail model
python -B clearance.py soar --near .05 # include all near misses up to 50 mm

No simulator access or file writes. poses(variant) returns two (xyz,yaw_deg)
tuples for native scale, using a right-handed +Y axis, +Z to the nose.
Checks surfaces including seats. Excludes nonphysical occluders and invisible
helpers. Wheel contacts with the deck are reported separately from the shell.
"""
from pathlib import Path
import argparse, json
from ship import COMMUNITY
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

DECK=-1.701824
PREVIEW=Path(__file__).resolve().parent/'shell'
MODEL=Path('deltasimulations-c17/SimObjects/Airplanes/C17/model')

def poses(variant):
    if variant not in ('dap','soar'):
        raise ValueError('Recognized variants are dap and soar')
    if variant=='dap':
        return [([-.255,DECK,8.37],8.),([.21,DECK,-2.35],188.)]
    return [([-.50,DECK,8.37],5.5),([.41,DECK,-2.35],185.5)]

def read(path):
    g=json.loads(path.read_bytes())
    data=(path.parent/g['buffers'][0]['uri']).read_bytes()
    def arr(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
        dtype=np.dtype({5126:'<f4',5123:'<u2'}[a['componentType']])
        dim={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        w=dtype.itemsize
        return np.ndarray((a['count'],dim),dtype,data,
            offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',w*dim),w))
    return g,arr

def native_mesh(g,arr,node,mat,trans):
    for p in g['meshes'][node['mesh']]['primitives']:
        e=p['extras']['ASOBO_primitive'];s=e.get('StartIndex',0)
        faces=arr(p['indices'])[s:s+3*e['PrimitiveCount']].reshape(-1,3).astype(int)
        assert faces.max()<e['VertexCount']
        verts=arr(p['attributes']['POSITION']);faces+=e.get('BaseVertexIndex',0)
        name=g['materials'][p['material']].get('name','')
        yield name,verts[faces]@mat.T+trans

def staged(variant,lod):
    """Check the actual staged glTFs using their unmodified native node poses."""
    model=Path(__file__).resolve().parent/'stage'/MODEL
    path=model/('C17int_LOD01.gltf' if lod else 'C17int.gltf')
    g,arr=read(path)
    pair=[]
    for slot,(position,yaw) in enumerate(poses(variant),1):
        prefix='RR17_H60_'+variant.upper()+'_%d_'%slot
        objects=[]
        for i,node in enumerate(g['nodes']):
            if not node.get('name','').startswith(prefix):continue
            assert i in g['scenes'][0]['nodes']
            mat=Rotation.from_quat(node['rotation']).as_matrix()
            assert np.allclose(Rotation.from_euler('y',yaw,degrees=True).as_matrix(),mat)
            assert list(node['translation'])==list(position) and 'scale' not in node
            objects.extend(native_mesh(g,arr,node,mat,np.array(position)))
        assert objects,prefix
        pair.append(join(objects))
    return pair

def ramp():
    """The preview has the ramp deployed. Include closed door panels too."""
    g,arr=read(COMMUNITY/MODEL/'C17int.gltf')
    transforms={}
    for anim in g['animations']:
        if anim.get('name') not in ('Ramp_main','Ramp_top','Ramp_toes','Ramp_toes_up'):continue
        for c in anim['channels']:
            target=c['target']
            value=arr(anim['samplers'][c['sampler']]['output'])[0]
            transforms.setdefault(target['node'],{})[target['path']]=value
    objects=[]
    def visit(i,parent):
        node={**g['nodes'][i],**transforms.get(i,{})}
        world=np.eye(4)
        world[:3,:3]=Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()*node.get('scale',1.)
        world[:3,3]=node.get('translation',0.)
        world=parent@world
        if 'mesh' in node and 'ADS' not in node['name']:
            for name,t in native_mesh(g,arr,node,world[:3,:3],world[:3,3]):
                if name in ('Invis','VOID','ADS_Cargo','String','RBF_Tag','OCCLUDER BOOLS'): continue
                t=t[t[:,:,2].max(1)>-9]
                objects.append((node['name'],t))
        for child in node.get('children',[]):visit(child,world)
    for i in (4871,5065,5080):visit(i,np.eye(4))
    return join(objects)

def stock():
    """Read the actual ASOBO primitive index windows and root transforms."""
    g,arr=read(COMMUNITY/MODEL/'C17int.gltf')
    by_name={a.get('name'):a for a in g['animations']}
    results=[]
    for name in ('Cargo_UH60_FWD','Cargo_UH60_AFT'):
        anim=by_name[name];c=anim['channels'][0]
        index=c['target']['node'];node=g['nodes'][index]
        assert c['target']['path']=='rotation' and all(index not in n.get('children',[]) for n in g['nodes'])
        rot=arr(anim['samplers'][c['sampler']]['output'])
        assert rot.shape==(1,4) and np.allclose(rot[0],node.get('rotation',[0,0,0,1]))
        trans=np.asarray(node['translation']);scale=np.asarray(node['scale']);mat=Rotation.from_quat(rot[0]).as_matrix()
        print(name,'node',index,'mesh',node['mesh'],'translation',trans,'scale',scale,'quaternion',rot[0])
        results.append(join(native_mesh(g,arr,node,mat*scale,trans)))
    return results

def join(objects):
    names=[];tri=[];idx=[]
    for name,t in objects:
        if not len(t): continue
        idx.append(np.full(len(t),len(names),dtype=np.int32))
        tri.append(t);names.append(name)
    return np.vstack(tri),np.concatenate(idx),names

def place(parts,pose):
    trans,yaw=pose
    rot=Rotation.from_euler('y',yaw,degrees=True).as_matrix()
    return join((name,((v@rot.T).astype('<f4')+trans)[f.reshape(-1,3)]) for name,m,v,f,n,uv in parts)

def aircraft(lo,hi):
    root=PREVIEW
    names=[obj['name'] for obj in json.loads((root/'aircraft.json').read_bytes())]
    assert names[10]=='Invis' and names[53]=='OCCLUDER BOOLS'
    with np.load(root/'aircraft.npz') as g:
        p,ix,m=g['pos'],g['tri'],g['mat']
    # Screen at vertex level before instantiating full triangle arrays.
    clip=np.zeros(len(p),np.uint8)
    for j in range(3):
        clip|=(p[:,j]<lo[j]).astype(np.uint8)<<(2*j)
        clip|=(p[:,j]>hi[j]).astype(np.uint8)<<(2*j+1)
    valid=(clip[ix[:,0]]&clip[ix[:,1]]&clip[ix[:,2]])==0
    valid &= ~np.isin(m,[10,53,54])
    return p[ix[valid]].astype(float),m[valid],names

def cut(tris,labels,maxedge=.42):
    """Subdivide long faces without changing either side's surfaces."""
    out=[];tags=[]
    for _ in range(24):
        edges=np.roll(tris,-1,axis=1)-tris
        edge=np.sum(edges*edges,axis=-1)
        broad=edge.max(1)>maxedge**2
        out.append(tris[~broad]);tags.append(labels[~broad])
        if not broad.any():return np.concatenate(out),np.concatenate(tags)
        rows=np.flatnonzero(broad)
        ijk=(edge[rows].argmax(1)[:,None]+np.arange(3))%3
        a,b,c=tris[rows[:,None],ijk].transpose(1,0,2)
        mid=(a+b)/2
        tris=np.concatenate([np.stack([a,mid,c],1),np.stack([b,c,mid],1)])
        labels=np.tile(labels[rows],2)
    raise ValueError('Unexpectedly long triangle')

def classify(a,b):
    """Conservative separation lower bound. A nonpositive value is contact.
    Face normals, edge cross products and in-plane axes cover coplanar cases.
    """
    ea=np.roll(a,-1,1)-a; eb=np.roll(b,-1,1)-b
    na=np.cross(ea[:,0],ea[:,1]);nb=np.cross(eb[:,0],eb[:,1])
    axes=np.concatenate((na[:,None],nb[:,None],np.cross(ea[:,:,None],eb[:,None]).reshape(-1,9,3),
                         np.cross(ea,na[:,None]),np.cross(eb,nb[:,None])),axis=1)
    lengths=np.linalg.norm(axes,axis=2,keepdims=True)
    axes/=np.where(lengths>1.e-20,lengths,np.inf)
    x=axes@a.transpose(0,2,1); y=axes@b.transpose(0,2,1)
    return np.maximum(x.min(2)-y.max(2),y.min(2)-x.max(2)).max(1)

def pairs(a,b,tol):
    alo=a.min(1);ahi=a.max(1);blo=b.min(1);bhi=b.max(1)
    # Sphere buckets conservatively enclose each AABB in the max norm.
    ac=.5*(alo+ahi);bc=.5*(blo+bhi)
    def buckets(lo,hi):
        key=np.ceil(np.log2(np.maximum(.5*(hi-lo).max(1),.008)))
        for k in np.unique(key):yield 2.**k,np.flatnonzero(key==k)
    ab=[(s,j,cKDTree(ac[j])) for s,j in buckets(alo,ahi)]
    for r,k in buckets(blo,bhi):
        tree=cKDTree(bc[k])
        for s,j,other in ab:
            # Broad phase in Chebyshev distance, including touching faces.
            p=tree.sparse_distance_matrix(other,r+s+tol,p=np.inf,output_type='coo_matrix')
            if p.nnz==0:continue
            i,h=j[p.col],k[p.row]
            gap=np.maximum(alo[i]-bhi[h],blo[h]-ahi[i]).max(1)
            ok=gap<=tol
            if not ok.any():continue
            i=i[ok];h=h[ok];gap=gap[ok]
            for batch in np.array_split(np.arange(len(i)),1+len(i)//8192):
                left=i[batch];right=h[batch]
                bound=np.maximum(gap[batch],classify(a[left],b[right]))
                keep=bound<=tol
                if keep.any():yield left[keep],right[keep],bound[keep]

def inspect(cargo,bay,prefix,tol):
    a,idx,na=cargo;b,jdx,nb=bay
    if not len(b):return 0
    keep=((a.min(1)<=b.max((0,1))+tol)&(a.max(1)>=b.min((0,1))-tol)).all(1)
    if not keep.any():
        print('No contact candidates with', prefix)
        return 0
    a,idx=cut(a[keep],idx[keep])
    keep=((b.min(1)<=a.max((0,1))+tol)&(b.max(1)>=a.min((0,1))-tol)).all(1)
    if not keep.any():
        print('No contact candidates with', prefix)
        return 0
    b,jdx=cut(b[keep],jdx[keep])
    print(prefix,'check',len(a),'cargo and',len(b),'aircraft subdivisions',flush=True)
    reports={}
    for left,right,dist in pairs(a,b,tol):
        center=(np.maximum(a[left].min(1),b[right].min(1))+np.minimum(a[left].max(1),b[right].max(1)))*.5
        for row,point in zip(zip(idx[left],jdx[right],dist),center):
            i,j,d=row
            key=(na[i],nb[j],d<2e-6)
            if key not in reports:reports[key]=[0,np.inf,np.full(3,np.inf),np.full(3,-np.inf)]
            rec=reports[key]
            rec[0]+=1;rec[1]=min(rec[1],d);rec[2]=np.minimum(rec[2],point);rec[3]=np.maximum(rec[3],point)
    count=0
    for (cname,airname,hit),(n,d,lo,hi) in sorted(reports.items()):
        print('CONTACT' if hit else 'NEAR',cname,airname,n,'pairs, min SAT bound %.1f mm'%(d*1000),
              'region',lo.round(3),hi.round(3))
        if hit:count+=n
    if not reports:print('PASS',prefix,'separation exceeds',round(tol*1000,1),'mm')
    return count


def check(cargo,near=.01):
    a,idx,n=cargo
    lo=a.min((0,1));hi=a.max((0,1))
    print('Cargo in bay',lo.round(4),hi.round(4),'floor offset %.1f mm'%((lo[1]-DECK)*1000))
    b,j,names=aircraft(lo-near,hi+near)
    floor=(j==27)&(b[:,:,1].max(1)<DECK+.022)
    shell=inspect(cargo,(b[~floor],j[~floor],names),'Shell',near)
    contact=inspect(cargo,(b[floor],j[floor],names),'Deck',.000002)
    print('Shell overlaps %d, deck contact pairs %d'%(shell,contact))
    if lo[1]<DECK-.012 or lo[1]>DECK+.008:
        print('WARNING cargo misses nominal floor by >12 mm below or >8 mm above')
        return False
    return shell==0

def wheels(cargo,pose):
    """Check ground contact independently for all three tire patches."""
    trans,yaw=pose
    a=cargo[0].reshape(-1,3)
    low=(a[a[:,1]<DECK+.080]-trans)@Rotation.from_euler('y',yaw,degrees=True).as_matrix()
    right=(low[:,2]>0)&(low[:,0]>1)
    left=(low[:,2]>0)&(low[:,0]<-1)
    tail=(low[:,2]<-7)&(np.abs(low[:,0])<.2)
    z=[low[m,1].min(initial=10.) for m in (left,right,tail)]
    print('Wheel floor offsets mm',np.round(np.array(z)*1000,2))
    return max(map(abs,z))<=.004


def exact(a,b):
    """Distance between each pair of disjoint triangles, including skew edges."""
    def dot(x,y):return np.sum(x*y,axis=-1)
    def vertex(a,b):
        q=a[:,0];origin=b[:,0];u=b[:,1]-origin;v=b[:,2]-origin
        # Closest point on any of b's three edges.
        edges=np.roll(b,-1,axis=1)-b
        t=np.clip(dot(q[:,None]-b,edges)/np.maximum(1e-30,dot(edges,edges)),0,1)
        D=b+edges*t[:,:,None]-q[:,None]
        e2=dot(D,D).min(1)
        # Orthogonal projection inside b.
        d=q-origin;n=np.cross(u,v);w2=dot(n,n)
        p=dot(np.cross(d,v),n);r=dot(np.cross(u,d),n)
        inside=(p>=0)&(r>=0)&(p+r<=w2)&(w2>1e-26)
        dist2=dot(n,d)**2/np.maximum(w2,1e-30)
        return np.minimum(e2,np.where(inside,dist2,np.inf))
    def edge(a,b):
        u=a[:,1]-a[:,0];v=b[:,1]-b[:,0];d=b[:,0]-a[:,0]
        n=np.cross(u,v);w2=dot(n,n)
        p=dot(np.cross(d,v),n);r=dot(np.cross(d,u),n)
        inside=(p>=0)&(r>=0)&(p<=w2)&(r<=w2)&(w2>1e-26)
        return np.where(inside,dot(n,d)**2/np.maximum(w2,1e-30),np.inf)
    result=np.full(len(a),np.inf)
    for j in range(3):
        a1=np.roll(a,j,axis=1);b1=np.roll(b,j,axis=1)
        result=np.minimum(result,np.minimum(vertex(a1,b),vertex(b1,a)))
        for k in range(3):result=np.minimum(result,edge(a1,np.roll(b,k,axis=1)))
    return np.sqrt(result)

def distance(a,b):
    """Closest surface pair, after SAT has ruled out intersections."""
    a,idx,na=a;b,jdx,nb=b
    a,idx=cut(a,idx);b,jdx=cut(b,jdx)
    tree=cKDTree(b[:,0]); d=tree.query(a[::10,0],workers=2)[0]
    best=d.min()+1e-6
    alo,ahi=a.min(1),a.max(1);blo,bhi=b.min(1),b.max(1)
    def valid(lo,hi,l,h,best):
        d=np.maximum(np.maximum(l-hi,lo-h),0)
        return np.sum(d*d,axis=-1)<best**2
    def nearest(i,j):
        nonlocal best,reports
        li=alo[i].min(0);ui=ahi[i].max(0);lj=blo[j].min(0);uj=bhi[j].max(0)
        i=i[valid(alo[i],ahi[i],lj,uj,best)]
        j=j[valid(blo[j],bhi[j],li,ui,best)]
        if not len(i) or not len(j):return
        if len(i)*len(j)>40000:
            if len(i)>len(j):
                midpoint=(alo[i]+ahi[i])*.5
                axis=np.ptp(midpoint,axis=0).argmax()
                r,s=np.array_split(i[np.argsort(midpoint[:,axis])],2)
                nearest(r,j);nearest(s,j)
            else:
                midpoint=(blo[j]+bhi[j])*.5
                axis=np.ptp(midpoint,axis=0).argmax()
                r,s=np.array_split(j[np.argsort(midpoint[:,axis])],2)
                nearest(i,r);nearest(i,s)
            return
        k,h=np.nonzero(valid(alo[i,None],ahi[i,None],blo[j][None],bhi[j][None],best))
        if not len(k):return
        u,v=i[k],j[h]
        keep=classify(a[u],b[v])<best
        if not keep.any():return
        u,v=u[keep],v[keep]
        ds=exact(a[u],b[v]);r=ds.argmin()
        if ds[r]<best:
            best=ds[r]
            reports=(na[idx[u[r]]],nb[jdx[v[r]]],a[u[r]].mean(0).round(3),b[v[r]].mean(0).round(3))
    reports=None
    nearest(np.arange(len(a)),np.arange(len(b)))
    return best,reports

def measurements(pair):
    """Measure gaps across both helicopters, the shell and the closed ramp."""
    def report(label,a,b):
        gap,detail=distance(a,b)
        print('Minimum gap',label,'%.1f mm'%(1000*gap),detail,flush=True)
        return gap
    report('between helicopters',*pair)
    for label,item in zip(['forward','aft'],pair):
        a=item[0];lo=a.min((0,1));hi=a.max((0,1))
        b,j,names=aircraft(lo-.6,hi+.6)
        keep=(j!=27)|(b[:,:,1].max(1)>DECK+.022)
        assert report(label+' to shell',item,(b[keep],j[keep],names)) < .6, 'Increase shell search margin'
    report('aft to closed ramp',pair[1],ramp())

def run(variant,near,lod=None,measure=False):
    print('===',variant.upper(),'===')
    if variant=='stock':
        pair=stock()
    elif lod is not None:
        pair=staged(variant,lod)
    else:
        import hawk
        parts=list(hawk.parts(variant))
        pair=[place(parts,p) for p in poses(variant)]
    separate=inspect(*pair,'Between aircraft',near)==0
    shell=[check(cargo,near) for cargo in pair]
    closed=inspect(pair[1],ramp(),'Closed ramp',near)==0
    grounded=variant=='stock' or all([wheels(k,p) for k,p in zip(pair,poses(variant))])
    passed=separate and all(shell) and closed and grounded
    print('PASS' if passed else 'CHECK',variant,'shell',shell,'separation',separate,'closed ramp',closed,'wheels',grounded)
    if measure and passed:measurements(pair)
    return passed

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('variant',choices=['stock','dap','soar'],nargs='+')
    parser.add_argument('--near',default=.01,type=float)
    parser.add_argument('--staged',choices=[0,1],type=int,help='check compiled glTF at the specified LOD')
    parser.add_argument('--measure',action='store_true',help='compute precise closest surface gaps after intersection tests')
    args=parser.parse_args()
    assert .000002<=args.near<=.2
    raise SystemExit(0 if all([run(v,args.near,args.staged,args.measure) for v in args.variant]) else 1)
