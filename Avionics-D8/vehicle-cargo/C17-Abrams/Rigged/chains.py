"""Local-space art for the parked M1A1 only. Metric +Y up, -Z toward ramp.

The four upper contact points use the actual OBJ tow loops after conversion.
Deck recesses are on the .77 / 1.735 m rails of C_17_Floor (4173), with the
tank root parked at +1.20 m. Alternate rows separate the two center runs.
All geometry is cosmetic and has no effect on aircraft behavior.
"""
from collections import defaultdict
import numpy as np

UP = np.array([0., 1., 0.])
FLOOR = -.015
# sRGB, metalness, roughness
STEEL = ((132, 129, 116), .70, .39)
EDGE = ((175, 168, 140), .68, .35)
IRON = ((70, 72, 70), .58, .48)
PAINT = ((134, 81, 44), .32, .55)
PINE = ((172, 135, 91), .0, .82)
GRAIN = ((151, 115, 78), .0, .85)


def unit(v):
    return v / np.linalg.norm(v)


def endpoints(sign, front, outer):
    """(Binder pivot, shackle contact) in parked tank coordinates."""
    if front:
        top = np.array([.001+sign*1.048,1.105,-3.604])
        outside_z = -4.791 # bay Z -3.591
        cross_z = -5.307 if sign>0 else -5.823
    else:
        top = np.array([.002+sign*.982,.692,4.045])
        outside_z = 5.005 # bay Z 6.205
        cross_z = 5.52 if sign>0 else 6.038
    top[0] += sign*(.017 if outer else -.017)
    toe = np.array([sign*(1.735 if outer else -.770), .042,
                    outside_z if outer else cross_z])
    return toe, top


def build(lod=0):
    """Combined geometry in the original final pose."""
    return _generate(lod)


