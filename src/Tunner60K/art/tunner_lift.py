"""Original Tunner-style cargo loader.  Run in Blender 4.5 with -b -t 4 -P tunner_lift.py.
Metres; +Y leads, -X driver side, Z=0 tyres on ground. No third-party art.
"""
import bpy, bmesh
from pathlib import Path
from mathutils import Vector as V, Matrix as M
from math import pi,cos,sin,tau,sqrt
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
out=Path(__file__).resolve().parent
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
def link(o):
    scene.collection.objects.link(o)
    return o
def empty(name):
    o=link(bpy.data.objects.new(name,None))
    o.empty_display_type='PLAIN_AXES'; o.empty_display_size=.5
    return o
ch,deck,lift=[empty(n) for n in ['CHASSIS','DECK','LIFT']]
deck['load_surface']=1.62
lift['base']=1.02; lift['top']=1.39
mats=[]
def mat(n,hexcol,rough=.65,metal=.1,emit=0):
    m=bpy.data.materials.new('TK_'+n)
    def lin(t):
        s=int(t,16)/255
        return s/12.92 if s<.04045 else ((s+.055)/1.055)**2.4
    c=tuple(lin(hexcol[i:i+2]) for i in [0,2,4])+(1,)
    m.use_nodes=True
    m.diffuse_color=c
    m.metallic=metal; m.roughness=rough
    nd=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',c),('Roughness',rough),('Metallic',metal),('Emission Color',c),('Emission Strength',emit)]:
        nd.inputs[k].default_value=v
    mats.append(m)
    return m
green=mat('Forest CARC','49513f',.56,.22)
light=mat('Olive CARC','646c51',.61,.19)
shade=mat('Dark CARC','333c31',.72,.25)
dark=mat('Chassis','212825',.63,.34)
black=mat('Rubber','1b1c1d',.91,.0)
rub=mat('Sidewall','303030',.84,.01)
tread=mat('Tread','252627',.91,0)
steel=mat('Gunmetal','5d6564',.47,.65)
alu=mat('Worn edges','a2a99f',.39,.7)
chrome=mat('Actuator','c6cecd',.22,.84)
cream=mat('Stencil','e0debf',.6,.1)
yellow=mat('Safety yellow','efb533',.5,.22)
red=mat('Rear lamps','b7211c',.3,.15,.32)
amber=mat('Amber lenses','ff8e11',.22,.18,.7)
lamp=mat('Lights','fcf4cd',.26,.26,.65)
tint=mat('Cab visor','213d49',.12,.4)
skin=mat('Driver','9e6848',.7,.0)
vest=mat('Safety vest','c5d839',.68,.0)
# Geometry builders bake dimensions and offsets directly. Repeated primitives in one batch,
# keeping one transform per moving part and no dependencies on external materials/fonts.
class Part:
    def __init__(self,name,parent,origin=(0,0,0)):
        self.n=name; self.parent=parent; self.origin=V(origin)
        self.b={}; self.texts=[]
    def add(self,pts,faces,m,bev=0,smooth=False):
        vert,fc,idx,smo=self.b.setdefault(bev,([],[],[],[]))
        base=len(vert); vert.extend(tuple(V(p)-self.origin) for p in pts)
        fc.extend(tuple(base+i for i in f) for f in faces)
        idx.extend([m]*len(faces)); smo.extend([smooth]*len(faces))
    def end(self):
        bm=bmesh.new()
        used=[m for m in mats if any(m in p[2] for p in self.b.values()) or any(m==a[0] for a in self.texts)]
        for bev,(vs,fs,ms,ss) in self.b.items():
            old=len(bm.verts)
            verts=[bm.verts.new(p) for p in vs]
            for f,m,s in zip(fs,ms,ss):
                face=bm.faces.new([verts[i] for i in f])
                face.material_index=used.index(m);face.smooth=s
            if bev>0:
                bm.normal_update()
                edges=list({e for v in verts for e in v.link_edges})
                bmesh.ops.bevel(bm,geom=edges,offset=bev,segments=2 if bev>.014 else 1,affect='EDGES',clamp_overlap=False,profile=.5)
        for m,pos,angle,size,st in self.texts:
            curve=bpy.data.curves.new('Letters','FONT')
            curve.body=st;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER';curve.resolution_u=2
            o=link(bpy.data.objects.new('type',curve))
            bpy.context.view_layer.update()
            mesh=o.to_mesh()
            rot=M.Rotation(angle,3,'Z')@M.Rotation(pi/2,3,'X')
            pts=[bm.verts.new(rot@v.co+V(pos)-self.origin) for v in mesh.vertices]
            for p in mesh.polygons:
                f=bm.faces.new([pts[j] for j in p.vertices]);f.material_index=used.index(m)
            o.to_mesh_clear();bpy.data.objects.remove(o,do_unlink=True);bpy.data.curves.remove(curve)
        bm.normal_update()
        mesh=bpy.data.meshes.new(self.n); bm.to_mesh(mesh); bm.free()
        for m in used: mesh.materials.append(m)
        mesh.validate(); mesh.update()
        o=link(bpy.data.objects.new(self.n,mesh)); o.parent=self.parent; o.location=self.origin
        print(self.n,sum(len(f.vertices)-2 for f in mesh.polygons),'triangles',len(used),'materials')
        return o
