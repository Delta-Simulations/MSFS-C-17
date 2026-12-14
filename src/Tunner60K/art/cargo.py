"""Build the six relief pallets in Blender 4.5 with -b -t 4 -P cargo.py.

Coordinates in metres, Z up, long axis Y. Every mesh has a centered sole
at the origin. The app can instance each by name without resolving parents.
Run with -- proof for an additional temporary studio scene and preview.
"""
from pathlib import Path
import math
import random
import sys

import bpy
import bmesh
from mathutils import Vector as V

HERE = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
SC = bpy.context.scene
SC.unit_settings.system = 'METRIC'


def paint(name, color, rough=.75, metal=0):
    m = bpy.data.materials.new('Relief • ' + name)
    def linear(t):
        c = int(t, 16) / 255
        return c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4
    m.diffuse_color = tuple(linear(color[i:i+2]) for i in (0, 2, 4)) + (1,)
    m.roughness, m.metallic = rough, metal
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    for key, value in [('Base Color', m.diffuse_color), ('Roughness', rough), ('Metallic', metal)]:
        bsdf.inputs[key].default_value = value
    return m


AL = paint('Brushed aluminum', 'B3B9B7', .35, .79)
STEEL = paint('Extrusion', '697272', .48, .64)
UNDER = paint('Pocket', '343733', .55, .5)
NET = paint('Webbing', '4C4E39', .88)
GOLD = paint('Ochre ratchet', 'BC852C', .74)
GREEN = paint('Olive ratchet', '747642', .85)
CREAM = paint('Packing tape', 'E1C792', .28)
INK = paint('Ink', '29312D')
TAG = paint('Inventory', 'F2EEE0')
BLUE = paint('Ocean', '316485')
ORANGE = paint('Saffron', 'DA7034')
SAND = paint('Linen wrap', 'DACAAC', .36)
KHAKI = paint('Duck canvas', 'A99571', .89)
GREEN_BAG = paint('Olive canvas', '85855B', .93)
WHITE_BAG = paint('Ivory sacks', 'EBE5D4', .68)
CARTON = [paint('Wrap ' + str(i), c, .38) for i, c in enumerate(
    ['C09D68', 'CDAE7B', 'D6B789', 'CEAD80', 'C4B198', 'DDD3B9'])]


