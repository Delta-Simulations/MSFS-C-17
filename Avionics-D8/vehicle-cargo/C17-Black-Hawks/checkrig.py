"""Look for penetrations of the airframe by the added transport hardware."""
import clearance as c, hawk, fold,covers,restraints
import numpy as np
def merge(rows):return c.join((n,v[f]) for n,m,v,f,N,u in rows if m!=71)
def contacts(a,b):
    a,i,n=merge(a);b,j,k=merge(b)
    keep=(b.min(1)<=a.max((0,1))).all(1)&(b.max(1)>=a.min((0,1))).all(1)
    if not keep.any():return set()
    b,j=c.cut(b[keep],j[keep])
    pairs=set()
    for l,r,d in c.pairs(a,b,.000003):
        pairs.update((n[x],k[y]) for x,y in zip(i[l],j[r]))
    return pairs
if __name__=='__main__':
    common=list(restraints.chocks())
    for v in ('dap','soar'):
        body=[r for r in hawk.parts(v) if r[2][:,1].min()<=.8]
        print('chocks',contacts(common,body))
        for s in (1,2):
            rows=list(restraints.parts(v,s))
            print(v,s,contacts(rows,body+common),flush=True)
    rows=list(hawk.parts('dap')); rig=list(fold.supports())
    for a,b in [('Foot','Base'),('Grip adaptor','Base'),('Clamp lock','Base'),('Rail','Base')]:
        for part in [r for r in rig if r[0]==a]: print(a,part[2].mean(0).round(3),contacts([part],rows))
    for part in [r for r in fold.blades() if r[1]==0]:print(part[0],contacts([part],rig))
