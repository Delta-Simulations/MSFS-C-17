"""Dorsal C-17 equipment. All distances in model metres.
Fits the original fuselage radius and engine-wing saddle, with an independent
satellite fairing group. No changes to the refuelling or escape hatch animations.
"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from delta_mesh import scene as load_scene
import plan
def scene():return load_scene(plan.baseline_model())

SKIRT=(102,111,123)
PLATE=(119,127,139)
SEAL=(54,60,68)
IVORY=(216,219,218)
PEARL=(200,204,205)
OCHRE=(195,160,85)
BLADE=(67,75,84)
METAL=(151,156,158)
FAIRING=(78,85,94)
JOINT=(79,86,95)

class Skin:
    """Interpolate roof height on the actual triangles, excluding old antennas."""
    def __init__(self):
        v, f = next((v,f) for i,n,mi,v,f in scene() if i==91 and mi==2)
        _,idx,inv=np.unique(v.round(4),axis=0,return_index=True,return_inverse=True)
        f=inv.flatten()[f]
        mat=coo_matrix((np.ones(f.size),(f.ravel(),np.roll(f,1,axis=1).ravel())),shape=(len(idx),len(idx)))
        _,label=connected_components(mat)
        shell=label[f[:,0]]==np.argmax(np.bincount(label))
        t=v[idx][f[shell]]
        t=t[(t[:,:,1].max(1)>3)&(abs(t[:,:,0]).min(1)<1.7)&(t[:,:,2].max(1)>-14)]
        a,b,c=t.transpose((1,0,2)); self.a=a
        e=b-a;g=c-a
        d=e[:,0]*g[:,2]-e[:,2]*g[:,0]
        d[abs(d)<1e-12]=np.nan
        self.e=e;self.g=g;self.d=d

    def __call__(self,x,z):
        a,e,g,d=self.a,self.e,self.g,self.d
        x=np.asarray(x)[...,None]-a[:,0]
        z=np.asarray(z)[...,None]-a[:,2]
        u=(x*g[:,2]-z*g[:,0])/d
        w=(z*e[:,0]-x*e[:,2])/d
        mask=(u>=-1e-5)&(w>=-1e-5)&(u+w<=1.00001)
        y=np.max(np.where(mask,a[:,1]+u*e[:,1]+w*g[:,1],-99),axis=-1)
        if np.any(y<2.95):
            raise ValueError('Dorsal equipment extends off the original body shell')
        return y

def loop(n,p=1,skew=0):
    # x = port, +z toward nose; lens-shaped leading edge, longer trailing taper.
    t=np.arange(n)*2*np.pi/n
    x=np.sin(t);z=np.cos(t)
    return np.sign(x)*abs(x)**p*(1+skew*z),np.sign(z)*abs(z)**p

def build(m,satcom=True):
    skin=Skin()
    # Combine small details by finish, keeping the optional fairing removable.
    parts={}
    def put(tag,col,v,f,group=None):
        key=(group,col)
        if key not in parts:parts[key]=[tag,[],[],0]
        part=parts[key]
        part[1].append(np.asarray(v))
        part[2].append(np.asarray(f)+part[3]);part[3]+=len(v)

    def lathe(tag,col,rings,end=None,group=None):
        n=len(rings[0]);v=np.vstack(rings)
        a=np.arange(len(v)-n);b=a//n*n+(a+1)%n
        f=np.vstack((np.c_[a,b,b+n],np.c_[a,b+n,a+n]))
        if end is not None:
            a=np.arange(n);last=len(v)-n
            f=np.vstack((f,np.c_[np.full(n,len(v)),a+last,(a+1)%n+last]))
            v=np.vstack((v,end))
        put(tag,col,v,f,group)

    def station(x,z,rx,rz,n,p=1,skew=0):
        dx,dz=loop(n,p,skew)
        def ring(s,h,ex=0,ez=0):
            xx=x+(rx*s+ex)*dx
            zz=z+(rz*s+ez)*dz
            return np.c_[xx,skin(xx,zz)+h,zz]
        return ring

    def fasteners(ring,num,rad,group=None):
        # Low circular countersunk heads in the mounting ledge.
        dx,dz=loop(6)
        for x,y,z in ring:
            put('Fasteners',METAL,np.r_[np.c_[x+dx*rad, y+dx*0, z+dz*rad],[[x,y+.0018,z]]],
                [[6,j,(j+1)%6] for j in range(6)],group)

    def cover(x,z,rx,rz,h,col,p=.75,skew=0,n=28,group=None):
        r=station(x,z,rx,rz,n,p,skew)
        trim=.025 if group else .014
        # Conformal seal, stepped flange and screw heads.
        def edge(t,y):return r(1,y,t,t)
        lathe('Gaskets',SEAL,[edge(2.45*trim,-.009),edge(2.45*trim,.004),edge(2*trim,.007)],group=group)
        lathe('Flanges',SKIRT,[edge(2.08*trim,.006),edge(1.88*trim,.014),edge(-.2*trim,.014)],group=group)
        fasteners(edge(1.05*trim,.0153)[::2],n//2,.008 if group else .0055,group)
        if group:
            # A wider fillet, sunken seal and airfoil-shaped cover on the aft assembly.
            lathe('Satcom_Skirt',PLATE,[r(1.008,.011),r(.995,.028),r(.969,.047),r(.956,.050)],group=group)
            lathe('Satcom_Seal',SEAL,[r(.958,.048),r(.957,.056),r(.947,.06)],group=group)
            # Front third has a blunt shoulder. Pull the upper sections
            # progressively toward the nose, keeping the base concentric.
            profile=[(.951,.057),(.938,.081),(.917,.112),(.881,.151),(.831,.195),
                     (.748,.251),(.640,.306),(.511,.352),(.361,.388),(.211,.408),(.10,.415)]
            shell=[]
            for scale,off in profile:
                xx,yy,zz=r(scale,off).T
                zz+=.319*(1-(scale/.951)**2)
                shell.append(np.c_[xx,skin(xx,zz)+off,zz])
            lathe('Covers',col,shell,(x,skin(x,z+.319)+h,z+.319),group)
            return
        else:
            profile=[(1,.011),(.989,.024),(.947,.40*h),(.887,.61*h),(.773,.805*h),(.609,.942*h),(.414,.986*h),(.19,.999*h)]
        lathe('Covers',col,[r(scale,off) for scale,off in profile],(x,skin(x,z)+h,z),group)

    # Two full-size paired fore and aft fairings, smaller saddle cover,
    # long wing-root oval and the three closely spaced transducers.
    cover(0,9.968,.279,.554,.154,IVORY,.78,.22)
    cover(0,7.482,.178,.411,.113,PEARL,.763,.18)
    cover(0,.408,.292,.810,.174,IVORY,.671,.045,36)
    cover(.262,-1.453,.211,.213,.084,OCHRE,.986,0,20)
    cover(.0003,-2.601,.207,.211,.083,OCHRE,.986,0,20)
    cover(.144,-3.223,.134,.208,.079,PEARL,.91,0,20)
    cover(0,-8.031,.279,.554,.167,IVORY,.78,.22)
    if satcom:cover(0,-6.20,.624,1.055,.417,FAIRING,.896,.155,56,'SATCOM')

    def shoe(x,z,rx,rz):
        r=station(x,z,rx,rz,16,.79,.08)
        lathe('Gaskets',SEAL,[r(1.06,-.008),r(1.06,.006),r(.96,.009)])
        lathe('Flanges',SKIRT,[r(1,.007),r(.96,.019),r(.75,.021)],(x,skin(x,z)+.021,z))
        fasteners(r(.836,.022)[::2],8,.0054)
    for z,tip in [(14.049,3.866),(-4.800,4.051)]:
        # The upper edge of each existing 21-vertex blade follows a
        # slight forward slope. Coat it with a rounded aerodynamic section.
        shoe(.002,z,.071,.202)
        dx,dz=loop(16,.811,.315)
        low=skin(.002,z)
        def blade(t,shrink=1,v=0):
            x=.002+dx*(.038-.011*t)*shrink
            y=low+(tip-low)*t+v-.003*dz
            zz=z+.027*t+(.179-.054*t)*dz*shrink
            return np.c_[x,y,zz]
        lathe('Blades',BLADE,[blade(.039,1.14),blade(.087,1.09),blade(.22),blade(.91),blade(.973),blade(.993,.93),blade(1,.77)],(.002,tip+.001,z+.027))

    # The three existing stalks are inclined relative to the aircraft. Match
    # the face normal to each raised disc so all three sit correctly.
    for i,x,z in [(102,.612,6.924),(103,1.19,7.75),(104,-.61,6.924)]:
        shoe(x,z,.075,.207)
        v=next(v for j,n,mi,v,f in scene() if j==i and mi==2)
        v=np.unique(v.round(4),axis=0)
        ctr=np.array({102:[.64986,3.93858,6.91057],103:[1.2263,3.7017,7.7462],104:[-.6497,3.93858,6.911]}[i])
        disc=v[(np.linalg.norm(v-ctr,axis=1)>.12)&(abs((v-ctr)@np.array([np.sign(x)*.21,.976,.072]))<.01)]
        normal=np.linalg.svd(disc-disc.mean(0),full_matrices=False)[2][-1];normal*=np.sign(normal[1])
        right=np.cross(normal,[0,0,1]);right/=np.linalg.norm(right)
        forward=np.cross(right,normal)
        dx,dz=loop(32); rim=dx[:,None]*right+dz[:,None]*forward
        def ring(rad,h):return ctr+rim*rad+normal*h
        lathe('Disc_Rims',JOINT,[ring(.193,-.005),ring(.2,-.002),ring(.2,.002),ring(.197,.006)])
        lathe('Disc_Faces',PEARL,[ring(.198,.005),ring(.196,.0085),ring(.177,.0095),ring(.112,.0105)],ctr+normal*.011)

    # Narrow access panel reveals run aft along the crown. Use regular
    # samples so they stay attached to the skin as the tail sweeps upward.
    def line(x0,z0,x1,z1,w=.007):
        n=1+max(1,int(np.hypot(x1-x0,z1-z0)/.085))
        x=np.linspace(x0,x1,n);z=np.linspace(z0,z1,n)
        perp=np.array([z1-z0,x0-x1]);xw,zw=perp*w/(2*np.linalg.norm(perp))
        xx=np.r_[x+xw,x-xw];zz=np.r_[z+zw,z-zw]
        v=np.c_[xx,skin(xx,zz)+.0028,zz]
        j=np.arange(n-1);f=np.r_[np.c_[j,j+1,j+n],np.c_[j+n,j+1,j+n+1]]
        put('Reveals',JOINT,v,f[:,::-1])
    for sign in [-1,1]:
        line(sign*.477,11.98,sign*.477,8.574)
        line(sign*.786,1.74,sign*.786,-12.15)
    for z in [11.98,10.759,9.165,8.574]:line(-.477,z,.477,z)
    for z in [1.74,-.909,-3.772,-5.072,-7.453,-9.16,-12.15]:
        line(-.786,z,.786,z)
    for (group,col),(name,verts,faces,_) in parts.items():
        m.add('Roof_'+(group or 'Main')+'_'+name+'_'+str(col[0]),col,np.vstack(verts),np.vstack(faces),
              smooth=True,group=group,metallic=.48 if col==METAL else .05,
              roughness=.49 if col in (PEARL,IVORY) else .71)
