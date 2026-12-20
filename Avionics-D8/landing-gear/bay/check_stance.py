"""Check the generated XML, floor and live gear paths on every selected exterior."""

import itertools
import re
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from model import AIR, MODELS, SOURCE, Model

POSE = (84, 98, 98)
HEIGHT = 12.08


def test_rpn(text, num):
    code, yes, no = re.fullmatch(
        r"(.+) if\{ (\d+) \} els\{ \(A:GEAR ANIMATION POSITION:(\d), Percent\) \}", text
    ).groups()
    assert int(no) == num and int(yes) == POSE[num]
    tokens = (
        code.replace("(A:PLANE IN PARKING STATE, Bool)", "parking")
        .replace("(A:CAMERA STATE, Enum)", "cam")
        .split()
    )
    for cam, parking in itertools.product(range(34), [False, True]):
        stack = []
        for token in tokens:
            if token in ("cam", "parking"):
                stack.append(cam if token == "cam" else parking)
            elif token in ("==", "or"):
                a, b = stack.pop(), stack.pop()
                stack.append(a == b if token == "==" else bool(a or b))
            else:
                stack.append(int(token))
        assert stack == [parking or cam in (11, 12, 19)]
        for key in range(201):
            result = int(yes) * 2 if stack[0] else key
            if not parking and cam not in (11, 12, 19):
                assert key == result
            else:
                assert result == POSE[num] * 2


def check(model):
    path = SOURCE / AIR / Path(model).with_suffix(".xml")
    xml = ET.parse(path)
    for i, letter in enumerate("clr"):
        (el,) = xml.findall(f'.//Component[@ID="GEARS"]/UseTemplate[ANIM_NAME="{letter}_gear"]')
        assert el.attrib == {"Name": "ASOBO_GT_Anim_Code"} and el.findtext("ANIM_LENGTH") == "100"
        test_rpn(el.findtext("ANIM_CODE"), i)
    m = Model(SOURCE, model)
    rubber = m.material("RR17_RUBBER")
    depths = []
    for j in (54, 480, 482, 493, 495, 509, 511, 522, 524):
        _, triangles, materials = m.unpack(j)
        slots = np.unique(triangles[materials == rubber])
        n = 2 if j in (54, 482, 495, 511, 524) else 1
        assert len(slots) == n * 39 * 65
        pct = POSE[0 if j == 54 else (1 if j < 505 else 2)]
        p = m.geo(j, m.pose(2 * pct))[0][slots].reshape(n, -1, 3)
        depths.extend(-12 * (p[:, :, 1].min(axis=1) / 0.3048 + HEIGHT))
    assert len(depths) == 14 and min(depths) > 0.25 and max(depths) < 1.15
    lips = [
        12 * (m.geo(j, m.pose(2 * pct))[0][:, 1].min() / 0.3048 + HEIGHT)
        for j, pct in zip((355, 41), POSE[1:], strict=True)
    ]
    assert min(lips) > 21 and max(lips) < 23
    print(
        "PASS",
        model,
        "14 tire depths (in)",
        np.round(depths, 2),
        "door lips (in)",
        np.round(lips, 2),
    )


if __name__ == "__main__":
    cfg = (SOURCE / AIR / "flight_model.cfg").read_bytes()
    assert re.findall(rb"(?im)^static_cg_height[ \t]*=[ \t]*([\d.]+)", cfg) == [b"12.08"]
    for name in MODELS:
        check(name)
    print("PASS 201 gear keys, 34 camera states and both parking states")
