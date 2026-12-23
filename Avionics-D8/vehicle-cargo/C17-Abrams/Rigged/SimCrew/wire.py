"""Staging, drive, verified payload handoffs and reversible marshalling cues."""
from html import unescape
from xml.sax.saxutils import escape
import xml.etree.ElementTree as ET
import re
from textwrap import indent,dedent
from pack import SRC,FULL,OUT,ROOT,EFB,XML,MODEL,NAMES,save,read,paths

def L(k):
    return f'(L:RR17_M1_{k}, {"bool" if k=="ACTIVE" else "number"})'
def put(k):return L(k).replace('(','(>')
def O(k):return f'(O:RR17_M1_{k})'
def pO(k):return O(k).replace('(','(>')
mix=L('MIX')+' 1 =='
sec=L('SEC')
old=O('OLDSEC')
dt=O('DT')
crew=L('CREW')
inbound=L('INBOUND')
target=L('TARGET')
active=L('ACTIVE')
ground='(A:SIM ON GROUND, bool)'
fwd='(A:PAYLOAD STATION WEIGHT:3, pounds)'
aft='(A:PAYLOAD STATION WEIGHT:4, pounds)'
gross='(A:TOTAL WEIGHT, pounds)'
def check(front,rear):
    return f'{fwd} {front} - abs 1 < {aft} {rear} - abs 1 < and'
def move(forward):
    lines=[]
    for a,b,w in zip((0,64,135),paths.STOPS,(0,7000,14000)):
        if forward:
            test=f'{old} {a} >= {old} {b} < and'
            update=f'{old} {dt} + {b} min'
        else:
            test=f'{old} {a} > {old} {b} <= and'
            update=f'{old} {dt} - {a} max'
        lines.append(f'{test} {check(w,0)} and\nif{{ {update} {put("SEC")} }}')
    return '\n'.join(lines)
def core():
    return f"""
{target} 100 ==
{gross} 100000 > and {gross} {fwd} - {aft} - 445000 <= and
if{{
  {crew} 0 == if{{
{indent(move(True),'    ')}
  }}
  {old} 254 == {check(77000,63000)} and {gross} 585000 <= and if{{
    {crew} {dt} 100 * 62 / + 100 min {put('CREW')}
  }}
}}
{target} 0 == if{{
  {crew} 0 > if{{
    {old} 254 == {check(77000,63000)} and if{{
      {crew} {dt} 100 * 62 / - 0 max {put('CREW')}
    }}
  }} els{{
{indent(move(False),'    ')}
  }}
}}""".strip()
def animation(key,clip,expr,node=None,visibility=None):
    opt=f' Node="{node}"' if node else ''
    vis=f"""
      <UseTemplate Name="ASOBO_GT_Visibility">
        <VISIBILITY_CODE>{escape(visibility)}</VISIBILITY_CODE>
      </UseTemplate>""" if visibility else ''
    return f"""    <Component ID="RR17_{key}"{opt}>{vis}
      <UseTemplate Name="ASOBO_GT_Anim_Code">
        <ANIM_NAME>RR17_{clip}</ANIM_NAME>
        <ANIM_LENGTH>100</ANIM_LENGTH>
        <ANIM_LAG>0</ANIM_LAG>
        <ANIM_CODE>{escape(expr)}</ANIM_CODE>
      </UseTemplate>
    </Component>
"""
def hook():
    # The chains only animate for the original 32 seconds in either direction.
    return f'{crew} 62 * 32 / 0 max 100 min'
def worker():
    # Shared work keys 0..400, then the two mode-specific walks. Only
    # the invisible 100% endpoint and the matching joint pose at 32 s
    # are safe points to change branch. A mid-walk reversal retraces it.
    key=f'{crew} 0 max 100 min 775 * 100 /'
    outward=f'{mix} if{{ {key} }} els{{ 1600 {key} - }}'
    returning=f'{mix} if{{ 1201 }} els{{ 1577 }} {key} 400 - +'
    walk=f'{inbound} 1 == if{{ {returning} }} els{{ {outward} }}'
    return (f'{mix} {sec} 136 >= and {sec} 168 <= and if{{ 1953 {sec} 136 - 12.5 * + }} '
            f'els{{ {crew} 62 * 3200 > if{{ {walk} }} els{{ {key} }} }} 100 * 2353 /')
