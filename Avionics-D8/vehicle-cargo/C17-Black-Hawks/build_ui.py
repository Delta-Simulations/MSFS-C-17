"""Build the Cargo tab against the ground vehicle EFB, without simulator access."""
from pathlib import Path
import subprocess

from logic.quick import patch

ROOT = Path(__file__).resolve().parent


def _sub(text, old, new, count=1):
    if text.count(old) != count:
        raise ValueError(f"Expected {count} EFB matches for {old!r}, found {text.count(old)}")
    return text.replace(old, new)


def _replace(text, left, right, start):
    i = text.index(left, text.index(start))
    j = text.index(right, i)
    return text[:i] + text[j:]


def transform_controller(js: str) -> str:
    """Turn SimCrew/tablet.js into the shared vehicle, helicopter and payload controllers."""
    s = patch(js)
    def load(name):
        return (ROOT/name).read_text(encoding='utf-8').strip()+'\n'
    s = _sub(s, "const original = { on, pos,", "const original = { level: read(door, 'enum') === 50, on, pos,")
    s = _sub(s, "button('ramp',s.ready?'Ramp down':s.lower?'Lowering ramp':'Lower ramp',rampEnabled(s),false,193)","button('ramp',s.ready?'Ramp down':s.lower?'Lowering ramp':'Lower ramp',rampEnabled(s),false,clear?152:193)")
    s = _sub(s, "clear?button('clear','Clear stage',s.known&&s.parked,false,185)", "clear?button('clear','Clear stage',s.known&&s.parked,false,150)")
    s = _sub(s, "!s.on?button('load','Load',false,false,271):","clear?button('quick','Quick Add',s.canQuick,false,170):null,\n          !s.on?button('load','Load',false,false,271):")
    s = _sub(s, "button(op.key,op.text,op.ok,true,clear||back?271:465)", "button(op.key,op.text,op.ok,true,clear?176:back?271:465)")
    s = _sub(s, "disabled:!ok,onClick:()=>command(key),","disabled:!ok,onClick:()=>command(key,!!s.mix),")

    # On secured loads the third control bypasses the animated ramp transfer.
    s = _sub(s, "clear?button('quick','Quick Add',s.canQuick,false,170):null,",
             "clear?button('quick','Quick Add',s.canQuick,false,170):"
             "s.done?button('quickUnload','Quick Unload',s.canQuickUnload,false,222):null,")
    s = _sub(s, "clear?176:back?271:465", "clear?176:back?271:s.done?239:465")
    s = _sub(s, "onClick:() => command(key),", "onClick:() => command(key,!!s.mix),")
    s = _sub(s, "width:325,height:44", "width:done?218:325,height:44")
    s = _sub(s, "          control(op.key, op.text, op.ok, true)),",
             "          done ? control('quickUnload', 'Quick Unload', s.canQuickUnload, false) : null,\n"
             "          control(op.key, op.text, op.ok, true)),")
    s = _sub(s, "'Lower the ramp to unload.'", "'Quick Unload now or lower the ramp for animated unloading.'")
    s = _sub(s, "s.hold || 'Secured on board. Close the ramp on the Aircraft tab.'",
             "s.canQuickUnload && !s.ready ? 'Quick Unload now or lower the ramp for animated unloading.' : "
             "s.hold || 'Secured on board. Close the ramp on the Aircraft tab.'")

    # Single selector and common status area for every load on the Cargo tab.
    s = _replace(s, '  function choice(s) {', '  // The cargo page', '/* RR17 M1A1 / vehicle transfer */')
    s = _sub(s, 'null,choice(s),convoy(s)','null,convoy(s)')
    s = _sub(s, 'null, choice(s), vehicle(s)','null, vehicle(s)')
    s = _sub(s, "left:290,top:70,width:710,height:218","left:273,top:198,width:739,height:221")
    s = _sub(s, "left:290,top:70,width:710,height:196","left:273,top:198,width:739,height:221")
    s = _sub(s, 'moving: () => !!quick || moving(), snapshot, command, instruction };','moving: () => !!quick || moving(), snapshot, command, instruction, rampEnabled, convoy, vehicle };')
    s += load('hawk.js') + '\n' + load('payload.js') + '\n'
    return s.replace('Select Empty under Payload Options', 'Select Empty under Static Cargo')


