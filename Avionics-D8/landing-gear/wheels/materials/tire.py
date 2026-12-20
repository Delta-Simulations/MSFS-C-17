"""Procedural radial aircraft tyre. No source images or game textures used.
U wraps clockwise as viewed from +X; V goes from outer bead towards tread
and returns to the inner bead. NORM is an OpenGL preview. The signed BC5S
DDS carries the inverted green channel for ASOBO's DirectX tangent frame.
"""

import argparse
import json
import os
import struct
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BASE = Path(os.environ["GEAR_WORK"]) / "materials"
BASE.mkdir(exist_ok=True, parents=True)
OUT = BASE / "export"
W, H = 4096, 2048
U = (np.arange(W, dtype=np.float32)[None, :] + 0.5) / W
V = (np.arange(H, dtype=np.float32)[:, None] + 0.5) / H
S = np.minimum(V, 1 - V)
# Millimetres per texel, from the actual revolved profile.
du = (
    np.interp(
        S,
        [0, 0.025, 0.06, 0.12, 0.18, 0.21, 0.255, 0.3, 0.5],
        [0.24, 0.256, 0.29, 0.364, 0.439, 0.475, 0.528, 0.569, 0.579],
    )
    * (2000 * np.pi / W)
).astype("f")
dv = np.interp(S, [0, 0.28, 0.3, 0.5], [0.613, 0.613, 0.475, 0.46]).astype("f")
rnd = np.random.default_rng(170141)
cv2.setNumThreads(2)


def ease(x):
    a = np.clip(x, 0, 1)
    return a * a * (3 - 2 * a)


def gauss(a):
    return np.exp(-0.5 * a * a)


def blur(arr, s=1.0):
    p = max(4, int(s * 4 + 1))
    return cv2.GaussianBlur(np.pad(arr, ((0, 0), (p, p)), "wrap"), (0, 0), s)[:, p:-p]


def rough(xscale, yscale=None):
    """Low-frequency grain with periodic seam, units approx. texels."""
    sy = yscale or xscale
    m = max(3, int(H / sy))
    n = max(3, int(W / xscale))
    a = rnd.standard_normal((m, n), dtype=np.float32)
    x = np.broadcast_to(U * n + 1.5, (H, W)).copy()
    y = np.broadcast_to(V * m + 1.5, (H, W)).copy()
    g = cv2.remap(np.pad(a, 2, mode="wrap"), x, y, cv2.INTER_CUBIC)
    return (g - g.mean()) / g.std()


