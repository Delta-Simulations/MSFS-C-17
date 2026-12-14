"""Rigid airlift containers for the Tunner. Blender metres, Z up, +Y forward.

The six objects start at the origin on their base plate. The exporter handles
animation and visibility. All surface details use geometry and PBR constants.
"""
from math import cos, sin, tau
import bpy


X, Y, H = .943567, 1.146929, 1.966368
SIGNS = (-1, 1)


def paint(name, rgb, roughness=.63, metal=.18):
    name = "ISU | " + name
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    m = bpy.data.materials.new(name)
    def linear(s):
        v = int(s, 16) / 255
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    m.diffuse_color = tuple(linear(rgb[i:i+2]) for i in (0, 2, 4)) + (1,)
    m.roughness, m.metallic, m.use_nodes = roughness, metal, True
    inputs = m.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value = m.diffuse_color
    inputs['Roughness'].default_value = roughness
    inputs['Metallic'].default_value = metal
    return m


class Container:
    def __init__(self, lod, serial):
        self.lod = lod
        self.serial = serial
        self.vertices, self.faces, self.indices, self.materials = [], [], [], []
        self.green = paint('Skin ' + str(serial % 3),
                           ('60664D', '66694F', '5B634D')[serial % 3])
        self.frame = paint('Anodised rails', '454C3B', .52, .33)
        self.rib = paint('Raised section', '72765D', .54, .26)
        self.steel = paint('Castings', '686D67', .46, .62)
        self.alloy = paint('Alloy', 'AAADA2', .35, .68)
        self.black = paint('Recess', '20251F', .79, .05)
        self.ivory = paint('Stencil', 'E7E4CE', .74, .01)
        self.yellow = paint('Reflector', 'E9AE32', .36, .06)
        self.set_view(0, -1)

    def set_view(self, long_side, sign):
        # Local X is right when looking at that face, local -Y faces out.
        self.long_side = long_side
        self.sign = sign
        self.w, self.depth = (Y, X) if long_side else (X, Y)

    def add(self, mat, coords, faces):
        start = len(self.vertices)
        if mat not in self.materials:
            self.materials.append(mat)
        index = self.materials.index(mat)
        s = self.sign
        for x, y, z in coords:
            self.vertices.append((-s*y, s*x, z) if self.long_side else (-s*x, -s*y, z))
        for face in faces:
            self.faces.append(tuple(i + start for i in face))
            self.indices.append(index)

    def box(self, mat, x, y, z, w, d, h):
        points = [(x + a*w/2, y + b*d/2, z + c*h/2)
                  for c in SIGNS for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
        self.add(mat, points, ((0,3,2,1),(4,5,6,7),(0,1,5,4),
                               (1,2,6,5),(2,3,7,6),(3,0,4,7)))

    def decal(self, mat, x, inset, z, w, h):
        y = inset - self.depth
        self.add(mat, [(x + a*w/2, y, z + b*h/2)
                       for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))], [(0,1,2,3)])

    def rod(self, mat, x, inset, z, radius, height, count=8):
        pts = [(x + radius*cos(i*tau/count), inset - self.depth + radius*sin(i*tau/count),
                z + s*height/2) for s in SIGNS for i in range(count)]
        faces = [(i, (i+1)%count, (i+1)%count+count, i+count) for i in range(count)]
        faces.extend((tuple(reversed(range(count))),tuple(range(count, 2*count))))
        self.add(mat, pts, faces)

    def fold(self, x, inset, z, w, rise, h):
        # Sloping cheeks catch grazing light along pressed sheet edges.
        y = inset - self.depth
        pts = [(x + a*w, y + b*rise, z + s*h/2)
               for s in SIGNS for a,b in ((-.5,0),(-.29,-1),(.29,-1),(.5,0))]
        self.add(self.rib, pts, [(0,1,5,4),(1,2,6,5),(2,3,7,6),(4,5,6,7),(3,2,1,0)])

    def stencil(self, x, inset, z):
        # Stencilled container series and individual two-digit inventory mark.
        segments = {'I':'hi','S':'afgcd','U':'bcdef','0':'abcdef','1':'bc',
                    '2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd'}
        coords = {'a':(0,2),'b':(1,1),'c':(1,-1),'d':(0,-2),'e':(-1,-1),
                  'f':(-1,1),'g':(0,0),'h':(0,1),'i':(0,-1)}
        for j, char in enumerate("ISU0" + str(self.serial)):
            for stroke in segments[char]:
                a, b = coords[stroke]
                u = x + (j-2)*.061 + (.020 if j>=3 else 0)
                w, h = (.04,.009) if stroke in 'agd' else (.009,.034)
                self.decal(self.ivory, u+.020*a, inset, z+.020*b, w, h)

    def placard(self, x, inset, z):
        self.decal(self.black, x, inset, z, .235, .171)
        self.decal(self.ivory, x, inset-.002, z, .212, .147)
        if self.lod:
            return
        self.decal(self.yellow, x, inset-.003, z+.052, .198, .025)
        for i in range(16):
            w = (.004,.008,.003,.006,.004)[(i+self.serial)%5]
            self.decal(self.black, x+(i-7.5)*.011, inset-.003, z-.034, w, .042)
        for i, width in enumerate((.166,.132,.063)):
            self.decal(self.black, x-.09+width/2, inset-.003, z+.023-i*.012, width,.006)

    def doors(self):
        r = self.depth
        for s in SIGNS:
            x = s*.25
            if self.lod == 2:
                self.decal(self.alloy,x,.065,.994,.036,1.67)
                continue
            self.box(self.green, s*.526, .058-r, 1.007, 1.033, .028, 1.661)
            for a in (.073,.434,.829):
                self.fold(s*a,.045,1.009,.053,.019,1.626)
            if self.lod == 1:
                self.box(self.steel,x,.028-r,1.017,.033,.033,1.71)
                self.box(self.alloy,s*.351,.012-r,.885,.219,.018,.034)
                continue
            self.rod(self.alloy,x,.024,1.013,.014,1.728)
            for z in (.158,.436,1.075,1.584,1.863):
                self.box(self.steel,x,.028-r,z,.076,.043,.055)
                self.box(self.alloy,x,.006-r,z,.038,.006,.044)
            self.box(self.black,s*.375,.035-r,.883,.193,.025,.109)
            self.box(self.steel,s*.37,.013-r,.882,.267,.013,.027)
            self.box(self.alloy,s*.469,.012-r,.88,.036,.019,.083)
            self.box(self.yellow,s*.464,.005-r,.875,.021,.009,.025)
            for z in (.32,.995,1.693):
                self.box(self.frame,s*1.022,.031-r,z,.172,.028,.079)
                self.rod(self.steel,s*1.043,.018,z,.014,.122)
                for dist in (.954,.988):
                    self.decal(self.alloy,s*dist,.015,z,.012,.012)
        self.decal(self.black,0,.059,1.006,.021,1.676)
        self.placard(.62,.041,1.365)
        if not self.lod:
            self.stencil(-.646,.041,1.647)
            self.decal(self.black,-.626,.041,.455,.235,.125)
            for i in range(5):
                self.decal(self.steel,-.626,.039,.497-i*.021,.21,.009)

    def end(self):
        for i in (-3,-2,-1,1,2,3):
            if self.lod == 2:
                self.decal(self.rib,.234*i,.066,1.004,.063,1.61)
            else:
                self.fold(.234*i,.07,1.003,.084,.037,1.678)
        self.placard(0,.064,1.436)
        if not self.lod:
            self.stencil(-.011,.065,.968)
            for s in SIGNS:
                self.box(self.frame,s*.493,.048-Y,.5,.293,.034,.133)
                self.decal(self.black,s*.493,.026,.505,.25,.097)
                self.box(self.alloy,s*.493,.020-Y,.515,.188,.024,.024)
                for a in SIGNS:
                    self.box(self.steel,s*.493+.093*a,.032-Y,.513,.029,.04,.072)

    def build(self):
        self.box(self.steel,0,0,.039,X*2-.008,Y*2-.008,.078)
        self.box(self.frame,0,0,.118,X*2-.022,Y*2-.022,.080)
        self.box(self.green,0,0,1.003,2*X-.138,2*Y-.138,1.704)
        self.box(self.frame,0,0,H-.077,2*X-.026,2*Y-.026,.094)
        for sx in SIGNS:
            for sy in SIGNS:
                self.box(self.frame,sx*(X-.065),sy*(Y-.065),1.009,.098,.098,1.718)
                if self.lod < 2:
                    for z in (.119,H-.057):
                        self.box(self.steel,sx*(X-.064),sy*(Y-.064),z,.124,.124,.109)
        if self.lod:
            self.box(self.green,0,0,H-.017,2*X-.1,2*Y-.1,.034)
        if not self.lod:
            for i in range(-4,5):
                self.box(self.rib,i*.188,0,H-.013,.088,2*Y-.224,.026)
            self.box(self.green,0,0,H-.022,2*X-.22,2*Y-.196,.012)
        for face in (0,1):
            for s in SIGNS:
                self.set_view(face,s)
                w,r = self.w,self.depth
                if face:
                    self.doors()
                else:
                    self.end()
                for t in SIGNS:
                    self.decal(self.black,t*.389,0,.042,.205,.048)
                    self.decal(self.yellow,t*(w-.21),.011,H-.059,.087,.048)
                    if self.lod < 2:
                        for z in (.12,H-.056):
                            self.decal(self.black,t*(w-.063),0,z,.064,.039)
                    if not self.lod:
                        self.box(self.steel,t*(w-.108),.021-r,1.007,.037,.028,1.67)
                        for i in range(9):
                            self.decal(self.alloy,t*(w-.108),.005,.237+.193*i,.013,.013)
                if not self.lod:
                    self.box(self.alloy,0,.008-r,.012,2*w-.014,.014,.015)
                    self.box(self.steel,0,.016-r,H-.022,2*w-.255,.019,.023)
        name = 'ISU_' + str(self.serial)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for m in self.materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", self.indices)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def build_isus(lod):
    """Return six individually addressable meshes in the active scene."""
    if lod not in (0,1,2):
        raise ValueError("Expected a Tunner LOD of 0, 1 or 2")
    return [Container(lod,i).build() for i in range(1,7)]
