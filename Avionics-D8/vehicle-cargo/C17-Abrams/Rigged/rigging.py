"""Animation geometry for the C-17 M1A1 cargo scene, +Y up, -Z toward ramp.

Inputs are scene percentages for the independent signing-off sequence.
The animation runs backwards for unload. All returns are in the parked tank
frame: glTF TRS transforms apply directly to the posed mesh without recentering.
"""
from functools import lru_cache
import numpy as np
from scipy.spatial.transform import Rotation
import chains


@lru_cache(maxsize=2)
def _parts(lod):
    hardware={}
    fixed,runs=chains._generate(lod, split=True,levers=hardware)
    return fixed,runs,{k:chains._batches(v) for k,v in hardware.items()}


def boards(lod=0):
    """Two timber beds and fixed deck plates, pivots and eyes."""
    return _parts(lod)[0]


def runs(lod=0):
    """Keyed by (sign,front,outer). Vertices already in the secured pose."""
    return _parts(lod)[1]


def hit(sign, front, outer):
    """Progress at which the hook is seated on its shackle."""
    return (32 if outer else 62) + (6 if sign > 0 else 0)


def poses(sign, front, outer, u):
    """Return translations, xyzw quaternions, scales and hand target points.

    Rotate the whole run around its fixed deck pivot. Uniform shortening
    represents the take-up of slack at pickup. Arc vertically and only draw
    the hook into its shackle as the lift finishes.
    """
    u = np.asarray(u, float).reshape(-1)
    toe, upper = chains.endpoints(sign, front, outer)
    t = np.clip((u - (hit(sign, front, outer) - 12)) / 12, 0., 1.)
    ease = t*t*(3-2*t)
    dz = -1. if front else 1.
    start = upper.copy()
    start[0] += sign*(.102 if outer else -.245)
    start[2] += dz*(.16 if outer else .19)
    # The first of each crossing pair rests just above the second.
    start[1] = chains.FLOOR + (.128 if outer else (.203 if sign<0 else .120))
    target = upper + (1-ease[:,None])*(start-upper)
    # Late approach toward the shackle and a short up-and-over motion.
    target[:,2] += dz*.105*np.sin(ease*np.pi)
    target[:,1] += (.15 if front else .105)*np.sin(ease*np.pi)
    forward = upper-toe
    ray = target-toe
    norm = np.linalg.norm(ray, axis=1, keepdims=True)
    size = np.linalg.norm(forward)
    a = forward/size
    b = ray/norm
    # Shortest rotation from the original chain axis to the lifted one.
    quat = np.column_stack([np.cross(a,b), 1+b@a])
    quat /= np.linalg.norm(quat,axis=1,keepdims=True)
    scale = np.broadcast_to(norm/size, (len(u),3)).copy()
    tr = toe - Rotation.from_quat(quat).apply(toe*scale)
    # Exact identity at and after the final key, even for FP32 exports.
    done = t == 1.
    tr[done] = 0.
    quat[done] = (0.,0.,0.,1.)
    scale[done] = 1.
    target[done] = upper
    return tr, quat, scale, target



def handles(lod=0):
    return _parts(lod)[2]


def handle(sign, front, stroke):
    # The low binder pivots about the transverse spindle at the anchor.
    # Output is in chain space, which follows the chain until it is taut.
    toe, upper=chains.endpoints(sign, front,False)
    axis=chains.unit(upper-toe)
    side=chains.unit(np.cross(chains.UP,axis))
    normal=np.cross(axis,side)
    pivot=toe+.132*axis+.041*side
    tip=.236*chains.unit(axis+.29*normal)
    turn=Rotation.from_rotvec(-.57*np.asarray(stroke).reshape(-1,1)*side)
    return pivot-turn.apply(pivot),turn.as_quat(),pivot+turn.apply(tip)
