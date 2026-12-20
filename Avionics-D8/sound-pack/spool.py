"""Engine curves for Charleston WaveData. Use only the existing local recordings."""
from xml.etree import ElementTree as ET

# The inlet pitch rises faster than the aft rush. The starter tracks core
# speed while the other layers track N1, including manual thrust reductions.
CURVES = {
    "inlet": (
        [(0,.42),(4,.47),(10,.59),(15,.72),(20,.84),(30,.94),(45,1.055),(62,1.215),(78,1.415),(89,1.545),(98,1.64),(110,1.70)],
        [(0,0),(2,0),(9,15),(15,29),(20,40),(32,47),(48,55),(62,65),(78,76),(90,84),(100,87),(110,88)]),
    "aft": (
        [(0,.49),(10,.58),(20,.685),(40,.77),(60,.855),(75,.93),(88,1.02),(98,1.085),(110,1.12)],
        [(0,0),(6,0),(20,4),(35,10),(48,18),(60,31),(72,52),(82,73),(90,86),(98,94),(110,96)]),
    "cabin": (
        [(0,.43),(6,.50),(12,.58),(20,.68),(30,.734),(45,.795),(60,.868),(74,.964),(85,1.064),(94,1.145),(101,1.185),(110,1.21)],
        [(0,0),(3,0),(10,16),(15,27),(20,39),(28,46),(42,52),(55,59),(68,71),(78,82),(87,92),(96,98),(110,99)]),
    "starter": (
        [(0,.40),(8,.50),(18,.665),(28,.815),(38,.97),(48,1.12),(57,1.21),(110,1.25)],
        [(0,0),(3,2),(10,23),(18,49),(28,63),(36,53),(44,31),(51,11),(57,0),(110,0)])
}


def tune(root):
    seen = set()
    for sound in root.iter("Sound"):
        name = sound.get("FileName", "")
        if not name.startswith("rr17_") or name[-1:] not in ("1","2","3","4"):
            continue
        role, i = name[5:-1], name[-1]
        if role not in CURVES:
            continue
        view = sound.get("ViewPoint")
        key = role, i, view
        assert key not in seen and sound.get("Continuous") == "true"
        seen.add(key)
        for tag, pts in zip(("PitchCurve","VolumeCurve"), CURVES[role]):
            curve, = sound.findall(tag)
            assert curve.get("Index") == i and curve.get("Units").lower() == "percent"
            assert curve.get("SimVar") == ("TURB ENG N2" if role=="starter" else "TURB ENG N1")
            if role=="starter" and view=="Inside" and tag=="VolumeCurve":
                pts = [(0,0),(4,3),(12,32),(20,51),(29,59),(38,45),(47,21),(54,5),(57,0),(110,0)]
            assert all(a[0]<b[0] for a,b in zip(pts,pts[1:]))
            curve[:] = [ET.Element("Point",SimValue=str(x),Output=str(y)) for x,y in pts]
    assert seen == {(r,str(i),v) for i in range(1,5) for v,roles in [
        ("Inside",("starter","cabin")),("Outside",("inlet","aft","starter"))] for r in roles}
