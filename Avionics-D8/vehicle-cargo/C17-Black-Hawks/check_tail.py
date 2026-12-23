"""Offline check of both folded stabilators and the two scissored rotor pairs."""
import numpy as np
import clearance as c
import fold
import hawk


def geometry(parts):
    return c.join((name, v[f]) for name, m, v, f, n, uv in parts if m != 71)


def check(variant):
    aircraft = [*hawk.parts(variant), *fold.parts()]
    panel_names = {'Stab', 'BezierCurve.014', 'Slime_Stab', 'Stab.002'}
    panels = [r for r in aircraft if r[0] in panel_names]
    panel, = [r[2] for r in panels if r[0] == 'Stab']
    for side in (-1, 1):
        half = panel[panel[:, 0] * side > 0]
        assert np.abs(half[:, 0]).max() < .48
        assert half[:, 1].max() > 2.90 and half[:, 2].min() < -10.9
    blades = sorted((r for r in aircraft if r[0].startswith('Tail_Rotor_Still')),
                    key=lambda r: r[0])
    assert len(blades) == 4
    for i, blade in enumerate(blades):
        v = blade[2]
        assert v[:, 1].max() < 3.7 and np.ptp(v[:, 2]) > 1.25
        for other in blades[i+1:]:
            assert not c.inspect(geometry([blade]), geometry([other]), 'Tail blades', .001)
    assert sum(r[2][:, 2].min() < -11.5 for r in blades) == 2
    body = [r for r in aircraft if r[0] not in panel_names
            and not r[0].startswith('Stabilator_')]
    assert not c.inspect(geometry(panels), geometry(body), 'Panels to airframe', .001)
    fixed = [r for r in body if not r[0].startswith('Tail_Rotor')]
    assert not c.inspect(geometry(blades), geometry(fixed), 'Tail blades to airframe', .001)
    print('PASS', variant, 'extended pylon, two upright panels, four tail blades')


if __name__ == '__main__':
    for variant in ('dap', 'soar'):
        check(variant)
