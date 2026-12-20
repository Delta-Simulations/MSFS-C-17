"""Original procedural C-17 wheel finishes. Two 4x2 atlases stacked by axle type.
Coordinates are in metres in a canonical wheel frame (+X outward).
"""

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import cv2
import hubs
import numpy as np

ROOT = Path(os.environ["GEAR_WORK"])
DIM = 512


def tile(m, nose):
    # Separate swatches, ample border for mip levels, nearly orthogonal projection.
    i = list(hubs.MATERIALS).index(m)
    return i % 4, i // 4 + 2 * int(nose)


def project(pos, normal, m, nose):
    span = 0.49 if nose else 0.56
    x, y, z = pos.T
    u, v = tile(m, nose)
    # A slight shear keeps texture detail on axial faces.
    uv = np.column_stack([u + 0.5 - (z + 0.022 * x) / span, v + 0.5 - (y - 0.011 * x) / span]) / 4
    assert (np.floor(uv * 4) == [u, v]).all()
    axis = np.tile([-0.022, 0.0, -1.0], (len(x), 1))
    axis[np.abs(normal[:, 2]) > 0.97] = [0, 1.0, 0]
    t = axis - normal * (normal * axis).sum(axis=1)[:, None]
    return uv, t / np.linalg.norm(t, axis=1, keepdims=True)