def components():
    vis=f'{mix} {active} and {ground} {L("SECURE")} {sec} 254 == and or and'
    out=animation('BayAlignment','BayStops',f'{mix} if{{ 100 }} els{{ 0 }}')
    for n,a,b in zip(['HMV1','HMV2'],paths.STARTS,paths.STOPS):
        out+=animation(n+'_Drive',n+'_Load',f'{sec} {a} - 0 max {b-a} min 100 * {b-a} /','RR17_'+n,vis)
    out+=animation('TruckLocks','HMV_Locks',f'{sec} 136 - 0 max 32 min 100 * 32 /','RR17_HMV_Locks',vis+f' {sec} 136 >= and')
    out+=animation('TruckLocksFront','HMV_LocksF',f'{sec} 136 - 0 max 32 min 100 * 32 /')
    for side in ('A','B'):
        out+=animation('M1A1_Track'+side,'M1A1_Track'+side,drive())
    return out
def drive():
    # Preserve the original drive and tread phase in solo mode. In mixed mode
    # ease to a stop one pair of floor rows aft over a shortened final segment of the same clip.
    span=2*(100-paths.ENDKEY)/1.25
    tail=f'{sec} {254-span:.9f} - 0 max {span:.9f} min'
    last=f'{sec} 174 - 80 min 1.25 * {tail} {tail} * {0.625/span:.13f} * -'
    return f"""{mix} if{{
            {sec} 174 <= if{{ {sec} 138 - 0 max 100 * 108 / }} els{{
              {last} 2 * 100 + 3 /
            }}
          }} els{{ {L('POS')} 0 max 100 min 2 * 100 + 3 / }}"""