def box(m,p,d,b=0,rot=None):
    x,y,z=(v/2 for v in d)
    pts=[(u,v,w) for w in (-z,z) for u,v in [(-x,-y),(x,-y),(x,y),(-x,y)]]
    if rot is None: rot=M.Identity(3)
    part.add([V(p)+rot@V(pt) for pt in pts],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,b)
def prism(m,x,width,yz,b=0):
    # positive signed area in Y,Z
    N=len(yz)
    if sum(yz[i-1][0]*q[1]-yz[i-1][1]*q[0] for i,q in enumerate(yz))<0: yz=yz[::-1]
    pts=[(u,y,z) for u in [x-width/2,x+width/2] for y,z in yz]
    part.add(pts,[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],m,b)
def beam(m,a,b,w,h=None,bev=0):
    a,b=V(a),V(b)
    box(m,(a+b)/2,(w,h or w,(b-a).length),bev,(b-a).to_track_quat('Z','Y').to_matrix())
def tube(m,a,b,r,n=10,r2=None,smooth=True):
    a,b=V(a),V(b); rot=(b-a).to_track_quat('Z','Y').to_matrix()
    vec=[rot@V((cos(i*tau/n),sin(i*tau/n),0)) for i in range(n)]
    part.add([a+k*r for k in vec]+[b+k*(r2 or r) for k in vec],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,0,smooth)
    part.add([a+k*r for k in vec]+[b+k*(r2 or r) for k in vec],[tuple(reversed(range(n))),tuple(range(n,2*n))],m)
def rod(m,pts,r,n=8):
    for a,b in zip(pts,pts[1:]):tube(m,a,b,r,n)
def orb(m,p,d,n=10,h=6,rot=None):
    if rot is None: rot=M.Identity(3)
    pts=[V(p)+rot@V((d[0]*cos(i*tau/n)*sin(j*pi/h),d[1]*sin(i*tau/n)*sin(j*pi/h),d[2]*cos(j*pi/h))) for j in range(1,h) for i in range(n)]
    pts.extend([V(p)+rot@V((0,0,d[2]*s)) for s in [1,-1]])
    f=[(i+j*n,i+(j+1)*n,(i+1)%n+(j+1)*n,(i+1)%n+j*n) for i in range(n) for j in range(h-2)]
    f += [(i,(i+1)%n,len(pts)-2) for i in range(n)]+[(i+(h-2)*n,len(pts)-1,(i+1)%n+(h-2)*n) for i in range(n)]
    part.add(pts,f,m,0,True)
def sign(m,p,angle,size,s):part.texts.append((m,p,angle,size,s))
rx=lambda a:M.Rotation(a,3,'X')
ry=lambda a:M.Rotation(a,3,'Y')
rz=lambda a:M.Rotation(a,3,'Z')
ys=[4.267,2.89,-1.52,-2.89,-4.267]
# Ten independent driven wheels. The tyre shoulders, bead, face lip and wheel rings
# are lathed to give a curved silhouette and dark recesses behind exposed hub bolts.
for side,L in [(-1,'L'),(1,'R')]:
    part=Part('WHEEL_'+L+'1',ch)
    def ring(m,profile,n=32):
        pts=[(side*x,cos(i*tau/n)*r,sin(i*tau/n)*r) for x,r in profile for i in range(n)]
        fs=[(i+j*n,(i+1)%n+j*n,(i+1)%n+(j+1)*n,i+(j+1)*n) for j in range(len(profile)-1) for i in range(n)]
        part.add(pts,fs if side>0 else [f[::-1] for f in fs],m,0,True)
    ring(black,[(-.18,.245),(-.208,.326),(-.198,.441),(-.155,.507),(.155,.507),(.198,.441),(.208,.326),(.183,.26)])
    ring(rub,[(.148,.51),(.199,.454),(.214,.384),(.216,.319),(.198,.295)])
    ring(tread,[(.206,.433),(.212,.416),(.209,.411)])
    ring(black,[(.216,.343),(.219,.332),(.216,.331)])
    for i in range(30):
        a=i*tau/30
        for flank in [-1,1]:
            box(tread,(.084*flank,.512*cos(a),.512*sin(a)),(.157,.021,.082),0,rx(a)@ry(.18*flank))
    tube(dark,(-.18,0,0),(.18,0,0),.29,24)
    ring(steel,[(.161,.29),(.218,.29),(.223,.28),(.16,.257)])
    ring(green,[(.16,.257),(.153,.235),(.145,.2),(.165,.17)])
    tube(shade,(side*.165,0,0),(side*.205,0,0),.16,20)
    tube(green,(side*.205,0,0),(side*.239,0,0),.104,16,.09)
    tube(light,(side*.24,0,0),(side*.25,0,0),.075,12)
    for i in range(8):
        a=tau*i/8
        for m,r,d,start,end in [(black,.033,.218,.18,.184),(alu,.017,.132,.204,.223)]:
            y,z=cos(a)*d,sin(a)*d
            tube(m,(side*start,y,z),(side*end,y,z),r,6,smooth=False)
    box(cream,(side*.253,0,.035),(.005,.023,.054))
    wo=part.end()
    for j,y in enumerate(ys):
        ob=wo if j==0 else link(wo.copy())
        ob.name='WHEEL_'+L+str(j+1)
        ob.location=(side*1.675,y,.525)
