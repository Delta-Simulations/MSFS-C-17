"""C-17 paratroop-door air deflectors for the Delta exterior.
Local units are metres, left side is +X, front is +Z.  Generated from
the fuselage skin, user's photo 3 and B. Domke's walkaround photo 12114.
Physical dimensions and linkage travel are visual approximations only.
"""
from functools import lru_cache
import shapely as sh
from scipy.spatial import Delaunay
from delta_mesh import scene
import plan

import numpy as np
from scipy.spatial.transform import Rotation
Y0,Y1=-1.62,.835
Z0=-5.302
# Calibrated against the panel outline and door in the side-on 2374 walkaround.
way=np.array([[-1.62,.144],[-1.54,.174],[-1.45,.218],[-1.31,.298],[-1.18,.362],[-1.05,.416],[-.87,.468],[-.64,.519],[-.41,.559],[-.18,.588],[.03,.602],[.3,.623],[.58,.648],[.84,.664]])
def front(y):return Z0+np.interp(y,*way.T)
def motion(t):
 lift=.012*min(1.,10*t,(1-t)/.90)
 t=max(0.,(t-.10)/.90)
 center=np.array([3.585,0,-4.677])
 axis=np.array([.21,-1.,-.125])
 a=Rotation.from_rotvec(.59*t*axis/np.linalg.norm(axis)).as_matrix()
 j=np.eye(4)
 j[:3,:3]=a;j[:3,3]=center-a@center+[lift,0,0]
 return j
def transform(T,p):
 return np.asarray(p)@T[:3,:3].T+T[:3,3]

import math

PAINT=(104,112,121)
EDGE=(126,131,138)
DARK=(56,63,72)
LINK=(96,102,110)
CAP=(106,114,123)
METAL=(169,169,165)
RECESS=(48,54,61)
GASKET=(58,62,67)
PANEL=(86,91,99)
STILL=(74,80,87)
# Outline of the deflector in the local (station, height) plane.
# At the lower end the contour follows the sponson, ending in a short toe.
def outline():
    h=np.linspace(Y0,Y1,70)
    top=np.linspace(math.pi/2,math.pi,11)
    return np.array([*[ (front(y),y) for y in h ],
        *[(x,Y1) for x in np.linspace(front(Y1), Z0+.098,11)[1:-1]],
        *[(Z0+.098+.098*np.cos(a),Y1-.098+.098*np.sin(a)) for a in top],
        *[(Z0,y) for y in np.linspace(Y1-.098,Y0,70)[1:]],
        (Z0+.054,Y0)])
# Actual cap groups, measured relative to the aft seal. The holes,
# seal seats and fastener positions share a single set of coordinates.
centres=[
 [(.135,.653),(.273,.653),(.406,.653)],
 [(.128,.423),(.260,.423),(.183,.307),(.407,.423),(.329,.307)],
 [(.120,.147),(.299,.147),(.196,.038),(.375,.038)],
 [(.111,-.132),(.332,-.132),(.220,-.193)],
 [(.108,-.538),(.299,-.538),(.197,-.624)],
 [(.120,-.790),(.269,-.790),(.188,-.913)],
 [(.116,-1.228),(.183,-1.128)]]
BORE=.0396
def circle(center,r,n=24):
    a=np.arange(n)*(-2*np.pi/n)
    return center+np.c_[np.cos(a),np.sin(a)]*r
def holes():
    for group in centres:
        for u,y in group:yield circle([Z0+u,y],BORE)
def signed_surface(sign):
    # Ray-cast the outer skin. This preserves the asymmetric lower fairing.
    (verts,faces),=[(v,f) for i,n,c,v,f in scene(plan.baseline_model()) if i==91 and c==2]
    tr=verts[faces].copy()
    tr[:,:,0]*=sign
    tr=tr[(tr[:,:,0].max(1)>2.85)&(tr[:,:,2].max(1)>-5.37)&(tr[:,:,2].min(1)<-4.44)]
    a,b,c=tr.transpose((1,0,2))
    u,v=b-a,c-a
    det=u[:,1]*v[:,2]-u[:,2]*v[:,1]
    @lru_cache(None)
    def skin(y,z):
        dy,dz=y-a[:,1],z-a[:,2]
        with np.errstate(all='ignore'):
            du=(dy*v[:,2]-dz*v[:,1])/det; dv=(u[:,1]*dz-u[:,2]*dy)/det
            x=(a[:,0]+du*u[:,0]+dv*v[:,0])[(du>=-1e-6)&(dv>=-1e-6)&(du+dv<=1+1e-6)].max(initial=0)
        if x<2.8: raise ValueError(('No airframe sidewall',sign,y,z))
        return float(x)
    return skin