def _generate(lod, split=False, levers=None):
    fixed = parts = defaultdict(list)
    moving = {}

    def add(key, v, tri):
        parts[key].append((np.array(v), np.array(tri, dtype=np.int32)))

    def beam(key, p, axis, across, length, width, depth):
        a, b = length * .5 * axis, width * .5 * across
        c = np.cross(axis, across) * depth * .5
        corners = [p + x * a + y * b + z * c for z in (-1, 1)
                   for x, y in [(-1,-1), (1,-1), (1,1), (-1,1)]]
        f = [(0,2,1),(0,3,2),(4,5,6),(4,6,7)]
        for i in range(4):
            j = (i + 1) % 4
            f.extend([(i,j,j+4),(i,j+4,i+4)])
        add(key, corners, f)

    def rod(key, a, b, radius, n=6):
        axis = unit(b - a)
        r = unit(np.cross(axis, UP if abs(axis[1]) < .95 else [1,0,0]))
        s = np.cross(axis,r)
        circle = np.arange(n) * (2*np.pi/n)
        ring = radius*(np.cos(circle)[:,None]*r + np.sin(circle)[:,None]*s)
        f = []
        for i in range(n):
            j = (i + 1) % n
            f.extend([(i,j,j+n),(i,j+n,i+n)])
        for i in range(1,n-1):
            f.extend([(0,i+1,i),(n,i+n,i+n+1)])
        add(key, np.concatenate([ring+a,ring+b]), f)

    def link(key, c, u, v, half, width, gauge):
        # Sweep a diamond section round two half circles. Keep the doubled
        # portion straight so neighboring eyes hook together at right angles.
        w = np.cross(u,v)
        vs, fs = [], []
        for i, theta in enumerate((-.5, -.16666667, .16666667, .5,
                                   .5, .83333333, 1.16666667, 1.5)):
            normal = np.cos(theta*np.pi)*u + np.sin(theta*np.pi)*v
            r = c + (half-width)*(1 if i<4 else -1)*u + width*normal
            vs.extend([r+gauge*normal,r+gauge*w,r-gauge*normal,r-gauge*w])
            for j in range(4):
                a = 4*i+j
                b = 4*i+(j+1)%4
                fs.extend([(a,(a+4)%32,(b+4)%32),(a,(b+4)%32,b)])
        add(key, vs, fs)

    def run(key):
        nonlocal parts
        toe, upper = endpoints(*key)
        x, _, z = toe
        outer = key[-1]
        fixed_here = parts
        if split:
            moving[key] = defaultdict(list)
        dynamic = moving[key] if split else fixed_here
        direction = unit(upper-toe)
        side = unit(np.cross(UP,direction))
        normal = np.cross(direction,side)
        if levers is not None and not outer:
            parts = levers[key] = defaultdict(list)
            h = toe+.132*direction+side*.041
            a = unit(direction+.29*normal)
            beam(IRON,h+.133*a,a,side,.288,.012,.026)
            beam(PAINT,h+.236*a,a,side,.10,.019,.034)
            parts = fixed_here
        if lod:
            parts = dynamic
            rod(STEEL,toe,upper,.016,5)
            rod(IRON,toe+.04*direction,toe+.39*direction,.031,5)
            parts = fixed_here
            beam(IRON,toe-.045*UP,np.array([0.,0.,1.]),UP,.164,.02,.120)
            return
        # Recess cover, raised pivot, bail on the face of the binder.
        p = np.array([x,FLOOR,z])
        beam(IRON,p+.005*UP,np.array([0.,0.,1.]),UP,.165,.010,.126)
        link(EDGE,p+.045*UP,side,UP,.051,.034,.010)
        rod(IRON,p+.018*UP-.058*side,p+.018*UP+.058*side,.017)
        for sign in (-1,1):
            rod(EDGE,p+.018*UP+sign*.047*side,p+.018*UP+sign*.061*side,.018)
        parts = dynamic
        # Mechanical binder. Metallic spindle, stop collars, folding lever,
        # pin and flat keeper. Differing lever sides keep the runs distinct.
        def at(d): return toe+d*direction
        rod(EDGE,at(.014),at(.423),.014)
        rod(IRON,at(.104),at(.338),.029,8)
        for d in (.085,.183,.317,.404):
            rod(STEEL,at(d-.010),at(d+.010),.036,8)
        rod(EDGE,at(.132)-.047*side,at(.132)+.047*side,.026)
        h = at(.132)+side*.041
        a = unit(direction+.29*normal)
        if levers is None or outer:
            beam(IRON,h+.133*a,a,side,.288,.012,.026)
            beam(PAINT,h+.236*a,a,side,.10,.019,.034)
        link(STEEL,at(.437),direction,normal,.041,.023,.0095)
        # Upper fitting loops through the low edge of the OBJ shackle.
        top = upper-direction*.036
        link(EDGE,top,direction,normal,.057,.023,.0105)
        first, last = at(.463), top-.042*direction
        distance = np.linalg.norm(last-first)
        count = max(1,int(round(distance/.068)))
        pitch = distance/count
        for i in range(count):
            center = first + direction*((i+.5)*pitch)
            angle = np.pi*.5*(i%2) + (.39 if outer else -.53)
            across = side*np.cos(angle) + normal*np.sin(angle)
            link(STEEL if i%2 else EDGE,center,direction,across,
                 .5*pitch+.009,.020,.0074)
        parts = fixed_here

    for sign in (-1,1):
        # Deck shoring, narrow staggered seams. Keep the painted contact
        # surface at zero so it meets the underside of the parked tracks.
        px = np.array([1.,0.,0.])
        p = np.array([sign*1.42, FLOOR/2, .307])
        if lod:
            beam(PINE,p,px,UP,.767,-FLOOR,6.054)
        else:
            for i in (-1,0,1):
                cuts = [-3.027,-1.01+i*.138,1.01+i*.138,3.027]
                for k,(a,b) in enumerate(zip(cuts,cuts[1:])):
                    mid = p+np.array([i*.256,0.,(a+b)/2])
                    beam(PINE if (k+i)%2 else GRAIN,mid,px,UP,.254,-FLOOR,b-a-.003)
        for front in (True,False):
            for outer in (True,False):
                run((sign, front, outer))
    if split:
        return _batches(fixed), {key:_batches(val) for key,val in moving.items()}
    return _batches(fixed)


def _batches(parts):
    result = []
    for (rgb,metal,rough), chunks in parts.items():
        spans = np.cumsum([0]+[len(v) for v,t in chunks])
        v = np.vstack([v for v,t in chunks])
        t = np.vstack([tri+n for (v,tri),n in zip(chunks,spans)]).astype(np.int32)
        result.append((v,t,rgb,metal,rough))
    return result