# Lower cradle, axle housings and air suspension
part=Part('Powertrain',ch)
for s in [-1,1]:
    box(dark,(s*.77,0,.718),(.2,11.25,.38),.018)
    box(shade,(s*.77,0,.934),(.32,11.36,.095),.008)
    box(green,(s*.77,0,.513),(.27,11.18,.058),.008)
    for y in ys:
        tube(shade,(s*1.246,y,.53),(s*1.246,y,.921),.16,12)
        beam(green,(s*.91,y-.43,.909),(s*1.463,y,.46),.108,.12)
        tube(steel,(s*1.124,y+.28,.835),(s*1.413,y,.463),.06,8)
    for y in [-4.97,-2.195,-.838,2.196,4.98]:
        box(dark,(s*1.649,y,.747),(.505,.071,.609),.009)
        box(green,(s*1.649,y,.983),(.531,.101,.119),.008)
    for center,length in [(3.56,2.77),(-2.885,4.15)]:
        box(green,(s*1.603,center,1.094),(.614,length,.053),.008)
        box(light,(s*1.912,center,1.081),(.027,length,.072),.006)
    for y in [5.244,-5.244]:
        box(green,(s*1.156,y,.731),(.657,.422,.602),.018)
        box(shade,(s*1.49,y,.745),(.035,.361,.478),.008)
        box(light,(s*1.51,y,.745),(.013,.3,.418),.005)
        box(steel,(s*1.525,y,.872),(.028,.123,.035))
for y in ys:
    tube(dark,(-1.65,y,.525),(1.65,y,.525),.139,10)
    orb(shade,(0,y,.525),(.383,.242,.25))
    box(shade,(0,y+.24,.866),(2.79,.15,.206),.009)
tube(steel,(0,-4.33,.498),(0,4.35,.498),.084,10)
for y in [-5.65,5.65]:
    box(green,(0,y,.754),(2.969,.35,.635),.028)
    box(dark,(0,y,.465),(3.03,.353,.09),.009)
    k=1 if y>0 else -1
    for s in [-1,1]:
        box(black,(s*1.17,k*5.837,.76),(.521,.052,.263),.009)
        for j in range(3):
            x=s*(1.003+.168*j)
            tube([red if k<0 else lamp,lamp,amber][j],(x,k*5.84,.76),(x,k*5.884,.76),.069,12)
        box(alu,(s*.55,k*5.834,.826),(.322,.024,.092))
        box(red,(s*.617,k*5.85,.826),(.155,.013,.091))
        tube(steel,(s*.098,k*5.928,.627),(s*.098,k*5.928,.804),.027,8)
    box(dark,(0,k*5.902,.634),(.32,.218,.105),.011)
    box(shade,(0,k*5.902,.775),(.32,.218,.063),.011)
    sign(cream,(0,k*5.83,.953),pi if k>0 else 0,.125,'99E4  117')
part.end()
# Centre engine compartment: ventilated panels, latches, lines and battery cases.
part=Part('Service lockers',ch)
box(dark,(0,.68,.715),(2.88,2.895,.746),.05)
for s in [-1,1]:
    x=s*1.441
    box(green,(x,.672,.734),(.391,2.83,.76),.036)
    box(shade,(x*1.132,.672,.405),(.076,2.81,.121),.012)
    for i,(y,w) in enumerate([(-.365,.592),(.531,1.116),(1.59,.822)]):
        box(shade,(s*1.645,y,.75),(.053,w,.588),.012)
        box(green if i!=2 else light,(s*1.668,y,.75),(.033,w-.046,.542),.009)
        for q in [-1,1]:
            box(steel,(s*1.692,y+.30*w*q,1.016),(.035,.1,.049),.004)
        if i==1 or s>0 and i==2:
            box(dark,(s*1.69,y,.743),(.02,w-.13,.426),.006)
            for k in range(9):box(green,(s*1.708,y,.568+.045*k),(.05,w-.161,.018),0,rx(0)@ry(-s*.37))
        else:
            box(dark,(s*1.694,y,.82),(.019,.117,.068),.002)
            box(alu,(s*1.709,y,.828),(.015,.092,.023))
            sign(cream,(s*1.691,y,.637),s*pi/2,.083,'24 V' if i==0 else 'DIESEL')
    for j in [-1,1]:
        y=.64+j*1.392
        box(dark,(s*1.676,y,.67),(.057,.083,.56),.008)
        box(amber,(s*1.718,y,.864),(.034,.064,.119),.006)
        box(yellow,(s*1.714,y,.442),(.029,.07,.092))
    # coolant pipes and inspection rail
    rod(steel,[(s*1.604,-.74,.443),(s*1.604,-.6,.292),(s*1.604,1.922,.292),(s*1.604,2.04,.443)],.026)
    for t in [-.33,1.58]: box(green,(s*1.516,t,.323),(.259,.068,.099),.005)
    tube(dark,(s*.495,-5.412,.887),(s*.495,5.479,.887),.113,12)
    for y in [-3.33,3.33]:box(steel,(s*.495,y,.917),(.253,.084,.204),.007)
