"""Bind local MSFS military crew variants via VFS. No character .bin or DDS payloads."""
from pathlib import Path
import json,uuid
import numpy as np
from xml.sax.saxutils import escape
import xml.etree.ElementTree as ET
from pack import PKG,save,OUT,ROOT,read,sha,correct
from wire import L,mix,worker,sec,crew,ground,active,paths
from motion.motion import PEOPLE,load
from stride import walking
from seats import seats
PEOPLE_ROOT=PKG/'SimObjects/Humans'
assign=(1,2,2,1)
def title(i):return 'RR17_Aircrew_'+(str(i) if i<4 else 'Driver'+str(i-3))
def guid(label):return '{'+str(uuid.uuid5(uuid.NAMESPACE_URL,'rr17/crew/oshkosh/'+label)).upper()+'}'
def fit_ramp(i):
    # Sample the skin of the unadjusted model. Only adjust the walk-off,
    # never the work pose or shared first frame of the exit and return paths.
    from rigcheck import Person
    from scipy.ndimage import gaussian_filter1d
    c=Person(i)
    step=np.zeros((1953,3))
    for mixed,first,inc in [(True,400,1),(False,1200,-1),(True,1201,1),(False,1577,1)]:
        keys=first+inc*np.arange(376)
        gaps=np.array([c.gap(k,mixed) for k in keys])
        assert abs(gaps).max()<.055, (i,first,keys[abs(gaps).argmax()],gaps.min(),gaps.max())
        fade=np.minimum(1.,np.arange(376)/5.)
        step[keys,1]=gaussian_filter1d(.0015-gaps,.54,mode='nearest')*(fade**2*(3.-2.*fade))
    step[775:826,1]=np.linspace(step[775,1],step[825,1],51)
    return step
