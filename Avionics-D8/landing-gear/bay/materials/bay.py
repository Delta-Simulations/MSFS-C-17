"""C-17 landing gear bay procedural atlas, no photograph inputs.
Cell numbering follows glTF: origin upper left, 4 x 4 row-major.
Preview normal map uses OpenGL Y. The aircraft BC5S uses inverted Y.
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
W = H = 2048
N = 512
Y, X = np.mgrid[:N, :N].astype("f") + 0.5
U = (X - 32) / 448
V = (Y - 32) / 448
cv2.setNumThreads(2)
rng = np.random.default_rng(1700181)


def noise(sx, sy=None):
    """Seamless along both axes at the inner UV boundary [1/16,15/16]."""
    nx = max(3, round(448 / sx))
    ny = max(3, round(448 / (sy or sx)))
    a = rng.standard_normal((ny, nx), dtype=np.float32)
    b = cv2.remap(a, U * nx - 0.5, V * ny - 0.5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    return (b - b.mean()) / b.std()


def sstep(f):
    a = f.clip(0, 1)
    return a * a * (3 - 2 * a)


def gauss(f):
    return np.exp(-0.5 * f * f)


def lerp(a, b, t):
    return a + (b - a) * t


def tint(rgb, c, t):
    return lerp(rgb, np.array(c, "f"), t[..., None])


def plate():
    """Raised light type, dented black enamel and an engraved border.
    The stretched artwork maps to a 1.8:1 wide physical rectangle.
    """
    d = Image.new("L", (1152, 640))
    dr = ImageDraw.Draw(d)

    def text(y, caption, size=42, x=55, f="arialbd"):
        dr.text(
            (x, y),
            caption,
            fill=255,
            font=ImageFont.truetype(str(Path(os.environ["WINDIR"]) / "Fonts" / (f + ".ttf")), size),
        )

    dr.rounded_rectangle((19, 19, 1133, 621), radius=24, width=6, outline=255)
    dr.line([(52, 133), (1100, 133)], fill=255, width=5)
    dr.line([(52, 468), (1100, 468)], fill=255, width=4)
    text(36, "HYDRAULIC   /   LANDING GEAR", 64)
    text(158, "ASSY", 38)
    text(153, "ACTUATOR", 50, 335)
    text(245, "TYPE", 38)
    text(240, "HYDRAULIC", 51, 335)
    text(334, "IDENT", 38)
    dr.rounded_rectangle((338, 333, 1097, 422), radius=6, width=4, outline=255)
    text(346, "RR    17     /     SIM", 52, 390, "consolab")
    text(492, "LANDING GEAR", 40)
    text(545, "IDENTIFICATION", 32)
    # A serial field of arbitrary alternating bars only, encoding no data.
    x = 565
    while x < 1093:
        w = int(rng.integers(2, 10))
        dr.rectangle((x, 491, x + w, 578), fill=255)
        x += w + int(rng.integers(3, 12))
    mask = np.zeros((N, N), "f")
    mask[48:-48, 48:-48] = cv2.resize(np.array(d), (416, 416), interpolation=cv2.INTER_AREA) / 255
    return mask


def scars():
    """Sparse narrow rubs and pinpricks in primer and enamel."""
    a = np.zeros((448, 448), np.uint8)
    for _ in range(44):
        x, y = map(int, rng.integers(25, 423, 2))
        dx, dy = map(int, rng.normal([0, 0], [9, 5]))
        cv2.line(a, (x, y), (x + dx, y + dy), int(rng.integers(62, 211)), 1, cv2.LINE_AA)
    for _ in range(200):
        x, y = map(int, rng.integers(4, 444, 2))
        cv2.circle(
            a,
            (x, y),
            int(rng.choice([1, 1, 1, 2, 2, 3])),
            int(rng.integers(70, 232)),
            -1,
            cv2.LINE_AA,
        )
    return cv2.GaussianBlur(np.pad(a.astype("f") / 255, 32, mode="wrap"), (0, 0), 0.51)


# Albedo sRGB, linear roughness, metalness, low-frequency weathering intensity
# and approximate surface height variation in texels.
SPEC = [
    ((210, 209, 200), 0.55, 0.00, 1.14, 0.037),  # 0 aged enamel
    ((168, 166, 160), 0.62, 0.00, 1.36, 0.056),  # 1 exposed and recessed paint
    ((199, 202, 202), 0.39, 0.90, 0.68, 0.013),  # 2 brushed alloy
    ((96, 103, 107), 0.45, 0.65, 0.84, 0.021),  # 3 phosphate steel
    ((36, 38, 40), 0.57, 0.00, 0.48, 0.041),  # 4 flexible hose
    ((202, 153, 79), 0.39, 0.84, 0.47, 0.018),  # 5 tarnished brass
    ((226, 229, 231), 0.19, 0.96, 0.15, 0.005),  # 6 polished ram
    ((62, 65, 67), 0.47, 0.49, 0.44, 0.024),  # 7 blackened clamps
    ((184, 173, 149), 0.76, 0.00, 1.52, 0.089),  # 8 older insulating finish
    ((29, 28, 26), 0.77, 0.00, 0.33, 0.042),  # 9 seals and cavities
    ((224, 170, 50), 0.54, 0.00, 0.70, 0.025),  # 10 identification band
    ((35, 38, 39), 0.42, 0.22, 0.30, 0.018),  # 11 ID plate
    ((183, 61, 33), 0.49, 0.00, 0.50, 0.020),  # 12 witness paint
    ((54, 102, 168), 0.53, 0.02, 0.64, 0.030),  # 13 blue ferrule
    ((227, 224, 210), 0.50, 0.00, 0.52, 0.024),  # 14 fresh enamel
    ((164, 169, 168), 0.46, 0.81, 0.69, 0.021),  # 15 braid
]


def cell(k):
    color, rough, metal, dirt, amp = SPEC[k]
    fine = noise(1)
    speck = noise(2.6)
    pebble = noise(5)
    large = noise(85)
    mid = noise(22)
    mottling = 0.46 * large + 0.30 * mid + 0.12 * pebble + 0.12 * speck
    grime = sstep((0.66 * large + 0.31 * mid + 0.12 * pebble + 0.13 * fine - 0.2) * 0.81)
    dots = scars()
    patina = sstep(
        (speck * 0.38 + pebble * 0.17 + fine * 0.21 + mid * 0.4 + large * 0.4 - 1.03) * 1.4
    )
    h = amp * (0.49 * fine + 0.88 * speck + 0.52 * pebble)
    height = h - 0.08 * dots
    ao = 251 - 6 * dirt * grime - 15 * dots
    rr = 255 * rough + 1.5 * fine + 2.8 * speck + 4.2 * mottling + 5.4 * dots
    me = np.full((N, N), metal * 255, "f")
    intensity = (2.1 * fine + 1.8 * speck + 2.6 * mid + 1.3 * pebble + 3.5 * large) * dirt
    rgb = np.array(color, "f") + intensity[..., None]
    if k in [0, 1, 8, 10, 12, 13, 14]:
        # Warm accumulated grease, dried runs and tiny shadowed nicks.
        runs = sstep((noise(6, 78) + 0.42 * speck - 0.75) * 0.75) * sstep(mid * 0.44 + 0.30)
        occl = dirt * (0.136 * grime + 0.094 * patina + 0.083 * runs + 0.28 * dots)
        rgb = tint(rgb, (75, 62, 42), occl)
        rr += dirt * (10 * grime + 12 * patina - 7 * runs)
        height -= dirt * (0.074 * patina + 0.12 * dots)
        me += 42 * dots
        ao -= dirt * (14 * patina + 7 * runs)
        if k == 8:
            fibre = noise(17, 2) + noise(4, 12)
            height += 0.052 * fibre
            rgb += 1.8 * fibre[..., None]
            rr += 6 * fibre
        if k in [10, 12]:
            rgb = tint(rgb, (218, 214, 194), 0.36 * dots)
    if k in [2, 3, 5, 6, 7, 15]:
        grain = noise(75, 1) * 0.64 + noise(26, 2) * 0.36
        scuff = sstep((noise(73, 1.1) + 0.30 * fine - 1.6) * 1.3)
        coverage = grime * 0.22 * dirt + patina * 0.15 * dirt
        shade = np.array((68, 52, 40) if k != 5 else (102, 84, 35), "f")
        rgb = tint(rgb, shade, coverage)
        rgb += ((grain * 5.4 + scuff * 8 - 14 * dots) * dirt)[..., None]
        rr += dirt * (13 * grain + 10 * scuff) + 36 * coverage
        me *= 1 - coverage * 0.9
        height += dirt * (0.035 * grain - 0.076 * scuff)
        if k == 6:
            rr -= 3 * fine + 1.7 * speck
            height *= 0.42
    if k == 4 or k == 9:
        smudge = noise(46, 2.7)
        height += 0.029 * smudge
        rgb += nrgb(0.6 * smudge + 1.9 * grime + 2.15 * patina + 3 * dots)
        rr += 5 * smudge - 11 * grime
    if k == 11:
        ink = plate() * (1 - 0.3 * dots - 0.08 * patina)
        rgb = tint(rgb, (202, 203, 193), ink)
        height += 0.135 * cv2.GaussianBlur(ink, (0, 0), 0.72)
        me *= 1 - ink * 0.8
        rr += 41 * ink
    if k == 15:
        # Two interwoven sets of twisted wire bundles, hose axis = U.
        x = 2 * np.pi * (U * 24 + V * 34)
        y = 2 * np.pi * (U * 24 - V * 34)
        even = 0.5 + 0.5 * np.cos(x) * np.cos(y)
        cx, cy = np.cos(x * 2), np.cos(y * 2)
        wires = 0.18 * lerp(np.cos(x * 6), np.cos(y * 6), even)
        mesh = 0.55 * lerp(cx, cy, even) + 0.22 * (cx + cy) + wires
        height += 0.42 * mesh
        rgb += nrgb(24 * mesh)
        ao -= sstep(-mesh) * 67
        rr += mesh * 13
    nx = -cv2.Sobel(height, cv2.CV_32F, 1, 0, scale=0.125)
    ny = cv2.Sobel(height, cv2.CV_32F, 0, 1, scale=0.125)
    normal = np.stack([nx, ny, np.ones_like(height)], -1)
    normal *= 1 / np.linalg.norm(normal, axis=-1, keepdims=True)
    comp = np.stack([ao, rr, me], -1)
    return rgb, comp, 127.5 * (1 + normal)


def nrgb(x):
    return x[..., None]


def build():
    atlas = np.zeros((3, H, W, 3), np.uint8)
    for k in range(16):
        x = (k % 4) * N
        y = (k // 4) * N
        for layer, arr in enumerate(cell(k)):
            atlas[layer, y : y + N, x : x + N] = np.clip(0.5 + arr, 0, 255).astype("uint8")
    for name, arr in zip(["ALBD", "COMP", "NORM"], atlas):
        Image.fromarray(arr).save(BASE / (name + ".png"), compress_level=4)
    print("Atlas built", flush=True)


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
        assert struct.unpack_from("<I", dds, 28) == (12,)
        assert dds[84:88] == dict(ALBD=b"DX10", COMP=b"DXT1", NORM=b"BC5S")[name]
        if name == "ALBD":
            assert struct.unpack_from("<I", dds, 128) == (98,)
        fn = OUT / ("RR17_BAY_" + name + ".PNG.DDS")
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
        description="Build the C-17 gear bay PBR atlas and ASOBO texture assets"
    )
    g = p.add_mutually_exclusive_group()
    g.add_argument("--dds-only", action="store_true")
    g.add_argument("--png-only", action="store_true")
    a = p.parse_args()
    if not a.dds_only:
        build()
    if not a.png_only:
        encode()
