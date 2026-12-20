"""Stowed chute and webbing. Skids sit on the origin plane."""
import numpy as np
from mesh import GUARD, PALETTE, model, payload, visibility, save

DIR, NAME = model('Packed')
CENTER = np.array([0., 1.53, 0.])
CLOTH = [.012, .013, .016]
WEB = [.004, .0045, .005]


def surface(rows, color, *, caps=False, loop=True):
    """Join adjacent cross sections in glTF winding and smooth the fabric."""
    grid = np.asarray(rows)
    width = grid.shape[1]
    pos = grid.reshape(-1, 3) + CENTER
    left = np.arange(len(pos)-width).reshape(-1, width)
    right = np.roll(left, -1, axis=1)
    if not loop:
        left, right = left[:, :-1], right[:, :-1]
    tri = np.stack([left, right, right+width, left, right+width, left+width],
                   axis=-1).reshape(-1, 3)
    if caps:
        i = np.arange(1, width-1)
        end = np.column_stack((np.zeros_like(i), i, i+1))
        tri = np.vstack((tri, end[:, ::-1], end+len(pos)-width))

    # Weight by corner angle so the long walls and short corner segments
    # share their shading evenly, regardless of the diagonal between them.
    normals = np.zeros_like(pos)
    for j in range(3):
        a, b, c = np.roll(tri, -j, axis=1).T
        u, v = pos[b]-pos[a], pos[c]-pos[a]
        face = np.cross(u, v)
        area = np.linalg.norm(face, axis=1)
        angle = np.arctan2(area, (u*v).sum(axis=1))
        np.add.at(normals, a, face*(angle/area)[:, None])
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    return pos, normals, tri, color


def profile():
    """Rounded rectangular YZ outline with a flatter underside on the harness."""
    points = []
    for corner in range(4):
        a = np.linspace(-np.pi/2, 0., 4) + corner*np.pi/2
        y = .083 if corner < 2 else -.110
        rz = .062 if corner < 2 else .036
        z = (.344-rz) * (-1 if corner in (0, 3) else 1)
        ry = .062 if corner < 2 else .040
        points.extend(zip(y+ry*np.cos(a), z+rz*np.sin(a)))
        points.append([(.150, 0.), (0., .350), (-.150, 0.), (0., -.350)][corner])
    return np.asarray(points)


def bag(lod):
    """Return named (positions, normals, triangle indices, linear RGB) streams."""
    if lod == 2:
        # Only for the very distant moving rig, which has a 150-vertex limit.
        rows = [[(x, -.15, -.35), (x, .15, -.35), (x, .15, .35), (x, -.15, .35)]
                for x in (-.385, .385)]
        return {'Bundle': surface(rows, CLOTH, caps=True)}

    if lod == 1:
        # Four chamfered rings, with two straps spanning the top and side walls.
        yz = np.array([[-.11, -.347], [.09, -.347], [.147, -.29], [.147, .29],
                       [.09, .347], [-.11, .347], [-.15, .31], [-.15, -.31]])
        xs = np.array([-.385, -.316, .316, .385])
        rings = [yz*[.62, .84], yz, yz, yz*[.62, .84]]
        strap = yz[:6] + [[0, -.003], [.002, -.003], [.003, 0],
                          [.003, 0], [.002, .003], [0, .003]]
    else:
        assert lod == 0
        yz = profile()
        # Each pair of close samples under a strap cuts a shallow groove.
        # The tighter outer stations soften the end panels of the bag.
        half = [.092, .137, .162, .198, .223, .255, .306, .339, .364, .380, .385]
        xs = np.array([-x for x in reversed(half)] + [0.] + half)
        rings = []
        for x in xs:
            radius = np.sqrt(max(0., 1.-(max(0., abs(x)-.306)/.079)**2))
            pinch = .016 if .162 <= abs(x) <= .198 else 0.
            # Small, asymmetric ripples between the compressed panels.
            ripple = .0025*np.sin(44*x+13*yz[:, 0]+8*yz[:, 1])**2 * (x != 0)
            inset = .065*(1-radius) + pinch + ripple
            rings.append(yz*(1-inset[:, None]/[.15, .35]))
        strap = yz*(1-.012/np.array([.15, .35]))

    def section(x, outline):
        return np.column_stack((np.full(len(outline), x), outline))
    body = surface([section(x, r) for x, r in zip(xs, rings, strict=True)], CLOTH, caps=True)
    belts = [surface([section(x-.018, strap), section(x+.018, strap)], WEB, loop=lod==0)
             for x in (-.18, .18)]
    (p, n, t, _), (q, m, u, _) = belts
    return {'Bundle': body,
            'Binding': (np.vstack([p, q]), np.vstack([n, m]), np.vstack([t, u+len(p)]), WEB)}



def build(package):
    for lod in range(2):
        m=payload(lod)
        streams=bag(lod)
        # Match the two selection spheres across the packed LOD swap.
        # The harness, skid plane and bag define the same extents in both.
        solid=np.vstack([p for p,_,_ in m.faces.values()]+[p for p,_,_,_ in streams.values()])
        dims=np.ptp(solid,axis=0)
        half=np.sqrt((4*np.dot(dims,dims)-dims[1]**2)/8)
        for sign in (-1,1):
            x=sign*half
            m.face(GUARD,(x,.69,x),(x-sign*.01,.69,x),(x,.69,x-sign*.01))
        for name,(p,n,t,rgb) in streams.items():
            m.faces[name]=p,n,t.ravel().tolist()
            PALETTE[name]=(rgb,.96,0)
        stem=f'{NAME}_LOD{lod}'
        g,data=m.gltf(stem)
        visibility(g,NAME)
        assert g['accessors'][0]['count'] < (3200,150)[lod]
        save(package/DIR,stem,g,data)
