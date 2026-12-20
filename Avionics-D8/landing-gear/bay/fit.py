"""Check additional C-17 gear hardware. Invoked by review.py.

Samples every vertex, triangle center and edge midpoint. Compare in each
rolling wheel's own local coordinates against the actual tire profile. A hub
and the cut-ins joining its axle are outside the rubber. For the closed doors
we test the downward-facing original skin and adjoining fuselage panel
by vertical ray projection. Sampling cannot certify clearance between keys
or across seams.
"""

import re
import sys
from pathlib import Path

import cv2
import numpy as np
from model import AIR, MODELS, STAGE, Model, transform

WHEELS = (54, 480, 482, 493, 495, 509, 511, 522, 524)
DOORS = (30, 31, 34, 38, 41, 43, 353, 355)


def rubber(model, i):
    """Decode 39 successive rings per wheel. Reject changed wheel topology."""
    v, t, mt = model.unpack(i)
    p = v["p"][np.unique(t[mt == model.material("RR17_RUBBER")])].astype(float)
    axis = int(i != 54)
    transverse = [a for a in range(3) if a != axis]
    section = np.c_[p[:, axis], np.linalg.norm(p[:, transverse], axis=1)]
    profile = section.reshape(-1, 39, 65, 2)
    assert np.ptp(profile, axis=2).max() < 0.00001, (i, "wheel profile is not symmetric")
    result = profile.mean(2)
    assert len(result) == (2 if i in [54, 482, 495, 511, 524] else 1)
    for poly in result:
        assert poly[:, 1].min() > 0.2 and poly[:, 1].max() < 0.59
        # Ring 4 and ring 34 are the two shoulder extrema. The upper
        # profile includes the four grooves and is monotonic in axial x.
        if poly[4, 0] > poly[34, 0]:
            poly[:] = poly[::-1].copy()
        assert np.all(np.diff(poly[4:35, 0]) > 0)
        assert np.all(np.diff(poly[:5, 0]) < 0) and np.all(np.diff(poly[34:, 0]) < 0)
    return axis, result


def samples(v, t):
    # Keep representatives of repeated face vertices and shared edges.
    p, ind = np.unique(v, axis=0, return_inverse=True)
    idx = ind.reshape(-1)[t]
    edges = np.unique(
        np.sort(np.vstack([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]), axis=1), axis=0
    )
    return np.vstack((p, p[idx].mean(1), p[edges].mean(1))).astype(np.float64)


def steering_angles(model, aircraft, name):
    cfg_path = aircraft / AIR / "flight_model.cfg"
    # Small review fixtures can omit the flight model. Use Delta's 60 degree limit.
    max_angle = 60.0
    if cfg_path.is_file():
        cfg = cfg_path.read_text(encoding="utf-8-sig", errors="replace")
        point = re.search(r"(?mi)^\s*point\.0\s*=\s*(.+)$", cfg)
        assert point, "Missing nose gear contact point"
        max_angle = abs(float(point[1].split(",")[7]))
    expr = (aircraft / AIR / Path(name).with_suffix(".xml")).read_text(encoding="utf-8-sig")
    m = re.search(r"GEAR CENTER STEER ANGLE,\s*degrees\)\s*([\d.]+)\s*\*\s*([\d.]+)\s*\+", expr)
    assert m and float(m[2]) == 100 and 0 < max_angle <= 90
    delta = int(np.ceil(float(m[1]) * max_angle))
    assert 0 < delta <= 100
    anim = next(a for a in model.g["animations"] if a["name"] == "c_wheel")
    tracks = []
    for c in anim["channels"]:
        s = anim["samplers"][c["sampler"]]
        assert (
            c["target"]["path"] == "rotation" and s.get("interpolation", "LINEAR") == "LINEAR"
        )
        times = model.arr(s["input"], "<f4") * 24
        assert np.allclose(times, np.arange(201))
        tracks.append((c["target"]["node"], model.arr(s["output"], "<f4", 4)))
    return tracks, delta


def poses(model, aircraft, name):
    tracks, span = steering_angles(model, aircraft, name)

    def pose(g, k):
        for i, rot in tracks:
            model.nodes[i]["rotation"] = rot[k].tolist()
        return model.pose(g)

    originals = [(i, model.nodes[i]["rotation"]) for i, r in tracks]
    try:
        for g in range(201):
            yield g, 100, pose(g, 100)
        for g in (100, 150, 200):
            for s in range(100 - span, 101 + span):
                if s != 100:
                    yield g, s, pose(g, s)
    finally:
        for i, r in originals:
            model.nodes[i]["rotation"] = r


