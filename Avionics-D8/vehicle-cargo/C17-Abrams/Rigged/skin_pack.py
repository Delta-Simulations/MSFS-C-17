"""Write native C-17 interior BLEND4 v2 geometry and glTF skeletons.

The installed FuelBladderCargo_FWD is the packing reference. The vertex
view is separate from Packer's 36-byte VTX stream. The two formats share
its 16-bit index view, material registry and animation buffer.
"""
from collections import defaultdict

import numpy as np


BLEND4 = np.dtype([
    ("p", "<f4", 3), ("t", "i1", 4), ("n", "i1", 4),
    ("uv", "<f2", 2), ("u1", "<f2", 2),
    ("joints", "<u2", 4), ("weights", "<u2", 4), ("color", "i1", 4),
])
FIELDS = {
    "POSITION": (0, 5126, "VEC3"),
    "TANGENT": (12, 5120, "VEC4"),
    "NORMAL": (16, 5120, "VEC4"),
    "TEXCOORD_0": (20, 5122, "VEC2"),
    "TEXCOORD_1": (24, 5122, "VEC2"),
    "JOINTS_0": (28, 5123, "VEC4"),
    "WEIGHTS_0": (36, 5123, "VEC4"),
    "COLOR_0": (44, 5120, "VEC4"),
}
assert BLEND4.itemsize == 48


def _vertices(p, n, uv, f, joints, weights):
    from package_model import vert

    p, n, uv = (np.asarray(a, float) for a in (p, n, uv))
    joints, weights = np.asarray(joints), np.asarray(weights, float)
    if (p.shape != (len(p), 3) or n.shape != p.shape or uv.shape != (len(p), 2)
            or joints.shape != (len(p), 4) or weights.shape != joints.shape):
        raise ValueError("Expected XYZ positions/normals, UV pairs and four influences per vertex")
    if (not all(np.isfinite(a).all() for a in (p, n, uv, weights))
            or np.max(abs(uv)) > 65504 or np.min(weights) < 0):
        raise ValueError("Invalid skin geometry, UV or weights")
    if f.ndim != 2 or f.shape[1] != 3 or f.min() < 0 or f.max() >= len(p):
        raise ValueError("Skin triangle outside input vertices")

    # Retain the normal/tangent encoding used on the existing tank materials.
    normal = n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
    base = vert(p, normal, uv, f)
    result = np.empty(len(p), dtype=BLEND4)
    for attr in ("p", "n", "t", "uv", "u1"):
        result[attr] = base[attr]
    result["color"] = -1  # Four 0xff bytes, as on the installed BLEND4 mesh.

    # Pack normalized U16 weights. Assign the rounding residual to the
    # strongest influence so even a 4-way blend sums to exactly 65535.
    total = weights.sum(axis=1, keepdims=True)
    if np.any(total <= 0):
        raise ValueError("Skin vertex without any joint influence")
    packed = np.rint(weights / total * 65535).astype(np.int32)
    packed[np.arange(len(p)), weights.argmax(axis=1)] += 65535 - packed.sum(axis=1)
    palette = np.where(packed > 0, joints, 0)
    if palette.dtype.kind not in "ui" or palette.min() < 0 or palette.max() > 65535:
        raise ValueError("Active joint indices must be unsigned 16-bit integers")
    result["weights"] = packed
    result["joints"] = palette
    return result


def _groups(data):
    buckets = defaultdict(list)
    for mat, p, n, uv, faces, j, w in data:
        if not len(faces):
            continue
        f = np.asarray(faces, dtype=np.int64)
        v = _vertices(p, n, uv, f, j, w)
        buckets[mat["stem"]].append((mat, v, f))

    for items in buckets.values():
        vertices = np.concatenate([v for _, v, _ in items])
        starts = np.cumsum([0] + [len(v) for _, v, _ in items[:-1]])
        faces = np.vstack([f + start for (_, _, f), start in zip(items, starts)])
        # At most 63000 distinct indices per primitive. Include all influences
        # in the key so that coincident cloth and rigid parts remain separate.
        for i in range(0, len(faces), 21000):
            used = faces[i:i + 21000].ravel()
            compact, mapping = np.unique(vertices[used], return_inverse=True)
            yield items[0][0], compact, mapping.reshape(-1, 3)