def unit(x):return np.asarray(x)/np.linalg.norm(x)

def triangulate(loop,cutouts,step=.046):
    poly=sh.Polygon(loop,cutouts)
    assert poly.is_valid,sh.is_valid_reason(poly)
    z0,y0,z1,y1=poly.bounds
    yy,zz=np.mgrid[y0+.5*step:y1:step,z0+.5*step:z1:step]
    keep=sh.contains_xy(poly.buffer(-.008),zz,yy)
    pts=np.concatenate([loop,*cutouts,np.stack((zz[keep],yy[keep]),1)])
    f=Delaunay(pts).simplices
    f=f[sh.contains_xy(poly,*pts[f].mean(1).T)]
    a,b,c=pts[f].transpose(1,0,2)
    d=b-a;e=c-a
    area=(d[:,0]*e[:,1]-d[:,1]*e[:,0])*.5
    f=f[area>1e-12]
    if abs(area.sum()-poly.area)>1e-7:
        # Narrow curved borders need constrained triangulation.
        tris=sh.get_parts(sh.constrained_delaunay_triangles(poly))
        tri=sh.get_coordinates(tris).reshape(-1,4,2)[:,:3]
        tri=tri[:,::-1]
        cross=(tri[:,1,0]-tri[:,0,0])*(tri[:,2,1]-tri[:,0,1])-(tri[:,1,1]-tri[:,0,1])*(tri[:,2,0]-tri[:,0,0])
        tri[cross<0]=tri[cross<0,::-1]
        pts,inv=np.unique(tri.reshape(-1,2),axis=0,return_inverse=True)
        f=inv.reshape(-1,3)
        assert abs(np.sum(np.abs(cross))*.5-poly.area)<1e-7
    return pts,f
def ring(fst,snd):
    n=len(fst)
    a=np.arange(n);b=(a+1)%n
    return np.concatenate([fst,snd]),np.vstack([np.stack([a,b,b+n],1),np.stack([a,b+n,a+n],1)])
def cylinder(a,b,r,n=12):
    a,b=np.array(a),np.array(b)
    uz=unit(b-a)
    ux=unit(np.cross(uz,[0,1,0] if abs(uz[1])<.86 else [1,0,0]))
    uy=np.cross(uz,ux)
    theta=np.arange(n)*2*np.pi/n
    d=(np.cos(theta)[:,None]*ux+np.sin(theta)[:,None]*uy)*r
    v,f=ring(a+d,b+d)
    caps=np.array([[0,i,i+1] for i in range(1,n-1)])
    return v,np.vstack([f,caps[:,::-1],caps+n])
def strut_frame(a,b,inv=False):
    vec=unit(b-a)
    z=unit(np.cross(vec,[0,1,0]))
    frame=np.eye(4)
    frame[:3,:3]=np.stack([vec,np.cross(z,vec),z],axis=1)
    frame[:3,3]=b if inv else a
    return frame

