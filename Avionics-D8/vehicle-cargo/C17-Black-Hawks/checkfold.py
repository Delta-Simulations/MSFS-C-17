import clearance as c, hawk, fold,covers
import numpy as np
base=[*hawk.parts('dap'),*covers.parts()]
bl=list(fold.blades())
def merge(rows):return c.join((n,v[f]) for n,m,v,f,N,u in rows if m!=71)
if __name__=='__main__':
 for i,r in enumerate(bl):
    if r[1]==3:continue
    print('blade',r[0],r[2].min(0).round(3),r[2].max(0).round(3))
    c.inspect(merge([r]),merge([p for p in base if p[2][:,1].max()>2.27]+bl[i+2:]),'blade to body',.000003)
 c.inspect(merge([v for v in fold.supports() if v[0] in ('Red rack','Stabilizer')]),merge(base+bl),'rack',.000003)
 for variant in ['soar','dap']:
    p1,p2=c.poses(variant)
    c.inspect(c.place(bl,p1),c.place(base+list(fold.parts()),p2),'adjacent '+variant,.000003)
