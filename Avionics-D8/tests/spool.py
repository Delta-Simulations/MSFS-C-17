"""Check the local patch and render short offline approximations of the mix."""
import sys
import math
import json
import hashlib
from xml.etree import ElementTree as ET
from pathlib import Path
import numpy as np
from scipy.io import wavfile

c,q=map(lambda s:Path(s).resolve(),sys.argv[1:3])
pack='rr17-charleston-8k/'
audio=pack+'SimObjects/Airplanes/RR17_Charleston_8K/sound/'
installed=(q/'installed.json').exists()
prior=q/'rollback' if installed else c
changes=json.loads((q/'changes.json').read_bytes())
assert len(changes)==5
for k,row in changes.items():
    assert hashlib.sha256((prior/k).read_bytes()).hexdigest()==row['before']
    assert hashlib.sha256((q/k).read_bytes()).hexdigest()==row['after']
    if installed:
        assert (q/k).read_bytes()==(c/k).read_bytes()
for r in json.loads((q/pack/'layout.json').read_bytes())['content']:
    key=pack+r['path']
    assert ((q if key in changes else c)/key).stat().st_size==r['size']
old,new=[ET.parse(p/audio/'sound.xml').getroot() for p in (prior,q)]
def canonical(e):
    return ET.canonicalize(ET.tostring(e),strip_text=True)
sr=48000
t=np.arange(22*sr)/sr
mix={v:np.zeros_like(t) for v in ['Inside','Outside']}
seen=set()
for a,b in zip(old.iter('Sound'),new.iter('Sound'),strict=True):
    if canonical(a)==canonical(b):
        continue
    name=a.get('FileName')
    i=int(name[-1])
    role=name[5:-1]
    view=a.get('ViewPoint')
    assert role in ('starter','inlet','aft','cabin') and i in range(1,5)
    seen.add((name,view))
    dt=t-(i-1)*.045
    rpm=np.interp(dt,[0,2,4,5,7,9,11,12,15,16,18,20,22],
                  [0,17,37,50,61,70,90,100,100,91,65,32,0] if role=='starter' else
                  [0,1,6,12,20,34,78,97,97,86,35,15,0])
    curves=[]
    for tag in ['PitchCurve','VolumeCurve']:
        x,y=a.find(tag),b.find(tag)
        assert x.attrib==y.attrib and y.get('Index')==str(i)
        expected='TURB ENG N2' if role=='starter' else 'TURB ENG N1'
        assert y.get('SimVar')==expected
        xx,yy=np.array([(float(p.get('SimValue')),float(p.get('Output'))) for p in y]).T
        assert np.all(np.diff(xx)>0)
        if tag=='PitchCurve':
            assert min(yy)>0 and max(yy)<2 and np.all(np.diff(yy)>0)
        else:
            assert yy[0]==0 and min(yy)>=0 and max(yy)<=100
            if role=='starter':
                assert np.interp(57,xx,yy)==0
            else:
                assert np.interp(96,xx,yy)>np.interp(80,xx,yy)>np.interp(20,xx,yy)>0
        curves.append(np.interp(rpm,xx,yy))
        x[:]=[];y[:]=[]
    rate,s=wavfile.read(c/audio/(name+'.wav'))
    assert rate==sr and s.ndim==1 and s.dtype==np.int16
    phase=np.cumsum(curves[0])%len(s)
    j=phase.astype(int)
    sample=s.astype(float)/32768
    sound=sample[j]+(phase-j)*(sample[(j+1)%len(s)]-sample[j])
    if role=='starter':
        sound[t>10]=0
    mix[view]+=sound*np.sqrt(curves[1]/100)
assert len(seen)==20 and canonical(old)==canonical(new)
for view,y in mix.items():
    rms=lambda a,b:20*math.log10(np.std(y[sr*a:sr*b]))
    peak=max(abs(y))
    print(view,'peak %.3f, idle %.1f dBFS, takeoff %.1f dBFS' % (peak,rms(7,8),rms(13,15)))
    assert peak<.97 and rms(13,15)>rms(7,8)+2
    if len(sys.argv)>3:
        path=Path(sys.argv[3])
        path.mkdir(parents=True,exist_ok=True)
        wavfile.write(path/(view+'.wav'),sr,np.rint(y*32767).astype('<i2'))
print('PASS 20 engine routes, entire layout, unchanged non-engine audio and event bindings')