def write(label, arr):
    b = np.clip(arr + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(b).save(BASE / (label + ".png"), compress_level=3)


def legend(rear=False):
    """Generate the mould tooling in developed, readable side coordinates."""
    depth = 540
    body = np.zeros((depth, W), np.uint8)
    fine = np.zeros_like(body)
    mach = np.zeros_like(body)

    # Use tightly tracked, slightly sheared foundry lettering.
    def typeface(string, width, height, font="ariblk", spacing=4, lean=0.0):
        face = ImageFont.truetype(str(Path(os.environ["WINDIR"]) / "Fonts" / (font + ".ttf")), 160)
        tmp = Image.new("L", (6400, 320))
        d = ImageDraw.Draw(tmp)
        x = 20
        for char in string:
            d.text((x, 2), char, font=face, fill=255)
            x += face.getlength(char) + spacing
        a = np.array(tmp.crop(tmp.getbbox()))
        w = int(height * lean)
        src = cv2.resize(a, (width - w, height), interpolation=cv2.INTER_AREA)
        if w:
            src = cv2.warpAffine(
                src,
                np.array([[1, -lean, w], [0, 1, 0]], np.float32),
                (width, height),
                flags=cv2.INTER_CUBIC,
            )
        return src

    def stamp(target, u, v, w, h, caption, font="ariblk", spacing=4, lean=0):
        x = round(W * u - w * 0.5)
        y = depth - round(v * H + h * 0.5)
        mask = typeface(caption, w, h, font, spacing, lean)
        region = target[y : y + h, x : x + w]
        np.maximum(region, mask, out=region)

    def box(u, v, w, h, thick=3, canvas=fine):
        x = round(W * u)
        y = depth - round(v * H)
        offset = min(h // 3, 8)
        xy = np.array(
            [
                (x - w // 2 + offset, y - h // 2),
                (x + w // 2 - offset, y - h // 2),
                (x + w // 2, y - h // 2 + offset),
                (x + w // 2, y + h // 2 - offset),
                (x + w // 2 - offset, y + h // 2),
                (x - w // 2 + offset, y + h // 2),
                (x - w // 2, y + h // 2 - offset),
                (x - w // 2, y - h // 2 + offset),
            ],
            np.int32,
        )
        cv2.polylines(canvas, [xy], True, 255, thick, cv2.LINE_AA)

    stamp(body, 0.520, 0.190, 678, 88, "MICHELIN", "ariblk", 3, 0.165)
    stamp(body, 0.659, 0.187, 236, 86, "AIR", "ariblk", 9)
    stamp(fine, 0.549, 0.149, 136, 34, "NZG", "arialbd", 4, 0.12)
    box(0.549, 0.149, 161, 48, 2)
    stamp(fine, 0.369, 0.193, 154, 22, "AVIATION", "ARIALNB", 9)
    box(0.369, 0.193, 180, 36, 2)
    stamp(fine, 0.296, 0.148, 266, 24, "TUBELESS", "arialbd", 17)
    stamp(fine, 0.296, 0.128, 167, 13, "RADIAL  NYLON", "ARIALNB", 6)
    stamp(fine, 0.823, 0.163, 279, 28, "MICHELIN", "ariblk", 4, 0.11)
    stamp(fine, 0.823, 0.142, 226, 13, "AIRCRAFT  TIRE", "ARIALNB", 9)
    stamp(fine, 0.904, 0.179, 246, 38, "RADIAL", "arialbd", 8)
    stamp(fine, 0.132, 0.155, 256, 21, "AIRCRAFT  TIRE", "ARIALNB", 8)
    stamp(fine, 0.132, 0.136, 177, 16, "TUBELESS", "ARIALNB", 12)
    stamp(fine, 0.232, 0.191, 117, 18, "RIB", "arialbd", 12)
    box(0.232, 0.191, 148, 32, 3)
    for u, text in [(0.061, "M  05"), (0.713, "C  08"), (0.325, "A"), (0.172, "R")]:
        n = 134 if len(text) > 1 else 44
        stamp(mach, u, 0.104, n - 23, 20, text, "ARIALNB", 8)
        box(u, 0.104, n, 37, 3)
    for k in range(18):
        x = round(W * (k + 0.5) / 18)
        y = depth - round(0.226 * H)
        cv2.circle(fine, (x, y), 5, 185, -1, cv2.LINE_AA)
        if k % 3 == 0:
            x = round(W * (k + 0.5) / 18)
            pts = np.array([[x - 12, y + 18], [x + 12, y + 18], [x, y - 3]], np.int32)
            cv2.polylines(fine, [pts], True, 230, 2, cv2.LINE_AA)

    def orient(a):
        target = np.zeros((H, W), np.float32)
        if rear:
            target[-depth:] = a[:, ::-1]
        else:
            target[:depth] = a[::-1]
        return target / 255

    return tuple(orient(field) for field in (body, fine, mach))


def build():
    # Local mask structure, rims and lips. Worn text catches light at bevel edges.
    fw, sm, inv = legend()
    back, bs, bi = legend(True)
    fw += back
    sm += bs
    inv += bi
    del back, bs, bi
    main = blur(fw, 1.4)
    fine = blur(sm, 0.88)
    stamp = blur(inv, 1)
    inner = blur(cv2.erode(fw, np.ones((7, 7), np.uint8)), 1.1)
    line = blur(cv2.dilate(fw, np.ones((9, 9), np.uint8)), 0.75)
    lettering = main + 0.85 * fine
    edge = blur(cv2.dilate(fw, np.ones((5, 5), np.uint8)), 1.2) - inner
    del fw, sm, inv
    tread = ease((S - 0.244) / 0.068)
    shoulder = gauss((S - 0.246) / 0.028)
    rim = gauss((S - 0.022) / 0.031)
    raised = gauss((S - 0.198) / 0.043)
    # All intensities are sRGB byte codes except the displacement in mm.
    coarse = rough(160, 87)
    patch = rough(36, 28)
    scuff = rough(70, 7)
    bands = rough(167, 2)
    mid = rough(4, 3)
    grain = rnd.standard_normal((H, W), dtype=np.float32)
    mottle = 0.6 * coarse + 0.4 * patch
    # Rubber grain, mould release and circumferential polishing from skidding.
    heel = gauss((S - 0.074) / 0.018)
    tone = 40 - 12 * rim + 2.6 * heel + 4.4 * raised + 8.5 * shoulder + 17.5 * tread
    tone = tone + 2.4 * mottle + 1.0 * patch + 1.8 * scuff * (0.33 + shoulder + 0.78 * tread)
    tone += bands * (0.4 + 0.7 * shoulder + 0.72 * tread)
    tone += grain * (1.35 + 0.75 * shoulder + 1.8 * tread) + mid * (0.68 + 1.55 * tread)
    # Compressed rubber has a fine, satin highlight. Grit and brake dust are matte.
    rr = 202 + 6 * rim + 5 * shoulder - 16 * tread
    rr = rr + 4 * scuff + 4 * patch + 3 * mid + 4.5 * grain + 5 * bands * tread
    ao = 252 - 96 * gauss((S - 0.016) / 0.018)
    h = 0.013 * grain + 0.019 * mid + 0.013 * bands + 0.024 * scuff + 0.022 * patch
    # Fine circumferential mould lines.
    for v, half, mm, k in [
        (0.035, 0.0015, 0.36, -6),
        (0.041, 0.0008, 0.22, -4),
        (0.061, 0.0007, 0.16, -1.8),
        (0.084, 0.0009, 0.23, -3),
        (0.088, 0.00065, 0.16, -1.7),
        (0.117, 0.00065, 0.14, -1.5),
        (0.221, 0.0008, 0.16, -2),
        (0.228, 0.0016, 0.18, -3),
        (0.238, 0.0011, 0.27, -4),
        (0.246, 0.0007, 0.12, -1.5),
    ]:
        ring = gauss((S - v) / half)
        h += mm * ring
        tone += k * ring
        ao -= abs(k) * 1.7 * ring
        rr -= 6 * ring
    # Independent tire carcass cure seams and local shoulder rub at the segment joins.
    for j in range(12):
        centre = (j + 0.5) / 12
        join = gauss((U - centre - 0.0015 * np.sin(13 * V)) / 0.00026) * ease((S - 0.048) / 0.155)
        h += join * 0.083
        tone += join * 1.3
    # Match the cut geometry in rubber.section(), with polished lips at either edge.
    groove = np.zeros_like(S)
    for v in [0.365, 0.455, 0.545, 0.635]:
        d = np.abs(V - v)
        cavity = 1 - ease((d - 0.0021) / 0.00295)
        lip = gauss((d - 0.00625) / 0.0015)
        groove += cavity
        h += 0.028 * lip
        tone -= cavity * 22
        tone += lip * 3
        rr += cavity * 31 - 11 * lip
        ao -= cavity * 126
    # Raised and engraved rubber marks. Beveled wall text reads mostly by reflection.
    h += 0.80 * main + 0.12 * inner + 0.34 * fine - 0.19 * stamp - 0.08 * (line - main)
    tone += -7.8 * main - 3.8 * fine + 2.45 * edge - 3 * (line - main) - 2.5 * stamp
    ao = ao - 26 * (line - main) - 19 * stamp - 25 * (blur(lettering, 2.4) - lettering).clip(0)
    rr += -22 * lettering - 12 * edge + 8 * stamp
    del main, inner, line, edge, stamp, fine, lettering

    # Brake dust spotting at the bead, small rubber deposits, pits, streaks and wear.
    speck = np.zeros((H, W), np.uint8)
    for i in range(5800):
        x = rnd.integers(20, W - 20)
        y = int(abs(rnd.normal(140, 128)))
        if y >= 500:
            continue
        rad = rnd.choice([1, 1, 2, 2, 3, 4, 6])
        cv2.circle(
            speck,
            (int(x), int(H - 1 - y if i % 2 else y)),
            int(rad),
            int(rnd.integers(60, 240)),
            -1,
            cv2.LINE_AA,
        )
    speck = blur(speck.astype("f") / 255, 0.82)
    tone -= speck * 12
    rr += speck * 12
    h -= speck * 0.050
    grit = ease((mid + grain * 0.83 - 1.4) * 0.85) * tread
    h += grit * 0.092
    rr += grit * 16
    tone += grit * 8
    abrasion = np.zeros((H, W), np.uint8)
    for i in range(500):
        span = int(rnd.integers(16, 150))
        x0 = int(rnd.integers(180, W - 180))
        y0 = int(rnd.integers(360, 780))
        direction = 1 if i % 2 == 0 else -1
        y0 = H - 1 - y0 if direction < 0 else y0
        wobble = rnd.uniform(0.2, 1.4)
        tilt = rnd.uniform(-0.087, 0.087) if i % 8 else rnd.uniform(-1.1, 1.1)
        for j in range(int(rnd.integers(2, 6))):
            y0 += int(rnd.integers(-7, 7))
            x = np.arange(0, span + 1, 4)
            curve = tilt * x + wobble * np.sin(x / 30) + rnd.normal(0, 0.47, len(x))
            pts = np.stack([x + x0, y0 + curve], axis=-1).astype(np.int32)
            cv2.polylines(
                abrasion,
                [pts],
                False,
                int(rnd.integers(25, 155)),
                int(rnd.integers(1, 4)),
                cv2.LINE_AA,
            )
    abrasion = blur(abrasion.astype("f") / 255, 0.67) * (1 - groove)
    tone += abrasion * (12 + 3.5 * grain)
    rr += abrasion * 14
    h -= abrasion * 0.082
    rgb = np.stack(
        (tone - 1.2 + 3 * tread + 1.8 * shoulder, tone, tone + 2.4 - 4 * tread - 2 * shoulder),
        axis=-1,
    )

    # A worn red balance dot near the bead and a narrow cream witness slash.
    def paint(a, col):
        a = a * ease((0.86 + 0.11 * patch + 0.22 * grain))
        rgb[:] += a[:, :, None] * (np.array(col, dtype="f") - rgb + 3.5 * grain[:, :, None])
        h[:] += 0.025 * a
        rr[:] -= 22 * a

    r = np.sqrt(((U - 0.461) * W / 15) ** 2 + ((V - 0.059) * H / 11) ** 2)
    paint(ease((1 + 0.02 * mid + 0.06 * grain - r) * 7), (142, 54, 40))
    tick = ease((0.031 - V) * 420) * ease((0.0018 - abs(U - 0.857 + 0.05 * (V - 0.02))) * 2400)
    paint(tick, (167, 158, 131))
    write("ALBD", rgb)
    write("COMP", np.stack([ao, rr, np.zeros_like(rr)], axis=-1))
    # OpenGL preview uses +Y up, while the raster V increases down.
    pad = np.pad(h, ((0, 0), (1, 1)), "wrap")
    nx = -cv2.Sobel(pad, cv2.CV_32F, 1, 0, scale=0.125)[:, 1:-1] / du
    ny = cv2.Sobel(pad, cv2.CV_32F, 0, 1, scale=0.125)[:, 1:-1] / dv
    nz = 1 / np.sqrt(1 + nx * nx + ny * ny)
    write("NORM", 127.5 * (1 + np.stack([nx * nz, ny * nz, nz], axis=-1)))
    print("Generated", W, H, flush=True)


def encode():
    qa = BASE / "qa"
    qa.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    for name, fmt, opts, ff in [
        (
            "NORM",
            "BC5_SNORM",
            ["--invert-y", "-dx9"],
            ["FL_BITMAP_TANGENT_DXT5N", "FL_BITMAP_NO_GAMMA_CORRECTION"],
        ),
        (
            "COMP",
            "BC1_UNORM",
            ["-dx9"],
            ["FL_BITMAP_NO_GAMMA_CORRECTION", "FL_BITMAP_METAL_ROUGH_AO_DATA"],
        ),
        ("ALBD", "BC7_UNORM", ["-bc", "q", "-dx10"], ["FL_BITMAP_QUALITY_HIGH"]),
    ]:
        src = BASE / (name + ".png")
        subprocess.run(
            [
                "texconv",
                "-y",
                "-nologo",
                "--ignore-srgb",
                "--single-proc",
                "-nogpu",
                "-m",
                "0",
                "-f",
                fmt,
                *opts,
                "-o",
                str(qa),
                str(src),
            ],
            check=True,
        )
        dds = (qa / (name + ".dds")).read_bytes()
        assert dds[:4] == b"DDS " and struct.unpack_from("<II", dds, 12) == (H, W)
        assert struct.unpack_from("<I", dds, 28) == (13,)
        assert dds[84:88] == dict(ALBD=b"DX10", COMP=b"DXT1", NORM=b"BC5S")[name]
        if name == "ALBD":
            assert struct.unpack_from("<I", dds, 128) == (98,)
        fn = OUT / ("RR17_RUBBER_" + name + ".PNG.DDS")
        (qa / (name + ".dds")).replace(fn)
        sidecar = {
            "Version": 2,
            "SourceFileDate": src.stat().st_mtime_ns // 100 + 116444736000000000,
            "Flags": ["FL_BITMAP_COMPRESSION", "FL_BITMAP_MIPMAP"] + ff,
        }
        Path(str(fn) + ".json").write_text(
            json.dumps(sidecar, separators=(",", ":")), encoding="ascii"
        )
        print(fn.name, len(dds), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(
        description="Build the C-17 wheel PBR atlas and ASOBO texture assets"
    )
    g = p.add_mutually_exclusive_group()
    g.add_argument("--dds-only", action="store_true")
    g.add_argument("--png-only", action="store_true")
    a = p.parse_args()
    if not a.dds_only:
        build()
    if not a.png_only:
        encode()
