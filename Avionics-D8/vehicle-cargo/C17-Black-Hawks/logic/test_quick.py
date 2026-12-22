"""Exercise the staged EFB and staged aircraft XML without a live simulator."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base = root.parent / 'C17-Abrams/Rigged/SimCrew'
stage = root / 'stage/deltasimulations-c17'

if __name__ == '__main__':
    js = Path(sys.argv[1]) if len(sys.argv)>1 else stage/'html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html'
    xml = Path(sys.argv[2]) if len(sys.argv)>2 else stage/'SimObjects/Airplanes/C17/model/C17INT.xml'
    if not xml.is_file():
        raise FileNotFoundError(f"Missing staged aircraft model XML at {xml}. Build the model before this test.")
    js=js.read_text(encoding='utf-8-sig')
    subprocess.run(['node', str(Path(__file__).with_name('test_quick.cjs')), str(base/'controls_test.cjs'), str(xml)],
                   input=js.encode('utf-8'), check=True)
