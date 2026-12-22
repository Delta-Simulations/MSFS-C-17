import numpy as np
from scipy.optimize import minimize
from contact import measure
def adjust(xyz,angle,dist):

    # Apply a smooth heave correction at the toe and hinge. Limit the
    # correction to the moving portion so both rest positions stay exact.
    def loss(y):
        a=np.diff(y,2)
        j=np.diff(a)
        G=2*(a+4*(np.r_[0,j]-np.r_[j,0]))
        drift=y-target
        return a@a+4*(j@j)+.018*(drift@drift),np.r_[G,0,0]-2*np.r_[0,G,0]+np.r_[0,0,G]+.036*drift
    src=xyz[:,1]
    h=src.copy()
    for i in range(3):
        x=xyz.copy();x[:,1]=h
        d=np.r_[0,np.linalg.norm(np.diff(x,axis=0),axis=1).cumsum()]
        base=h-measure(x,angle,d)
        target=base+.0045
        sel=(xyz[:,2]>-20.72)&(xyz[:,2]<-5.73)
        bounds=list(zip(np.where(sel,base+.0014,src),np.where(sel,base+.016,src)))
        out=minimize(loss,h,bounds=bounds,jac=True,method='L-BFGS-B',options={'ftol':1e-13,'maxiter':380,'gtol':1e-8})
        h=out.x
    x=xyz.copy();x[:,1]=h
    d=np.r_[0,np.linalg.norm(np.diff(x,axis=0),axis=1).cumsum()]
    return x,angle,d
if __name__=='__main__':
    import vehicle
    x,a,d=vehicle.motion()
    p,angle,dist=adjust(x,a,d)
    diff=measure(p,angle,dist)
    print(diff.min(),diff[:271].max(),diff[-1],abs(np.diff(p[:,1],2)).max(),(p[:,1]-x[:,1]).min())
