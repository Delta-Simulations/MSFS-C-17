"""Create the intermediate motion rig. Only ApronFix/ship.py emits a review delta."""
from xml.etree import ElementTree as ET
import diesel
import foley
import native_people
from pack import ROOT, OUT, SRC, FULL, PKG, AIR, MODEL, XML, EFB, LAY, NAMES, read, sha, save

BASE = "30eda68e8e643ec7cb062ba553ede4d83eda8e7a47836a48b3c293b0967bf252"
CREW_HASH = "4b01f8cb70e5da7009e0f5fdc72d366e49272dd17c612b6dcc53fb71fc8e0743"
FULL_HASH = "8c29f64f0a0bcf2a70942e8a8fb9f9ecace62f894ceaed084a9d1c22066b4367"
SOUND = AIR / 'Sound' / 'sound.xml'
WAV = SOUND.with_name('RR17_OSHKOSH_DIESEL.wav')
LATCH = SOUND.with_name('RR17_M1_LATCH.wav')
VISUAL = (MODEL/NAMES[0], MODEL/'RR17Cockpit.bin', MODEL/NAMES[1],
          MODEL/'C17int_LOD01.bin', XML)
CHANGED = (*VISUAL, EFB, SOUND, LATCH)


def baseline():
    crew = SRC.parent / 'changes.json'
    full = FULL.parent / 'changes.json'
    assert sha(crew) == CREW_HASH and sha(full) == FULL_HASH, "Unexpected original manifest"
    c, f = read(crew), read(full)
    assert set(c) == {x.as_posix() for x in (*VISUAL, LAY)}
    assert c[LAY.as_posix()]['after'] == BASE
    old = {}
    for path in (*CHANGED, LAY):
        source, index = (FULL, f) if path in (EFB, SOUND, LATCH) else (SRC, c)
        old[path] = index[path.as_posix()]['after']
        assert sha(source/path) == old[path], f"Wrong source version of {path}"
    old[WAV] = None
    return old


def package_layout(motion_files):
    layout = read(SRC/LAY)
    entries = layout['content']
    lookup = {(PKG / e['path']).as_posix().casefold():e for e in entries}
    assert len(lookup) == len(entries)
    additions = (WAV, *motion_files)
    assert not any(path.as_posix().casefold() in lookup for path in additions)
    for path in (*CHANGED, *additions):
        rel = path.relative_to(PKG).as_posix()
        if path in additions:
            entry = {'path':rel}
            entries.append(entry)
        else:
            entry = lookup[path.as_posix().casefold()]
            assert rel == entry['path'], rel
        info = (OUT/path).stat()
        assert info.st_size > 0
        entry.update(size=info.st_size, date=116444736000000000 + info.st_mtime_ns // 100)
    save(OUT/LAY, layout)


def build():
    if not __debug__ or (ROOT/'backup').exists():
        raise RuntimeError('Use a fresh build directory with Python assertions enabled')
    before = baseline()
    motion_files = native_people.build()
    before.update(dict.fromkeys(motion_files))
    release = (*CHANGED, WAV, *motion_files, LAY)
    for rel in (*VISUAL, EFB):
        p = OUT/rel
        assert p.is_file() and OUT in p.resolve().parents and sha(p) != before[rel], rel
    assert diesel.TRIGGER.encode() in (OUT/XML).read_bytes(), 'Missing diesel trigger in behavior'
    ET.parse(OUT/XML)
    assert b'STAGED' in (OUT/EFB).read_bytes(), 'Missing EFB staging panel'

    media = diesel.build()
    assert set(media) == {SOUND.name, WAV.name}
    # Replace the existing single-shot cue in place. The original file is
    # a fixed dependency so installer backup and restore cover it as well.
    media[LATCH.name] = foley.latch_wav()
    assert len(media[LATCH.name]) == (FULL/LATCH).stat().st_size
    cues = ET.fromstring(media[SOUND.name]).findall('./SimVarSounds/Sound')
    assert sum(c.get('FileName') == LATCH.stem and c.get('LocalVar') == 'RR17_M1_CLINK'
               for c in cues) == 1
    for path in (SOUND, WAV, LATCH):
        save(OUT/path, media[path.name])
    package_layout(motion_files)
    delta = {p.as_posix():dict(before=before[p],after=sha(OUT/p)) for p in release}
    assert len(delta) == len(release) and all(e['before'] != e['after'] for e in delta.values())
    assert {p.relative_to(OUT) for p in OUT.rglob('*') if p.is_file()} == set(release)
    save(ROOT/'changes.json', delta)
    print(f"Prepared {len(delta)} offline inputs for ApronFix.")


if __name__ == '__main__':
    build()