def parts(m):
    out = {}
    for i, n in enumerate(m.nodes):
        if "mesh" not in n:
            continue
        if not n["name"].startswith("RR17_D2_"):
            continue
        v, t, _ = m.unpack(i)
        out[i] = samples(v["p"].astype(float), t)
    return out


def check_tire(p, ax, profiles, tolerance):
    """Broad-phase axial/radial culls and exact profile edge distances."""
    x = p[:, ax]
    r2 = p[:, 1 - ax] ** 2 + p[:, 2] ** 2
    for seg, poly in enumerate(profiles):
        xmin, ymin = poly.min(0)
        xmax, ymax = poly.max(0)
        ix = np.flatnonzero(
            (x > xmin + tolerance)
            & (x < xmax - tolerance)
            & (r2 > (ymin + tolerance) ** 2)
            & (r2 < (ymax - tolerance) ** 2)
        )
        if not len(ix):
            continue
        u = x[ix]
        r = np.sqrt(r2[ix])
        high = np.interp(u, *poly[4:35].T)
        low = np.interp(u, *np.vstack([poly[4::-1], poly[:33:-1]]).T)
        hit = (r < high - tolerance) & (r > low + tolerance)
        if not hit.any():
            continue
        ix = ix[hit]
        u = u[hit]
        r = r[hit]
        contour = poly.astype("f4")
        dist = np.array(
            [
                cv2.pointPolygonTest(contour, (a, b), True)
                for a, b in zip(u.tolist(), r.tolist())
            ]
        )
        j = int(np.argmax(dist))
        if dist[j] > tolerance:
            yield seg, ix[j], dist[j], int((dist > tolerance).sum())


def check_doors(m, cloud, panels=DOORS):
    """Minimum exterior y for each sample vertically below the closed skins."""
    lower = np.full(len(cloud), np.inf)
    source = np.full(len(cloud), -1)
    W = m.pose(0)
    for k in panels:
        p, _, t, _, mt = m.geo(k, W)
        f = p[t[mt == 2]]
        a, b, c = f.transpose(1, 0, 2)
        normals = np.cross(b - a, c - a)
        mask = normals[:, 1] < -1e-6
        lo, hi = f.min((0, 1)), f.max((0, 1))
        ids = np.flatnonzero(
            (cloud[:, 0] >= lo[0])
            & (cloud[:, 0] <= hi[0])
            & (cloud[:, 2] >= lo[2])
            & (cloud[:, 2] <= hi[2])
            & (cloud[:, 1] <= hi[1])
        )
        if not len(ids):
            continue
        cx, cz = cloud[ids, 0], cloud[ids, 2]
        for tri in f[mask]:
            low, high = tri.min(0), tri.max(0)
            idx = ids[(cx >= low[0]) & (cx <= high[0]) & (cz >= low[2]) & (cz <= high[2])]
            if not len(idx):
                continue
            orig = tri[0]
            h = tri[1:] - orig
            uv = (cloud[idx][:, [0, 2]] - orig[[0, 2]]) @ np.linalg.inv(h[:, [0, 2]])
            inside = (uv.min(1) >= -1.0e-7) & (uv.sum(1) <= 1.0000001)
            idx = idx[inside]
            y = orig[1] + uv[inside] @ h[:, 1]
            closer = y < lower[idx]
            source[idx[closer]] = k
            lower[idx] = np.minimum(lower[idx], y)
    protrusion = lower - cloud[:, 1]
    protrusion[source < 0] = -np.inf
    # At a hinge, the fixed fuselage lip can cover the original panel.
    # Test only the candidate exterior hits against this adjoining skin.
    if panels == DOORS:
        ix = np.flatnonzero(protrusion > 0.0)
        if len(ix):
            fuse, gap, _ = check_doors(m, cloud[ix], (91,))
            change = (fuse >= 0) & (gap < protrusion[ix])
            protrusion[ix[change]] = gap[change]
    return source, protrusion, int((source >= 0).sum())


