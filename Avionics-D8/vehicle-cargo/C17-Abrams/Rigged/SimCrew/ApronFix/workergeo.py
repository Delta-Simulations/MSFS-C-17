"""Bake native military crew into two shared sets of joint-local VTX parts.
Rendered with the aircraft's own skeleton clips, independent of the Human
SimObject animation state. Geometry is read from this installation only.
"""
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from rigcheck import Person
from gait_qa import fk
import art

def unit(a):
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)

def group(s):
    # Preserve a single boot and a single curved glove per side. The clavicle
    # triangles follow the jacket to avoid tiny floating epaulette fragments.
    if 'Hand' in s:return s.split('Hand')[0]+'Hand'
    if 'Toe' in s:return s.split('Toe')[0]+'Foot'
    if s.endswith('Shoulder'):return 'Spine2'
    if s.startswith('Head'):return 'Head'
    return s

def samples(c):
    # Walk, both fastening jobs, and return. The two workers in a matching
    # uniform share this geometry; their timing and all animation keys differ.
    keys=np.r_[0:400:5,400:776:5,1201:1577:12,1953:2354:5]
    _,skin=fk(c,keys,True)
    world=skin@np.linalg.inv(c.bind.astype(float))
    world[:,:,:3,:3]*=100
    assert np.max(abs(np.linalg.det(world[:,:,:3,:3])-1))<.0001
    return skin,world

