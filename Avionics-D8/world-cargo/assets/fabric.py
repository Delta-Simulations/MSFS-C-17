"""Round canopy, reinforced seams, extended lines and grounded fabric."""
from math import cos, sin, pi, tau, exp, sqrt
import numpy as np
from mesh import Mesh, GUARD, PALETTE, normalize, model, payload, visibility, save

LIFT = np.array([0., 3.50, 0.])
# Linear RGB. Retain some diffuse reflectance to show the folds in black nylon.
FABRIC = {
    'Nylon': ([.017, .019, .022], .94, 0),
    'Seams': ([.005, .006, .007], .92, 0),
    'Lines': ([.56, .53, .45], .93, 0),
    'Risers': ([.37, .34, .26], .91, 0),
}


def cloth(m, columns, rows, sample):
    """Continuous radial grid with a real hole at the vent and an open skirt."""
    pts = np.array([[sample(i * tau / columns, j / rows)
                     for i in range(columns)] for j in range(rows + 1)])
    a = np.arange(rows * columns).reshape(rows, columns)
    b = np.roll(a, -1, axis=1)
    tri = np.stack([a, b, b + columns, a, b + columns, a + columns], axis=-1).reshape(-1, 3)
    xyz = pts.reshape(-1, 3)
    p, q, r = xyz[tri].transpose(1, 0, 2)
    normals = np.zeros_like(xyz)
    areas = np.cross(q - p, r - p)
    for col in tri.T:
        np.add.at(normals, col, areas)
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    m.faces['Nylon'] = list(xyz), list(normals), tri.ravel().tolist()
    return pts, normals.reshape(pts.shape)


def ribbon(m, p, q, halfwidth, direction):
    w = halfwidth * normalize(np.asarray(direction))
    m.face('Lines', p - w, p + w, q + w, q - w)


def binding(m, pts, ns, transverse, width, loop=False):
    """Continuous reinforcement strip just clear of the curved panel."""
    xyz, normals, indices = m.faces.setdefault('Seams', ([], [], []))
    base = len(xyz)
    for p, n, d in zip(pts, ns, transverse, strict=True):
        a = p + .003 * n
        b = .5 * width * normalize(d)
        xyz.extend([a-b, a+b])
        normals.extend([n, n])
    for i in range(len(pts) if loop else len(pts)-1):
        a = base + i * 2
        b = base + ((i+1) % len(pts)) * 2
        indices.extend([a, a+1, b+1, a, b+1, b])


def aero(m, lod):
    # The dome rises about 41% of its projected span. Fold the last few
    # centimetres back under the skirt, and pull in the apex around the vent.
    columns, rows = [(384, 24), (256, 10), (20, 3)][lod]
    def shape(a, t):
        fullness = (.5 - .5*cos(64*a)) ** .65 if lod < 2 else .52
        pressure = (fullness if lod != 1 else .24 + .52*fullness) * (1 + .08*sin(3*a+5*t) + .05*sin(7*a-4*t))
        r = .255 + 4.525*sin(1.74*t)
        r += .060*pressure*sin(1.58*t) + .009*t*sin(4*a+.3)
        y = 11.10 + 3.98*cos(t*pi/2) - (.09 if lod == 2 else .255)*exp(-(t/.092)**2)
        y += pressure*(.038*sin(pi*t)+.088*t**6) + .029*sin(3*a+.3)*t**3
        return r*cos(a), y, r*sin(a)

    grid, ns = cloth(m, columns, rows, shape)
    if lod == 0:
        for k in range(0, columns, 6):
            sideways = grid[:, (k+1)%columns] - grid[:, k-1]
            binding(m, grid[:, k], ns[:, k], sideways, .016)
        for j, width in [(0, .046), (-1, .056), (-3, .014)]:
            along = grid[j] - grid[j+1] if j == 0 else grid[j-1] - grid[j]
            binding(m, grid[j], ns[j], along, width, True)


def settled(m, lod):
    # Lay the canopy off one side, leaving the load exposed. The collapsed
    # vent and skirt are close to the surface, with folds between them.
    columns, rows = [(192, 20), (68, 9), (18, 3)][lod]
    def shape(a, t):
        if lod == 2:
            # Sample the actual skirt extrema rather than cutting off its
            # corners. The other spokes stay evenly spaced for the slack lines.
            i = round(a * columns / tau)
            a = {0:3, 4:46, 8:88, 12:130}.get(i, i * 192 / columns) * tau / 192
        bend = a + .085*sin(5*t+2*a) + .055*sin(3*a-6*t)
        edge = 1 + .087*sin(3*a+2) + .077*sin(5*a) + .046*cos(9*a-.6)
        d = .028 + t*edge
        x = .33 + 3.48*d*cos(bend) + .48*t
        z = -4.14 + 2.29*d*sin(bend) + .42*t*cos(bend)
        bulk = .66 + .19*cos(2*a+3*t) + .13*sin(3*a-4*t)
        ripple = .12*sin(11*a+7*t) + .08*sin(17*a-9*t) + .057*cos(30*t+5*a)
        if lod == 0:
            ripple += .044*sin(33*a+6*t) + .025*sin(46*a-17*t)
        y = .036 + .045*t*(1+sin(9*a)) + (bulk+ripple)*sin(pi*t)**.84*(1-.42*t)
        if lod == 2:
            # Three straight radial spans underestimate the curved profile.
            # Restore the lost volume without lifting either loose fabric edge.
            y += .046 * sin(pi*t)
        return x, max(.018, y), z

    grid, ns = cloth(m, columns, rows, shape)
    if lod == 0:
        for k in range(0, columns, 6):
            binding(m, grid[:, k], ns[:, k], grid[:, (k+1)%columns]-grid[:,k-1], .014)
        binding(m, grid[-1], ns[-1], grid[-2]-grid[-1], .047, True)

    if lod < 2:
        for side in (-1,1):
            corner=np.array([side*.46,1.32,-.49])
            knot=np.array([side*.39,.048,-.93])
            m.cord('Risers',corner,[side*.50,.33,-.68],.022)
            m.cord('Risers',[side*.50,.33,-.68],knot,.022)


