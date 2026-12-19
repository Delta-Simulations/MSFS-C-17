"""Build a simulator-only GRP overlay from the FAA's 56-day Digital Obstacle File.
Usage: python build-obstacles.py DOF_261122.zip VO.js
Source: https://aeronav.faa.gov/Obst_Data/DOF_261122.zip
No network access, coordinates in decimal degrees, top elevations in feet MSL.
"""
import argparse
import collections
import hashlib
import json
import math
import pathlib
import zipfile

ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
US = {"US", "PR", "VI", "GU", "AS", "MP"}
SOURCES = {"DOF_261122.zip": "fd02bd9da77d9edaa64abe8282f4d11894d76ab0a69103de177676ec0401c8de"}


def encode(n):
    if not 0 <= n < 262144:
        raise ValueError(n)
    return ABC[n >> 12] + ABC[(n >> 6) & 63] + ABC[n & 63]


def coord(x):
    deg, minute, sec = map(float, x[:-1].split())
    if not (0 <= minute < 60 and 0 <= sec < 60 and x[-1] in "NSEW"):
        raise ValueError(x)
    return (deg + minute / 60 + sec / 3600) * (-1 if x[-1] in "SW" else 1)


def kind(t):
    if "TWR" in t or "TOWER" in t:
        return 1
    if t in {"BLDG", "BUILDING"}:
        return 2
    if t in {"CATENARY", "WIRE", "CABLE"}:
        return 3
    if "MOBILE" in t:
        return 4
    return 0 if not t or "UNK" in t else 5


def build(source, target):
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if digest != SOURCES.get(source.name):
        raise ValueError("Check FAA edition, format and checksum before updating SOURCES")
    tiles = collections.defaultdict(list)
    count = skipped = 0
    with zipfile.ZipFile(source) as z, z.open("DOF.DAT") as data:
        date = next(data).decode().split("=")[-1].strip()
        for _ in range(3):
            next(data)
        for raw in data:
            line = raw.decode("latin1")
            if line[12:14] not in US:
                continue
            try:
                lat, lon = coord(line[35:47]), coord(line[48:61])
                top = int(line[89:94])
                if not (-90 <= lat < 90 and -180 <= lon < 180 and -1024 <= top < 30000):
                    raise ValueError()
            except ValueError:
                skipped += 1
                continue
            a, b = math.floor(lat), math.floor(lon)
            tiles[f"{a},{b}"].append(encode(int((lat - a) * 262144)) +
                                      encode(int((lon - b) * 262144)) +
                                      encode((top + 1024) * 8 + kind(line[62:80].strip())))
            count += 1
    if count < 600000 or skipped > 100:
        raise ValueError((count, skipped))
    payload = dict(edition=date, count=count, cells={k: "".join(v) for k, v in tiles.items()})
    target.write_bytes(("// FAA DOF, simulation only. Static US coverage. Not for navigation.\n"
                        "window.rr17VO=" + json.dumps(payload, separators=(",", ":")) + ";\n").encode())
    print(f"FAA {date}: {count} records, {skipped} excluded, {len(tiles)} cells, {target.stat().st_size} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=pathlib.Path)
    parser.add_argument("target", type=pathlib.Path)
    args = parser.parse_args()
    build(args.source, args.target)
