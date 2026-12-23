"""Rolling track pair in the vehicle frame. One shared mesh per pitch.

The center of each link follows the outer tangents and circular arcs of
the measured idler, drive and end road wheels. +Y up, +Z into the hold.
The original belts have offset end road wheels. Use the longer common
flat to support both lanes without clipping the offset wheels.
"""
from collections import defaultdict
import numpy as np


COUNT = 100
PIN = .062
RADIUS = .424 - PIN
# (height, longitudinal station) clockwise in the YZ plane, front first
CENTERS = np.array([[.424, -1.901], [.885, -2.890], [.919, 3.505], [.424, 2.887]])
DIRECTIONS = np.roll(CENTERS, -1, axis=0) - CENTERS
ANGLE = np.unwrap(np.arctan2(DIRECTIONS[:, 0], -DIRECTIONS[:, 1]))
LENGTH = np.linalg.norm(DIRECTIONS, axis=1)
PERIMETER = LENGTH.sum() + 2*np.pi*RADIUS
PITCH = PERIMETER / COUNT


def poses(dist):
    """Yield local (XYZ, X radians) arrays for one instance per pitch."""
    dist = np.asarray(dist, dtype=float).reshape(-1)
    arc = np.diff(np.r_[0., ANGLE]) * RADIUS
    start = np.cumsum(arc + LENGTH) - arc - LENGTH
    for i in range(COUNT):
        s = (dist + PITCH*i) % PERIMETER
        k = np.searchsorted(start[1:], s, side='right')
        straight = s - start[k] - arc[k]
        angle = ANGLE[k] + np.minimum(straight, 0.) / RADIUS
        cs, sn = np.cos(angle), np.sin(angle)
        yz = CENTERS[k] - RADIUS * np.c_[cs, sn]
        yz += np.maximum(straight, 0.)[:, None] * np.c_[sn, -cs]
        # Support the flat, slightly tapered pad rather than letting a
        # corner of the first shoe on each arc cut through the steel deck.
        yz[:, 0] = np.maximum(yz[:, 0], PIN * cs + (PITCH*.5 - .0195) * abs(sn))
        yield np.c_[np.zeros_like(s), yz], np.unwrap(angle)


def geometry():
    """Return material batches for a single paired track link, in pin space."""
    parts = defaultdict(list)
    steel = ((98, 91, 80), .60, .56)
    edge = ((145, 135, 112), .64, .43)
    pad = ((46, 44, 42), .02, .89)

    def face(key, *vertices):
        parts[key].append(vertices)

    def solid(key, center, dims, taper=0.):
        x, y, z = center
        a, b, c = np.array(dims)*.5
        # Outer pad face at -Y. Its closer corners make the sides slope.
        down, up = [[(x+i*(a-t), y+h-PIN, z+j*(c-t)) for i,j in
                     ((-1,-1), (1,-1), (1,1), (-1,1))]
                    for h,t in ((-b, taper),(b,0.))]
        face(key,*down)
        face(key,*reversed(up))
        for i,j in ((0,1),(1,2),(2,3),(3,0)):
            face(key,down[j],down[i],up[i],up[j])

    def cap(x, direction, z):
        # Hex pin ends, recessed slightly from the outer extent of the skirts.
        circle = np.arange(6) * direction * np.pi/3
        base = np.c_[np.full(6,x), .018*np.cos(circle), z+.018*np.sin(circle)]
        end = base + [direction*.009,0,0]
        face(edge,*end)
        for i in range(6):
            face(steel,base[i-1],base[i],end[i],end[i-1])

    for lane in (-1.420,1.422):
        solid(steel,(lane,.060,0),(.55,.062,PITCH-.006))
        solid(steel,(lane,.137,0),(.028,.104,.052))
        for sign in (-1,1):
            x=lane+sign*.144
            solid(pad,(x,.019,0),(.202,.038,PITCH-.024),.0075)
            solid(pad,(x,.096,0),(.146,.024,PITCH-.021))
            solid(edge,(lane+sign*.292,.061,-PITCH*.23),(.055,.054,PITCH-.015))
            cap(lane+sign*.319, sign, -PITCH*.39)
    out=[]
    for (color,metal,rough),surfaces in parts.items():
        points=[]
        tri=[]
        for surface in surfaces:
            base=len(points)
            points.extend(surface)
            tri.extend((base,base+i,base+i+1) for i in range(1,len(surface)-1))
        out.append((np.asarray(points,float), np.asarray(tri,dtype=np.int32), color, metal, rough))
    return out