class Pallet:
    """Small mesh builder. Each primitive is baked into a common draw mesh."""
    def __init__(self, number):
        self.number = number
        self.rng = random.Random(46300 + number)
        self.mesh = bmesh.new()
        self.materials = []
        self.soft_edges = {}

    def shape(self, material, points, faces, bevel=0, smooth=False):
        if material not in self.materials:
            self.materials.append(material)
        mat_index = self.materials.index(material)
        verts = [self.mesh.verts.new(co) for co in points]
        for face in faces:
            f = self.mesh.faces.new([verts[i] for i in face])
            f.material_index = mat_index
            f.smooth = smooth
        if bevel:
            self.soft_edges.setdefault(bevel, []).extend(verts)

    def box(self, mat, center, extent, bevel=0):
        x, y, z = (v / 2 for v in extent)
        self.shape(mat, (V(center)+V((a, b, c)) for c in (-z, z)
                         for a,b in ((-x,-y),(x,-y),(x,y),(-x,y))),
                   [(0,3,2,1), (4,5,6,7), (0,1,5,4), (1,2,6,5),
                    (2,3,7,6), (3,0,4,7)], bevel)

    def strip(self, mat, path, across, width, thick):
        """Follow the contour of the load with a flat woven strap."""
        pts = [V(p) for p in path]
        a = V(across).normalized()
        verts = []
        faces = [(3,2,1,0)]
        for j, pt in enumerate(pts):
            tangent = (pts[min(len(pts)-1,j+1)] - pts[max(0,j-1)]).normalized()
            b = tangent.cross(a).normalized()
            x = b.cross(tangent).normalized() * (width / 2)
            y = b * (thick / 2)
            verts.extend([pt-x-y, pt+x-y, pt+x+y, pt-x+y])
            if j:
                for i in range(4):
                    t = 4*(j-1)
                    u = t+(i+1)%4
                    faces.append((t+i,u,u+4,t+i+4))
        faces.append((-4,-3,-2,-1))
        self.shape(mat, verts, faces)

    def side(self, mat, axis, sign, along, radius, z, width, depth, height, bevel=0):
        p = [sign*radius, along, z]
        d = [depth, width, height]
        if axis == 1:
            p[:2] = p[1::-1]
            d[:2] = d[1::-1]
        self.box(mat, p, d, bevel)

    def decal(self, mat, axis, sign, along, radius, z, width, height):
        """Outward facing ink and adhesive film graphics."""
        anchor = [radius*sign, along, z]
        n = V((sign,0,0))
        if axis:
            anchor[:2] = anchor[1::-1]
            n = V((0,sign,0))
        h = V((0,0,height/2))
        w = V((0,0,1)).cross(n)*(width/2)
        p = V(anchor)
        self.shape(mat, [p-w-h,p+w-h,p+w+h,p-w+h], [(0,1,2,3)])

    def tag(self, axis, sign, center, radius, z, mark, large=False):
        w, h = (.178,.125) if large else (.114,.068)
        self.decal(TAG,axis,sign,center,radius,z,w,h)
        self.decal(mark,axis,sign,center,radius+.0009,z+.325*h,w*.92,h*.18)
        self.decal(INK,axis,sign,center-.15*w,radius+.0009,z+.09*h,w*.58,h*.05)
        for j in range(11):
            self.decal(INK,axis,sign,center+w*(j-5)*.078,radius+.0009,
                       z-.184*h,self.rng.choice([.021,.039,.05])*w,.30*h)

    def sack(self, center, dims, mat):
        """Soft pressure-seamed bags, slightly pinched where the fabric folds."""
        x, y, z = center
        dx, dy, dz = (d/2 for d in dims)
        n = 12
        rings = [(-1,.79),(-.72,.95),(-.04,.99),(.66,.94),(.98,.77)]
        phase = self.rng.random()*math.tau
        def squircle(v):
            return math.copysign(abs(v)**.42, v)
        vs, fs = [], []
        for r, (level, scale) in enumerate(rings):
            for j in range(n):
                angle = j*math.tau/n
                off = .023*math.sin(3*angle+phase+r*.83)
                s = scale + off
                vs.append((x+dx*s*squircle(math.cos(angle)),
                           y+dy*s*squircle(math.sin(angle)),z+dz*(level+off*.7)))
                if r:
                    a = (r-1)*n+j
                    b = (r-1)*n+(j+1)%n
                    fs.append((a,b,b+n,a+n))
        for k in range(n):
            fs.append((k,(k+1)%n,-1))
            fs.append((4*n+(k+1)%n,4*n+k,-2))
        vs.extend([(x,y,z+dz),(x,y,z-dz)])
        # Caps should face away from the bag's core.
        fs[-2*n:] = [tuple(reversed(f)) for f in fs[-2*n:]]
        self.shape(mat,vs,fs,smooth=True)
        self.box(CREAM,(x+dx*.957,y,z),(.012,dy*1.49,.017))

    def build(self):
        i = self.number - 1
        main = (GREEN, GOLD, GREEN, GREEN, GOLD, GREEN)[i]
        mark = (BLUE, ORANGE, BLUE, ORANGE, BLUE, ORANGE)[i]
        cap = (WHITE_BAG, KHAKI, GREEN_BAG, KHAKI, WHITE_BAG, GREEN_BAG)[i]
        # Recessed flanks between two polished lip extrusions.
        for z, depth, w, h, mat in [(.009,.018,1.88,2.29,AL),
                                   (.048,.062,1.862,2.272,STEEL),
                                   (.085,.016,1.88,2.29,AL),
                                   (.094,.004,1.82,2.23,UNDER)]:
            self.box(mat,(0,0,z),(w,h,depth),.0018)
        X, Y = .855, 1.045
        for axis, radius, count in [(0,.931,15),(1,1.136,13)]:
            for side in (-1,1):
                for j in range(count):
                    d = (j-(count-1)/2)*.142
                    self.side(UNDER,axis,side,d,radius+.001,.046,.068,.004,.031)
                    self.side(AL,axis,side,d,radius+.003,.038,.05,.006,.008)
                for s in (-1,1):
                    self.side(AL,axis,side,s*(1.088 if not axis else .882),
                              radius+.004,.048,.063,.008,.055)
        # Cartons grouped in alternating courses. The wrap has a soft gloss.
        nx, ny, layers = [(3,4,3),(4,4,3),(3,3,4),(3,4,4),(4,4,3),(3,4,3)][i]
        tint = [(1,2,3),(4,5,5),(0,1,2),(2,4,5),(1,1,0),(4,5,5)][i]
        top = [1.19,1.22,1.168,1.20,1.136,1.23][i]
        thick = (top-.096)/layers
        for layer in range(layers):
            cols = nx if layer%2 == 0 else 7-nx
            rows = ny if layer%2 == 0 else 7-ny
            dx,dy = 2*X/cols,2*Y/rows
            z = .096+thick*(layer+.5)
            for a in range(cols):
                for b in range(rows):
                    if a not in (0,cols-1) and b not in (0,rows-1):
                        continue
                    x,y = dx*(a-(cols-1)/2),dy*(b-(rows-1)/2)
                    self.box(CARTON[self.rng.choice(tint)],(x,y,z),
                             (dx-.006,dy-.006,thick-.007),.012)
                    for axis, k, n, r, pos in [(0,a,cols,X,y),(1,b,rows,Y,x)]:
                        if k not in (0,n-1):
                            continue
                        s = 1 if k else -1
                        self.decal(CREAM,axis,s,pos,r-.001,z+thick*.327,.051,thick*.252)
                        if self.rng.random()<.64:
                            self.tag(axis,s,pos-.074,r-.001,z+.008,mark)
                        else:
                            self.decal(INK,axis,s,pos+.058,r-.001,z-.049,.059,.008)
                            for u in (.045,.071):
                                self.decal(INK,axis,s,pos+u,r-.001,z-.021,.006,.038)
                                self.decal(INK,axis,s,pos+u,r-.001,z-.003,.017,.008)
        # A liner at the top course and a fabric load to break up straight edges.
        self.box(SAND,(0,0,top+.005),(X*2-.015,Y*2-.015,.022),.008)
        ax, ay = [(3,4),(2,4),(3,3),(2,3),(2,4),(3,4)][i]
        for a in range(ax):
            for b in range(ay):
                dx,dy = X*2/ax,Y*2/ay
                dz = 1.488-top-self.rng.uniform(.0,.023)
                self.sack((dx*(a-(ax-1)/2),dy*(b-(ay-1)/2),top+dz/2),
                          (dx-.023,dy-.023,dz),cap)
        for j in range(5):
            # Keep the long horizontal webs slightly bowed under tension.
            z = [.205,.48,.776,1.064,1.335][j]
            path = []
            for axis,s in [(1,-1),(0,1),(1,1),(0,-1)]:
                r,l = (Y,X) if axis else (X,Y)
                for t in [-1,-.72,-.39,0,.39,.72,1]:
                    p = ((r+.009)*s, t*(l-.009)*(s if not axis else -s),
                         z - (.015+.008*math.sin(j+i))*(1-t*t))
                    path.append((p[1],p[0],p[2]) if axis else p)
            self.strip(NET,path + path[:1],(0,0,1),.035 if j in (0,4) else .026,.006)
        for axis, span, edge, segments in [(0,X,Y,9),(1,Y,X,7)]:
            for j in range(segments):
                d = (j-(segments-1)/2)*(edge*2/segments)
                heavy = j in (1,segments-2)
                width = .053 if heavy else .027
                web = main if heavy else NET
                h = 1.506 if axis else 1.497
                path = []
                for side in (-1,1):
                    shift = .003 * self.rng.uniform(-1,1)
                    section = [(span+.054,.095),(span+.024,.196),(span+.011,.465),
                               (span+.015,.793),(span+.011,1.061),(span+.012,1.302),
                               (span+.010,1.400),(span-.011,h-.030),(span-.055,h)]
                    if side>0:
                        section.reverse()
                    for u,zz in section:
                        v = d+shift*math.sin(zz*7)
                        path.append((side*u,v,zz) if not axis else (v,side*u,zz))
                    if side<0:
                        path.append((0,d,h) if not axis else (d,0,h))
                    # Dark tie-down shoe, bright rounded clasp and center plate.
                    self.side(STEEL,axis,side,d,span+.054,.115,.065,.025,.05)
                    self.side(AL,axis,side,d,span+.069,.129,.044,.009,.021)
                    if heavy:
                        z = .34+.018*self.rng.uniform(-1,1)
                        self.side(UNDER,axis,side,d,span+.028,z,.079,.031,.134,.007)
                        self.side(AL,axis,side,d,span+.045,z,.07,.011,.104)
                        self.side(STEEL,axis,side,d,span+.053,z,.048,.008,.071)
                        self.side(main,axis,side,d,span+.060,z-.016,.039,.007,.044)
                        self.side(AL,axis,side,d,span+.069,z+.017,.042,.013,.013)
                self.strip(web,path,(1,0,0) if axis else (0,1,0),width,.008)
        # Slightly oversized manifest fixed at one web intersection on each face.
        for axis,r in enumerate([X,Y]):
            for s in (-1,1):
                d = (.23 + self.rng.uniform(-.016,.016)) * (-1 if i%2 else 1)
                self.side(UNDER,axis,s,d,r+.027,.794,.201,.012,.151)
                self.tag(axis,s,d,r+.035,.794,mark,large=True)

    def finish(self):
        bm = self.mesh
        for amount, group in self.soft_edges.items():
            bm.normal_update()
            edges = {edge for v in group for edge in v.link_edges}
            bmesh.ops.bevel(bm,geom=list(edges),offset=amount,segments=1,
                            affect='EDGES',clamp_overlap=False,profile=.5)
        bm.normal_update()
        name = 'Cargo_' + str(self.number)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        for mat in self.materials:
            mesh.materials.append(mat)
        assert not mesh.validate(), 'Invalid faces'
        mesh.update()
        mesh.calc_loop_triangles()
        obj = bpy.data.objects.new(name,mesh)
        SC.collection.objects.link(obj)
        bpy.context.view_layer.update()
        print(name, len(mesh.loop_triangles), 'tris', len(mesh.materials),'surfaces',tuple(obj.dimensions))
        assert len(mesh.loop_triangles) < 14000
        assert all(abs(v-w)<.0001 for v,w in zip(obj.dimensions,(1.88,2.29,1.51)))
        assert abs(min(v.co.z for v in mesh.vertices))<.0001
        return obj


