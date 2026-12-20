from pathlib import Path

BASELINE = None
AC = Path('SimObjects/Airplanes/C17')
ENTRY = [AC/'model/C17', AC/'MODEL.RR17_9207/C17_9207', AC/'MODEL.RR17_3292/C17_3292']
EFB = Path('html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html')


def baseline_model():
    if BASELINE is None:
        raise RuntimeError('A verified staging baseline must be selected')
    return (BASELINE / ENTRY[0]).with_suffix('.gltf')
