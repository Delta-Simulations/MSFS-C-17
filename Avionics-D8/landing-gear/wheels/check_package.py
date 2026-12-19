"""Read-only audit of the wheel delta, relative to the snapshot used for building."""

import json
import re
import struct
from pathlib import Path

import numpy as np
from build import AIR, GROUPS, MODELS, ROOT, SOURCE, STAGE, sha
from PIL import Image


def audit():
    changes = json.loads((ROOT / "changes.json").read_bytes())
    assert len(changes) == 11 + 2 * len(MODELS) and set(changes) == {
        p.relative_to(STAGE).as_posix() for p in STAGE.rglob("*") if p.is_file()
    }
    for rel, entry in changes.items():
        assert sha(SOURCE / rel) == entry["before"] and sha(STAGE / rel) == entry["after"], rel

    def layout(path):
        files = json.loads((path / "layout.json").read_bytes())["content"]
        listing = {item["path"]: item for item in files}
        assert len(files) == len(listing) == len(set(x.lower() for x in listing))
        return listing

    before, after = layout(SOURCE), layout(STAGE)
    assert set(before) <= set(after) and len(after) == len(before) + 10
    for rel, data in after.items():
        if rel not in changes:
            assert data == before[rel]
        else:
            st = (STAGE / rel).stat()
            assert (
                data["size"] == st.st_size
                and data["date"] == st.st_mtime_ns // 100 + 116444736000000000
            )
    print("PASS", len(changes), "pinned files, 10 new layout entries, unchanged unrelated entries")
    texfiles = {Path(x).name for x in changes if x.endswith(".DDS")}
    assert len(texfiles) == 5
    for tex in sorted(texfiles):
        path = STAGE / AIR / "Texture" / tex
        blob = path.read_bytes()
        assert blob[:4] == b"DDS "
        h, w = struct.unpack_from("<II", blob, 12)
        assert (w, h) == ((4096, 2048) if "RUBBER" in tex else (2048, 2048))
        mips = struct.unpack_from("<I", blob, 28)[0]
        assert mips == max(w, h).bit_length()
        encoding = blob[84:88]
        assert encoding in [b"DX10", b"BC5S", b"DXT1"]
        if encoding == b"DX10":
            assert struct.unpack_from("<I", blob, 128)[0] == 98
        bs = 8 if encoding == b"DXT1" else 16
        expected = 148 if encoding == b"DX10" else 128
        for n in range(mips):
            expected += ((max(1, w >> n) + 3) // 4) * ((max(1, h >> n) + 3) // 4) * bs
        assert expected == len(blob)
        info = json.loads(Path(str(path) + ".json").read_bytes())
        assert info["Version"] == 2 and "FL_BITMAP_MIPMAP" in info["Flags"]
        assert ("COMP" in tex) == ("FL_BITMAP_METAL_ROUGH_AO_DATA" in info["Flags"])
        assert ("NORM" in tex) == ("FL_BITMAP_TANGENT_DXT5N" in info["Flags"])
        assert (
            blob
            == (
                ROOT / ("materials" if "RUBBER" in tex else "hardware") / "export" / tex
            ).read_bytes()
        )
        if "WHEEL" in tex:
            rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.int16)
            ref = np.asarray(
                Image.open(
                    ROOT / "hardware" / ("ALBD.png" if "ALBD" in tex else "COMP.png")
                ).convert("RGB"),
                dtype=np.int16,
            )
            assert np.mean(abs(rgb - ref), axis=(0, 1)).max() < 5
        print("PASS", tex, w, h, encoding.decode("ascii"), mips, "mips")
    cfg = (SOURCE / AIR / "aircraft.cfg").read_text(encoding="utf8", errors="replace")
    variants = re.split(r"(?im)^\s*\[FLTSIM\.\d+\]", cfg)[1:]
    assert variants
    active = set()
    for v in variants:

        def field(key):
            match = re.search(r"(?im)^\s*" + key + r"[ \t]*=[ \t]*([^;\r\n]*)", v)
            if match is None:
                return ""
            value = match[1].strip().strip('"')
            if "/" in value or "\\" in value or ":" in value:
                raise ValueError(f"Unexpected {key} folder")
            return value

        model = "model" + ("." + field("model") if field("model") else "")
        if model.lower() not in {m.partition("/")[0].lower() for m in MODELS}:
            continue
        active.add(model.lower())
        if not field("texture"):
            continue  # This livery already uses the common texture folder.
        liver = SOURCE / AIR / ("texture." + field("texture"))
        fall = (liver / "texture.cfg").read_text(encoding="utf8", errors="replace")
        assert re.search(r"(?im)^\s*fallback\.\d+\s*=\s*\.\.[\\/]texture\s*$", fall), liver
        assert not any((liver / t).exists() for t in texfiles)
    assert {m.partition("/")[0].lower() for m in MODELS} == active
    print("PASS common texture fallback for supported liveries across", len(active), "exteriors")
    ext = set()
    for model in MODELS:
        path = STAGE / AIR / model
        g = json.loads(path.read_bytes())
        orig = json.loads((SOURCE / AIR / model).read_bytes())
        raw = (path.parent / g["buffers"][0]["uri"]).read_bytes()
        baseline = (SOURCE / AIR / Path(model).with_suffix(".bin")).read_bytes()
        assert raw.startswith(baseline)
        assert g["nodes"] == orig["nodes"] and g["animations"] == orig["animations"]
        assert len(g["materials"]) == len(orig["materials"]) + 2
        assert {im["uri"] for im in g["images"][-5:]} == texfiles
        ext.add(raw[len(baseline) :])
        for m, normal in zip(g["materials"][-2:], [True, False]):

            def image(slot):
                ref = g["textures"][slot["index"]]["extensions"]["MSFT_texture_dds"]["source"]
                return g["images"][ref]["uri"]

            pbr = m["pbrMetallicRoughness"]
            assert image(pbr["baseColorTexture"]) == m["name"] + "_ALBD.PNG.DDS"
            assert (
                image(pbr["metallicRoughnessTexture"])
                == image(m["occlusionTexture"])
                == m["name"] + "_COMP.PNG.DDS"
            )
            if normal:
                assert image(m["normalTexture"]) == m["name"] + "_NORM.PNG.DDS"
        used = set()
        for pair in GROUPS:
            for node in pair:
                ps = g["meshes"][g["nodes"][node]["mesh"]]["primitives"]
                idx = g["accessors"][ps[0]["indices"]]
                assert idx["count"] <= 65535
                view = g["bufferViews"][idx["bufferView"]]
                start = view["byteOffset"] + idx["byteOffset"]
                tri = np.frombuffer(raw, "<u2", count=idx["count"], offset=start)
                va = g["accessors"][ps[0]["attributes"]["POSITION"]]
                used.add(va["byteOffset"])
                assert len(np.unique(tri)) == va["count"]
                for j, p in enumerate(ps):
                    q = p["extras"]["ASOBO_primitive"]
                    offset = q.get("StartIndex", 0)
                    stream = tri[offset : offset + q["PrimitiveCount"] * 3]
                    assert g["materials"][p["material"]]["name"] == (
                        "RR17_WHEEL" if j else "RR17_RUBBER"
                    )
                    if not j:
                        cut = stream.max()
                    else:
                        assert stream.min() > cut
        assert len(used) == 9
    assert len(ext) == 1
    print(
        "PASS independent original binaries, shared wheel replacements, material assignments and spin pairs"
    )


if __name__ == "__main__":
    audit()
