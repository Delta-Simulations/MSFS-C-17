"""Build a five-file local patch for the Charleston 8K inlet-2 installation."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import time
from xml.etree import ElementTree as ET

D8 = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D8/'sound-pack'))
from spool import tune

pack = 'rr17-charleston-8k/'
air = pack+'SimObjects/Airplanes/RR17_Charleston_8K/'
ext = air+'model.RR17CH/RR17CH'
sound = air+'sound/sound.xml'
layout = pack+'layout.json'
base = 'deltasimulations-c17/SimObjects/Airplanes/C17/model/C17'
sha = lambda b: hashlib.sha256(b).hexdigest()


def build(community, dest):
    assert community.name=='Community' and not dest.exists()
    assert not any(p.lower()=='community' for p in dest.parts)
    expected = {
        ext+'.bin':'cff5e1acf3a994adf356cc6b07265e5d11b6b1a66b3cb02d7317a5a1e2cb93c8',
        ext+'.gltf':'3a2787555421add00f7066b9f2ae368a3e4a9bb187ebe0f6e78e38eccc908807',
        ext+'.xml':'dbdd91c71e109dc379046e778076195fbf4268927ba42731cc275773eb04612b',
        sound:'f63b9252f7b15bf2f821005df019f4ba12a72afffc1a52ad0dd6342248bb1b32',
        layout:'e51748eb6c537d75448514f1f58c42675e17945ebf67ec8d26828725c9508e21'}
    for k,h in expected.items():
        assert sha((community/k).read_bytes())==h,k
    binary=(community/(base+'.bin')).read_bytes()
    assert sha(binary)=='f7c07239dc33276b9f5af9653071cc57375c53ac346804a0c270842f63df8ae1'
    assert sha((community/(base+'.gltf')).read_bytes())=='664272c767f4821b386709065399f1e37302f6d54f57e8a7365fc59dba1e6a93'
    code = """
    const fs=require('node:fs'),upgrade=require('./fans-v31.cjs');
    const model=JSON.parse(fs.readFileSync(process.argv[1]));
    const xml=upgrade(fs.readFileSync(process.argv[2],'utf8'),model);
    process.stdout.write(JSON.stringify({xml,model}));
    """
    result=json.loads(subprocess.check_output(['node','-e',code,community/(base+'.gltf'),community/(ext+'.xml')],cwd=D8/'paint-8k'))
    tree=ET.parse(community/sound)
    tune(tree.getroot())
    ET.indent(tree,space='  ')
    data={ext+'.bin':binary,ext+'.gltf':json.dumps(result['model'],separators=(',',':')).encode(),
          ext+'.xml':result['xml'].encode(),sound:ET.tostring(tree.getroot(),encoding='utf-8',xml_declaration=True)}
    ET.fromstring(data[ext+'.xml'])
    assert b'RR17_INLET_' not in data[ext+'.xml']+data[ext+'.gltf']
    index=json.loads((community/layout).read_bytes())
    touched=set()
    for r in index['content']:
        k=pack+r['path']
        assert (community/k).stat().st_size==r['size'],k
        if k in data:
            assert k not in touched
            touched.add(k)
            r.update(size=len(data[k]),date=time.time_ns()//100+116444736000000000)
    assert touched==set(data)
    data[layout]=json.dumps(index,separators=(',',':')).encode()
    assert data.keys()==expected.keys()
    dest.mkdir()
    changes={}
    for k,b in data.items():
        f=dest/k
        f.parent.mkdir(parents=True,exist_ok=True)
        with f.open('xb') as out:
            out.write(b)
        assert sha(f.read_bytes())==sha(b)!=expected[k]
        changes[k]=dict(before=expected[k],after=sha(b))
    (dest/'changes.json').write_text(json.dumps(changes,indent=2),encoding='utf-8')
    print('Verified',len(index['content']),'entries and staged five files in',dest)


if __name__=='__main__':
    if not __debug__:
        raise SystemExit('Checks required')
    build(*(Path(s).resolve() for s in sys.argv[1:]))
