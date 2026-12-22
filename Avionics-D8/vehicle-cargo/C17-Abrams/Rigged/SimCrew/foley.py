"""C-17 cargo foley. Samples and provenance are in soundcheck/CREDITS.md.
All preview cues are mono 48 kHz and gain-matched. Call latch_wav for the
legacy in-sim event. It preserves the existing 1.54 s duration and format.
"""
from functools import lru_cache
from pathlib import Path
import os
from io import BytesIO
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
import numpy as np

RATE=48000
HERE=Path(os.environ.get('C17_CARGO_FIXTURES',Path(__file__).resolve().parents[1]/'inputs'))/'SimCrew/soundcheck'

@lru_cache(32)
def _take(name):
    sr,x=wavfile.read(HERE/(name+'.wav'))
    assert sr==RATE and x.ndim==1 and x.dtype==np.int16
    return x.astype(float)/32768.

@lru_cache(256)
def _band(a,b):
    return butter(2,[a,b],btype='bandpass',fs=RATE,output='sos')

def _trim(x,start=.003,end=.025):
    a,b=[min(len(x)//2,max(1,round(t*RATE))) for t in (start,end)]
    x[:a]*=np.sin(np.linspace(0,np.pi*.5,a))**2
    x[-b:]*=np.sin(np.linspace(np.pi*.5,0,b))**2
    return x

def _peak(x):
    return x/np.maximum(abs(x).max(),1e-10)

def _cue(name,speed,a,b,shift=0.,length=.75):
    source=_take(name)[round(shift*RATE):]
    y=np.interp(np.arange(0,min(len(source),length*RATE*speed),speed),np.arange(len(source)),source)
    return _peak(_trim(sosfilt(_band(a,b),y),.0013,.024))

def _add(x,at,y,gain):
    a=round(at*RATE)
    if a<0: y=y[-a:];a=0
    if a>=len(x):return
    x[a:a+len(y)]+=gain*y[:len(x)-a]

@lru_cache(2)
def _room(inside):
    rng=np.random.default_rng(719 if inside else 874)
    # Short, irregular early reflections and diffuse tail inside the bay.
    t=np.arange(round((.254 if inside else .093)*RATE))/RATE
    tail=sosfilt(_band(117,3970),rng.normal(size=len(t)))
    tail*=np.exp(-t*(24 if inside else 54))*np.minimum(1,t/.014)
    tail*=(.17 if inside else .043)/np.linalg.norm(tail)
    for at,amount in ((.0064,.10),(.011,-.087),(.0173,.075),(.0265,.064),(.043,.042)):
        tail[round(at*RATE)]+=amount*(1 if inside else .24)
    tail[0]=1
    return tail

def _print(x,peak,inside=True):
    y=fftconvolve(sosfilt(_band(52,9750),x),_room(inside))[:len(x)]
    return _peak(_trim(y,.0014,.033))*peak

def _shell(rng,hard=False):
    # Broad-band deck response. No repeated sine hit or sustained ring.
    t=np.arange(int(.19*RATE))/RATE
    r=rng.normal(size=len(t))
    x=sosfilt(_band(83 if hard else 67,265 if hard else 195),r)
    x+=.19*sosfilt(_band(307,673),r)
    x*=np.exp(-t*rng.uniform(27,40))*np.sin(np.minimum(np.pi/2,t*320))**2
    return _peak(x)

def foot(actor,step,on_metal=True):
    """A heel, then a softer sole and a small cloth movement, timed to contact."""
    actor=int(actor);step=int(step)
    rng=np.random.default_rng((1157+7919*actor+3413*step)%2**32)
    v=(.91,1.04,1.0,.94)[actor%4]*rng.uniform(.948,1.036)
    x=np.zeros(int(.409*RATE))
    idx=(actor*2+step*5+step//7)%6
    # Align each original strike to its first pressure transient.
    name='step'+str(idx+1)
    onset=(.082,0.,.048,.002,.07,.018)[idx]
    _add(x,0.,_cue(name,v,73,5300 if on_metal else 4350,onset),.75)
    _add(x,.004,_shell(rng,on_metal),.48 if on_metal else .35)
    _add(x,rng.uniform(.048,.085),_cue('step'+str((idx+3)%6+1),v*.93,180,2200),.26)
    _add(x,.018,_cue('cloth-heavy' if actor%2 else 'cloth',rng.uniform(.92,1.19),400,3840),.105)
    if on_metal:
        _add(x,.002,_cue('armor-light',rng.uniform(.82,1.15),213,2740,.042),.125)
    return _print(x,(.120 if on_metal else .086)*rng.uniform(.73,1.11),on_metal)

def pickup(seed=0):
    """Short lift of slack links. Place before the lock marker."""
    rng=np.random.default_rng((int(seed)+9111)%2**32)
    x=np.zeros(round(.55*RATE))
    _add(x,0.,_cue('cloth-heavy',rng.uniform(.94,1.2),132,4900),.16)
    _add(x,.012,_cue('chainmail'+str(1+int(seed)%2),rng.uniform(.79,1.06),291,6240),.54)
    for at in (.05,.175,.326):
        _add(x,at+rng.uniform(-.014,.013),_cue('metal-small'+str(rng.integers(1,3)),rng.uniform(.43,.72),432,5200),rng.uniform(.065,.135))
    return _print(sosfilt(_band(100,4900),x),rng.uniform(.097,.119))

def latch(seed=0):
    """Short lock and secondary touches, followed by the loose links settling."""
    rng=np.random.default_rng((int(seed)+2978)%2**32)
    x=np.zeros(round(1.54*RATE))
    _add(x,.003,_cue('armor-light',rng.uniform(.86,.99),81,4700,.074),.75)
    _add(x,.008,_shell(rng,True),.48)
    _add(x,.009,_cue('metal-small1',rng.uniform(.425,.57),350,5370),.49)
    _add(x,.022,_cue('chainmail2',rng.uniform(.73,.93),210,5380),.38)
    for j,level in enumerate((.235,.172,.117,.056)):
        at=(.134,.273,.46,.625)[j]+rng.uniform(-.019,.023)
        _add(x,at,_cue('metal-small'+str(rng.integers(1,3)),rng.uniform(.32,.48),318,4610),level)
        _add(x,at+.003,_shell(rng,True),level*.32)
    _add(x,.31,_cue('chainmail1',rng.uniform(.91,1.08),237,5430,.025),.22)
    _add(x,.52,_cue('cloth',.92,240,4500),.072)
    return _print(sosfilt(_band(70,4880),x),rng.uniform(.222,.256))

def bed(seconds):
    """Quiet mechanical airflow giving context to otherwise isolated contacts."""
    n=int(round(float(seconds)*RATE))
    if n<1:return np.zeros(0)
    rng=np.random.default_rng(22681)
    out=np.empty(n)
    def band(lo,hi,level):
        y=sosfilt(_band(lo,hi),rng.normal(size=n+RATE))[RATE:]
        return y*(level/max(np.sqrt(np.mean(y*y)),1e-9))
    out[:]=band(86,292,.0056)
    out+=band(35,92,.0018)
    out+=band(340,1920,.0025)
    out+=band(1810,6040,.00066)
    u=np.arange(n)/RATE
    out+=.0019*np.sin(u*np.pi*2*122.8+.25*np.sin(u*.91))+.00074*np.sin(u*np.pi*2*245.6)
    out*=1+.05*np.sin(u*1.4)+.04*np.sin(u*.72)
    return _trim(out*1.20,.31,.46)

def latch_wav(seed=17):
    raw=BytesIO()
    wavfile.write(raw,RATE,np.rint(latch(seed)*32767).astype('<i2'))
    return raw.getvalue()

if __name__=='__main__':
    import wave
    from hashlib import sha256
    raw=latch_wav()
    with wave.open(BytesIO(raw)) as w:
        assert w.getparams()[:5]==(1,2,48000,73920,'NONE')
    assert raw==latch_wav()
    for label,fn in [('steps',lambda j:foot(j%4,j,j%3!=2)),('pickup',pickup),('lock',latch)]:
        rows=[fn(i) for i in range(28)]
        assert len({sha256(k.tobytes()).hexdigest() for k in rows})==len(rows)
        assert all(np.all(np.isfinite(x)) and max(abs(x))<.4 and x[0]==x[-1]==0. for x in rows)
        print(label,'peak range dBFS',np.round(20*np.log10(np.percentile([max(abs(x)) for x in rows],[0,100])),1))
    print('WAV bytes',len(raw),sha256(raw).hexdigest())
