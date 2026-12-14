"""Six wrapped supply loads. Units are metres, Z up, with the sole at zero.

The meshes have independent tie-downs, labels, carton layouts and soft packs.
All colours come from materials so the vehicle needs no additional textures.
"""
from math import sin, cos, tau, copysign
from random import Random

import bpy
from mathutils import Vector as V

HALF = .63243
HEIGHTS = (1.68, 1.78, 1.83, 1.57, 1.02, 1.34)
SIGNS = (-1, 1)
PAPER = ('C69C69', 'B88D5A', 'D0AD7F', 'BA9166', 'AF885D')
PINE, WOOD, EDGE = '976338', '784721', 'AD7643'
CANVAS, WHITE, GREY = 'B3B0AB', 'D5D0C8', '817F7C'
WEB, OLIVE, INK, CORD = '32331F', '3D372B', '33281C', '3D4043'
TAPE, ALLOY, POCKET = 'D7B687', '969896', '2C2B29'


def material(key):
    name = 'A22 | ' + key
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    def linear(i):
        x = int(key[i:i+2], 16)/255
        return x/12.92 if x < .04045 else ((x+.055)/1.055)**2.4
    m.diffuse_color = tuple(linear(i) for i in (0, 2, 4)) + (1,)
    m.metallic = .79 if key == ALLOY else .02
    m.roughness = .38 if key in (ALLOY, TAPE, POCKET) else .76
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value = m.roughness
    bs.inputs['Metallic'].default_value = m.metallic
    bs.inputs['Base Color'].default_value = m.diffuse_color
    return m


def signed(x, exponent):
    return copysign(abs(x)**exponent, x)


