"""Select the WASM copied by the C-17 project. No Community files are changed."""
from pathlib import Path
import argparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[3]
DEFINITION = ROOT/'PackageDefinitions/DeltaSimulations-c17.xml'
VEHICLES = {'RR_Tunner60K'+s for s in ('','_Lead','_Rear','_A22','_A22_Rear')}

def select(edition, path=DEFINITION):
    xml = path.read_bytes()
    groups = ET.fromstring(xml).findall('AssetGroups/AssetGroup')
    modules = [g for g in groups if g.findtext('OutputDir','').lower().strip('\\/') == 'modules']
    if len(modules)!=1 or modules[0].get('Name')!='rr88-drive' or modules[0].findtext('Type')!='Copy':
        raise ValueError('Expected a single Tunner controller output')
    current = modules[0].findtext('AssetDir')
    targets = {year: 'PackageSources\\modules\\'+year+'\\' for year in ('2020','2024')}
    if current not in targets.values() or xml.count(current.encode())!=1:
        raise ValueError('Unknown controller directory')
    seen = set()
    for group in groups:
        if group.findtext('Type')!='SimObject':
            continue
        out = group.findtext('OutputDir','').strip('\\').split('\\')
        if out[:2]!=['SimObjects','GroundVehicles'] or not out[-1].startswith('RR_Tunner60K'):
            continue
        if out[-1] in seen or group.findtext('AssetDir')!='PackageSources\\'+group.findtext('OutputDir'):
            raise ValueError('Invalid or repeated vehicle group')
        seen.add(out[-1])
    if seen!=VEHICLES:
        raise ValueError('Expected all five Tunner vehicles')
    module = ROOT/'PackageSources/modules'/edition/'rr88_tunner.wasm'
    data = module.read_bytes()
    native = b'module_pre_sim_physics_update' in data and b'GetExtensionVersionBuffer' in data
    legacy = b'get_named_variable_value' in data and b'aircraft_varget' in data
    if not data.startswith(b'\0asm') or native!=(edition=='2024') or legacy!=(edition=='2020'):
        raise ValueError('Wrong controller for '+edition)
    if targets[edition]!=current:
        out = xml.replace(current.encode(),targets[edition].encode())
        ET.fromstring(out)
        pending=path.with_suffix('.xml.tunner.tmp')
        with pending.open('xb') as stream:
            stream.write(out)
        pending.replace(path)
    print('C-17.xml will package the MSFS '+edition+' controller and five vehicle models.')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('edition',choices=['2020','2024'])
    select(parser.parse_args().edition)