def extend_bounds(meshes):
    pts = np.vstack([p for mesh in meshes for p, _, _ in mesh.faces.values()])
    center = (pts.min(0) + pts.max(0)) / 2
    delta = np.ptp(pts, axis=0)
    # Retain the airborne far-LOD margin. The rig generator merges this
    # with the swept bounds of the actual fabric at all detail levels.
    scale = sqrt((4*np.dot(delta, delta) - delta[1]**2)/(delta[0]**2 + delta[2]**2))
    for sign in (-1, 1):
        x,y,z = center + sign*delta*[.5*scale, 0, .5*scale]
        meshes[-1].face(GUARD, (x,y,z), (x-sign*.01,y,z), (x,y,z-sign*.01))


def suspension(mesh, lod):
    """Rebuild the cords from the raised skirt, keeping the original lower anchors."""
    columns = (384, 256, 20)[lod]
    nylon = mesh.faces['Nylon'][0]
    if lod == 0:
        for i in range(0, columns//2, 24):
            mesh.cord('Lines', nylon[i], nylon[i + columns//2], .003)
    count = (64, 32, 5)[lod]
    for p in nylon[-columns::columns//count]:
        anchor = np.array([np.copysign(.165, p[0]), 3.07, 0.])
        if lod == 0:
            mesh.cord('Lines', p, anchor, .006)
        else:
            if lod == 2:
                anchor = np.array([0., 1.32, 0.])
            ribbon(mesh, p, anchor, .012 if lod == 1 else .054, [p[0]-p[2], 0., p[0]+p[2]])


def slack(mesh, lod):
    """Show extra slack between the existing knots and the folded skirt."""
    columns, count, steps = [(192, 16, 14), (68, 6, 5), (18, 1, 2)][lod]
    skirt = mesh.faces['Nylon'][0][-columns:]
    for side in (-1, 1):
        knot = np.array([side*.39, .048, -.93])
        if lod == 2:
            ribbon(mesh, np.array([side*.46, 1.32, -.49]), knot, .037, [1,0,0])
        for i in range(count):
            end = skirt[round(columns*(.25 - side*(.04 + .142*i/count)))]
            start = knot
            for j in range(1, steps+1):
                t = j/steps
                p = (1-t)*knot + t*end
                p[0] += .18*sin(t*pi)*sin(12*t + 2*i + side)
                p[2] -= .14*sin(t*pi)*cos(15*t + i)
                if lod == 0:
                    mesh.cord('Lines', start, p, .006)
                else:
                    ribbon(mesh, start, p, .013 if lod == 1 else .04, [1,0,0])
                start = p



def build(package):
    PALETTE.update(FABRIC)
    ground=[]
    air=[]
    for lod in range(3):
        m=payload(lod).quantized()
        settled(m,lod)
        m=m.quantized()
        slack(m,lod)
        ground.append(m)
        m=payload(lod).quantized()
        aero(m,lod)
        m=m.quantized()
        for label in ('Nylon','Seams'):
            if label in m.faces:
                p,n,i=m.faces[label]
                m.faces[label]=p+LIFT,n,i
        suspension(m,lod)
        if lod<2:
            for sign in (-1,1):
                joint=np.array([sign*.24,2.01,0.])
                m.cord('Risers',joint,[sign*.165,3.07,0.],.026)
                for z in (-.49,.49):
                    m.cord('Risers',[sign*.50,1.32,z],joint,.019)
        air.append(m)
    extend_bounds(air)
    return [m.quantized() for m in ground], [m.quantized() for m in air]


def save_ground(package,ground,envelope):
    # MSFS selects the static model independently. Its visibility envelope
    # must match the rig on the final frame, even from a grazing angle.
    # Reuse the two masked triangles, with positions included in VTX2.
    from vtx2 import FORMAT
    folder,name=model('Ground')
    PALETTE.update(FABRIC)
    for lod,m in enumerate(ground):
        for sign,key in ((-1,'BoundingBoxMin'),(1,'BoundingBoxMax')):
            x,y,z=envelope[key]
            m.face(GUARD,(x,y,z),(x-sign*.01,y,z),(x,y,z-sign*.01))
        stem=f'{name}_LOD{lod}'
        g,data=m.gltf(stem)
        visibility(g)
        for mat in g['materials']:
            if mat['name']=='Lines':
                mat['doubleSided']=True
        assert g['accessors'][0]['count']<(18000,3200,150)[lod]
        for key in ('BoundingBoxMin','BoundingBoxMax'):
            assert g['asset']['extensions'][FORMAT][key]==envelope[key]
        save(package/folder,stem,g,data)