class Bundle:
    def __init__(self, number, lod):
        self.n = number
        self.lod = lod
        self.rng = Random(10400 + number)
        self.v, self.faces, self.ids, self.smooth, self.colors = [], [], [], [], []

    def add(self, col, pts, faces, smooth=False):
        start = len(self.v)
        self.v.extend(pts)
        if col not in self.colors:
            self.colors.append(col)
        idx = self.colors.index(col)
        for face in faces:
            self.faces.append(tuple(i + start for i in face))
            self.ids.append(idx)
            self.smooth.append(smooth)

    def loft(self, col, rings, smooth=False):
        n = len(rings[0])
        k = (len(rings)-1)*n
        faces = [tuple(reversed(range(n))), tuple(range(k,k+n))]
        for j in range(0, k, n):
            for i in range(n):
                a, b = i+j, (i+1)%n+j
                faces.append((a,b,b+n,a+n))
        self.add(col, [v for ring in rings for v in ring], faces, smooth)

    def block(self, col, x, y, z, w, d, h, bevel=0):
        """Box or chamfered carton from a base coordinate and full dimensions."""
        b = bevel if self.lod == 0 else 0
        rings = []
        for dz, cut in ([(0,b),(b,0),(h-b,0),(h,b)] if b else [(0,0),(h,0)]):
            a, c = w*.5-cut, d*.5-cut
            outline = [(-a,-c),(a,-c),(a,c),(-a,c)]
            if b:
                outline = [(-a+b,-c),(a-b,-c),(a,-c+b),(a,c-b),
                           (a-b,c),(-a+b,c),(-a,c-b),(-a,-c+b)]
            rings.append([(x+u,y+v,z+dz) for u,v in outline])
        self.loft(col, rings)

    def tape(self, col, path, normal, width, depth=0):
        """Oriented webbing, preserving its width across a change of slope."""
        pts = list(map(V, path))
        normals = [V(normal)]*len(pts) if isinstance(normal,tuple) else normal
        v, faces = [], []
        for i,p in enumerate(pts):
            n = V(normals[i]).normalized()
            t = (pts[min(i+1,len(pts)-1)] - pts[max(0,i-1)]).normalized()
            w = t.cross(n).normalized() * (width*.5)
            v.extend((p-w,p+w))
            if i:
                k=2*i
                faces.append((k-2,k-1,k+1,k))
        if depth and self.lod == 0:
            for i,(p,n) in enumerate(zip(pts,normals)):
                delta = V(n).normalized()*depth
                lo = len(v)
                v.extend((v[i*2]-delta,v[i*2+1]-delta))
                if i:
                    k=2*i
                    faces.extend(((lo-2,k-2,k,lo),(k-1,lo-1,lo+1,k+1)))
        self.add(col,v,faces)

    def panel(self, col, side, u, r, z, w, h):
        self.tape(col,[self.xyz(side,u-w/2,r,z),self.xyz(side,u+w/2,r,z)],
                  self.xyz(side,0,1,0),h)

    @staticmethod
    def xyz(side,u,r,z):
        return ((u,-r,z),(r,u,z),(-u,r,z),(-r,-u,z))[side]

    def base(self, thick=False):
        self.block(ALLOY,0,0,0,1.26486,1.26486,.019)
        if self.lod == 2:
            self.block(WOOD,0,0,.019,1.216,1.216,.387 if thick else .106)
            return
        if thick:
            self.block(WOOD,0,0,.019,1.203,1.203,.38)
            for j in range(6 if not self.lod else 2):
                self.block(EDGE,0,0,.02+j*(.076 if not self.lod else .38),1.226,1.226,.009)
            if not self.lod:
                for side in range(4):
                    for i in range(-29,30):
                        self.panel(INK,side,i*.0204,.603,.212,.007,.368)
        else:
            self.block(PINE,0,0,.019,1.226,1.226,.095)
            self.block(EDGE,0,0,.114,1.236,1.236,.016)
            for side in range(4):
                for x in (-.32,.32):
                    self.panel(INK,side,x,.614,.066,.456,.075)
                if self.lod == 0:
                    self.panel(ALLOY,side,0,.621,.112,1.24,.012)
                    for i in range(-5,6):
                        self.panel(POCKET,side,i*.111,.622,.111,.012,.008)

    def pillow(self, col, base, height, a,b, pack=False):
        """Rounded-seam canvas with radial gathers in the compressed hems."""
        count = (48 if pack else 64, 12, 8)[self.lod]
        profile = [(0,.68),(.047,.87),(.10,.942),(.18,.98),(.28,.99),
                   (.48,1),(.65,.992),(.79,.97),(.89,.92),(.955,.82),(1,.59)]
        if self.lod == 1:
            profile = [(0,.81),(.16,1),(.77,1),(1,.69)]
        if self.lod == 2:
            profile = [(0,.90),(.8,1),(1,.69)]
        rings=[]
        for f,radius in profile:
            ring=[]
            for j in range(count):
                t=tau*j/count
                wrinkles = (sin(t*17+.8*f) + .42*cos(t*21-5*f)) if not self.lod else 0
                amplitude=(.043 if f < .32 or f>.76 else .022) if pack else .013
                k=radius + wrinkles*amplitude + .008*sin(t*5+f)
                z=base+height*(f+.013*min(1,4*f,4*(1-f))*sin(7*t+1.3*f))
                ring.append((a*k*signed(cos(t),.39),b*k*signed(sin(t),.39),z))
            rings.append(ring)
        self.loft(col,rings, True)

    def pack(self, base, dark=False):
        h = .295 if dark else .347
        a,b = (.399,.358) if dark else (.418,.35)
        self.pillow(POCKET if dark else OLIVE,base,h,a,b,True)
        if self.lod == 2:
            return
        for axis, c in ((0,b),(1,a)):
            z=base+h
            if self.lod:
                self.tape(WEB,[(-c,0,z+.009),(c,0,z+.009)] if axis else
                          [(0,-c,z+.009),(0,c,z+.009)],(0,0,1),.062)
                continue
            pts,norms=[],[]
            half=[(1.018,.26,1,0),(1.044,.60,1,.04),(1.018,.81,1,.39),
                  (.96,.92,.5,.84),(.867,.993,.25,.98),(.63,1.013,.12,1)]
            for s in SIGNS:
                for f,g,nu,nz in (half if s<0 else reversed(half)):
                    pts.append((c*f*s,0,base+h*g) if axis else (0,c*f*s,base+h*g))
                    norms.append((s*nu,0,nz) if axis else (0,s*nu,nz))
            self.tape(WEB,pts,norms,.053 if dark else .073,.007)
        if not self.lod:
            for s in SIGNS:
                self.tape(WEB,[(-.25,s*.322,base+.033),(-.14,s*.361,base+.043),
                               (.15,s*.361,base+.04),(.25,s*.326,base+.03)],(0,s,0),.028)
                self.block(INK,s*.385,0,base+.13,.045,.073,.044)
            self.block(WEB,0,0,base+h+.002,.091,.090,.006)
            for j in range(16):
                t=tau*j/16
                pts=[]
                for f,rad in ((.159,.993),(.19,1.018),(.29,1.034),(.44,1.032)):
                    q=t+.07*(f-.25)
                    pts.append((a*rad*signed(cos(q),.39),b*rad*signed(sin(q),.39),base+h*f))
                self.tape(INK,pts,(cos(t),sin(t),0),.007)

    def bale(self):
        self.base(True)
        bottom=.404
        h=.982
        self.pillow(CANVAS,bottom,h,.597,.597)
        for side in range(4):
            n=self.xyz(side,0,1,0)
            for f in (.25,.52,.78) if not self.lod else (.36,.70):
                if self.lod:
                    self.panel(WHITE,side,0,.606,bottom+f*h,1.14,.056)
                else:
                    line=[self.xyz(side,u,r,bottom+(f+.012*sin(7*u+side))*h)
                          for u,r in [(-.577,.416),(-.54,.54),(-.397,.605),
                                      (-.21,.615),(0,.616),(.21,.615),(.397,.605),(.54,.54),(.577,.416)]]
                    self.tape(WHITE,line,n,.05,.006)
            for j in ((-2,-1,0,1,2) if not self.lod else (-1,1)):
                u=(.206 if not self.lod else .26)*j
                if self.lod:
                    self.panel(WHITE,side,u,.611,.898,.058,.908)
                    continue
                offset=abs(j)**3*.0023
                drape=[(.63,0),(.626,.388),(.567,.424),(.622,.561),(.63,.832),
                       (.63,1.075),(.607,1.215),(.58,1.32),(.498,1.38),(.342,1.409),(.01,1.409)]
                pts=[self.xyz(side,u,r-(offset if z>.419 else 0),z) for r,z in drape]
                normals=[self.xyz(side,0,1,0)]*7+[self.xyz(side,0,.6,.8)]+[(0,0,1)]*3
                self.tape(WHITE,pts,normals,.049,.006)
                for f in (.25,.52,.78):
                    self.panel(GREY,side,u,.632-offset,bottom+f*h,.052,.008)
        self.pack(1.391,True)

    def timber(self):
        self.base()
        self.block(WOOD,0,0,.13,1.151,1.151,.434,.009)
        self.block(PINE,0,0,.558,1.186,1.186,.105,.01)
        self.block(EDGE,0,0,.65,1.201,1.201,.018)
        for side in range(4):
            if self.lod<2:
                for q in (-.541,-.176,.176,.541):
                    self.panel(EDGE,side,q,.579,.346,.044,.429)
                    if not self.lod:
                        for z in (.16,.529):
                            self.panel(ALLOY,side,q,.581,z,.012,.012)
            if self.lod == 0:
                for i in range(19):
                    self.panel(PINE,side,(i-9)*.059,.578,.34,.004,.412)
                for i in range(43):
                    self.panel(WOOD,side,(i-21)*.027,.594,.603,.008,.083)
        self.straps(.67,True)
        self.pack(.666)

    def straps(self,z, low=False):
        for side in range(4):
            count=5 if self.lod==0 else 2
            for j in range(count):
                u=(j/(count-1)-.5)*1.04
                mat=WHITE if (low and j%2==0) or (not low and j==4) else WEB
                if self.lod:
                    self.panel(mat,side,u*.55,.614,z*.53,.049,z*.94)
                    continue
                last=.62*u
                a=.28 if low else .18
                drift=.023*sin(j*4+side)
                path=[self.xyz(side,u,.617,a),self.xyz(side,u+drift,.613,.46*z),
                      self.xyz(side,u+drift,.606,z-.038),self.xyz(side,u+drift,.598,z+.008),
                      self.xyz(side,last,.355,z+.014),self.xyz(side,last,0,z+.014)]
                n=self.xyz(side,0,1,0)
                self.tape(mat,path,[n,n,n,self.xyz(side,0,.7,.7),(0,0,1),(0,0,1)],.041,.004)
                if low:
                    rings=[(u-.028,a+.004),(u+.028,a+.004),(u+.035,a-.04),(u,a-.075),
                           (u-.035,a-.04),(u-.028,a+.004)]
                    self.tape(ALLOY,[self.xyz(side,v,.621,h) for v,h in rings],n,.011,.009)
                    self.tape(ALLOY,[self.xyz(side,u,.62,a-.072),
                                     self.xyz(side,u+.012,.63,.096),
                                     self.xyz(side,u,.626,.025)],n,.014,.007)
                else:
                    self.panel(ALLOY,side,u,.62,.225,.052,.036)
            if not low:
                for f in (.36,.70):
                    self.panel(WEB,side,0,.622,z*f,1.228,.056)

    def boxes(self):
        self.base()
        cap = self.n in (2,3)
        hi = HEIGHTS[self.n-1]-(.348 if cap else .021)
        cols = 3 if self.n in (2,6) else 2
        rows = 2 if self.n in (2,3) else 3
        layers = 3 if self.n in (2,3,6) else 2
        def roof(y):
            if cap:
                return hi
            fraction=max(0,min(1,(y+.6)/1.20))
            return hi - (.37 if self.n==4 else .33)*max(0,min(1,(.653-fraction)*21.2))
        if self.lod==2:
            if cap:
                self.block(PAPER[1],0,0,.13,1.20,1.20,hi-.13)
            else:
                self.block(PAPER[1],0,-.20,.13,1.20,.798,roof(0)-.13)
                self.block(PAPER[3],0,.40,.13,1.20,.396,hi-.13)
        else:
            for ix in range(cols):
                for iy in range(rows):
                    dx,dy=1.19/cols,1.19/rows
                    x=(ix-(cols-1)/2)*dx
                    y=(iy-(rows-1)/2)*dy
                    high=roof(y) if cap else roof(y-.12)
                    n = layers if not self.lod else 1
                    height=(high-.13)/n
                    for iz in range(n):
                        z=.13+iz*height
                        c=self.rng.choice(PAPER)
                        self.block(c,x,y,z,dx-.004,dy-.004,height-.003,.006)
                        if self.lod:
                            continue
                        for s in SIGNS:
                            if (s<0 and iy==0) or (s>0 and iy==rows-1):
                                side=0 if s<0 else 2
                                self.panel(TAPE,side,-s*x,.595,z+height-.04,.057,.067)
                                self.panel(INK,side,-s*x-.094,.596,z+.06,.081,.031)
                                self.panel(c,side,-s*x-.094,.597,z+.06,.068,.022)
                                for q in (-.019,0,.019):
                                    self.panel(INK,side,-s*x-.094+q,.598,z+.06,.009,.018)
                            if (s<0 and ix==0) or (s>0 and ix==cols-1):
                                side=3 if s<0 else 1
                                self.panel(INK,side,s*y-.052,.595,z+.046,.121,.015)
                                self.panel(INK,side,s*y-.066,.595,z+.026,.093,.008)
                        if iz==n-1:
                            self.tape(TAPE,[(x,y-.5*dy+.01,high-.001),(x,y+.5*dy-.01,high-.001)],(0,0,1),.057)
                            self.tape(WOOD,[(x,y-.5*dy+.01,high),(x,y+.5*dy-.01,high)],(0,0,1),.004)
        if cap:
            self.straps(hi)
            self.pack(hi+.01)
        if self.n != 3:
            self.net(roof)

    def net(self,roof):
        # Clip diagonals to each face, then wrap a second grid over the top.
        for side in range(4):
            n=self.xyz(side,0,1,0)
            if self.lod:
                for s in SIGNS:
                    for x in (-.3,.3):
                        self.tape(CORD,[self.xyz(side,x-s*.29,.62,.08),
                                        self.xyz(side,x+s*.29,.62,roof(0))],n,.023)
                continue
            for s in SIGNS:
                r=.614+.003*s
                for k in range(-5,6):
                    a,b=k*.405,s*.84
                    lower=max(.04,min((-.615-a)/b,(.615-a)/b))
                    upper=min(max((-.615-a)/b,(.615-a)/b),roof(.6))
                    for cut in range(1,42):
                        trial=lower+(upper-lower)*cut/41
                        if trial>=roof(self.xyz(side,a+b*trial,r,0)[1]):
                            upper=(trial+roof(self.xyz(side,a+b*trial,r,0)[1]))*.5 if side in (0,2) else trial
                            break
                    if upper-lower<.035:
                        continue
                    path=[]
                    for t in (0,.25,.5,.75,1):
                        z=lower+(upper-lower)*t
                        x=a+b*z
                        path.append(self.xyz(side,x,r+.009*sin(t*tau/2),z))
                    self.tape(CORD,path,n,.015 if self.n==2 else .023,.004)
            self.panel(CORD,side,0,.628,.235,1.209,.021)
            pts = [self.xyz(side,u,.62,roof(self.xyz(side,u,.62,0)[1])-.006)
                   for u in (-.62,-.21,.12,.154,.184,.33,.62)]
            if side==3 and self.n!=2:
                pts=[self.xyz(side,-u,.62,roof(u)-.006) for u in (-.62,-.21,.12,.154,.184,.33,.62)]
            self.tape(CORD,pts,n,.025,.004)
        if self.lod:
            return
        for s in SIGNS:
            for k in range(-3,4):
                a=k*.38
                y1=max(-.614,min((-.614-a)/s,(.614-a)/s))
                y2=min(.614,max((-.614-a)/s,(.614-a)/s))
                if y2-y1<.02:
                    continue
                pts=[]
                for j in range(10):
                    y=y1+(y2-y1)*j/9
                    pts.append((a+s*y,y,roof(y)+.017+s*.003))
                if self.n!=2:
                    for y in (.118,.127,.153,.184,.20):
                        if y1<y<y2:pts.append((a+s*y,y,roof(y)+.017+s*.003))
                    pts.sort(key=lambda q:q[1])
                normals=[(0,-1,.18) if .125<=v[1]<=.185 and self.n!=2 else (0,0,1) for v in pts]
                self.tape(CORD,pts,normals,.022,.004)
        if self.n!=2:
            self.tape(CORD,[(-.61,.181,roof(.6)+.014),(.61,.181,roof(.6)+.014)],(0,-.74,.74),.027,.006)
            self.tape(CORD,[(-.61,.123,roof(0)+.013),(.61,.123,roof(0)+.013)],(0,-.45,.8),.026,.004)

    def build(self):
        if self.n==1:
            self.bale()
        elif self.n==5:
            self.timber()
        else:
            self.boxes()
        lo,hi = zip(*[(min(axis),max(axis)) for axis in zip(*self.v)])
        size = (HALF*2,HALF*2,HEIGHTS[self.n-1])
        origin = (HALF,HALF,0)
        points=[tuple((p[j]-lo[j])*size[j]/(hi[j]-lo[j])-origin[j] for j in range(3)) for p in self.v]
        name='A22_Load_'+str(self.n)
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(points, [], self.faces)
        for c in self.colors:
            mesh.materials.append(material(c))
        mesh.polygons.foreach_set("material_index",self.ids)
        mesh.polygons.foreach_set("use_smooth",self.smooth)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def build_a22(lod):
    if lod not in (0,1,2):
        raise ValueError('Unsupported A-22 LOD')
    return [Bundle(i,lod).build() for i in range(1,7)]