def run(m, items, aircraft, name):
    tolerance = 0.0
    tire = {i: rubber(m, i) for i in WHEELS}
    assert items, "Missing moving gear detail."
    W = m.pose(200)
    base = {i: W(i) for i in items}
    nose = set()
    for i, p in items.items():
        xyz = transform(p, base[i])
        if xyz[:, 2].max() > 12:
            nose.add(i)
    print(
        "Checking",
        len(items),
        "nodes,",
        sum(map(len, items.values())),
        "samples per pose,",
        round(tolerance * 1000, 3),
        "mm tolerance.",
        flush=True,
    )
    issues = {}

    def record(kind, i, k, idx, depth, count, g, s, W):
        key = (kind, i, k)
        summary = issues.setdefault(
            key,
            dict(
                test=kind,
                node=i,
                name=m.nodes[i]["name"],
                parent=m.parents.get(i),
                other=k,
                peak_mm=0,
                frames=0,
                first=[g, s],
                last=[g, s],
            ),
        )
        summary["frames"] += 1
        summary["last"] = [g, s]
        if depth > summary["peak_mm"] * 0.001:
            point = items[i][idx]
            summary.update(
                peak_mm=round(1000 * depth, 5),
                gear=g,
                steer=s,
                count=count,
                local=np.round(point, 6).tolist(),
                at200=np.round(transform(point, base[i]), 6).tolist(),
                world=np.round(transform(point, W(i)), 6).tolist(),
            )

    count = 0
    coverage = 0
    for g, s, W in poses(m, aircraft, name):
        count += 1
        active = [i for i in items if s == 100 or i in nose]
        clouds = {i: transform(items[i], W(i)) for i in active}
        if g == 0:
            source, depth, coverage = check_doors(m, np.vstack(list(clouds.values())))
            start = 0
            for i, p in clouds.items():
                end = start + len(p)
                q = depth[start:end]
                wh = source[start:end]
                for k in np.unique(wh[q > tolerance]):
                    ids = np.flatnonzero((q > tolerance) & (wh == k))
                    ix = ids[np.argmax(q[ids])]
                    record("door", i, int(k), ix, q[ix], len(ids), g, s, W)
                start = end
        if not clouds:
            continue
        for k, (axis, profile) in tire.items():
            if s != 100 and k != 54:
                continue
            B = W(k)
            inverse = np.linalg.inv(B)
            bounds = profile.reshape(-1, 2)
            lo, hi = bounds.min(0), bounds.max(0)
            center = B[:3, 3] + B[:3, axis] * ((lo[0] + hi[0]) / 2)
            radius = np.full(3, hi[1])
            radius[axis] = (hi[0] - lo[0]) / 2
            extent = np.abs(B[:3, :3]) @ radius
            lower = center - extent
            upper = center + extent
            for i, p in clouds.items():
                ix = np.flatnonzero(
                    (p[:, 0] >= lower[0])
                    & (p[:, 0] <= upper[0])
                    & (p[:, 1] >= lower[1])
                    & (p[:, 1] <= upper[1])
                    & (p[:, 2] >= lower[2])
                    & (p[:, 2] <= upper[2])
                )
                if not len(ix):
                    continue
                local = transform(p[ix], inverse)
                for seg, j, depth, n in check_tire(local, axis, profile, tolerance):
                    record("tire" + str(seg), i, k, ix[j], depth, n, g, s, W)
    records = sorted(issues.values(), key=lambda v: -v["peak_mm"])
    result = dict(
        nodes=len(items),
        samplesPerGearPose=sum(map(len, items.values())),
        poses=count,
        steeringOnlySamplesPerPose=sum(len(items[i]) for i in nose),
        closedDoorSamples=coverage,
        tolerance_mm=tolerance * 1000,
        issues=records,
    )
    assert len(items) == 46 and coverage > 0 and count >= 201
    for o in records:
        print(
            f"{o['name']} #{o['node']} parent {o['parent']} -> {o['test']} #{o['other']} "
            f"{o['peak_mm']:.2f} mm at gear {o['gear']} steer {o['steer']}. "
            f"Pose 200 xyz {o['at200']} ({o['frames']} poses, {o['count']} points at peak)"
        )
    print(
        "REVIEW" if records else "PASS",
        count,
        "poses over 201 gear keys and centered/loaded steering sweeps.",
        coverage,
        "closed skin samples.",
        len(records),
        "issues with new hardware.",
    )
    return result


