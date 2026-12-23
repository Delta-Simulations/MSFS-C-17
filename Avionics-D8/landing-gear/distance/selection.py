"""Model selection and conservative retraction visibility for the three exteriors."""

import re
import xml.etree.ElementTree as ET

from repack import read

# The top of each strut subtree and the fixed inner-well furnishings.
# No animated doors, exterior skins, lights, payloads or controls.
STOW = (60, 503, 532, 656, 657, 658, 659, 683, 684, 685)
KEEP = [
    "(A:SIM ON GROUND, Bool)",
    "(A:PLANE IN PARKING STATE, Bool)",
    *[f"(A:CAMERA STATE, Enum) {c} ==" for c in (11, 12, 19)],
    "(A:GEAR HANDLE POSITION, Bool)",
    *[f"(A:GEAR ANIMATION POSITION:{i}, Percent) 0 !=" for i in range(3)],
    *[f"(A:GEAR {k} POSITION, Percent) 0 !=" for k in ("CENTER", "LEFT", "RIGHT")],
]


def below(nodes, i):
    yield i
    for j in nodes[i].get("children", []):
        yield from below(nodes, j)


def exterior(src, g, path):
    name = path.stem
    a = src.decode("utf-8")
    expected = [
        "C-17_Landing _Gear_Post_Front",
        "Cylinder233.002",
        "Cylinder233",
        "RR17_BAY_MAIN_L",
        "RR17_BAY_NOSE_L",
        "RR17_BAY_MAIN_R",
        "RR17_BAY_NOSE_R",
        "RR17_D2_WELL_NOSE_CEILING",
        "RR17_D2_WELL_MAIN_L",
        "RR17_D2_WELL_MAIN_R",
    ]
    if [g["nodes"][i]["name"] for i in STOW] != expected:
        raise ValueError("Unrecognized gear hierarchy")
    assert len(ET.fromstring(src).find("LODS")) == 1
    assert ET.fromstring(src).find("LODS/LOD").get("ModelFile") == path.name
    lod = (
        f'<LODS>\r\n\t\t<LOD minSize="60" ModelFile="{name}.gltf" />\r\n'
        f'\t\t<LOD minSize="0" ModelFile="{name}_GearLOD.gltf" />\r\n\t</LODS>'
    )
    a, n = re.subn(r"<LODS>.*?</LODS>", lambda m: lod, a, flags=re.S)
    assert n == 1
    marker = '\t\t<Component ID="GEARS">'
    assert a.count(marker) == 1 and "RR17_Stowed_" not in a
    code = KEEP[0] + "".join(" " + q + " or" for q in KEEP[1:])
    nn = g["nodes"]
    extra = ["\t\t<!-- Only cull enclosed running gear at full retraction in flight. -->"]
    for i in STOW:
        node = nn[i]["name"]
        assert nn[i]["extensions"]["ASOBO_unique_id"]["id"] == node
        assert sum(n["name"] == node for n in nn) == 1 and f'Node="{node}"' not in a
        assert all("door" not in nn[k]["name"].lower() for k in below(nn, i))
        extra.extend(
            [
                f'\t\t<Component ID="RR17_Stowed_{i}" Node="{node}">',
                '\t\t\t<UseTemplate Name="ASOBO_GT_Visibility_Code">',
                f"\t\t\t\t<VISIBILITY_CODE>{code}</VISIBILITY_CODE>",
                "\t\t\t</UseTemplate>",
                "\t\t</Component>",
            ]
        )
    return a.replace(marker, "\r\n".join(extra + [marker])).encode("utf-8")


def visible(s, values):
    stack = []
    for token in re.findall(r"\(A:[^)]*\)|\S+", s):
        if token.startswith("(A:"):
            stack.append(values.get(token, 0))
        elif token.isdigit():
            stack.append(int(token))
        else:
            b = stack.pop()
            a = stack.pop()
            stack.append({"or": bool(a or b), "==": a == b, "!=": a != b}[token])
    assert len(stack) == 1
    return stack[0]


def controls(path, source, dest):
    new = ET.parse(dest / path)
    gates = [e for e in new.iter("Component") if e.get("ID", "").startswith("RR17_Stowed_")]
    assert len(gates) == len(STOW)
    g = read((dest / path).with_suffix(".gltf"))
    assert {e.get("Node") for e in gates} == {g["nodes"][i]["name"] for i in STOW}
    for e in gates:
        code = e.find("UseTemplate/VISIBILITY_CODE").text
        for cam in (2, 3, 11, 12, 19):
            assert visible(code, {"(A:CAMERA STATE, Enum)": cam}) == (cam in (11, 12, 19))
        for expr in KEEP:
            key = expr.split(")")[0] + ")"
            if "CAMERA" not in key:
                assert visible(code, {key: 1}) and visible(code, {key: 0.001})
        for x in (0, 0.0001, 1, 35, 76, 99, 100):
            for i in range(3):
                assert visible(code, {f"(A:GEAR ANIMATION POSITION:{i}, Percent)": x}) == (x > 0)
    assert [v.attrib for v in new.find("LODS")] == [
        {"minSize": "60", "ModelFile": path.stem + ".gltf"},
        {"minSize": "0", "ModelFile": path.stem + "_GearLOD.gltf"},
    ]
    original = (source / path).read_bytes().split(b"<Behaviors>", 1)[1]
    current = (dest / path).read_bytes().split(b"<Behaviors>", 1)[1]
    assert (
        original
        == current.split(b"\t\t<!-- Only cull", 1)[0]
        + b'\t\t<Component ID="GEARS">'
        + current.split(b'\t\t<Component ID="GEARS">', 1)[1]
    )
    print("PASS retraction, transition, parking, ground, hangar and existing tire rules", path.name)