def borders(x,faces,owner):
    # Weld only for adjacency. Preserve all source normals and texture seams.
    pairs=faces[:,[0,1,1,2,2,0]].reshape(-1,2)
    weld=np.unique(np.rint(x*1e4),axis=0,return_inverse=True)[1].ravel()
    edge=np.sort(weld[pairs],axis=1)
    key=edge[:,0]*len(x)+edge[:,1]
    order=np.argsort(key,kind='stable')
    a,b=order[:-1],order[1:]
    diff=(key[a]==key[b])&(owner[a//3]!=owner[b//3])
    src,dst=np.r_[a[diff],b[diff]],np.r_[b[diff],a[diff]]
    return pairs[src],owner[src//3],owner[dst//3],src//3

def depth(s):
    for suffix,d in [('Foot',.037),('Hand',.024),('Leg',.059),('ForeArm',.033),
                     ('Arm',.049),('Neck',.028),('Head',.033)]:
        if s.endswith(suffix):return d
    return .045

@lru_cache(2)
def geometry(variant):
    c=Person(variant)
    labels=[c.n[j]['name'].removeprefix('mixamorig:') for j in c.skeleton]
    groups=np.array([labels.index(group(s)) for s in labels])
    skin,world=samples(c)
    # Compute the best constant vertex in each dominant joint's local frame
    # over the actual motion, including each original blended bone's weight.
    def merged(name):return np.concatenate([part[name] for part in c.parts])
    p=merged('pos')
    normal,uv=merged('norm'),merged('uv')
    mats=merged('mat')
    offset=np.cumsum([0]+[len(part['pos']) for part in c.parts[:-1]])
    tri=np.concatenate([part['tri']+o for part,o in zip(c.parts,offset)])[:,[0,2,1]]
    weights=np.zeros((len(p),len(labels)))
    np.add.at(weights,(np.arange(len(p))[:,None],merged('joints')),merged('weights'))
    assert np.allclose(weights.sum(1),1.)
    ownership=np.zeros_like(weights)
    for k,g in enumerate(groups):ownership[:,g]+=weights[:,k]
    owner=ownership[tri].sum(1).argmax(1)
    # Keep the two boot soles on their authored contact plane. Cuff vertices
    # above the instep retain the same fit as the rest of the uniform.
    for side in ['Left','Right']:
        idx=labels.index(side+'Foot')
        sole=(p[:,1]<.11)&(ownership[:,idx]>.45)
        weights[sole,:]=0
        weights[sole,idx]=1
        owner[sole[tri].all(1)]=idx
    edges,src,dst,face=borders(p,tri,owner)
    result={}
    for j in np.unique(owner):
        name=labels[j]
        indices=np.unique(tri[owner==j])
        fit=np.zeros_like(p)
        normals=np.zeros_like(normal)
        inv=np.linalg.inv(world[:,j])
        for k in np.nonzero(weights[indices].max(0)>0)[0]:
            ids=indices[weights[indices,k]>0]
            w=weights[ids,k,None]
            rel=(inv@skin[:,k]).mean(0)
            fit[ids]+=(p[ids]@rel[:3,:3].T+rel[:3,3])*w
            normals[ids]+=(normal[ids]@rel[:3,:3].T)*w
        normals=unit(normals)
        # Each split gets an overlapping turned-under cuff into the adjoining
        # segment. Close the inner surface without stretching exterior UVs.
        parts=[]
        for m in np.unique(mats[owner==j]):
            ids,ix=np.unique(tri[(owner==j)&(mats==m)],return_inverse=True)
            xyz=[fit[ids]];ns=[normals[ids]];uvs=[uv[ids]];fs=[ix.reshape(-1,3)]
            start=len(ids)
            active=(src==j)&(mats[face]==m)
            for other in np.unique(dst[active]):
                e=edges[active&(dst==other)]
                edge_ids,edge_ix=np.unique(e,return_inverse=True)
                orig=np.searchsorted(ids,edge_ids)
                assert np.array_equal(ids[orig],edge_ids)
                a,b=edge_ix.reshape(-1,2).T
                q=fit[edge_ids]
                center=q.mean(0)
                toward=p[np.unique(tri[owner==other])].mean(0)
                ref=(inv@skin[:,other]).mean(0)
                axis=unit(ref[:3,:3]@toward+ref[:3,3]-center)
                dep=min(depth(name),depth(labels[other]))
                inner=center+.64*(q-center)+axis*dep
                cap=center+axis*(dep*1.19)
                n=len(q)
                xyz.extend([inner,np.broadcast_to(cap,q.shape)])
                ns.extend([unit(normals[edge_ids]+.61*axis),np.broadcast_to(axis,q.shape)])
                # Extrapolate from the nearest interior face on the same UV
                # island, so the material does not stretch along the seam.
                linked=tri[face[active&(dst==other)]]
                opp=(uv[linked].sum(1)-uv[e].sum(1))
                inward=np.zeros((len(q),2));count=np.zeros((len(q),1))
                for end in (a,b):
                    np.add.at(inward,end,uv[edge_ids[end]]-opp)
                    np.add.at(count,end,1)
                offset_uv=inward/count
                offset_uv*=np.minimum(.027/np.maximum(np.linalg.norm(offset_uv,axis=1,keepdims=True),1e-7),.75)
                uvs.extend([uv[edge_ids]+offset_uv,uv[edge_ids]+offset_uv*1.32])
                fs.extend([np.c_[orig[b],orig[a],start+a],
                           np.c_[orig[b],start+a,start+b],
                           np.c_[start+b,start+a,start+n+a]])
                start+=n*2
            x,y,z,f=map(np.vstack,(xyz,ns,uvs,fs))
            assert np.isfinite(x).all() and np.max(abs(x))<1.
            assert f.min()>=0 and f.max()<len(x)
            parts.append((int(m),x,y,z,f))
        result[name]=parts
    assert len(result)<=18
    assert all((s+t) in result for s in ('Left','Right') for t in ('Arm','ForeArm','Hand','UpLeg','Leg','Foot'))
    return result

def build(n,i):
    import cab
    assert i in range(4)
    variant=(0,1,1,0)[i]
    if not hasattr(n,'_ground_crew'):n._ground_crew={}
    if variant in n._ground_crew:return n._ground_crew[variant]
    result={}
    for name,parts in geometry(variant).items():
        by_material=defaultdict(list)
        for m,x,y,z,f in parts:
            mid=cab.material(n,i,m)
            key=f'RR17CrewMat_{mid}'
            n.swatches[key]=mid
            by_material[key].append((x,y,z,f))
        items=[]
        for key,pieces in by_material.items():
            pos,ns,uvs,faces=zip(*pieces)
            offsets=np.cumsum([0]+[len(x) for x in pos[:-1]])
            items.append((key,np.vstack(pos),np.vstack(ns),np.vstack(uvs),
                          np.vstack([f+o for f,o in zip(faces,offsets)])))
        result[name]=art.mesh(n,f'RR17_CrewVTX_{variant}_{name}',items)
    n._ground_crew[variant]=result
    return result

if __name__=='__main__':
    for v in (0,1):
        pieces=geometry(v)
        print(v,list(pieces),sum(len(f) for p in pieces.values() for *_,f in p),'triangles')