def check_inner_clearance(before, after):
    """Existing ribs touch the tire internally near stowage. Forbid any worse overlap."""
    poses = [after.pose(f) for f in range(201)]
    previous = [before.pose(f) for f in range(15)]
    touched = set()

    def interior(model, door):
        v, t, mt = model.unpack(door)
        ids, faces = np.unique(t[mt == model.material("RR17_BAY")], return_inverse=True)
        return samples(v["p"][ids], faces.reshape(-1, 3))

    for doors, wheels in (((353, 355), WHEELS[1:5]), ((43, 41), WHEELS[5:])):
        for door in doors:
            old = interior(before, door)
            new = interior(after, door)
            for wheel in wheels:
                axis, profile = rubber(after, wheel)
                for key, pose in enumerate(poses):
                    if door in (355, 41) and key >= 55:
                        # The full outer skin and its interior are checked separately below.
                        break
                    local = transform(new, np.linalg.inv(pose(wheel)) @ pose(door))
                    for segment, _, depth, _ in check_tire(local, axis, profile, 0):
                        assert key < len(previous), (door, wheel, key, depth)
                        prior = previous[key]
                        ref = transform(old, np.linalg.inv(prior(wheel)) @ prior(door))
                        depths = {seg: d for seg, _, d, _ in check_tire(ref, axis, profile, 0)}
                        assert segment in depths and depth <= depths[segment] + 1e-6, (
                            door,
                            wheel,
                            key,
                            depth,
                            depths,
                        )
                        touched.add(key)
    if touched:
        print(
            f"Known internal tire/rib overlap at keys {min(touched)}-{max(touched)}. No increase in peak depth per key."
        )


def check_doors_in_motion(m, name):
    """Test the curved corners against the old skin under the new transform."""
    from model import SOURCE

    b = Model(SOURCE, name)
    check_inner_clearance(b, m)
    for j, wheels in ((355, (480, 482, 493, 495)), (41, (509, 511, 522, 524))):
        v, t, _ = m.unpack(j)
        p = v["p"].astype(float)
        q = b.unpack(j)[0]["p"].astype(float)
        W = m.pose(184)(j)
        u, old = transform(p[: len(q)], W), transform(q, W)
        fixed = (old[:, 2] >= -3.81) | (old[:, 1] <= -2.7)
        assert np.array_equal(u[fixed], old[fixed]), "Forward section or bottom lip has moved"
        drop = (old - u)[:, 1]
        assert abs(drop.max() - 0.055) < 1.0e-6 and drop.min() >= -1.0e-6
        lip = u[:, 1].min() + 3.735
        assert 0.608 < lip < 0.612
        print(
            name,
            j,
            f"lip above studio floor {1000 * lip:.1f} mm, change at aft tip {1000 * drop.max():.1f} mm",
        )
        cloud = samples(p, t)
        for k in wheels:
            axis, profile = rubber(m, k)
            for f in range(55, 201):
                pose = m.pose(f)
                local = transform(cloud, np.linalg.inv(pose(k)) @ pose(j))
                assert not list(check_tire(local, axis, profile, 0)), (j, k, f)
    gap = np.inf
    count = 0
    for j in WHEELS[1:]:
        p, _, t, _, mt = m.geo(j, m.pose(0))
        # Pass only the rubber, excluding alloy hubs in the same mesh.
        tread, idx = np.unique(t[mt == m.material("RR17_RUBBER")], return_inverse=True)
        a = samples(p[tread], idx.reshape(-1, 3))
        _, d, c = check_doors(m, a)
        assert c > 0 and d.max() < 0, (j, d.max())
        gap = min(gap, -d.max())
        count += c
    assert gap >= 0.0097, f"Reduced tread clearance at gear up: {gap * 1000:.2f} mm"
    print(
        f"PASS outer doors clear on keys 55 to 200 and {count} covered tread samples at key 0, "
        f"minimum vertical gap {1000 * gap:.2f} mm"
    )


if __name__ == "__main__":
    aircraft = Path(sys.argv[1])
    for name in MODELS:
        m = Model(STAGE, name)
        check_doors_in_motion(m, name)
        result = run(m, parts(m), aircraft, name)
        assert not result["issues"], name
