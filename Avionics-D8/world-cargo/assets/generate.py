"""Build the nine SimObject meshes in a staging package from procedural source.

Run python -B assets/generate.py <staged-package-root>. Python 3.10+ and NumPy.
The package must already contain the four SimObject configuration trees.
"""
import argparse
from pathlib import Path
from mesh import Mesh, save
import fabric
import packed
import rig


def verify_transitions(package):
    """Validate serialized render assets, including both sides of touchdown."""
    import json
    from xml.etree import ElementTree as ET
    import numpy as np
    from mesh import model
    from vtx2 import decode, FORMAT
    preset=ET.parse(package/'UpdateFrequencyPresets/RR17_Cargo.xml').find('UpdateFrequencyPreset')
    assert preset.findtext('Name')=='RR17_Cargo'
    rates=[float(preset.findtext(k)) for k in ('SizeOnScreenForMaxUpdateFrequency',
           'SizeOnScreenForMinUpdateFrequency','SizeOnScreenToStopUpdate')]
    assert 0==rates[2]<rates[1]<rates[0]<=.001
    envelopes={}
    cloth=[]
    for state,thresholds in (('Packed',[4,0]),('Chute',[16,2.5,0]),('Ground',[16,2.5,0])):
        folder,name=model(state)
        model_dir=package/folder
        xml=ET.parse(model_dir/(name+'.xml'))
        components=xml.findall('Behaviors/Component')
        assert len(components)=={'Packed':1,'Chute':2,'Ground':0}[state]
        assert all(c.get('UpdateFrequencyPreset')==preset.findtext('Name') for c in components)
        lods=xml.findall('LODS/LOD')
        assert [float(el.get('minSize')) for el in lods]==thresholds
        for level,lod in enumerate(lods):
            path=model_dir/lod.get('ModelFile')
            spec=json.loads(path.read_bytes())
            blob=path.with_suffix('.bin').read_bytes()
            assert spec['buffers']==[dict(byteLength=len(blob),uri=path.stem+'.bin')]
            box=spec['asset']['extensions'][FORMAT]
            bounds=[box[k] for k in ('BoundingBoxMin','BoundingBoxMax')]
            assert bounds==envelopes.setdefault(state,bounds)
            if level==len(lods)-1:
                assert spec['bufferViews'][0]['byteLength']//36<150
            if state=='Chute':
                parts,keys=rig.unpack(spec,blob)
                cloth.append(next(p for p,*_,mat in rig.pose(parts,keys,84) if mat=='Fold'))
            else:
                objects={spec['materials'][i]['name']:p for p,n,t,i in decode(spec,blob)}
                if state=='Ground':
                    surface=objects['Nylon']
                    a,b=cloth[level],surface
                    # The most distant representation simplifies the folds,
                    # keeping the same hem vertices and the same peak.
                    if level==2:
                        assert np.max(abs(a[:18]-b[-18:]))<1e-5
                    assert np.max(abs(a.max(0)-b.max(0)))<.03
                    assert np.max(abs(a.min(0)[[0,2]]-b.min(0)[[0,2]]))<.03
    assert envelopes['Chute']==envelopes['Ground']
    print('PASS packed, airborne and landed LODs. Matching touchdown bounds, hem and crest.')


def generate(package):
    if not __debug__:
        raise RuntimeError('Enable Python assertions to verify the geometry.')
    if not (package / rig.DIR / (rig.NAME+'.xml')).is_file():
        raise FileNotFoundError('Copy the package templates before generating the meshes.')
    name='RR17_Ground_Probe'
    mesh=Mesh()
    mesh.box('Harness',(0,-.045,0),(.02,.02,.02))
    g,data=mesh.gltf(name)
    g['materials'][0].update(alphaMode='MASK',alphaCutoff=.5,name='Invisible sample')
    g['materials'][0]['pbrMetallicRoughness']['baseColorFactor']=[0,0,0,0]
    save(package/'SimObjects'/'GroundVehicles'/name/'model',name,g,data)
    packed.build(package)
    ground,air=fabric.build(package)
    envelope=rig.build(package,ground,air)
    fabric.save_ground(package,ground,envelope)
    verify_transitions(package)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('package',type=Path)
    generate(cli.parse_args().package.resolve())
