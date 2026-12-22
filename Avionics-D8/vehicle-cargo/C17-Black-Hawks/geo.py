"""Shared, indexed MH-60M airlift meshes. Each LOD uses both Delta presets."""
import subprocess,struct,hashlib
from pathlib import Path
from collections import defaultdict
import numpy as np
import hawk, surfaces, covers, fold, restraints
ROOT=Path(__file__).resolve().parent
def key(r):
    name,m,*arrays=r
    dig=hashlib.sha256()
    for x in arrays:dig.update(np.ascontiguousarray(x).tobytes())
    return (name,m,dig.digest())
def unique():
    # Same base (paint, windows, seats, etc) shared by both presets.
    src={}
    for variant in ['soar','dap']:
        assert hawk.model(variant)==surfaces.G
        src[variant]={}
        counts=defaultdict(int)
        for row in hawk.parts(variant):
            tag=key(row)
            src[variant][tag+(counts[tag],)]=row
            counts[tag]+=1
    common=src['soar'].keys()&src['dap'].keys()
    out={'common':[r for k,r in src['soar'].items() if k in common]}
    for variant,rows in src.items():
        out[variant]=[r for k,r in rows.items() if k not in common]
    out['common'].extend(fold.parts())
    out['common'].extend(covers.parts())
    out['common'].extend(restraints.chocks())
    for group,rows in out.items():
        print(group,len(rows),'parts',sum(len(row[3]) for row in rows),'triangles',flush=True)
    assert out['dap'] and out['common']
    return out
def split(m,p,n,u,f):
    idx,inv=np.unique(f,return_inverse=True)
    if len(idx)>65535:
        for half in np.array_split(f,2):
            yield from split(m,p,n,u,half)
    else:
        yield (m,p[idx],n[idx],u[idx],inv.reshape(-1,3))
def draws(rows):
    by=defaultdict(list)
    for name,m,p,f,n,u in rows:
        assert np.isfinite(p).all() and np.isfinite(n).all() and np.isfinite(u).all(),name
        assert np.max(np.abs(u))<65504 and np.max(np.abs(p))<25,name
        assert len(p)==len(n)==len(u) and f.min()>=0 and f.max()<len(p)
        # Do not include the original exterior's invisible helpers, rotor blur,
        # normal-only rivet overlays, external light emission or fire effects.
        if m in [1,2,8,31,44,49,71,75,107]:continue
        by[int(m)].append((p,f,n,u))
    for m,parts in sorted(by.items()):
        p,f,n,u=zip(*parts)
        skip=np.cumsum([0]+[len(x) for x in p])
        f=np.vstack([x+j for x,j in zip(f,skip)])
        p,n,u=map(np.vstack,(p,n,u))
        x,y,z=p[f].transpose(1,0,2)
        area=np.linalg.norm(np.cross(y-x,z-x),axis=1)
        good=area>1e-11
        if np.any(good):yield from split(m,p,n,u,f[good])
def batches(draw):
    buckets=[]
    for entry in sorted(draw,key=lambda e:-len(e[1])):
        m,v,n,u,f=entry
        mat=surfaces.mat(m)
        order=2 if m in surfaces.GLASS else 1 if mat.get('alphaMode')=='BLEND' else 0
        for sort,used,rows in buckets:
            if order==sort and m not in used and len(v)+sum(len(r[1]) for r in rows)<=65535:
                used.add(m);rows.append(entry);break
        else:buckets.append((order,{m},[entry]))
    return [rows for order,used,rows in sorted(buckets,key=lambda b:b[0])]
def lods():
    full={g:batches(draws(rows)) for g,rows in unique().items()}
    chunks=[];where=set()
    for group,sets in full.items():
        for j,rows in enumerate(sets):
            for i,(m,p,n,u,f) in enumerate(rows):
                if m>=200 or len(f)<120 or m in (3,45,46,57):continue
                where.add((group,j,i))
                chunks.extend([struct.pack('<II',len(p),len(f)),p.astype('<f4').tobytes(),np.hstack((n,u)).astype('<f4').tobytes(),f.astype('<u4').tobytes()])
    reduced=subprocess.run(['node',str(ROOT/'reduce.cjs')],input=b''.join(chunks),stdout=subprocess.PIPE,check=True).stdout
    low={};off=0
    for group,sets in full.items():
        low[group]=[]
        for j,rows in enumerate(sets):
            items=[]
            for i,(m,p,n,u,f) in enumerate(rows):
                if (group,j,i) in where:
                    k,=struct.unpack_from('<I',reduced,off);off+=4
                    assert 0<k<=len(f)
                    f=np.frombuffer(reduced,dtype='<u4',count=3*k,offset=off).reshape(-1,3);off+=12*k
                    assert f.max()<len(p)
                items.extend(split(m,p,n,u,f))
            low[group].append(items)
    assert off==len(reduced)
    # Floor sockets differ between the two positions. Keep the rest of
    # the airframe instanced and only give the hardware unique batches.
    for lod,stage in enumerate((full,low)):
        for variant in ('dap','soar'):
            for slot in (1,2):
                group=variant+'Tiedown'+str(slot)
                stage[group]=batches(draws(restraints.parts(variant,slot,lod)))
                assert len(stage[group])==1
    for stage in (full,low):
        print('Batches',[(g,len(t),sum(len(row[-1]) for rows in t for row in rows)) for g,t in stage.items()])
    return full,low
if __name__=='__main__':lods()
