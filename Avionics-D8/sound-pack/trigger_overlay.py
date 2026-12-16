"""Stage a Delta 4.7.0 gauge overlay without altering any original elements."""

from hashlib import sha256
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape


RELATIVE = Path('SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-SOUNDS.XML')
SOURCE_HASH = '9f6806ca7f03e0f1d3cd1fc40cae4a3d6d56041b3e85d3aade4746718e261fc9'
MARKER = '<!-- RR17 supplemental audio pulses -->'


def _var(name, unit='number', write=False):
    return f"({'>' if write else ''}L:RR17_AUDIO_{name},{unit})"


EXTRA_CALLS = (2500, 1000, 400, 300, 200, 100, 40, 30, 20, 10)


def _elements(full_radio=False):
    # G:Var1 is gauge-local and initially zero, even if the aircraft's L: state
    # survives a panel reload. A clock rewind must also seed a fresh baseline.
    blocks = [MARKER]
    history = {}
    now = '(P:Absolute time,seconds)'
    ready = _var('READY')

    def emit(expression):
        blocks.append('  <Element><Select><Value>' + escape(expression) +
                      '</Value></Select></Element>')

    def previous(name, expr):
        history[name] = expr
        return _var('PREV_' + name)

    def stable(name, expr):
        return f'{previous(name, expr)} {expr} =='

    def fire(name, condition):
        until = _var(name + '_UNTIL')
        emit(f'{ready} {condition} and {until} {now} <= and '
             f'if{{ {now} 0.30 + {_var(name + "_UNTIL", write=True)} }}')

    def cross(name, key, distance, armed, unchanged='1'):
        # Signed distance is positive on the approach side of a threshold.
        # Only physical crossings count. Re-arm 3 ft back across the line
        # so small altitude oscillations cannot repeat the same callout.
        prior = previous(key + '_DIST', distance)
        lock = _var(key + '_LOCK')
        write_lock = _var(key + '_LOCK', write=True)
        emit(f'{ready} 0 == {unchanged} 0 == or {distance} 3 > or '
             f'if{{ 0 {write_lock} }}')
        event = f'{prior} 0 > {distance} 0 <= and {lock} 0 == and {unchanged} and'
        fire(name, f'{event} {armed} and')
        emit(f'{ready} {event} and if{{ 1 {write_lock} }}')

    emit(f'(G:Var1) 1 == {now} (G:Var2) >= and {_var("READY", write=True)}')
    ap = '(A:AUTOPILOT MASTER,bool)'
    available = '(A:AUTOPILOT AVAILABLE,bool)'
    powered = '(A:CIRCUIT ON:65,bool)'
    aural = '(L:C17_AURAL_ACTIVE,bool)'
    gpws = '(L:C17_GPWS_ACTIVE,bool)'
    deviation = f'{aural} (L:C17_AP_ALERT_SILENCE,bool) 0 == and'
    gates = dict(AP=available, APPROACH=aural, DEVIATE=deviation,
                 DING=powered, MINIMUM=powered, FIVEHUNDRED=gpws, FIFTY=gpws)
    calls = {500: 'FIVEHUNDRED', 50: 'FIFTY'}
    if full_radio:
        for ft in EXTRA_CALLS:
            calls[ft] = f'CALL{ft}'
            gates[calls[ft]] = gpws

    # Clear stale deadlines on initialization, inhibit or loss of power.
    for name, gate in gates.items():
        emit(f'{ready} {gate} and 0 == if{{ 0 {_var(name + "_UNTIL", write=True)} }}')

    was_on = previous('AP', f'{ap} {available} and')
    fire('AP', f'{was_on} {ap} 0 == and {available} and')

    indicated = '(A:INDICATED ALTITUDE,feet)'
    agl = '(A:PLANE ALT ABOVE GROUND,feet)'
    vs = '(A:VERTICAL SPEED,feet per minute)'
    target = '(A:AUTOPILOT ALTITUDE LOCK VAR,feet)'
    unchanged = stable('TARGET', target)
    delta = f'{indicated} {target} -'
    closing = f'{delta} {vs} * 0 <'
    opening = f'{delta} {vs} * 0 >'
    for feet in (1000, 250):
        cross('APPROACH', f'IN_{feet}', f'{delta} abs {feet} -',
              f'{aural} {closing} and', unchanged)
    cross('DEVIATE', 'OUT_250', f'250 {delta} abs -',
          f'{deviation} {opening} and', unchanged)

    # Delta arms MDA, DH and 100Above only on the selected side. Each MKR
    # has its own independent arming. These gates use circuit 65 directly.
    pilot = '(L:C17_AP_PILOT_SEL,bool)'
    seat_ok = stable('SEAT', pilot)
    for index, side in enumerate(('P', 'CP')):
        setting = f'(L:C17_Alt_Set_{side},feet)'
        ref = f'(L:C17_Alt_Ref_{side},enum)'
        radio = f'(L:C17_Alt_RaBARO_{side},bool)'
        selected = f'{pilot} {index} == {ref} 0 == {ref} 2 == or and'
        controls = (f'{stable("SET_" + side, setting)} {stable("REF_" + side, ref)} and '
                    f'{stable("RA_" + side, radio)} and')
        base = f'{powered} {setting} 0 > and {vs} 0 < and'
        # Choose the same source as the native gauge, including AGL for RA.
        above = f'{radio} if{{ {agl} }} els{{ {indicated} }} {setting} -'
        minimum_armed = f'{base} {selected} and'
        valid = f'{controls} {seat_ok} and'
        cross('DING', 'ABOVE_' + side, f'{above} 100 -', minimum_armed, valid)
        cross('MINIMUM', 'MIN_' + side, above, minimum_armed, valid)
        cross('DING', 'MKR_' + side, above, f'{base} {ref} 1 == and', controls)

    # Reuse Delta's descent, aural inhibit, airborne, gear and flap gates.
    lower = None
    for feet, name in sorted(calls.items()):
        # A skipped frame can traverse multiple callouts. Speak the most
        # recent one only, never play the intervening calls simultaneously.
        armed = gpws
        if full_radio:
            # Give minimums and the selected +100 cue priority over a
            # simultaneous height call instead of playing both at once.
            for signal in ('MINIMUM', 'DING'):
                armed += f' {_var(signal + "_UNTIL")} {now} <= and'
        if full_radio and lower:
            armed += f' (L:C17_RADALT,feet) {lower} > and'
        cross(name, name, f'(L:C17_RADALT,feet) {feet} -', armed)
        lower = feet

    for name in gates:
        emit(f'{_var(name + "_UNTIL")} {now} > {_var(name, "bool", True)}')
    for name, expr in history.items():
        emit(f'{expr} {_var("PREV_" + name, write=True)}')
    emit(f'{now} (>G:Var2) 1 (>G:Var1)')
    return '\n'.join(blocks)


def build(original: Path, pack: Path, full_radio=False) -> Path:
    """Write only the staged SYS gauge. Return its path for layout generation."""
    source = original / RELATIVE
    dest = pack / RELATIVE
    if ('community' in (part.lower() for part in dest.resolve().parts)
            or dest.resolve().is_relative_to(original.resolve())
            or (dest.exists() and dest.samefile(source))):
        raise ValueError('Expected an offline staging folder')
    stock = source.read_bytes()
    if sha256(stock).hexdigest() != SOURCE_HASH or stock.count(b'</Gauge>') != 1:
        raise ValueError('Unrecognized Delta C17-SYS-SOUNDS.XML, review native gates first')
    newline = b'\r\n' if b'\r\n' in stock else b'\n'
    extra = (_elements(full_radio).encode('ascii') + b'\n').replace(b'\n', newline)
    result = stock.replace(b'</Gauge>', extra + b'</Gauge>')
    ET.fromstring(result)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(result)
    return dest