objects = []
for i in range(1,7):
    builder = Pallet(i)
    builder.build()
    objects.append(builder.finish())
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'cargo.blend'),compress=True)

if '--' in sys.argv and 'proof' in sys.argv:
    SC.render.engine='CYCLES'
    SC.cycles.samples=8
    SC.cycles.max_bounces=3
    SC.cycles.use_denoising=True
    SC.render.resolution_x=1280
    SC.render.resolution_y=840
    SC.render.resolution_percentage=100
    SC.world=bpy.data.worlds.new('Day')
    SC.world.use_nodes=True
    SC.world.node_tree.nodes['Background'].inputs[0].default_value=(.59,.72,.85,1)
    SC.view_settings.view_transform='AgX'
    SC.view_settings.look='AgX - Medium High Contrast'
    for i,obj in enumerate(objects):
        obj.location=((i%3-1)*2.16,(i//3-.5)*2.53,0)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.001))
    bpy.context.object.data.materials.append(paint('Apron','6A6C6E'))
    for loc,power,radius,col in [((-4,-5,8),1800,5,(1,.88,.7)),((5,5,6),1300,4,(.85,.91,1))]:
        bpy.ops.object.light_add(type='AREA',location=loc)
        light=bpy.context.object
        light.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
        light.data.energy=power
        light.data.color=col
        light.data.size=radius
    bpy.ops.object.camera_add(location=(6.1,-12.4,7.95))
    cam=SC.camera=bpy.context.object
    cam.rotation_euler=(V((0,0,.56))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=61
    SC.render.filepath=str(HERE/'cargo-proof.png')
    bpy.ops.render.render(write_still=True)
