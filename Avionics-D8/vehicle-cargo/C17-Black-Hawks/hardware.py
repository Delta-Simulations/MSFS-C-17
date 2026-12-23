"""Shared, meter-scale visual hardware for the MH-60 transport display."""
import numpy as np
from hawk import _surface as face, _pin as rod
X,Y,Z=np.eye(3)
MATERIALS={
 200:('Zinc link',(153,149,138),.72,.45),
 201:('Blackened steel',(69,69,66),.67,.47),
 202:('Stamped alloy',(177,177,170),.76,.36),
 203:('Latch',(190,145,69),.55,.49),
 204:('Chock rubber',(35,36,35),0.,.92),
 205:('Rubber ridge',(55,54,49),0.,.84),
 206:('ID stripe',(198,161,67),0.,.7),
 207:('Cradle lacquer',(169,46,28),.2,.51),
 208:('Blade padding',(48,46,45),.03,.78),
 209:('Steel chain',(132,134,132),.7,.39)}
def unit(u):
    return u/np.linalg.norm(u)
def prism(label,m,path,vec):
    path=np.array(path); k=len(path)
    # Wind the far cap toward the extrusion direction.
    if np.dot(vec,np.cross(path[1]-path[0],path[2]-path[1]))<0:path=path[::-1]
    f=[]
    for j in range(k):
        i=(j+1)%k
        f.extend([(j,i,i+k),(j,i+k,j+k)])
    for i in range(1,k-1):
        f.extend([(0,i+1,i),(k,k+i,k+i+1)])
    return face(label,m,np.vstack((path,path+vec)),f)
def box(label,m,center,lengths,axes=(X,Y,Z)):
    u,v,w=np.array(axes)*(np.array(lengths)[:,None]/2)
    p=np.asarray(center)-w
    return prism(label,m,[p-u-v,p+u-v,p+u+v,p-u+v],2*w)
def sweep(label,m,path,radius,sides=6,closed=False):
    """Sweep a circular profile along planar rounded links and bent hardware."""
    p=np.asarray(path);k=len(p)
    tang=np.roll(p,-1,axis=0)-np.roll(p,1,axis=0)
    if not closed:
        tang[0]=p[1]-p[0];tang[-1]=p[-1]-p[-2]
    tang/=np.linalg.norm(tang,axis=1,keepdims=True)
    normals=np.cross(tang,tang[0])
    up=unit(normals[np.argmax(np.linalg.norm(normals,axis=1))])
    t=np.arange(sides)*2*np.pi/sides
    norm=(np.cos(t)[None,:,None]*up + np.sin(t)[None,:,None]*np.cross(tang,up)[:,None,:]).reshape(-1,3)
    v=np.repeat(p,sides,0)+radius*norm
    a=np.arange((k if closed else k-1)*sides)
    b=np.where(a%sides==sides-1,a+1-sides,a+1)
    c=(a+sides)%len(v);d=(b+sides)%len(v)
    f=np.vstack((np.c_[a,b,d],np.c_[a,d,c])).astype(np.int32)
    return label,m,v,f,norm,v[:,:2].copy()
