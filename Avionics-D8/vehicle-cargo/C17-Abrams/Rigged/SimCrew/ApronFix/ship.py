"""Stage the final crew, vehicle, EFB and audio delta against the local Abrams baseline.

No intermediate pedestrian SimObjects are included in the final delta.
"""
import json, sys
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent))
import cab
from pack import AIR,PKG,MODEL,XML,LAY,NAMES,read,sha,SRC
from release import EFB, SOUND, LATCH, WAV, baseline

STAGE=ROOT/'stage'
BASE=ROOT.parent/'stage'
WASM=PKG/'modules/rr17_marshaller.wasm'
CHANGED=(MODEL/NAMES[0],MODEL/'RR17Cockpit.bin',MODEL/NAMES[1],MODEL/'C17int_LOD01.bin',XML,WASM)

MEDIA=(EFB,SOUND,LATCH,WAV)

def save(path,data):
    assert ROOT in path.resolve().parents and not path.is_symlink()
    if isinstance(data,dict):
        data=json.dumps(data,allow_nan=False,ensure_ascii=False,separators=(',',':')).encode()
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists() or path.read_bytes()!=data:
        path.write_bytes(data)


def build():
    if not __debug__ or (ROOT/'backup').exists():
        raise RuntimeError('Use an uninstalled build directory and enable assertions')
    old=baseline()
    intermediate=read(ROOT.parent/'changes.json')
    for path in (*CHANGED[:-1],*MEDIA,LAY):
        entry=intermediate[path.as_posix()]
        assert entry['before']==old.get(path),path
        assert sha(BASE/path)==entry['after'],path
    for path in MEDIA:
        save(STAGE/path,(BASE/path).read_bytes())
    textures=cab.texture_files()
    assert len(textures)==8 and all(p.parent==AIR/'Texture' and p.name.startswith('RR17_CAB_') for p in textures)
    ET.parse(STAGE/XML)
    for model,buf in zip(CHANGED[0:4:2],CHANGED[1:4:2]):
        g=read(STAGE/model)
        b,=g['buffers']
        assert b['uri']==buf.name and b['byteLength']==(STAGE/buf).stat().st_size
        refs={image['uri'] for image in g['images']}
        assert all(p.name in refs for p in textures if p.suffix=='.DDS')
    module=(ROOT/'marshal'/WASM.name).read_bytes()
    assert b'RR17_Aircrew_' not in module
    assert module[:8]==b'\0asm\1\0\0\0'
    save(STAGE/WASM,module)
    for rel,source in textures.items():
        save(STAGE/rel,source.read_bytes())
    layout=read(SRC/LAY)
    entries=layout['content']
    byname={row['path'].casefold():row for row in entries}
    assert len(byname)==len(entries)
    release=(*CHANGED,*MEDIA,*textures,LAY)
    for path in release[:-1]:
        name=path.relative_to(PKG).as_posix()
        if old.get(path) is None:
            assert name.casefold() not in byname
            row={'path':name}
            byname[name.casefold()]=row
            entries.append(row)
        else:
            row=byname[name.casefold()]
            assert row['path']==name
        info=(STAGE/path).stat()
        assert info.st_size>0
        row.update(size=info.st_size,date=116444736000000000+info.st_mtime_ns//100)
    save(STAGE/LAY,layout)
    assert {p.relative_to(STAGE) for p in STAGE.rglob('*') if p.is_file()}==set(release)
    delta={p.as_posix():dict(before=old.get(p),after=sha(STAGE/p)) for p in release}
    assert len(delta)==19
    for path,pair in delta.items():
        assert pair['before']!=pair['after'],path
    save(ROOT/'changes.json',delta)
    print(f"Staged {len(delta)} paths against CrewRigid for offline review.")

if __name__=='__main__':
    build()
