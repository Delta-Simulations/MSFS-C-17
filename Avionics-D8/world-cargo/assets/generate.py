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
    rig.build(package,ground,air)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('package',type=Path)
    generate(cli.parse_args().package.resolve())