# Pipe routing, coiled hose and service hookups
for i,m in enumerate([black,green,steel]):
    rod(m,[(-.882,-5.803,.686-i*.059),(-.882,-5.918,.686-i*.059),(-.731,-5.923,.491-i*.049),(-.421,-5.924,.511-i*.049),(-.403,-5.808,.515-i*.04)],.017)
for i in range(3):
    tube(steel,(.638+i*.104,-5.83,.592),(.638+i*.104,-5.885,.592),.036,8)
part.end()
# Twin inward-folding elbows, rigid nested hydraulics, sliding guides and hanging feeds.
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(out))
from rig import ARM,Y,PIVOT,TOP,RAM,GATE,BARREL,ROD,NSEG,lift_pose

def rig_end():
    o=part.end()
    o.location,o.rotation_euler.x,o.scale=lift_pose(o.name,1.62)

part=Part('Chassis hardpoints',ch)
for q in [-1,1]:
    box(green,(0,q*Y,PIVOT-.107),(2.85,.381,.231),.014)
    box(shade,(0,q*RAM,PIVOT-.056),(2.914,.304,.225),.011)
    for s in [-1,1]:
        for x in [.774,1.052]:
            prism(light,x*s,.082,[(q*Y-.21,PIVOT-.125),(q*Y-.115,PIVOT+.086),(q*Y+.115,PIVOT+.086),(q*Y+.21,PIVOT-.125)],.006)
        for x in [.586,1.357]:
            tube(steel,(x*s-.142,q*RAM,PIVOT+.041),(x*s+.142,q*RAM,PIVOT+.041),.069,12)
        box(shade,(s*1.176,q*3.972,.835),(.427,3.56,.123),.014)
part.end()

part=Part('Deck hardpoints',deck)
for q in [-1,1]:
    box(green,(0,q*Y,1.351),(2.899,.307,.148),.011)
    for s in [-1,1]:
        for x in [1.034,1.267]:
            prism(light,x*s,.079,[(q*Y-.196,1.421),(q*Y-.109,1.21),(q*Y+.109,1.21),(q*Y+.196,1.421)],.009)
        box(green,(s*1.385,q*3.857,1.36),(.104,2.819,.123),.008)
        box(shade,(s*1.335,q*(Y-1.139),1.319),(.214,.171,.119),.007)
        for i in [-1,0,1]:
            tube(alu,(s*1.335+i*.049,q*(Y-1.139),1.237),(s*1.335+i*.049,q*(Y-1.139),1.292),.021,8)
# Cantilevered cab mount follows the deck instead of passing through the front wheels.
for y in [5.09,5.954]:
    box(shade,(-1.549,y,1.337),(.325,.152,.196),.009)
    box(green,(-1.557,y,1.024),(.115,.183,.67),.012)
    beam(light,(-1.534,y,1.346),(-1.773,y,.807),.078,.103,.005)
    tube(steel,(-1.71,y,1.324),(-1.365,y,1.324),.056,10)
part.end()

part=Part('BridgePlate',deck,(0,7.49,1.59))
for i in [-1,0,1]:
    x=.899*i
    prism(alu,x,.892,[(7.483,1.563),(7.823,1.563),(7.88,1.597),(7.88,1.608),(7.483,1.608)],.002)
    for j in [-1,0,1]:
        box(steel,(x+j*.265,7.678,1.608),(.139,.271,.004))
        for d in [-1,1]:
            tube(steel,(x+j*.265+d*.084,7.53,1.604),(x+j*.265+d*.084,7.53,1.61),.012,6)
    for j in [-1,1]:
        tube(green,(x+j*.321-.058,7.49,1.586),(x+j*.321+.058,7.49,1.586),.029,12)
    if i:
        box(yellow,(x+i*.383,7.677,1.608),(.071,.31,.004))
part.end()