def _view(pack, array, **params):
    pack.raw.extend(b"\0" * (-len(pack.raw) % 4))
    view = dict(buffer=0, byteOffset=len(pack.raw), byteLength=array.nbytes, **params)
    pack.raw.extend(array.tobytes())
    return pack.add("bufferViews", view)


def mesh(pack, name, data):
    """Append a reusable skinned mesh. Indices in joints address the skin palette."""
    draws, batches = [], []
    index_start = len(pack.ib)
    base = count = 0
    for mat, vertices, tri in _groups(data):
        ext = dict(PrimitiveCount=len(tri), VertexCount=len(vertices),
                   VertexType="BLEND4", VertexVersion=2)
        if base:
            ext.update(BaseVertexIndex=base, StartIndex=count)
        draws.append((pack.material(mat), ext))
        batches.append(vertices)
        pack.ib.extend(tri[:, [0, 2, 1]].astype("<u2").tobytes())
        base += len(vertices)
        count += tri.size
        pack.total += len(tri)
    if not draws:
        raise ValueError(f"{name} has no skinned triangles")
    pack.ib.extend(b"\0" * (-len(pack.ib) % 4))
    v = np.concatenate(batches)
    view = _view(pack, v, byteStride=BLEND4.itemsize, target=34962,
                 name=name + "_Vertex4Blend")
    attrs = {}
    for key, (offset, component, kind) in FIELDS.items():
        acc = dict(bufferView=view, byteOffset=offset, componentType=component,
                   count=base, type=kind, name=name + "_vertices#0_" + key)
        if key == "POSITION":
            acc.update(min=v["p"].min(0).tolist(), max=v["p"].max(0).tolist())
        elif key == "WEIGHTS_0":
            acc["normalized"] = True
        attrs[key] = pack.add("accessors", acc)
    indices = pack.add("accessors", dict(
        bufferView=pack.vview + 1, byteOffset=index_start, count=count,
        componentType=5123, type="SCALAR", name=name + "_indices#0"))
    primitives = [dict(attributes=attrs, material=mat, mode=4, indices=indices,
                       extras={"ASOBO_primitive": ext}) for mat, ext in draws]
    return pack.add("meshes", dict(name=name, primitives=primitives))


def skin(pack, node, joint_nodes, inverse_bind):
    """Bind a mesh node to sibling joints. Input transforms use [:3, 3] translation.

    Positions and inverse binds must both be in the crew root's local frame.
    Pack matrices in glTF column-major order. Create skins for LODs without any.
    """
    g = pack.g
    nodes = g["nodes"]
    instance = node if isinstance(node, dict) else nodes[node]
    joints = [int(i) for i in joint_nodes]
    if (not joints or len(set(joints)) != len(joints) or min(joints) < 0
            or max(joints) >= len(nodes) or "skin" in instance):
        raise ValueError("Expected distinct valid joint nodes and an unbound mesh node")
    ibm = np.asarray(inverse_bind, dtype="<f4")
    if (ibm.shape != (len(joints), 4, 4) or not np.isfinite(ibm).all()
            or not np.allclose(ibm[:, 3, :], [0, 0, 0, 1], atol=1e-5)):
        raise ValueError("Expected one affine 4x4 inverse bind per joint")
    prim = g["meshes"][instance["mesh"]]["primitives"][0]
    acc = g["accessors"][prim["attributes"]["POSITION"]]
    view = g["bufferViews"][acc["bufferView"]]
    last = np.frombuffer(pack.raw, BLEND4, count=acc["count"],
                         offset=view["byteOffset"])["joints"].max()
    if last >= len(joints):
        raise ValueError(f"Mesh uses joint {last} with only {len(joints)} joints")
    parents = [i for i, n in enumerate(nodes) if joints[0] in n.get("children", ())]
    if len(parents) != 1 or not set(joints).issubset(nodes[parents[0]]["children"]):
        raise ValueError("The skin's joint nodes must be siblings under the crew root")
    name = instance.get("name", "Crew") + "_Skin"
    view_id = _view(pack, ibm.transpose(0, 2, 1), name=name + "_InvBind")
    accessor = pack.add("accessors", dict(bufferView=view_id, componentType=5126,
                                          type="MAT4", count=len(joints)))
    g.setdefault("skins", [])
    instance["skin"] = pack.add("skins", dict(name=name, skeleton=parents[0],
                                               joints=joints, inverseBindMatrices=accessor))
    return instance["skin"]
