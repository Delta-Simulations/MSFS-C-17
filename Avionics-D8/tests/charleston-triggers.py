"""Evaluate the actual appended RPN with simulated data. No simulator required."""

import operator
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'sound-pack'))
import trigger_overlay as overlay


OPS = {'+': operator.add, '-': operator.sub, '*': operator.mul, '>': operator.gt,
       '<': operator.lt, '==': operator.eq, '<=': operator.le, '>=': operator.ge,
       'and': lambda x,y: bool(x and y), 'or': lambda x,y: bool(x or y)}
OUTPUTS = ('AP', 'APPROACH', 'DEVIATE', 'DING', 'MINIMUM', 'FIVEHUNDRED', 'FIFTY')
ARGS = dict(ap='A:AUTOPILOT MASTER', available='A:AUTOPILOT AVAILABLE',
            power='A:CIRCUIT ON:65', ground='A:SIM ON GROUND', inhibit='L:C17_AURAL_INHIBIT',
            flaps='A:FLAPS HANDLE PERCENT', gear='A:GEAR HANDLE POSITION',
            silence='L:C17_AP_ALERT_SILENCE', pilot='L:C17_AP_PILOT_SEL',
            indicated='A:INDICATED ALTITUDE', agl='A:PLANE ALT ABOVE GROUND',
            target='A:AUTOPILOT ALTITUDE LOCK VAR', vs='A:VERTICAL SPEED')
for seat in ('P', 'CP'):
    for attr, suffix in [('set', 'SET'), ('mode', 'REF'), ('radio', 'RABARO')]:
        ARGS[attr + seat] = f'L:C17_ALT_{suffix}_{seat}'


def evaluate(tokens, state):
    """Small strict interpreter for the RPN subset used by the XML overlay."""
    stack, active = [], [True]
    for token in tokens:
        if token == 'if{':
            active.append(active[-1] and bool(stack.pop()))
        elif token == '}':
            branch = active.pop()
        elif token == 'els{':
            active.append(active[-1] and not branch)
        elif not active[-1]:
            continue
        elif token.startswith('('):
            name = token[1:-1].split(',')[0].upper()
            if name.startswith('>'):
                state[name[1:]] = stack.pop()
            else:
                stack.append(state.get(name, 0))
        elif token == 'abs':
            stack.append(abs(stack.pop()))
        elif token in OPS:
            b, a = stack.pop(), stack.pop()
            stack.append(OPS[token](a, b))
        else:
            stack.append(float(token))
    assert not stack and active == [True], tokens


