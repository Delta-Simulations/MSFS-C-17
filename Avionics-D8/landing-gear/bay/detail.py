"""Bind moving gear hardware and shape both stowed and extended door surfaces."""

import contour
import doorparts
import finish
import nose
import numpy as np
import trucks
import wells
from model import MODELS, SOURCE, Model, transform, unit
from pack import finalize, pack, records, sha


def create(model):
    material = model.material("RR17_BAY")
    W = model.pose(200)
    rev = {i: finish.dress(model, i, W) for i in finish.IDS}
    for j in finish.DOORS:
        v, ranges, parent = rev[j]
        rev[j] = (contour.form(model, j, v), ranges, parent)
    rev[91] = contour.pod(model)
    new = {}
    makers = [("NOSE", nose), ("MAIN", trucks), ("WELL", wells), ("DOOR", doorparts)]
    for label, maker in makers:
        for i, faces in maker.build(model).items():
            if not faces:
                continue
            # Preserve the handedness of the source when binding to each pivot.
            parent = i if isinstance(i, int) else None
            a = W(parent) if parent is not None else np.eye(4)
            assert np.linalg.det(a[:3, :3]) > 0
            assert np.allclose(np.linalg.inv(a) @ a, np.eye(4))
            name = "RR17_D2_" + label + "_" + str(i)
            assert name not in new
            try:
                v, t = records(faces)
                inv = np.linalg.inv(a)
                v["p"] = transform(v["p"].astype(float), inv)
                for key, b in [("n", a[:3, :3]), ("t", inv[:3, :3].T)]:
                    v[key][:, :3] = np.rint(unit(v[key][:, :3].astype(float) @ b) * 127)
                v = contour.form(model, parent, v)
                # Share only complete records. UV seams and hard creases remain split.
                v, index = np.unique(v, return_inverse=True)
                new[name] = (v, [(material, index.ravel()[t])], parent)
            except Exception as ex:
                raise RuntimeError(f"Failed to pack {name}") from ex
    print(
        "New parts",
        len(new),
        "vertices",
        sum(len(v) for v, _, _ in new.values()),
        "tris",
        sum(len(r[0][1]) for _, r, _ in new.values()),
    )
    return rev, new


def main():
    snapshot = sha(SOURCE / "layout.json")
    files = []
    for name in MODELS:
        model = Model(SOURCE, name)
        # The fairing carries livery UVs. Work from each variant's own records.
        rev, new = create(model)
        assert len(rev) == 64 and len(new) == 46
        files.extend(pack(model, rev, new, detail=True))
    assert len(files) == 2 * len(MODELS)
    finalize(files, snapshot)


if __name__ == "__main__":
    main()
