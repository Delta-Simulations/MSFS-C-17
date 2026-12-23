"""Visual chain endpoints for the static MH-60M pairs in the C-17 model.

Local +Z is the helicopter's nose. Lug origins lie on the Delta mesh so the
modeled brackets can seat against it. The second point of each pair is on the
deck at the corresponding recessed fitting. These are game art coordinates.
"""
import numpy as np
from scipy.spatial.transform import Rotation
from clearance import poses, DECK

# X magnitudes, Y and Z picked on the lower nose, landing gear support,
# sill, belly, boom eye and tail gear. Order front to back on each side.
# The boom already has paired rings in Struts_M.001. Locate the metal
# at the loaded edge of each opening in its own tilted plane.
BOOM_RUNS = (4, 10)
BOOM_EYE = np.array([.482275, .831540, -3.641701])
BOOM_RADIUS = .03078
BOOM_WIRE = .008075
SWIVEL_HEIGHT = .036

def eye_frame(side):
    mirror = np.array([side, 1., 1.])
    normal = np.array([.904701, .058018, -.422078]) * mirror
    return BOOM_EYE * mirror, normal / np.linalg.norm(normal)

def eye_seat(side, socket):
    center, normal = eye_frame(side)
    pull = socket + [0., SWIVEL_HEIGHT, 0.] - center
    radial = pull - normal * np.dot(pull, normal)
    return center + BOOM_RADIUS * radial / np.linalg.norm(radial)

_LUGS = np.array([
    [.8892, .674, 3.63],
    [1.2717, .460, 1.93],
    [1.0472, .540, .54],
    [1.0465, .530, -1.23],
    BOOM_EYE,
    [.0510, .516, -7.27],
])
# C-17 X and Z of centers measured from the Int_1 deck fittings. The forward
# and aft patterns differ as the two helicopters are oppositely oriented.
_FWD = [
    (-1.7346,12.9107), (-1.7274,11.8793), (-2.4259,8.7849),
    (-2.4257,7.2378), (-2.4257,4.6592), (-2.4257,1.0491),
    (1.7350,12.9107), (2.4212,11.3638), (1.7377,8.2692),
    (1.7322,6.7220), (.7702,4.1434), (-.7702,.5334),
]
_AFT = [
    (1.7326,-6.1803), (1.7377,-5.1385), (2.4212,-2.0452),
    (2.4212,-.4981), (2.4212,1.5648), (2.4212,5.6906),
    (-1.7274,-6.1803), (-2.4257,-4.6230), (-1.7274,-1.5297),
    (-1.7274,.0176), (-.7664,2.0805), (.7702,5.6906),
]
# The 160th pair sits on a different heading and offset. Move some of
# the restraints across one rail to keep them spread clear of the struts.
_SOAR = {1: {1:(-2.4257,11.8793), 7:(1.7426,11.3636), 11:(0.,.5334)},
         2: {1:(2.4212,-5.1385), 7:(-1.7274,-4.6230), 11:(0.,5.6906)}}

def runs(variant, slot):
    """Return 12 (lug, socket) numpy vector pairs in helicopter-local metres."""
    if slot not in (1,2):
        raise ValueError('Expected slot 1 or 2')
    origin,yaw=poses(variant)[slot-1]
    rotation=Rotation.from_euler('y',yaw,degrees=True).as_matrix()
    deck=list(_FWD if slot==1 else _AFT)
    if variant=='soar':
        for j,xz in _SOAR[slot].items():
            deck[j]=xz
    ends=(np.array([(x,DECK,z) for x,z in deck])-origin)@rotation
    start=np.vstack((_LUGS*[-1,1,1],_LUGS))
    for i in BOOM_RUNS:
        start[i] = eye_seat(np.sign(start[i, 0]), ends[i])
    return list(zip(start,ends))