def test(original, stage, full=False):
    source = (original / overlay.RELATIVE).read_bytes()
    path = overlay.build(original, stage, full)
    assert path == stage / overlay.RELATIVE
    data = path.read_bytes()
    start = data.index(overlay.MARKER.encode())
    assert data[:start] + data[data.index(b'</Gauge>', start):] == source
    assert overlay.build(original, stage, full).read_bytes() == data
    assert [p for p in stage.rglob('*') if p.is_file()] == [path]
    assert not re.search(rb'&gt;L:(?!RR17_AUDIO_)', data[start:])
    original_count = len(ET.fromstring(source).findall('./Element/Select/Value'))
    values = [value.text for value in ET.fromstring(data).findall('./Element/Select/Value')]
    native = [expr for expr in values[:original_count]
              if re.search(r'\(>L:C17_(RADALT|AURAL_ACTIVE|IN_LANDING_CFG|GPWS_ACTIVE),', expr)]
    assert len(native) == 4
    blocks = [re.findall(r'\([^)]*\)|\S+', expr)
              for expr in native + values[original_count:]]
    state = {}

    def reset(**args):
        state.clear()
        state['P:ABSOLUTE TIME'] = 63880000000.0
        initial = dict(power=1, available=1, indicated=4000, agl=2000,
                       vs=-800, target=10000, gear=100, flaps=100)
        step(**(initial | args))

    def step(expected='', dt=.1, **args):
        state.update({ARGS[k]:v for k,v in args.items()})
        state['P:ABSOLUTE TIME'] += dt
        for expr in blocks:
            evaluate(expr, state)
        active = {out for out in OUTPUTS if state['L:RR17_AUDIO_' + out]}
        assert active == set(expected.split()), (expected, active, args)

    reset()
    step()
    step(ap=1)
    step('AP', ap=0)
    step('AP', dt=.29)
    step(dt=.02)
    step(ap=1)
    step(ap=0, available=0)
    step(available=1)
    step(ap=1, available=0)
    step(ap=0, available=1)
    step(ap=1)
    step(ap=0, dt=-10)
    reset(ap=1)
    step('AP', ap=0)
    # A fresh gauge cannot replay a timer or edge left in persistent L vars.
    state.pop('G:VAR1')
    state.pop('G:VAR2')
    step(ap=0)

    for direction in (-1, 1):
        reset(indicated=10000-1010*direction, vs=direction*800)
        step('APPROACH', indicated=10000-993*direction)
        step(dt=.31, indicated=10000-261*direction)
        step('APPROACH', indicated=10000-234*direction)
        step(dt=.31, indicated=10000-220*direction)
        step('DEVIATE', indicated=10000-270*direction, vs=-direction*1200)
        step(dt=.31)
    reset(indicated=11010, vs=800)
    step(indicated=10990)  # Wrong vertical direction.
    reset(indicated=11010)
    step(target=10020)     # Moving the selector is not a crossing.
    reset(indicated=10240, vs=800, silence=1)
    step(indicated=10260)
    step(silence=0)

    for disable in (dict(power=0), dict(ground=1), dict(inhibit=1)):
        reset(indicated=11005, agl=512, **disable)
        step(indicated=10991, agl=490)
        step(agl=42)
    for disable in (dict(gear=90), dict(flaps=40), dict(vs=0)):
        reset(agl=515, **disable)
        step(agl=491)
        step(agl=39)
    reset(agl=513)
    step('FIVEHUNDRED', agl=490)
    step('CALL100' if full else '', dt=.32, agl=54)
    step(dt=.32, agl=54)
    step('FIFTY', agl=48)
    step(dt=.32, agl=50.5)
    step(agl=49.5)
    step(agl=65, vs=450)
    step('FIFTY', agl=50, vs=-500)
    step(inhibit=1)
    step(inhibit=0)

    for side, mode, radio in [('P', 0, 0), ('CP', 2, 1)]:
        altitude = 'agl' if radio else 'indicated'
        reset(pilot=int(side=='CP'), **{altitude:315, 'set'+side:200,
              'mode'+side:mode, 'radio'+side:radio})
        step('DING', **{altitude:292})
        step(dt=.31, **{altitude:207})
        step('MINIMUM', **{altitude:195})
        step(power=0)
    reset(setP=200, modeP=2, radioP=1, agl=315, pilot=1, flaps=0)
    step(agl=292)
    step(agl=201)
    step(pilot=0, agl=198)  # Selector moved at the crossing.
    reset(setP=200, modeP=2, radioP=1, agl=305, flaps=0)
    step(setP=220, agl=302)
    step(radioP=0, indicated=205)
    step(modeP=0, indicated=185)
    reset(setP=200, modeP=1, radioP=1, agl=307, pilot=1, flaps=0)
    step(agl=297)  # MKR has no +100 trigger and no pilot selector gate.
    step('DING', agl=195)
    reset(setP=200, modeP=2, radioP=1, agl=210, vs=200)
    step(agl=190)
    reset(setP=200, modeP=0, radioP=1, agl=210, power=0)
    step(agl=190)
    assert source == (original / overlay.RELATIVE).read_bytes()
    if full:
        for feet in overlay.EXTRA_CALLS:
            reset(agl=feet+5)
            step('CALL' + str(feet), agl=feet-4)
            step(dt=.32, agl=feet-5)
            step(agl=feet+1)
            step(agl=feet-1)
            reset(agl=feet+5, inhibit=1)
            step(agl=feet-5)
        reset(agl=520)
        step('CALL300', agl=258)
        step('CALL20', dt=.4, agl=18)
    print(f'OFFLINE ONLY: passed {len(blocks)} expressions, {len(OUTPUTS)} sound outputs')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python charleston-triggers.py <deltasimulations-c17>')
    with TemporaryDirectory(prefix='rr17-trigger-test-') as temp:
        test(Path(sys.argv[1]), Path(temp))
        OUTPUTS += tuple('CALL' + str(n) for n in overlay.EXTRA_CALLS)
        test(Path(sys.argv[1]), Path(temp), True)