for tag in ('FWD_','AFT_'):
    for upper in [False,True]:
        part=Part(tag+('Top' if upper else 'Bottom'),lift)
        xc=1.152 if upper else .918
        # Boxed cast side arms and flange web lightening recesses
        for s in [-1,1]:
            x=xc*s
            prism(green if upper else shade,x,.154,[(-.112,-.043),(-.056,-.097),(.328,-.117),(ARM-.239,-.119),(ARM+.058,-.099),(ARM+.129,-.043),(ARM+.129,.043),(ARM+.058,.099),(ARM-.239,.119),(.328,.117),(-.056,.097),(-.112,.043)],.007)
            for k in [-1,1]:
                box(light if upper else green,(x,ARM/2,k*.106),(.183,ARM-.2,.034),.005)
            for j in [.221,.488,.72,1.016,1.327,1.647,1.876]:
                if upper and j==.72:continue
                rad=.055 if j not in [.221,1.876] else .035
                tube(shade,(x+s*.076,j,0),(x+s*.083,j,0),rad+.011,12)
                tube(dark,(x+s*.083,j,0),(x+s*.086,j,0),rad,12)
            for j in [0,ARM]:
                tube(green,(x-s*.116,j,0),(x+s*.117,j,0),.136,18)
                tube(steel,(x+s*.117,j,0),(x+s*.146,j,0),.095,16)
                tube(light,(x+s*.146,j,0),(x+s*.165,j,0),.074,14)
                tube(alu,(x+s*.165,j,0),(x+s*.184,j,0),.041,6,smooth=False)
            if upper:
                tube(steel,(s*.476,GATE,0),(s*1.502,GATE,0),.057,12)
                box(green,(s*.731,GATE,0),(.104,.178,.177),.008)
                box(shade,(s*1.239,GATE,0),(.076,.206,.168),.009)
                for z in [-.041,.041]:
                    tube(black,(s*1.26,1.015,z),(s*1.26,ARM-.171,z),.016,8)
            else:
                tube(steel,(s*.768,ARM,0),(s*1.347,ARM,0),.058,12)
                for z in [-.043,.043]:
                    tube(steel,(s*1.034,.227,z),(s*1.034,ARM-.15,z),.017,8)
        # Offset cross braces interleave when the lift closes
        for y in ([.286,1.521] if upper else [.925,1.907]):
            box(shade,(0,y,0),(2*xc,.119,.139),.009)
            for s in [-1,1]:
                box(green,(s*(xc-.145),y,0),(.139,.165,.162),.008)
        tube(steel,(-xc,0,0),(xc,0,0),.079,16)
        rig_end()
    # Fixed lengths, barrel sleeves and polished sliding pistons meet the same two pivots.
    for isrod in [False,True]:
        part=Part(tag+('Piston' if isrod else 'Cylinder'),lift)
        for s in [-1,1]:
            for u in [.586,1.357]:
                x=s*u
                tube(green,(x-.08,0,0),(x+.08,0,0),.112,16)
                tube(alu,(x-.104,0,0),(x+.104,0,0),.055,12)
                if isrod:
                    tube(green,(x,.027,0),(x,.147,0),.074,14)
                    tube(chrome,(x,.122,0),(x,ROD,0),.048,14)
                    tube(steel,(x,.1,0),(x,.154,0),.077,14)
                else:
                    tube(green,(x,.073,0),(x,BARREL,0),.092,16)
                    for pos in [.182,.377,BARREL-.303,BARREL-.057]:
                        tube(light if pos<1 else steel,(x,pos-.031,0),(x,pos+.031,0),.103,16)
                    tube(black,(x,BARREL-.017,0),(x,BARREL+.012,0),.075,16)
                    tube(alu,(x+s*.098,.325,0),(x+s*.098,BARREL-.238,0),.013,8)
                    for pos in [.325,BARREL-.238]:
                        box(steel,(x+s*.095,pos,0),(.055,.05,.042),.003)
        rig_end()
    for n in range(NSEG):
        part=Part(tag+'Hose'+str(n),lift)
        for s in [-1,1]:
            for j in [0,1,2]:
                x=s*(1.286+j*.049)
                tube(black if j!=1 else dark,(x,-.046,0),(x,1.046,0),.019,7)
                if n in [0,NSEG-1]:
                    tube(steel,(x,.121,0),(x,.8,0),.025,8)
            if n in [3,7]:
                box(steel,(s*1.335,.397,0),(.148,.19,.042))
        rig_end()


# Roller bed.  The highest load-bearing generatrix on every roller is 1.620 m.
part=Part('Conveyor',deck)
box(shade,(0,0,1.438),(3.155,14.93,.142),.018)
for i in range(6):
    y=-6.225+i*2.49
    box(green if i%2==0 else light,(0,y,1.523),(3.018,2.476,.056),.005)
    for x in [-.647,.647]:
        box(steel,(x,y,1.552),(.397,2.45,.017))
        for t in [-.131,.131]:
            box(alu,(x+t,y,1.565),(.036,2.441,.018))
for i in [-1,0,1]:
    x=i*1.067
    box(dark,(x,0,1.559),(.616,14.929,.039))
    for t in [-1,1]:
        box(alu,(x+t*.31,0,1.572),(.03,14.91,.04))
    for j in range(48):
        y=(j-23.5)*.31
        tube(steel if j%6 else rub,(x-.29,y,1.579),(x+.29,y,1.579),.041,8)
        if j%6==0:
            for t in [-1,1]:box(yellow,(x+t*.342,y,1.586),(.042,.147,.011))
# exposed service ribs below bed
for i in range(15):
    y=(i-7)*.996
    box(shade,(.145 if 4.2<y<6.85 else 0,y,1.368),(3.326 if 4.2<y<6.85 else 3.616,.092,.096))
for x in [-.917,.917]:
    box(shade,(x,0,1.335),(.142,14.85,.132),.006)
    box(green,(x,0,1.271),(.194,14.85,.035))
