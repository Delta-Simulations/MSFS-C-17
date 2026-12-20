"""Photo-based outboard door angle. Keep the stock keyed extension sequence,
rod endpoints and shut pose. Correct the final open stop about the real hinge.
"""

import numpy as np
from scipy.spatial.transform import Rotation as R

DOORS = ((355, 354), (41, 40))
ANGLE = 28.5


def stop(f):
    # Let the door open fully as the post goes through. Ease to the lower
    # running position once the truck has turned and moved clear.
    t = np.clip((f - 54.0) / 46.0, 0, 1)
    return t * t * (3 - 2 * t)


def endpin(m, j):
    xyz = m.unpack(j)[0]["p"].astype(float)
    tip = xyz[np.linalg.norm(xyz[:, [0, 2]], axis=1) > 45][:, [0, 2]]
    return np.array(
        [
            sum([tip[:, 0].min(), tip[:, 0].max()]) / 2,
            0.0,
            (tip[:, 1].min() + tip[:, 1].max()) / 2,
        ]
    )


def keys(m, angle=ANGLE):
    result = {}
    rest = {(j, k): v for j, k, t, v in m.tracks}
    W = [m.pose(f) for f in range(201)]
    for door, rod in DOORS:
        pin = endpin(m, rod)
        d = rest[door, "rotation"].copy()
        r = rest[rod, "rotation"].copy()
        scale = np.ones((201, 3), "<f4")
        for f in range(55, 201):
            w = W[f]
            s = 1 if door == 355 else -1
            delta = R.from_euler("z", -s * angle * stop(f), degrees=True)
            base = R.from_matrix(w(m.parents[door])[:3, :3] / 0.026083)
            local = base.inv() * delta * base
            d[f] = (local * R.from_quat(d[f])).as_quat()
            hinge = w(door)[:3, 3]
            anchor = w(rod)[:3, 3]
            rel = w(rod)[:3, :3] @ pin
            new = anchor + rel - (hinge + delta.apply(anchor - hinge))
            adjust = np.arctan2(new[1], new[0]) - np.arctan2(rel[1], rel[0])
            difference = R.from_euler("z", adjust) * delta.inv()
            parent = R.from_matrix(delta.as_matrix() @ w(door)[:3, :3] / 0.026083)
            r[f] = (parent.inv() * difference * parent * R.from_quat(r[f])).as_quat()
            scale[f, [0, 2]] = np.linalg.norm(new) / np.linalg.norm(rel)
            if r[f] @ r[f - 1] < 0:
                r[f] *= -1
            if d[f] @ d[f - 1] < 0:
                d[f] *= -1
        result[door, "rotation"] = d
        result[rod, "rotation"] = r
        result[rod, "scale"] = scale
    return result


def write_tracks(m, g, raw):
    """Reuse original animation time inputs. Redirect only 4 quaternion
    accessors to appended data. Two short scale tracks preserve rod endpoints.
    """
    values = keys(m)
    out = bytearray(raw)
    assert len(out) % 4 == 0
    for (i, kind), arr in values.items():
        a = next(a for a in g["animations"] if a["name"] == ("l_gear" if i > 100 else "r_gear"))
        c = next(c for c in a["channels"] if c["target"] == dict(node=i, path="rotation"))
        s = a["samplers"][c["sampler"]]
        assert np.allclose(m.arr(s["input"], "<f4") * 24, np.arange(201))
        if kind == "scale":
            assert "scale" not in m.nodes[i]
            a["channels"].append(
                dict(sampler=len(a["samplers"]), target=dict(node=i, path=kind))
            )
            a["samplers"].append(dict(s, output=len(g["accessors"])))
            g["accessors"].append(dict(componentType=5126, type="VEC3", count=len(arr)))
            acc = g["accessors"][-1]
        else:
            acc = g["accessors"][s["output"]]
            assert acc["type"] == "VEC4" and acc["count"] == len(arr)
            assert np.all((arr[:-1] * arr[1:]).sum(1) > 0)
        acc["bufferView"] = len(g["bufferViews"])
        g["bufferViews"].append(dict(buffer=0, byteOffset=len(out), byteLength=arr.nbytes))
        out.extend(arr.tobytes())
    return bytes(out)