def swatch(m, nose):
    col, rough, metal = hubs.MATERIALS[m]
    i, j = tile(m, nose)
    rng = np.random.default_rng(574 + i + j * 4)

    def noise(s):
        a = rng.standard_normal((s, s)).astype("f")
        return cv2.resize(a, (DIM, DIM), interpolation=cv2.INTER_CUBIC)

    def band(v, w):
        return np.exp(-((v / w) ** 2))

    v, u = np.mgrid[:DIM, :DIM].astype("f") + 0.5
    x = (0.5 - u / DIM) * (0.49 if nose else 0.56)
    y = (0.5 - v / DIM) * (0.49 if nose else 0.56)
    r = np.hypot(x, y)
    a = np.arctan2(x, y)
    R = 0.224 if nose else 0.258
    # Machining, aged enamel, iron oxide, grime trapped under washers and around the bead seat.
    broad, patch, grain, pit, grain2 = [noise(n) for n in [9, 37, 138, DIM, DIM]]
    paint = m in ("paint", "shade")
    ring = (
        np.sin(r * 2510 + 0.4 * patch)
        + 0.48 * np.sin(r * 1140 + 0.3 * broad)
        + 0.21 * np.sin(r * 6600)
    )
    rub = np.clip(0.44 + 0.2 * broad + 0.2 * patch + 0.18 * grain, 0, 1)
    edge = band(r - R + 0.008, 0.007)
    bead = band(r - R + 0.023, 0.004)
    pock = band(r - R + 0.035, 0.010)
    k = 14 if nose else 18
    phase = np.pi / 2 if nose else np.pi / k
    bolt_r = 0.139 if nose else 0.190
    dist = np.hypot(
        r - bolt_r, 2 * np.sin(((a - phase) * k + np.pi) % (2 * np.pi) / 2 - np.pi / 2) * bolt_r / k
    )
    head = band(dist, 0.018 if nose else 0.016)
    root = band(r - (0.079 if nose else 0.077), 0.018)
    streak = band(r - bolt_r + 0.019, 0.044) * np.maximum(0, np.cos((a - phase) * k)) ** 4
    grit = (0.14 * root + 0.13 * bead + 0.22 * head + 0.043 * streak + 0.04 * pock) * (0.57 + rub)
    if m in ("paint", "shade"):
        grit += band(r - (0.18 if nose else 0.222), 0.008) * 0.085
        if not nose:
            grit += 0.08 * band(r - 0.132, 0.03) * (0.4 + 0.6 * np.cos(18 * a))
    base = (
        1
        + 0.021 * broad
        + 0.026 * patch
        + 0.023 * grain
        + 0.029 * pit
        + (0.010 if paint else 0.025) * ring
    )
    wear = np.clip((1.1 * grain + 0.8 * pit + 0.5 * patch - 2.16) * 1.7, 0, 1)
    chip = wear * (0.13 + 0.83 * edge + 0.31 * head + 0.45 * bead)
    scratches = np.zeros((DIM, DIM), np.float32)
    for _ in range(72):
        ar = rng.uniform(0, 360)
        rad = int(rng.uniform(0.22, 0.48) * DIM)
        cv2.ellipse(
            scratches,
            (DIM // 2 + int(rng.normal() * 2), DIM // 2 + int(rng.normal() * 2)),
            (rad, rad),
            0,
            ar,
            ar + rng.uniform(0.7, 7),
            float(rng.uniform(0.04, 0.33)),
            1,
        )
    scratches *= np.clip(0.56 + 0.32 * grain, 0, 1)
    fade = grit * (0.82 if paint else 0.43) + 0.16 * np.maximum(grain2 - 2.1, 0)
    warmth = np.clip((0.5 * patch + 0.4 * broad + 0.22 * grain + 0.03), 0, 1)
    b = np.array(col) * (base - fade)[:, :, None]
    if paint:
        b = b * (1 - chip[:, :, None] * 0.45) + scratches[:, :, None] * 54
    else:
        b = b + scratches[:, :, None] * 103 + chip[:, :, None] * 48
    b += warmth[:, :, None] * np.array([7, 1, -6]) * (0.72 if paint else 1.25)
    if m == "brake":
        b += np.array([5.0, 3.0, 10.0]) * np.cos(r * 91 + 0.4 * patch)[:, :, None]
    ao = np.clip(1 - grit * (0.95 if paint else 0.29) - 0.015 * rub, 0, 1)
    if m == "dark":
        ao *= 0.74
    elif m == "shade":
        ao *= 0.93
    elif m == "brake":
        ao *= 0.89
    rr = (
        rough
        + 0.035 * patch
        + 0.035 * grain
        + 0.036 * pit
        + 0.15 * grit
        + 0.026 * ring
        - 0.22 * chip
        - 0.25 * scratches
    )
    mm = metal + (0.75 if paint else 0.15) * chip + 0.03 * grain - 0.12 * grit
    comp = np.stack((ao, rr, mm), axis=2) * 255
    return [np.clip(np.rint(im), 0, 255).astype("uint8") for im in [b, comp]]


def save():
    root = ROOT / "hardware"
    export = root / "export"
    export.mkdir(exist_ok=True, parents=True)
    atlas = np.zeros((2, DIM * 4, DIM * 4, 3), np.uint8)
    for nose in [False, True]:
        for m in hubs.MATERIALS:
            u, v = tile(m, nose)
            atlas[:, v * DIM : (v + 1) * DIM, u * DIM : (u + 1) * DIM] = swatch(m, nose)
        atlas[:, (1 + 2 * nose) * DIM : (2 + 2 * nose) * DIM, 3 * DIM :] = atlas[
            :, (1 + 2 * nose) * DIM : (2 + 2 * nose) * DIM, 2 * DIM : 3 * DIM
        ]
    for k, im in zip(["ALBD", "COMP"], atlas):
        src = root / (k + ".png")
        src.write_bytes(cv2.imencode(".png", im[:, :, ::-1])[1].tobytes())
        flags = ["FL_BITMAP_COMPRESSION", "FL_BITMAP_MIPMAP", "FL_BITMAP_QUALITY_HIGH"]
        if k == "COMP":
            flags.extend(["FL_BITMAP_NO_GAMMA_CORRECTION", "FL_BITMAP_METAL_ROUGH_AO_DATA"])
        dest = export / ("RR17_WHEEL_" + k + ".PNG.DDS")
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            subprocess.run(
                [
                    shutil.which("texconv"),
                    "-nologo",
                    "-nogpu",
                    "-bc",
                    "q",
                    "-f",
                    "BC7_UNORM",
                    "-m",
                    "0",
                    "-o",
                    tmp,
                    str(src),
                ],
                check=True,
            )
            shutil.copyfile(Path(tmp) / (k + ".DDS"), dest)
        sidecar = dict(
            Version=2,
            SourceFileDate=src.stat().st_mtime_ns // 100 + 116444736000000000,
            Flags=flags,
        )
        Path(str(dest) + ".json").write_text(
            json.dumps(sidecar, separators=(",", ":")), encoding="utf-8"
        )


if __name__ == "__main__":
    cv2.setNumThreads(1)
    save()