for s in [-1,1]:
    x=s*1.529
    box(green,(x,0,1.461),(.139,14.933,.265),.011)
    box(light,(s*1.488,0,1.621),(.061,14.86,.119),.008)
    for j in range(12):
        y=(j-5.5)*1.238
        box(shade,(s*1.604,y,1.455),(.019,1.143,.12))
        box(green,(s*1.621,y,1.459),(.022,1.056,.079))
        box(dark,(s*1.518,y,1.716),(.138,.228,.107),.009)
        tube(alu,(s*1.513,y,1.659),(s*1.513,y,1.78),.074,10)
        box(yellow if j%3==0 else green,(s*1.542,y,1.78),(.111,.177,.032))
    # aircraft-contact end lips
    box(black,(0,s*7.46,1.481),(3.18,.08,.216),.009)
    box(alu,(0,s*7.443,1.596),(2.895,.094,.037),.006)
    for k in [-1,1]:
        box(yellow,(k*1.33,s*7.493,1.488),(.367,.013,.119))
        for i in [-1,0,1]:
            box(black,(k*1.33+i*.103,s*7.501,1.488),(.056,.008,.123),0,ry(s*.449))
part.end()
# Catwalks, removable railing pockets, caged marker lamps and safety stripes.
part=Part('Walkways',deck)
for s in [-1,1]:
    spans=[(-7.413,7.413)] if s==1 else [(-7.413,4.685),(7.041,7.413)]
    for a,b in spans:
        mid=(a+b)*.5
        box(shade,(s*1.719,mid,1.49),(.288,b-a,.094),.008)
        box(steel,(s*1.721,mid,1.546),(.242,b-a,.021))
        box(green,(s*1.843,mid,1.442),(.054,b-a,.232),.007)
        box(light,(s*1.848,mid,1.561),(.069,b-a,.027))
        for i in range(int((b-a)/.89)):
            y=a+.412+i*.89
            box(dark,(s*1.717,y,1.557),(.18,.027,.006))
            prism(shade,s*1.708,.271,[(y-.185,1.459),(y+.185,1.459),(y+.065,1.321),(y-.065,1.321)])
            box(shade,(s*1.881,y,1.421),(.043,.229,.13),.005)
            box(alu,(s*1.912,y,1.433),(.027,.144,.055),.003)
            if i%2==0:
                box(black,(s*1.88,y+.324,1.441),(.053,.163,.101),.005)
                box(amber,(s*1.916,y+.324,1.441),(.024,.119,.063),.004)
        for y in [a+.119,b-.119]:
            box(yellow,(s*1.878,y,1.437),(.038,.186,.195),.006)
            box(black,(s*1.901,y,1.438),(.015,.073,.201),0,rx(-s*.418))
    segments=[(-6.96,-3.521),(-3.394,-.22),(.12,3.559)]+([(3.684,6.974)] if s==1 else [])
    for a,b in segments:
        x=s*1.806
        mid=(a+b)/2
        for y in [a,mid,b]:
            tube(green,(x,y,1.512),(x,y,2.478),.026,8)
            box(light,(x,y,1.603),(.103,.085,.194),.005)
            tube(steel,(x-s*.075,y,1.641),(x+s*.075,y,1.641),.017,6)
        for z in [2.069,2.48]:tube(green,(x,a,z),(x,b,z),.023,8)
        for y,ks in [(a,1),(b,-1)]:
            tube(yellow,(x,y,2.27),(x,y,2.376),.027,8)
            tube(steel,(x,y,2.431),(x,y,2.493),.034,8)
            beam(shade,(x,y,1.686),(x,y+ks*.347,2.059),.037,.044)
        box(green,(x,mid,1.699),(.038,b-a,.198),.005)
        if a in [-6.96,.12]:
            sign(cream,(x+s*.023,mid-.849,1.703),s*pi/2,.129,'U.S. AIR FORCE' if a<0 else 'TUNNER   60K')
            sign(cream,(x+s*.023,mid+.849,1.703),s*pi/2,.083,'MAX  60,000 LB' if a<0 else 'NO STEP')
        else:
            for y in [mid-.731,mid+.731]:
                box(cream,(x+s*.025,y,1.716),(.013,.355,.055))
                box(red,(x+s*.033,y+.102,1.716),(.008,.156,.055))
    # rear end folding ladder
    if s==1:
        for y in [-6.475,-5.971]:
            box(green,(s*1.675,y,.972),(.085,.069,.921),.007)
        for z in [.553,.829,1.105,1.381]:
            box(steel,(s*1.674,-6.223,z),(.143,.566,.055),.005)
            box(yellow,(s*1.748,-6.223,z),(.009,.419,.049))
part.end()
# Driver station. Cab is to the left of the moving bed and tied to the deck.
part=Part('Operator station',deck)
cx=-2.047
for y in [4.729,5.325]:
    box(shade,(-1.684,y,.693),(1.409,.169,.204),.014)
    beam(green,(-1.427,y,.577),(-2.242,y,.883),.131,.174,.008)
