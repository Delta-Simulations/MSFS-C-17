"""Fixed sponson end panel between the lowered deflector and the jump door.

The triangular cove in walkaround photos 3572 and 11785 faces aft. It is
covered by the outer leaf in the closed-door side view (2374). Use the
depth between the two original door leaves, preserving their swept volume.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator


# Inboard rail follows the inner-leaf contour on Delta's model, with a small
# return at the sill. The outer contour is taken separately from each skin.
_inner = PchipInterpolator(
    [-1.663, -1.510, -1.266, -.977, -.786, -.609, -.338, -.152],
    [ 2.982,  3.036,  3.126, 3.233, 3.291, 3.339, 3.380, 3.409])
_lo, _hi = -1.663, -.152


def build(side):
    from deflector import Z0, PAINT, EDGE, LINK, DARK, RECESS, PANEL

    # +X is outboard before Side.mesh reflects the right side. Local relief
    # is positive aft. All details end forward of the doors' swept Z limit.
    def point(x, y, relief=0.):
        x, y, d = np.broadcast_arrays(x, y, relief)
        return np.column_stack((x.ravel(), y.ravel(), Z0-.031-d.ravel()))

    def strip(name, color, a, b, flip=False):
        # Running from sill to top, a is the outboard edge of the strip.
        n = len(a)
        i = np.arange(n-1)
        f = np.vstack([np.stack([i, i+n, i+1], 1),
                       np.stack([i+1, i+n, i+n+1], 1)])
        side.mesh(name, color, np.vstack((a, b)), f[:, ::-1] if flip else f,
                  smooth=True)

    y0, y1 = -.687, -.482
    x0, x1 = 3.395, 3.455
    h = np.unique(np.r_[np.linspace(_lo, _hi, 80), _inner.x,
                        y0, y1, -1.077, -1.385, -1.563, -1.600])
    outer = PchipInterpolator(h, [side.skin(y, Z0-.031) for y in h])
    x, rail = outer(h), _inner(h)
    assert np.all(x-rail > .023)
    # Outer return ends just inside the skin along the aperture. No extra
    # plaque on the side of the aircraft when the original door is closed.
    strip('JambReturn', LINK, point(x, h, -.025), point(x, h))
    strip('JambReveal', LINK, point(rail+.018, h), point(rail+.013, h, .007))
    strip('JambBead', EDGE, point(rail+.013, h, .007), point(rail+.004, h, .007))
    strip('JambChamfer', LINK, point(rail+.004, h, .007), point(rail, h, .002))
    strip('JambRail', PANEL, point(rail, h, .002), point(rail, h, -.030))
    for end in (_lo, _hi):
        xs = [outer(end), _inner(end)]
        strip('JambEnd', PANEL, point(xs, end, -.021), point(xs, end), end==_lo)

    # Through cut in the jamb face with a deep pocket and a rolled lip.
    for sub in [h[h<=y0], h[h>=y1]]:
        strip('JambApron', PAINT, point(outer(sub), sub), point(_inner(sub)+.018, sub))
    slot = h[(h>=y0) & (h<=y1)]
    strip('JambApron', PAINT, point(outer(slot), slot), point(x1, slot))
    strip('JambApron', PAINT, point(x0, slot), point(_inner(slot)+.018, slot))
    strip('GrabRecess', RECESS, point(x1-.006, slot, -.012), point(x0+.006, slot, -.012))
    for edge, direction in [(x1, -1), (x0, 1)]:
        lip = point(edge+.006*direction, slot, .003)
        strip('GrabBevel', EDGE, point(edge, slot), lip, direction>0)
        strip('GrabWall', DARK, lip, point(edge+.006*direction, slot, -.012), direction>0)
    for end in (y0, y1):
        xs = [x1-.006, x0+.006]
        strip('GrabReturn', LINK, point(xs, end, -.012), point(xs, end, .003), end==y1)
        strip('GrabLip', EDGE, point([x1, x0], end), point(xs, end, .003), end==y0)

    # Widen the foot toward the sill. The pressed rib bends twice as it
    # climbs diagonally from the outboard corner to the inboard door rail.
    path = PchipInterpolator([_lo, -1.55, -1.46, -1.28, -1.17, -1.077],
                             [3.812, 3.780, 3.696, 3.431, 3.283, 3.234])
    low = h[h<=-1.077]
    bead = path(low)
    rise = np.clip((-1.077-low)*.26, .0005, .012)
    strip('JambRib', EDGE, point(bead+.017, low), point(bead+.008, low, rise))
    strip('JambRib', PAINT, point(bead+.008, low, rise), point(bead-.008, low, rise))
    strip('JambRib', LINK, point(bead-.008, low, rise), point(bead-.017, low))
    strip('JambRibEnd', LINK, point([bead[0]+.017, bead[0]-.017], _lo),
          point([bead[0]+.008, bead[0]-.008], _lo, rise[0]), True)

    # The identification panel sits behind a raised frame below the rib.
    for left, right, lower, upper, depth, col in [
            (3.355, 3.589, -1.600, -1.480, .002, PANEL),
            (3.360, 3.584, -1.592, -1.482, .003, LINK),
            (3.369, 3.575, -1.570, -1.498, .005, (166,149,90))]:
        ys = np.array([lower, upper])
        strip('JambPlate', col, point(right, ys, depth), point(left, ys, depth))

    # Paired flush heads along the outboard curve, then around the pocket,
    # plate and diagonal bead. Reuse existing paint materials throughout.
    a = np.arange(8)*np.pi/4
    i = np.arange(8)
    faces = np.stack([i, (i+1)%8, np.full(8, 8)], 1)[:, ::-1]
    def head(x, y, level=.0004, radius=.005):
        v = point(np.r_[x+radius*np.cos(a), x], np.r_[y+radius*np.sin(a), y],
                  np.r_[np.full(8, level), level+.003])
        side.mesh('JambFastener', LINK, v, faces, smooth=True)
    for y in [-.432,-.55,-.667,-.823,-1.082,-1.161,-1.310]:
        for d in (.022, .037):
            head(outer(y)-d, y)
    for y in np.linspace(y0, y1, 5):
        for x in (x0-.010, x1+.010):
            head(x, y, radius=.0035)
    for y in np.linspace(-1.60, -1.14, 9):
        head(path(y)+.023, y, radius=.004)
    for y in (-1.583, -1.490):
        for x in (3.372, 3.472, 3.573):
            head(x, y, .0032, .0035)