class Side:
    def __init__(self,m,sign):
        self.m=m
        self.skin=signed_surface(sign)
        self.label='L' if sign==1 else 'R'
        self.reflect=np.diag([sign,1.,1.,1.])
        self.frames=[motion(t) for t in np.linspace(0,1,11)]
        self.plate=self.register('Shield',self.frames)
    def register(self,name,frames):
        name=self.label+'_'+name
        self.m.animate(name,self.label,[self.reflect@a@self.reflect for a in frames])
        return name
    def mesh(self,name,color,v,f,group=None,smooth=False,metallic=0,roughness=.61):
        if self.label=='R':f=f[:,::-1]
        self.m.add('AirDeflector_'+self.label+'_'+name,color,transform(self.reflect,v),f,group=group,smooth=smooth,metallic=metallic,roughness=roughness)
    def coords(self,p,dx):
        return np.array([(self.skin(y,z)+dx,y,z) for z,y in p])
    def strip(self,name,col,curves,g=None,smooth=True,reverse=False,closed=True,metal=0):
        ct=len(curves[0])
        ids=np.arange(ct if closed else ct-1);nxt=(ids+1)%ct
        fs=np.r_[np.c_[ids,nxt,nxt+ct],np.c_[ids,nxt+ct,ids+ct]]
        f=np.vstack([fs+k*ct for k in range(len(curves)-1)])
        self.mesh(name,col,np.vstack(curves),f[:,::-1] if reverse else f,g,smooth,metal)
    def sheet(self,name,col,pts,depth,g=None,step=.05):
        pts,faces=triangulate(pts,[],step)
        self.mesh(name,col,self.coords(pts,depth),faces[:,::-1],g,True)
    def dots(self,name,pts,col,r,depth,g=None,n=7):
        angle=np.arange(n)*math.tau/n
        v=[];f=[]
        for z,y in pts:
            c=np.array([self.skin(y,z)+depth,y,z])
            k=len(v);v.append(c+[.0005,0,0])
            v.extend(c+np.c_[np.zeros(n),np.cos(angle),np.sin(angle)]*r)
            f.extend([[k,k+i+1,k+(i+1)%n+1] for i in range(n)])
        if len(f):self.mesh(name,col,np.array(v),np.array(f),g,True)
    def panel(self):
        edge=outline()
        def lip(loop,w):
            pts=loop.copy()
            cx,cy=Z0+.098,Y1-.098
            for i,(x,y) in enumerate(loop):
                if x>cx:pts[i,1]-=w
                elif y<cy:pts[i,0]+=w*np.interp(y,[Y0,-.99,.006,.687],[.19,.34,.72,1])
                else:pts[i]-=w*unit([x-cx,y-cy])
            return pts
        # Metal plate with a broad, rolled outer shoulder that tapers into the toe.
        k=int(np.argmax(edge[:,1]));edge[k-1,1]=.777;edge[k-1,0]=front(.777);rim=edge[k:-1];outer=edge.copy()
        outer[k:-1]=lip(rim,.052)
        bores=list(holes())
        p,f=triangulate(outer,bores,.04)
        self.mesh('Shield',PAINT,self.coords(p,.013),f[:,::-1],self.plate,True)
        self.mesh('BackFace',LINK,self.coords(p,.0025),f,self.plate,True)
        self.strip('PlateEdges',PAINT,[self.coords(lip(rim,w),d) for w,d in [(0,.0045),(.002,.0068),(.008,.0088),(.018,.0108),(.034,.0123),(.052,.013)]],self.plate,True,False,False)
        self.strip('Hem',LINK,[self.coords(lip(rim,w),d) for w,d in [(0,.0045),(.004,.0025),(.052,.0025)]],self.plate,True,True,False)
        frontedge=np.vstack([outer[-2:],outer[:k+1]])
        self.strip('FrontEdge',STILL,[self.coords(frontedge,.013),self.coords(frontedge,.0025)],self.plate,False,False,False)
        for loop in bores:
            c=loop.mean(0)
            self.strip('Bore',STILL,[self.coords(c+(loop-c)*factor,d) for factor,d in [(1,.013),(.975,.0118),(.975,.0036),(1,.0025)]],self.plate,True)
        # Flush fastener heads and the fine double row around the ram band.
        rivets=[]
        for h in [-.434,-.275]:
            rivets.extend((Z0+u,h) for u in np.arange(.046,front(h)-Z0-.038,.025))
        rivets.extend((Z0+u,Y1-.076) for u in np.arange(.109,.627,.026))
        for h in [.46,-.431,-1.074]:
            rivets.extend((front(h)-.046,h+dy) for dy in [-.022,0,.022])
        self.dots('FlushFasteners',rivets,(73,81,90),.00285,.0134,self.plate)
        self.hinges()
    def housing(self):
        import recess
        rim=recess.rim(1 if self.label=='L' else -1)
        self.strip('Well',PANEL,[self.coords(rim,.0018),self.coords(rim,-.008),self.coords(rim,-.027),self.coords(rim,-.157)],reverse=True)
        # Structural backing, with the lower bay left dark and open behind the cylinder.
        self.sheet('Bulkhead',(39,44,49),rim,-.157)
        for lo,hi,col in [(-.262,.766,(75,82,92)),(-.84,-.29,(57,65,73))]:
            h=np.linspace(lo,hi,20)
            q=np.r_[np.c_[front(h)-.046,h], np.c_[np.full(len(h),Z0+.047),h][::-1]]
            self.sheet('InnerLiner',col,q,-.108)
        # Flush dark seal around the actual opening. Wide enough to catch the cut edge.
        bound=sh.orient_polygons(sh.Polygon(outline()).buffer(.005,quad_segs=4)).exterior
        larger=np.asarray([bound.interpolate(i).coords[0] for i in np.linspace(0,bound.length,262,endpoint=False)])
        q,f=triangulate(larger,[rim],.11)
        self.mesh('PerimeterSeal',GASKET,self.coords(q,.0018),f[:,::-1],smooth=True)
        # Top and forward edge doubler with a line of flush rivets.
        for y in (.797,):
            self.dots('DoublerRivets',[(Z0+u,y) for u in np.arange(.074,.573,.036)],EDGE,.0035,-.049)
        # Bay cross members aligned with the spaces between the castings.
        for h in [.797,.535,.225,-.041,-.269,-.445,-.701,-.994,-1.286,-1.535]:
            w=front(h)-Z0-.052
            for d0,d1,t,t2,mat in [(-.145,-.061,-.008,.008,PANEL),(-.064,-.057,-.011,.011,LINK)]:
                y=np.array([h+t,h+t,h+t2,h+t2]);z=Z0+np.array([.021,w+.026,w+.026,.021])
                q=np.c_[z,y]
                self.strip('CrossBrace',mat,[self.coords(q,d0),self.coords(q,d1)],smooth=False)
                self.mesh('BraceFace',mat,self.coords(q,d1),np.array([[0,2,1],[0,3,2]]))
        # Ribbed perimeter, dark gutter, and machined inner lip.
        for u,d,r in [(.031,-.048,.009),(.047,-.097,.008)]:
            y=np.linspace(-1.565,.711,40)
            self.tube('Rail',STILL,np.array([[self.skin(t,Z0+u)+d,t,Z0+u] for t in y]),r,6)
        import jamb
        jamb.build(self)
    def hinges(self):
        # Two broad flush leaves and the much smaller top key.
        for j,(y,width,reach) in enumerate(((.463,.084,.036),(-.446,.086,.181),(-1.103,.096,.272))):
            z=front(y)
            a=np.array([self.skin(y,z+reach)+.004,y,z+reach])
            b=np.array([self.skin(y,z-.049)+.009,y,z-.049])
            frames=[strut_frame(a,transform(mat,b)) for mat in self.frames]
            g=self.register('Hinge'+str(j),[u@np.linalg.inv(frames[0]) for u in frames])
            half=width*.5
            # Inset shadow seam around each footprint.
            def shape(pad):
                t=half+pad;v=z+reach+.008+pad;back=z-.039
                return np.array([[back,y-t],[v-.009,y-t],[v,y-t+.009],[v,y+t-.009],[v-.009,y+t],[back,y+t]])
            q=shape(.006);q[0,0]=z;q[-1,0]=z
            self.sheet('LeafSeal',GASKET,q,.0022)
            q=shape(0)
            # Plate-end shoe is a sliding lap joint covering the small change in distance.
            self.strip('LeafEdges',PANEL,[self.coords(q,.004),self.coords(q,.0115)],g,False)
            self.sheet('HingeLeaf',PAINT,q,.0116,g,.022)
            self.dots('LeafBolts',[(z+reach-.017,y+i*width) for i in (-.26,.26)],STILL,.003,.0121,g)
            v,f=cylinder(a-[0,half,0],a+[0,half,0],.0052,10)
            for pt in v:pt[0]+=self.skin(pt[1],pt[2])-self.skin(y,z+reach)
            self.mesh('LeafPin',LINK,v,f)
            v,f=cylinder(b-[0,half,0],b+[0,half,0],.006,12)
            for pt in v:pt[0]+=self.skin(pt[1],pt[2])-self.skin(y,z-.049)-.0135
            self.mesh('HingePin',STILL,v,f,self.plate)
            for k in (-.31,.31):
                off=np.array([0,width*k,0])
                v,f=cylinder(a+off-[.02,0,0],a+off+[.002,0,0],.010,10)
                for pt in v:pt[0]+=self.skin(pt[1],pt[2])-self.skin(y,z+reach)
                self.mesh('LeafBlock',PANEL,v,f)
        # Broad lower hinge foot, narrowing toward the leading edge of the shield.
    def tube(self,name,col,pts,r,n=9,metal=0):
        p=np.array(pts);a=np.arange(n)*math.tau/n;curves=[];ref=np.array([1.,0.,0.])
        for i,v in enumerate(p):
            d=unit(p[min(i+1,len(p)-1)]-p[max(i-1,0)])
            if abs(ref@d)>.98:ref=np.array([0.,1.,0.])
            x=unit(np.cross(d,ref));ref=unit(np.cross(x,d))
            curves.append(v+r*(np.cos(a)[:,None]*ref+np.sin(a)[:,None]*x))
        self.strip(name,col,curves,smooth=True,metal=metal)


    def links(self):
        # The deployed frames expose the big pinned rockers. At rest, gray
        # circles sit in the perforations. Use the same centres for both.
        self.travel=[]
        for j,pins in enumerate(centres+[[(.102,-.351)]]):
            ram=j==7
            pivot,y=pins[0]
            if j==6:y=-1.160
            za=Z0+pivot
            zb=Z0+[.379,.363,.362,.387,.342,.308,.275,.335][j]
            a=np.array([self.skin(y,za)-(.074 if ram else .061),y,za])
            b=np.array([self.skin(y,zb)-(.063 if ram else .037),y,zb])
            pos=[transform(t,b) for t in self.frames]
            aim=[c-[.012*max(0,min(k,1,(5-k)/4)),0,0] for k,c in enumerate(pos)]
            anchor=[strut_frame(a,c) for c in aim]
            end=[v.copy() for v in anchor]
            for v,c in zip(end,pos):v[:3,3]=c
            def articulated(label,frames):
                inv=np.linalg.inv(frames[0])
                return self.register(label+str(j),[f@inv for f in frames])
            g1=articulated('Crank',anchor);g2=articulated('Rod',end)
            distance=np.linalg.norm(pos-a,axis=1);short=distance.min()
            length=short*.74;rod=short*.82
            assert length+rod>distance.max()+.003,(j,short,distance.max())
            self.travel.append(round(length+rod-distance.max(),5))
            def axial(label,col,lo,hi,r,group,metal=0,n=12):
                self.mesh(label,col,*cylinder(lo,hi,r,n),group,metallic=metal,roughness=.27 if metal else .61)
            def add(label,col,p,q,r,n=12,moving=False,metal=0):
                f=end[0] if moving else anchor[0]
                v,faces=cylinder(p,q,r,n)
                self.mesh(label,col,transform(f,v),faces,g2 if moving else g1,metallic=metal,roughness=.24 if metal else .61)
            # Two-part sliding support, fixed pivot and moving clevis.
            axial('Bracket',STILL,a-[.085,0,0],a-[.004,0,0],.049 if not ram else .039,None)
            axial('PivotSeat',LINK,a-[.021,0,0],a+[.002,0,0],.044,None)
            for name,col,depth,r in [('Socket',LINK,.066 if ram else .041,.025),('Weld',PANEL,.008,.031)]:
                v,f=cylinder([0,y,zb],[depth,y,zb],r,14)
                for pt in v:pt[0]+=self.skin(pt[1],pt[2])+.00235-depth
                self.mesh(name,col,v,f,self.plate)
            add('Barrel',(143,150,154) if ram else LINK,[.003,0,0],[length,0,0],.038 if ram else .023,20 if ram else 10,metal=.7 if ram else 0)
            add('Band',DARK,[length-.016,0,0],[length+.003,0,0],.044 if ram else .026,18 if ram else 10,metal=.6)
            add('Piston',METAL if ram else EDGE,[-rod,0,0],[.005,0,0],.024 if ram else .016,16 if ram else 10,True,.76)
            add('Yoke',LINK,[0,-.031,0],[0,.031,0],.023,12,True)
            if ram:
                for p in [.023,.037,length-.029]:
                    add('Clamp',METAL,[p,0,0],[p+.006,0,0],.042,20,metal=.8)
                add('Bolt',(165,145,106),[0,-.040,0],[0,.040,0],.019,10,metal=.68)
                add('OuterSeal',DARK,[.023,0,0],[.06,0,0],.042,16,metal=.67)
                add('Connector',METAL,[.052,0,-.025],[.052,0,-.057],.014,8,metal=.7)
                continue
            # Main carriers stay rigid. The extra outboard seats are carried on
            # the forward wall, underneath the moving panel at full travel.
            primary=[2,3,3,3,3,3,2][j]
            for k,cluster in enumerate([pins[:primary],pins[primary:]]):
                if not cluster:continue
                g=None if k else g1
                if k:
                    for u,v in cluster:
                        z=Z0+u;x=self.skin(v,z)
                        axial('FixedStud',PANEL,[x-.128,v,z],[x-.021,v,z],.029,None)
                def plate_face(name,col,loop,back,top):
                    low=self.coords(loop,back);high=self.coords(loop,top)
                    self.strip(name,col,[low,high],g,False,True)
                    self.mesh(name+'Face',col,high,np.array([[0,i+1,i] for i in range(1,len(loop)-1)]),g,True)
                    self.mesh(name+'Base',col,low,np.array([[0,i,i+1] for i in range(1,len(loop)-1)]),g,True)
                cxy=np.array([[Z0+u,v] for u,v in cluster])
                def hull(points,r):
                    return np.asarray(sh.orient_polygons(sh.MultiPoint(points).convex_hull.buffer(r,quad_segs=4)).exterior.coords)[:-1]
                plate_face('Web',LINK,hull(cxy,.048),-.059,-.026)
                if len(cluster)>1:
                    # Raised triangular stiffeners and rounded perimeter ribs.
                    for h in range(len(cluster) if len(cluster)>2 else 1):
                        xy=cxy[[h,(h+1)%len(cluster)]]
                        plate_face('LugRib',LINK,hull(xy,.0042),-.027,-.021)
                        diff=xy[1]-xy[0];side=unit(np.array([-diff[1],diff[0]]))
                        for offset in ([-.039,.039] if len(cluster)==2 else [.040]):
                            plate_face('Flange',LINK,hull(xy+offset*side,.0055),-.028,-.018)
                for zz,h in cxy:
                    # Stepped, slightly bevelled cap. The dark annulus remains visible
                    # with the shield stowed. All positions are skin-conformal at rest.
                    center=[zz,h]
                    def wheel(rad,depth,n=18):
                        return self.coords(circle(center,rad,n),depth)
                    self.strip('SocketRim',STILL,[wheel(.044,-.028),wheel(.044,-.016),wheel(.0385,-.013)],g)
                    self.strip('Pad',LINK,[wheel(.0385,-.013),wheel(.036,-.006),wheel(.036,.0077),wheel(.0347,.0093)],g)
                    self.strip('TurnedRing',EDGE,[wheel(.0347,.0093),wheel(.0342,.0097)],g)
                    self.sheet('Plug',CAP,circle(center,.0342,18)[::-1],.0097,g,.035)
                    self.dots('Screws',circle(center,.019,3),PANEL,.00265,.00995,g,6)
        # Olive pressure vessel and lines, tucked beneath the lowermost pair.
        def rel(u,y,dx):
            return np.array([self.skin(y,Z0+u)+dx,y,Z0+u])
        def bottle(y,rad):
            angle=np.arange(20)*math.tau/20
            return rel(.219,y,-.079)+rad*np.c_[np.cos(angle),np.zeros(len(angle)),np.sin(angle)]
        profile=[(-1.483,.013),(-1.477,.022),(-1.457,.048),(-1.442,.063),(-1.425,.068),(-1.278,.068),(-1.255,.062),(-1.237,.046),(-1.225,.021),(-1.220,.013)]
        self.strip('Vessel',(113,123,67),[bottle(h,r)for h,r in profile],reverse=True)
        for y in [-1.413,-1.291]:
            self.strip('Strap',STILL,[bottle(y,.068),bottle(y+.002,.071),bottle(y+.014,.071),bottle(y+.016,.068)],reverse=True)
        for y,d in [(-1.218,1),(-1.48,-1)]:
            self.mesh('Collar',(150,129,80),*cylinder(rel(.219,y-d*.008,-.079),rel(.219,y+d*.016,-.079),.019,8),metallic=.61)
        self.tube('Return',(138,145,147),[rel(u,h,-.080)for u,h in [(.219,-1.49),(.215,-1.502),(.202,-1.520),(.159,-1.526),(.111,-1.515),(.092,-1.498),(.085,-1.46),(.077,-1.334)]],.009,10,.73)
        self.tube('Line',(141,145,147),[rel(u,h,-.077) for u,h in [(.219,-1.204),(.225,-1.174),(.234,-1.151),(.253,-1.14),(.288,-1.134),(.309,-1.128),(.32,-1.111),(.335,-1.064),(.375,-.88),(.414,-.684),(.45,-.584)]],.009,9,.77)
        self.tube('Hose',(37,42,46),[rel(.113+.03*np.sin(3*h),h,-.089)for h in np.linspace(-1.505,-.18,18)],.013,8)
        self.tube('Stainless',(145,148,146),[rel(u,h,-.044) for u,h in [(.173,-.355),(.171,-.389),(.163,-.406),(.142,-.421),(.084,-.424),(.065,-.44),(.065,-.532)]],.009,10,.66)
def build(m):
    for sign in (1,-1):
        side=Side(m,sign)
        side.housing();side.panel();side.links()