prism(green,cx,.809,[(4.466,.747),(4.668,.561),(6.249,.561),(6.492,.718),(6.492,1.174),(6.337,1.294),(5.815,1.294),(5.703,1.023),(4.566,1.023),(4.466,1.12)],.018)
box(dark,(cx,5.375,1.027),(.722,1.626,.057),.008)
box(shade,(cx,6.44,.677),(.879,.177,.142),.015)
box(black,(cx,6.525,.683),(.834,.04,.082),.007)
box(green,(cx,4.59,1.421),(.85,.234,1.582),.025)
box(shade,(cx,4.46,1.39),(.739,.047,1.337),.008)
for i in range(11):
    box(green,(cx,4.428,.863+i*.046),(.64,.056,.025),0,rx(.286))
box(light,(cx,4.447,1.828),(.508,.037,.335),.009)
sign(cream,(cx,4.425,1.834),0,.161,'117')
for s in [-1,1]:
    x=cx+s*.373
    box(shade,(x,5.217,1.156),(.051,1.076,.317),.009)
    box(green,(x+s*.029,5.251,1.164),(.035,1.015,.267),.007)
    box(light,(x,5.128,1.321),(.089,1.182,.066),.011)
    box(green,(x,5.899,1.32),(.075,.413,.515),.009)
    box(green,(x,4.761,1.831),(.068,.083,1.065),.009)
    box(green,(x,5.75,1.962),(.055,.064,.825),.006)
    beam(green,(x,6.323,1.311),(x,6.127,2.354),.073,.082,.008)
    box(shade,(x,5.449,2.324),(.086,1.535,.092),.009)
    box(shade,(x,5.895,2.193),(.041,.345,.204),.007)
    box(light,(x,4.883,1.482),(.062,.26,.388),.006)
# Vented roof with grab rail and warning lamps
box(green,(cx,5.417,2.373),(.893,1.828,.099),.029)
box(shade,(cx,5.369,2.43),(.793,1.485,.049),.017)
for s in [-1,1]:
    box(light,(cx+s*.282,5.432,2.462),(.028,1.321,.023))
    box(dark,(cx+s*.349,6.237,2.38),(.182,.201,.147),.013)
    tube(lamp,(cx+s*.349,6.31,2.397),(cx+s*.349,6.363,2.397),.057,12)
    tube(black,(cx+s*.332,4.731,2.427),(cx+s*.332,4.731,2.487),.091,14)
    tube(amber,(cx+s*.332,4.731,2.486),(cx+s*.332,4.731,2.622),.074,16,.063)
    tube(yellow,(cx+s*.332,4.731,2.559),(cx+s*.332,4.731,2.573),.075,16)
    tube(light,(cx+s*.332,4.731,2.621),(cx+s*.332,4.731,2.633),.064,16)
box(tint,(cx,6.177,2.209),(.663,.029,.166),.003,rx(.177))
# Tool racks, cab access and safety bar
x=cx-.442
box(shade,(x,5.981,.906),(.103,.771,.451),.017)
box(green,(x-.054,5.981,.906),(.024,.701,.395),.006)
sign(cream,(x-.071,5.981,.921),-pi/2,.141,'99E4')
sign(cream,(x-.071,5.981,.798),-pi/2,.062,'U.S. AIR FORCE')
for y in [4.924,5.502]:
    box(shade,(x+.013,y,.601),(.148,.055,.615),.006)
for z in [.355,.598,.853]:
    box(steel,(x-.045,5.211,z),(.171,.681,.063),.007)
    box(yellow,(x-.134,5.211,z),(.009,.642,.035))
    for j in range(5):
        box(dark,(x-.039,5.211+(j-2)*.117,z+.031),(.117,.043,.007))
box(dark,(x+.009,5.51,1.196),(.086,.168,.065),.008)
rod(yellow,[(x+.032,4.761,1.076),(x-.095,4.79,1.225),(x-.095,4.79,1.797),(x+.031,4.756,1.9)],.021)
rod(yellow,[(x+.024,5.704,.886),(x-.098,5.694,.966),(x-.098,5.694,1.487),(x+.034,5.701,1.568)],.021)
rod(steel,[(x+.011,5.82,2.273),(x-.154,5.909,2.271),(x-.195,5.917,2.169),(x-.195,5.917,1.886)],.015)
box(dark,(x-.201,5.911,1.942),(.172,.096,.267),.015,rz(.285))
box(chrome,(x-.182,5.866,1.942),(.141,.015,.227),.005,rz(.285))
for s in [-1,1]:
    box(black,(cx+s*.259,6.497,1.024),(.25,.054,.147),.008)
    tube(lamp,(cx+s*.212,6.51,1.024),(cx+s*.212,6.542,1.024),.053,12)
    tube(amber,(cx+s*.328,6.51,1.024),(cx+s*.328,6.542,1.024),.04,12)
    tube(alu,(cx+s*.261,6.43,.906),(cx+s*.261,6.486,.906),.018,6)
box(dark,(cx,6.48,.988),(.218,.045,.283),.006)
for i in range(5):box(green,(cx,6.509,.876+i*.052),(.195,.026,.018))
# work console, seat, steering wheel
prism(shade,cx,.687,[(5.856,1.106),(6.363,1.106),(6.363,1.338),(6.14,1.484),(5.92,1.484),(5.856,1.438)],.008)
box(black,(cx,5.88,1.423),(.599,.043,.109),.006,rx(-.24))
for i in range(6):
    tube(alu,(cx-.214+i*.084,5.886,1.427),(cx-.214+i*.084,5.845,1.427),.033,10)
    tube(black,(cx-.214+i*.084,5.851,1.427),(cx-.214+i*.084,5.839,1.427),.024,10)
    box(yellow,(cx-.214+i*.084,5.836,1.435),(.004,.004,.021),0,ry(.42*i))