def transform(page: str) -> str:
    """Patch a complete LF-normalized EFB page without requiring aircraft data."""
    i = page.index('/* RR17 M1A1 / vehicle transfer */')
    j = page.index('    const Cargo = () => {', i)
    s = page[:i] + transform_controller(page[i:j]) + page[j:]
    s = _sub(s, 'useUpdate(RR17M1.tick);','useUpdate(RR17M1.tick);\n      useUpdate(RR17H60.tick);')
    s = _sub(s, 'const [m1Active] = useSimVar("L:RR17_M1_ACTIVE", "bool", 100);','''const [m1Direct] = useSimVar("L:RR17_M1_ACTIVE", "bool", 100);
      const [hawkActive] = useSimVar("L:RR17_H60_LOAD", "number", 100);
      const m1Active = !!m1Direct || !!hawkActive || RR17M1.active();''',4)
    s = _sub(s, 'const m1Transferring = !!m1Active &&','const m1Transferring = !!m1Direct &&')
    s = _sub(s, 'jsxRuntime.jsx(RR17M1.Panel, {})','jsxRuntime.jsx(RR17Payload, {cargoMode,setCargoMode,setFwdCargo_Station,setAftCargo_Station})')
    s = _replace(s, '/*#__PURE__*/jsxRuntime.jsxs(Box$1, {', '!m1Active && cargoMode === 1 && isADSCargo &&','children: "Cargo Bay Lighting"')
    i=s.index('children: "Cargo Bay Lighting"')
    j=s.rindex('width: 240,',0,i)
    s=s[:j]+"boxSizing: 'border-box',\n              "+s[j:i].replace('height: 180','height: 165')+s[i:]
    a=s.index('!m1Active && cargoMode === 1 && isADSCargo &&')
    b=s.index('children: "Airdrop Configuration"',a)
    s=s[:a]+s[a:b].replace('top: 310','top: 198').replace('height: 155','height: 221').replace('width: 350',"width: 362, boxSizing: 'border-box'")+s[b:]
    s = _sub(s, 'pos(650, 497, 350, 156)','pos(15, 198, 240, 221)')
    s = _sub(s, 'pos(10, 13, 330, 19)','pos(10, 17, 220, 19)')
    s = _sub(s, 'pos(8, 42, 334, 22)','pos(8, 49, 224, 38)')
    s = _sub(s, "pos(8, 71, 334, 22) + 'color:#a9dcff;'","pos(8, 98, 224, 43) + 'color:#a9dcff;white-space:pre-line;line-height:21px;'")
    s = _sub(s, "key(tile, 'OPEN', 'OPEN AIRDROP', 12, 101, 326, 43, true);","key(tile, 'OPEN', 'OPEN AIRDROP', 12, 156, 216, 47, true);")
    s = _sub(s, 'info.textContent = mode;',r"info.textContent = ad.linkStatus + '\n' + details;")
    return s


def main():
    from ship import COMMUNITY, PAGE, STAGE, BASE, digest, save
    source = COMMUNITY / PAGE
    if digest(source) != BASE[PAGE]:
        raise ValueError("Expected the EFB from the matching ground vehicle build.")
    data = source.read_bytes()
    output = transform(data.decode('utf-8').replace('\r\n', '\n'))
    script = output.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0]
    subprocess.run(['node', '--check', '-'], input=script.encode('utf-8'), check=True)
    if data.count(b'\r\n') > data.count(b'\n') / 2:
        output = output.replace('\n', '\r\n')
    out = STAGE / PAGE
    out.parent.mkdir(parents=True, exist_ok=True)
    save(out, output.encode('utf-8'))
    print('Built', out)


if __name__ == '__main__':
    main()
