"""Read the user's M1A1 mesh into the installed C-17's glTF coordinates."""
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation
from collections import defaultdict
import ramp, textures, rigging

ROOT=Path(__file__).resolve().parent
START, END=-23.15,1.20
BOARD=.015
def unit(a):
    return a/np.maximum(1e-12,np.linalg.norm(a,axis=-1,keepdims=True))
@lru_cache(maxsize=1)
def motion():
    # A rolling rigid-body footprint bridges both the toe and the upper hinge.
    # Limit the highest point of the deck relative to the bottom run, incl. the
    # shallow curves toward the idlers.  Each side uses the same flatter path.
    t=np.arange(401)/400
    def ease(t):
        e=.16
        x=np.minimum(t,1-t)
        z=np.where(x<e,.5*(x-e/np.pi*np.sin(x*np.pi/e)),x-e/2)/(1-e)
        return np.where(t<.5,z,1-z)
    z=START+(END-START)*ease(t)
    deck=np.array(ramp.profile())
    def y(q):return np.interp(q,*deck.T)
    slope=(y(z+2.80)-y(z-2.08))/4.88
    # Follow the instantaneous slope across the long contact patch until it
    # reaches the crest. Move the pitch transition over the balance point.
    crest=(z+.36>ramp.HINGE_Z-2.43)&(z+.36<ramp.HINGE_Z+2.43)
    slope[crest]=.095*(1-np.tanh((z[crest]+.36-ramp.HINGE_Z)/.88))
    pitch=gaussian_filter1d(np.arctan(slope),4)
    s=np.linspace(-3.34,3.94,450)
    relief=np.interp(s,[-3.34,-3.14,-2.09,-1.9,2.93,3.12,3.75,3.94],[.75,.49,.031,0,0,.061,.46,.78])
    def height(q):
        sample=y(q)+BOARD*np.clip((q+5.4)/.8,0,1)
        return (sample-np.sin(pitch[:,None])*s-np.cos(pitch[:,None])*relief).max(1)
    h=height(z[:,None]+np.cos(pitch[:,None])*s-np.sin(pitch[:,None])*relief)
    h=np.maximum(h,gaussian_filter1d(h,3))
    h=gaussian_filter1d(h,1.4)
    xyz=np.c_[z*0,h,z]
    distance=np.r_[0,np.linalg.norm(np.diff(xyz,axis=0),axis=1).cumsum()]
    from tune import adjust
    return adjust(xyz,-pitch,distance)

def blank(radius=0,origin=None,strap=False):
    return dict(radius=radius,origin=np.array(origin if origin is not None else [0.,0.,0.]),strap=strap,data=[])
def load(lod):
    src=ROOT/('proxy.obj' if lod else 'B/model/M1A1.obj')
    mats=textures.materials()
    parts={'body':blank(),'secure':blank(strap=True)}
    vs=[];ns=[];us=[];faces=defaultdict(list);material=None
    for line in src.open():
        if line.startswith('o '):name=line.strip().split('#')[-1]
        elif line.startswith('v '):vs.append(line.split()[1:])
        elif line.startswith('vn '):ns.append(line.split()[1:])
        elif line.startswith('vt '):us.append(line.split()[1:])
        elif line.startswith('usemtl '):material=line.split()[1]
        elif line.startswith('f '):faces[name,material].append(line[2:])
    vs,ns,us=[np.asarray(q,float) for q in (vs,ns,us)]
    us[:,1]=1-us[:,1]
    # The source turret ring is slightly ahead of the OBJ origin.
    # Reverse the hull into the bay with the bustle facing outboard.
    for (name,uid),lines in faces.items():
        if name.startswith(('antenna','mg_','ammo','turret_inside')) or '_top_' in name or name=='ex_armor_07_34':continue
        ids=np.fromstring(' '.join(lines).replace('/',' '),dtype='i4',sep=' ').reshape(-1,3)-1
        assert np.min(ids)>=0
        unique,index=np.unique(ids,axis=0,return_inverse=True)
        p=vs[unique[:,0]];uv=us[unique[:,1]];n=ns[unique[:,2]]
        tri=index.reshape(-1,3)
        p[:,1]+=.007
        # Transport elevation gives the tube clearance over the engine deck.
        if name.startswith('gun_'):
            a=Rotation.from_rotvec([-.055,0,0]).as_matrix()
            pivot=np.array([0.,1.9,1.43])
            p=(p-pivot)@a.T+pivot;n=n@a.T
        if name.startswith(('turret','gun_','hatch_03','hatch_04')) or p[:,1].min()>1.80 or name in ('ex_armor_l_09_32','ex_armor_l_08_38'):
            p[:,[0,2]]-=[.0068,.0696]
        else:
            p[:,[0,2]]*=-1;n[:,[0,2]]*=-1
        if name.startswith('wheel'):
            center=(p.max(0)+p.min(0))/2
            part=parts.setdefault(name,blank(.403 if 'drive' in name else .321,center))
            p-=part['origin']
        else:part=parts['body']
        a,b,c=p[tri].transpose(1,0,2)
        keep=np.linalg.norm(np.cross(b-a,c-a),axis=1)>1.e-11
        if keep.any():part['data'].append((mats[uid],p,unit(n),uv,tri[keep]))
    for i,(p,tri,color,metal,rough) in enumerate(rigging.boards(lod)):
        a,b,c=p[tri].transpose(1,0,2)
        n=np.zeros_like(p)
        np.add.at(n,tri.ravel(),np.repeat(unit(np.cross(b-a,c-a)),3,axis=0))
        m=dict(stem=f'plain_{i}',mask=False,normal=False,color=color,metal=metal,rough=rough)
        parts['secure']['data'].append((m,p,unit(n),np.zeros((len(p),2)),tri))
    return parts

def preview(parts):
    xyz,pitch,dist=motion()
    transforms=[];P=[];N=[];T=[];UV=[];indices=[];M=[];straps=[];mats={};base=0
    for k,part in enumerate(parts.values()):
        straps.append(part['strap'])
        h=np.tile(np.eye(4),(101,1,1))
        h[:,:3,:3]=Rotation.from_euler('x',pitch[::4,None]).as_matrix()
        h[:,:3,3]=xyz[::4]+h[:,:3,:3]@part['origin']
        if part['radius']:h[:,:3,:3]=h[:,:3,:3]@Rotation.from_euler('x',dist[::4,None]/part['radius']).as_matrix()
        transforms.append(h)
        for m,p,n,uv,tri in part['data']:
            if m['stem'] not in mats:mats[m['stem']]=m
            j=list(mats).index(m['stem'])
            P.append(p);N.append(n);UV.append(uv);T.append(tri+base);indices.append(np.full(len(p),k));base+=len(p);M.append(np.full(len(tri),j))
    print(base,'verts',sum(map(len,T)),'tris',len(parts),'parts',list(mats))
    print('poses',xyz[::40].round(3))
    np.savez(ROOT/'preview_tank.npz',pos=np.vstack(P),norm=np.vstack(N),uv=np.vstack(UV),tri=np.vstack(T),mat=np.concatenate(M),
        names=list(mats),masks=[v['mask'] for v in mats.values()],colors=[v.get('color',[255]*3) for v in mats.values()],
        metals=[v.get('metal',.1) for v in mats.values()],rough=[v.get('rough',.72) for v in mats.values()],
        parts=np.concatenate(indices),transforms=np.stack(transforms,axis=1),straps=np.array(straps))
if __name__=='__main__':preview(load(0))