for s in [-1,1]:
    tube(dark,(cx+s*.24,5.899,1.331),(cx+s*.24,5.706,1.596),.013,8)
    orb(red if s<0 else black,(cx+s*.24,5.706,1.596),(.028,.028,.028))
box(black,(cx,5.083,1.187),(.546,.471,.183),.042)
box(dark,(cx,4.844,1.502),(.546,.16,.631),.041,rx(.073))
box(black,(cx,4.807,1.859),(.343,.151,.19),.044)
rp=V((cx,5.589,1.593))
tube(black,(cx,5.812,1.169),rp,.043,12)
def wp(a): return rp+rx(.684)@V((cos(a)*.19,sin(a)*.19,0))
rod(black,[wp(i*tau/18) for i in range(19)],.013,6)
for i in range(3):beam(dark,rp,wp(i*tau/3),.027,.018)
orb(dark,rp,(.052,.042,.041))
station=part.end()
station.location.y=.399
# A seated ramp-service operator with ear defenders, sunglasses and high visibility waistcoat.
part=Part('Ramp operator',deck)
orb(shade,(cx,5.129,1.314),(.213,.201,.108))
orb(green,(cx,5.092,1.575),(.238,.158,.315),12,8,rx(.066))
orb(vest,(cx,5.093,1.578),(.248,.165,.262),12,8,rx(.066))
orb(green,(cx,5.199,1.741),(.087,.044,.098))
tube(skin,(cx,5.095,1.788),(cx,5.126,1.925),.072,10)
orb(skin,(cx,5.147,1.982),(.098,.114,.142),14,8)
orb(skin,(cx,5.189,1.926),(.078,.075,.077))
orb(skin,(cx,5.252,1.967),(.021,.03,.032))
orb(dark,(cx,5.119,2.034),(.105,.115,.1))
orb(shade,(cx,5.142,2.078),(.116,.129,.081),12,6)
orb(green,(cx,5.252,2.063),(.112,.117,.013),12,4,rx(-.037))
beam(black,(cx-.071,5.247,2.005),(cx+.071,5.247,2.005),.013,.008)
for s in [-1,1]:
    orb(tint,(cx+s*.047,5.239,1.998),(.049,.021,.03),10,6,rz(-s*.34))
    orb(black,(cx+s*.101,5.128,1.995),(.034,.062,.079),10,6)
    orb(yellow,(cx+s*.124,5.124,1.992),(.026,.054,.066),10,6)
    rod(dark,[(cx+s*.119,5.118,1.994),(cx+s*.105,5.119,2.106),(cx+s*.07,5.12,2.157),(cx,5.12,2.17)],.013)
    # sleeves, elbow, wrist and hands
    shoulder=V((cx+s*.211,5.107,1.719))
    elbow=V((cx+s*.244,5.283,1.51))
    hand=wp(pi*.115 if s==1 else pi*.885)
    orb(green,shoulder,(.083,.093,.096))
    tube(green,shoulder,elbow,.081,10,.066)
    orb(green,elbow,(.067,.067,.067))
    tube(green,elbow,hand,.065,10,.041)
    tube(shade,elbow.lerp(hand,.743),elbow.lerp(hand,.884),.052,10,.045)
    orb(skin,hand,(.044,.05,.046))
    # coveralls and safety tape
    knee=(cx+s*.129,5.549,1.235)
    tube(green,(cx+s*.104,5.084,1.324),knee,.107,10,.082)
    orb(green,knee,(.093,.097,.084))
    tube(green,knee,(cx+s*.145,5.713,.922),.087,10,.062)
    rod(cream,[(cx+s*.125,5.225,1.519),(cx+s*.121,5.239,1.632),(cx+s*.123,5.218,1.716),(cx+s*.135,5.14,1.792),(cx+s*.126,5.023,1.772)],.022)
    rod(cream,[(cx,5.246,1.501),(cx+s*.153,5.211,1.501),(cx+s*.23,5.093,1.501)],.019)
rod(black,[(cx-.126,5.12,1.965),(cx-.124,5.202,1.935),(cx-.057,5.279,1.94)],.005)
orb(black,(cx-.057,5.279,1.94),(.019,.012,.013))
operator=part.end()
operator.location.y=.399
# Save a clean source asset with no camera, lamps or ground objects.
bpy.context.view_layer.update()
obs=[o for o in scene.objects if o.type=='MESH']
v=[o.matrix_world@V(c) for o in obs for c in o.bound_box]
stats={'triangles':sum(len(f.vertices)-2 for o in obs for f in o.data.polygons),'meshes':len(obs),'bounds':[(min(p[a] for p in v),max(p[a] for p in v)) for a in range(3)]}
print('Tunner stats',stats)
for o in obs: o.data.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tunner_lift.blend'),compress=True)