def build_actor(i,steps=None):
    drive=i>=4
    person=i-3 if drive else assign[i]
    variant=f'ahqw Mil Gcrew USA {person} Walk'
    prefix=title(i)
    folder=PEOPLE_ROOT/prefix
    g=load(person)
    source=PEOPLE/variant/'model'
    assert len(g['buffers'])==1 and len(g['skins'])==1
    # Link the installed library through the MSFS merged SimObjects tree.
    # Only our own animation stream goes in the aircraft package.
    inputs=[source/(variant+'.gltf')]
    b=g['buffers'][0]
    inputs.append(source/b['uri'])
    assert inputs[-1].stat().st_size==b['byteLength']
    b['uri']='../../'+variant+'/model/'+inputs[-1].name
    tex=PEOPLE/'ahqw Gal 1 Walk'/'texture'
    for img in g['images']:
        file=tex/img['uri']
        assert file.is_file(),file
        img['uri']='../../ahqw Gal 1 Walk/texture/'+file.name
        inputs.append(file)
    opt=g['asset']['extensions']['ASOBO_asset_optimized']
    opt.update(UseOnlyFilenameForImageURI=False,BoundingBoxMin=[-18,-4.5,-36],BoundingBoxMax=[34,4,18])
    # Keep only live mesh attributes and native inverse binds. Never invoke the
    # source's automatic walk cycle alongside the retargeted action.
    access=[];views=[];amap={};vmap={}
    def keep(old):
        if old not in amap:
            a=g['accessors'][old].copy()
            idx=a['bufferView']
            if idx not in vmap:
                vmap[idx]=len(views);views.append(g['bufferViews'][idx])
            a['bufferView']=vmap[idx]
            amap[old]=len(access);access.append(a)
        return amap[old]
    for sk in g['skins']:sk['inverseBindMatrices']=keep(sk['inverseBindMatrices'])
    for m in g['meshes']:
        for pr in m['primitives']:
            pr['attributes']={k:keep(o) for k,o in pr['attributes'].items()}
            pr['indices']=keep(pr['indices'])
    g.update(accessors=access,bufferViews=views,animations=[])
    data=bytearray();cache={}
    def add(x):
        x=np.asarray(x,dtype='<f4')
        assert np.isfinite(x).all()
        blob=x.tobytes()
        key=(x.shape,blob)
        if key in cache:return cache[key]
        a=dict(componentType=5126,bufferView=len(views),count=len(x),type=('SCALAR' if x.ndim==1 else 'VEC'+str(x.shape[1])))
        if x.ndim==1:a.update(min=[float(x.min())],max=[float(x.max())])
        views.append(dict(buffer=1,byteLength=len(blob),byteOffset=len(data)))
        data.extend(blob);cache[key]=len(access);access.append(a)
        return cache[key]
    n=g['nodes'];sc=g['scenes'][g['scene']]
    def parent(tag,**kw):
        idx=len(n);n.append(dict(name=prefix+tag,children=sc['nodes'],**kw));sc['nodes']=[idx];return idx
    def new_clip(name,count):
        anim=dict(name=name,samplers=[],channels=[])
        g['animations'].append(anim)
        time=add(np.linspace(0,100/24,count))
        def track(j,path,x):
            assert len(x)==count
            if path=='rotation':x=correct(x)
            n[j][path]=x[0].tolist()
            if np.ptp(x,axis=0).max()<1.e-6:return
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=j,path=path)))
            anim['samplers'].append(dict(input=time,output=add(x),interpolation='LINEAR'))
        return track
    if drive:
        p,q,_=paths.truck(i-4,0)
        stance=seats.seated(person)
        for obj in n:
            if obj['name'] not in stance:continue
            tr,rot=stance[obj['name']]
            obj.update(translation=np.asarray(tr).tolist(),rotation=np.asarray(rot).tolist())
        anchor=parent('_cab',scale=[seats.scale(person)]*3)
        track=new_clip(prefix+'_Travel',401)
        track(anchor,'translation',p);track(anchor,'rotation',q)
        a,b=paths.STARTS[i-4],paths.STOPS[i-4]
        clips=[(prefix+'_Travel',f'{sec} {a} - 0 max {b-a} min 100 * {b-a} /')]
        visible=f'{mix} {active} and {ground} and {L("SECURE")} ! and {sec} 254 < and'
    else:
        # One crew clip covers tie-down and both exits. The bay origin differs
        # by a pair of deck anchor rows between solo and mixed, so drive it with its own binding.
        from truckcrew import task
        track=new_clip(prefix+'_Work',2354)
        base=walking(i,person)
        extra=task(i,person,base)
        tr={k:tuple(np.vstack((a,b)) for a,b in zip(base[k],extra[k])) for k in base}
        assert set(tr)=={o['name'] for o in n if 'mesh' not in o}
        for j,o in enumerate(n):
            if o['name'] not in tr:continue
            p,q=tr[o['name']]
            track(j,'translation',p);track(j,'rotation',q)
        if steps is not None:track(parent('_footing'),'translation',np.vstack([steps,np.zeros((401,3))]))
        frame=parent('_bay')
        new_clip(prefix+'_Stop',2)(frame,'translation',np.array([[0,-1.686824,paths.SOLO_Z],[0,-1.686824,paths.MIXED_Z]]))
        clips=[(prefix+'_Work',worker()),(prefix+'_Stop',f'{mix} if{{ 100 }} els{{ 0 }}')]
        visible=f'{active} {L("POS")} 99.99 >= and {ground} and {crew} 0 > and {crew} 100 < and'
        visible+=f' {mix} {active} and {ground} and {sec} 136 > and {sec} 168 < and or'
    parent('_visible')
    g['buffers'].append(dict(uri='CrewMotion.bin',byteLength=len(data)))
    cfg=f'[VERSION]\nmajor=1\nminor=0\n[fltsim.0]\ntitle={prefix}\nmodel=\ntexture=\n[General]\ncategory=Human\nDistanceToNotAnimate=500\n[contact_points]\nstatic_cg_height=0\nstatic_pitch=0\n'
    xml=f'<ModelInfo version="1.1" guid="{guid(prefix)}"><LODS><LOD minSize="0" ModelFile="Service.gltf"/></LODS>\n'
    for clip,_ in clips:xml+=f'<Animation name="{clip}" guid="{guid(clip)}" type="Sim" typeParam="AutoPlay" length="100"/>\n'
    xml+='<ModelBehaviors><Include ModelBehaviorFile="Asobo\\Generic.xml"/>\n'
    visid=prefix+'_Gate' if drive else 'RR17_M1A1_Workers'+str(i)
    xml+=f'<Component ID="{visid}" Node="{prefix}_visible"><UseTemplate Name="ASOBO_GT_Visibility"><VISIBILITY_CODE>{escape(visible)}</VISIBILITY_CODE></UseTemplate></Component>\n'
    for k,(clip,expr) in enumerate(clips):
        key=clip if drive or k else 'RR17_M1A1_Motion'+str(i)
        xml+=f'<Component ID="{key}"><UseTemplate Name="ASOBO_GT_Anim_Code"><ANIM_NAME>{clip}</ANIM_NAME><ANIM_LENGTH>100</ANIM_LENGTH><ANIM_LAG>0</ANIM_LAG><ANIM_CODE>{escape(expr)}</ANIM_CODE></UseTemplate></Component>\n'
    xml+='</ModelBehaviors></ModelInfo>'
    ET.fromstring(xml)
    files={'sim.cfg':cfg,'model/model.cfg':'[models]\nnormal=Service.xml\n','model/Service.xml':xml,'model/Service.gltf':g,'model/CrewMotion.bin':data,'texture/texture.cfg':'[fltsim]\nfallback.1=..\\..\\ahqw Gal 1 Walk\\texture\n'}
    for name,value in files.items():
        save(OUT/folder/name,value.encode() if isinstance(value,str) else value)
    print(prefix,'->',variant,'channels',sum(len(a['channels']) for a in g['animations']),'own bytes',len(data))
    return [folder/k for k in files],inputs
def build():
    dependencies={};files=[]
    for j in range(6):
        added,linked=build_actor(j)
        if j<4:added,linked=build_actor(j,fit_ramp(j))
        files.extend(added)
        for f in linked:
            dependencies[f.relative_to(PEOPLE.parents[2]).as_posix()]=sha(f)
    save(ROOT/'required.json',dependencies)
    return files
