"""Check the DDS headers, complete mip chains and native signed BC5 contents.
Invoked by review.py using the generated texture directory.
"""

import json
import os
import struct
from pathlib import Path

import numpy as np
from PIL import Image

BASE = Path(os.environ["GEAR_WORK"]) / "materials"
BASE.mkdir(exist_ok=True, parents=True)


def unpack_signed_block(blob, width, height):
    """Two independent signed BC4 channels per block. Input count divisible by 4."""
    b = np.frombuffer(blob, np.uint8).reshape(-1, 2, 8)
    signed = b.view(np.int8).astype(np.float32).clip(-127, 127)
    a, c = signed[:, :, 0], signed[:, :, 1]
    codes = np.empty((*a.shape, 8), np.float32)
    codes[:, :, 0] = a
    codes[:, :, 1] = c
    for i in range(2, 8):
        interp = ((8 - i) * a + (i - 1) * c) / 7
        alternate = ((6 - i) * a + (i - 1) * c) / 5 if i < 6 else 127 * (-1 if i == 6 else 1)
        codes[:, :, i] = np.where(a > c, interp, alternate)
    word = np.zeros_like(a, dtype=np.uint64)
    for k in range(6):
        word |= b[:, :, k + 2].astype(np.uint64) << (8 * k)
    out = np.empty((b.shape[0], 4, 4, 2), dtype=np.float32)
    for p in range(16):
        idx = (word >> (3 * p)) & 7
        out[:, p // 4, p % 4, :] = np.take_along_axis(codes, idx[:, :, None].astype(int), axis=2)[
            :, :, 0
        ]
    return (
        out.reshape(height // 4, width // 4, 4, 4, 2)
        .transpose(0, 2, 1, 3, 4)
        .reshape(height, width, 2)
    )


def check():
    for name in ["NORM", "COMP", "ALBD"]:
        png = np.array(Image.open(BASE / (name + ".png")), dtype="f")
        fn = BASE / "export" / ("RR17_BAY_" + name + ".PNG.DDS")
        assert json.loads(Path(str(fn) + ".json").read_bytes())["Version"] == 2
        b = fn.read_bytes()
        h, w = struct.unpack_from("<II", b, 12)
        assert (w, h) == (2048, 2048) and struct.unpack_from("<I", b, 28)[0] == 12
        assert b[84:88] == dict(NORM=b"BC5S", COMP=b"DXT1", ALBD=b"DX10")[name]
        offset = 148 if name == "ALBD" else 128
        step = 8 if name == "COMP" else 16
        assert len(b) - offset == sum(
            max(1, w >> (m + 2)) * max(1, h >> (m + 2)) * step for m in range(12)
        )
        print(name, "all mipmaps accounted for")
        if name == "NORM":
            decoded = unpack_signed_block(b[128 : 128 + w * h], w, h)
            expected = (png[:, :, :2] - 127.5) * np.array([127 / 127.5, -127 / 127.5], dtype="f")
            for channel, label in enumerate("XY"):
                ref = expected[:, :, channel]
                raw = decoded[:, :, channel]
                flat = raw[np.abs(ref) < 1.5]
                mae = np.mean(np.abs(ref - raw))
                corr = np.corrcoef(ref.ravel(), raw.ravel())[0, 1]
                print(
                    f"  BC5S {label} range [{raw.min():.1f}, {raw.max():.1f}] flat mean {flat.mean():.4f}, abs error {mae:.3f}, correlation {corr:.5f}"
                )
                assert (
                    abs(flat.mean()) < 1
                    and mae < 2
                    and corr > 0.92
                    and raw.min() < -15
                    and raw.max() > 15
                )
            for tile in [0, 2, 4, 6, 8, 11, 15]:
                y = (tile // 4) * 512
                x = (tile % 4) * 512
                region = decoded[y + 32 : y + 480, x + 32 : x + 480]
                print("  cell", tile, "XY RMS", np.sqrt(np.mean(region**2, axis=(0, 1))))
            assert np.sqrt(np.mean(decoded[544:992, 1056:1504] ** 2)) < 1
        else:
            dds = np.array(Image.open(fn).convert("RGB"), dtype="f")
            mae = np.mean(np.abs(dds - png), axis=(0, 1))
            print("  RGB mean absolute errors", mae)
            assert mae.max() < 6


if __name__ == "__main__":
    check()