def wire_xml():
    base=(SRC/XML).read_bytes()
    i=base.index(b'<!-- RR17 M1A1 cargo -->')
    j=base.index(b'<!-- /RR17 M1A1 cargo -->',i)
    blk=base[i:j].decode().replace('\r\n','\n')
    pre,tail=blk.split('<UPDATE_CODE>')
    upd,post=tail.split('</UPDATE_CODE>')
    upd=unescape(upd)
    before=upd.index(f'{active} {L("SECURE")} ! and')
    start=upd.index(f'{crew} 0 ==')
    end=upd.index('\n            }\n          }\n          '+active+' '+crew,start)
    after=upd.index(active+' '+crew,end)
    solo=upd[start:end].replace('\n              ','\n')
    assert solo.count("100 * 32 /")==2
    solo=solo.replace("100 * 32 /","100 * 62 /")
    # Latch in the aircraft update before the first reverse step. All
    # four attached Human SimObjects read this same L-var when spawned.
    snapshot=f"""{active} {crew} 100 == and {target} 0 == and
          {inbound} 1 != and if{{ 1 {put("INBOUND")} }}
          {sec} {pO('OLDSEC')}
          {active} ! {mix} ! or {sec} 0 != and if{{ 0 {put('SEC')} }}
          """
    body=f"""{mix} if{{
{indent(core(),'                ')}
              }} els{{
{indent(solo,'                ')}
              }}"""
    effects=f"""{active} ! {crew} 62 * 3200 <= or {inbound} 0 != and
          if{{ 0 {put("INBOUND")} }}
          {mix} {active} and if{{
            {sec} 138 - 0 max 116 min 100 * 116 / {put('POS')}
          }}
          {mix} {active} and {ground} and {sec} {old} != and
          {sec} {old} min 64 <
          {sec} {old} max 67 > {sec} {old} min 135 < and or and
          if{{ 1 }} els{{ 0 }} {put('TRUCK_RUN')}
          """
    # Compare hook positions, not worker progress. In either direction all
    # clinks occur at the original six points and none occur on the walk.
    edges=upd[after:]
    assert edges.count(crew)==7 and edges.count(O("LAST_CREW"))==7
    edges=edges.replace(crew,O('HOOK_NOW'))
    # Reuse the existing sound slot on each binder's first pull. Ignore resets and pauses.
    crossings=[]
    for k in range(2):
        for actor in range(4):
            at=144.+.58*actor+13.5*k
            crossings.append(f'{old} {sec} min {at:g} < {old} {sec} max {at:g} >= and')
    pulse=f"{mix} {active} and {ground} and {old} {sec} - abs 1 < and "+' '.join(crossings)+' or'*7+f" and if{{ 0.25 {pO('CLINK_TIMER')} }}\n          "
    at=edges.index(O('CLINK_TIMER')+' 0 >')
    edges=edges[:at]+pulse+edges[at:]
    start_code=upd[:before]
    assert start_code.count(f"{crew} {pO('LAST_CREW')}")==1
    start_code=start_code.replace(f"{crew} {pO('LAST_CREW')}",f"{hook()} {pO('LAST_CREW')}")
    effects+=f"{hook()} {pO('HOOK_NOW')}\n          "
    upd=start_code+snapshot+upd[before:start]+body+upd[end:after]+effects+edges
    # Only this aircraft publishes the native service enable flag.
    upd+=f"\n          {active} {ground} and {put('NATIVE')}\n        "
    anim=f"{L('POS')} 0 max 100 min"
    assert post.count(anim)==2
    post=post.replace(anim,escape(drive()))
    crew_code=f"{crew} 0 max 100 min"
    assert post.count(crew_code)==5 and post.index('RR17_M1A1_Hook')<post.index(crew_code)<post.index('RR17_M1A1_Worker0')
    post=post.replace(crew_code,escape(hook()),1).replace(crew_code,escape(worker()))
    post,num=re.subn(r'<Component ID="RR17_M1A1_(?:Workers|Motion)[0-3]"[^>]*>.*?</Component>', '',post,flags=re.S)
    assert num==8
    for part,threshold in (('Boards',138),('Rigging',254)):
        where=post.index('</VISIBILITY_CODE>',post.index(f'ID="RR17_M1A1_{part}"'))
        post=post[:where]+'  '+escape(f'{mix} ! {sec} {threshold} >= or and')+'\n        '+post[where:]
    block=(pre+'<UPDATE_CODE>'+escape(upd)+'</UPDATE_CODE>'+post.rstrip()+'\n'+components()+'    ').encode()
    if b'\r\n' in base[i:j]:block=block.replace(b'\n',b'\r\n')
    raw=base[:i]+block+base[j:]
    ET.fromstring(raw)
    root=ET.fromstring(b'<Root>'+block+b'</Root>')
    bindings=[n.text for n in root.iter('ANIM_NAME')]
    assert len(bindings)==len(set(bindings))==10,bindings
    for gltf in NAMES:
        g=read(OUT/MODEL/gltf)
        assert set(bindings)=={a['name'] for a in g['animations'] if a.get('name','').startswith('RR17_') and a['name'].startswith(('RR17_M','RR17_HMV','RR17_Bay'))}
        names={n.get('name') for n in g['nodes']}
        assert all(c.attrib['Node'] in names for c in root if 'Node' in c.attrib)
    save(OUT/XML,raw)
    print('XML',len(raw),'bytes, validated',len(bindings),'animation clips in both models')
def wire_efb():
    data=(FULL/EFB).read_bytes()
    a=data.index(b'/* RR17 M1A1 / vehicle transfer */')
    b=data.index(b'    const Cargo = () => {',a)
    js=(ROOT/'tablet.js').read_bytes().strip().replace(b'\r\n',b'\n')+b'\n'
    data=data[:a]+js+data[b:]
    data=data.replace(b'M1A1 active',b'Vehicles active').replace(b'Unload the M1A1 on the Cargo tab first.',b'Unload and clear vehicles on the Cargo tab first.')
    save(OUT/EFB,data)
    print('EFB',len(data),'bytes')
if __name__=='__main__':
    wire_xml()
    wire_efb()
