"""Private C-17 cargo sounds. MSFS Wave Data events, 48 kHz mono PCM16."""
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy import signal
import xml.etree.ElementTree as ET
D=Path(__file__).resolve().parent
R=48000
DRIVE_SECONDS=80
CREW_SECONDS=32
# Percentage keys in behavior.CUES. Contact markers fire in both directions.
HOOKS=(32,38,62,68,81,87)
TRACK_LOOP=4.75
SHOES_PER_LOOP=11

def chain_hook(rng):
    """Contact, chain pull, over-centre lock and a few settling links.

    Shorter than the closest pair of cue triggers (1.92 s). The pulse itself
    lasts 250 ms, so BreakOnStop keeps the release tail audible.
    """
    latch=np.zeros(round(1.54*R))
    # Keep a little reader preroll, with the first steel contact within 100 ms.
    slide=filt(take(425271,.10,1.18),620,6900)
    u=np.arange(len(slide))/R
    envelope=np.interp(u,[0,.07,.20,.30,.49,.57,.75,1.08],
                       [0,.62,.34,.14,.87,.56,.12,0])
    add(latch,.055,gain(soften(slide*envelope,.01,.07),-19))
    # Distinct hook, locking cam and deck panel responses.
    for t,f,d in [(.078,222,-3),(.085,749,-6),(.108,1580,-13),
                  (.145,498,-8),(.263,314,-12),(.591,136,-4),
                  (.598,410,-2),(.618,913,-7),(.656,1374,-11),
                  (.715,323,-7),(.747,826,-14),(.895,577,-13)]:
        add(latch,t,gain(metallic(rng,f,.23),d))
    for t in [.164,.199,.227,.340,.369,.419,.447,.509,.538,.569,.774,.803,.941,.981,1.095]:
        level=-11.5 if .34<t<.57 else -14.5
        if t>.77:level-=12*(t-.77)
        add(latch,t,gain(metallic(rng,rng.uniform(1120,2240),.121),level+rng.uniform(-2,1)))
    # Higher-Q ringing steel decays in the hollow fuselage.
    t=np.arange(round(.50*R))/R
    for at,base in [(.084,631),(.60,485)]:
        ring=sum(np.sin(2*np.pi*t*base*k)*np.exp(-t*(9+3*k))/k for k in (1,1.717,2.345,4.226))
        add(latch,at,gain(soften(ring,.001,.1),-15))
    dry=filt(latch,68,8200)
    for at,db in [(.014,-13),(.028,-16),(.035,-18),(.059,-19),(.077,-21),(.113,-23)]:
        add(latch,at,dry*10**(db/20))
    return gain(soften(filt(latch,67,9000),.015,.12),-9.3)

def take(n,a,b):
    r,v=wavfile.read(D/'recordings'/f'{n}.wav')
    assert r==R and v.dtype==np.int16 and v.ndim==1
    return v[round(a*r):round(b*r)].astype(float)/32768.
def filt(x,a,b):
    return signal.sosfiltfilt(signal.butter(3,[a,b],btype='bandpass',fs=R,output='sos'),x)
def gain(x,db):return x*(10**(db/20)/np.max(abs(x)))
def wrap(x,s):
    n=round(R*s)
    t=np.linspace(0,np.pi/2,n)
    return np.r_[x[n:-n],np.cos(t)*x[-n:]+np.sin(t)*x[:n]]
def soften(x,a=.009,b=.1):
    x=x.copy()
    x[:int(a*R)]*=np.linspace(0,1,int(a*R))**2
    x[-int(b*R):]*=np.linspace(1,0,int(b*R))**2
    return x
def metallic(rng,freq,n=.14):
    t=np.arange(round(R*n))/R
    y=0
    for k in [1,1.34,2.7,3.14,4.88]:
        y+=np.sin(t*2*np.pi*freq*k)*np.exp(-t*rng.uniform(26,72))/k**.73
    y+=rng.normal(size=len(t))*np.exp(-t*115)*.43
    return soften(y,.00045,.032)
def add(x,sec,v):
    j=round(R*sec)
    x[j:j+len(v)]+=v[:len(x[j:j+len(v)])]
def wav(f,x):
    assert np.isfinite(x).all() and np.max(abs(x))<=.97
    wavfile.write(f,R,np.rint(x*32767).astype('<i2'))
def samples():
    rng=np.random.default_rng(1701)
    # Steady final turbine segment only. Exclude the countdown, voices
    # and wind-down, crossfading the boundary of the loop.
    steady=take(542582,16.35,22.52)
    loop=wrap(filt(steady,46,9800),.73)
    v=np.arange(len(loop))/len(loop)
    whine=sum(a*np.sin(2*np.pi*(round(f*len(loop)/R)*v+np.sin(6*np.pi*v)*1.2+np.sin(16*np.pi*v)*.18)) for f,a in [(380,.38),(735,.7),(1470,.23),(2213,.08)])
    turbine=gain(gain(loop,-3)+gain(whine,-21),-7.3)
    grit=wrap(filt(take(187676,.09,5.35),210,6750),.51)
    # A shoe crosses the deck every 153.4 mm. The measured 24.54 m path
    # over 80 s averages two steps/s, peaking at 2.43 steps/s on the ramp.
    # Reset both impact cadence and ambience at the same loop boundary.
    y=np.zeros(round(TRACK_LOOP*R))
    assert len(grit)==len(y)
    for i in range(SHOES_PER_LOOP):
        when=.055+i*TRACK_LOOP/SHOES_PER_LOOP+rng.uniform(-.005,.005)
        add(y,when,gain(metallic(rng,rng.uniform(77,104),.19),rng.uniform(-5,-1)))
        add(y,when+.019,gain(metallic(rng,rng.uniform(342,502),.125),rng.uniform(-12,-7)))
        # Offset the second side to avoid perfectly synchronized impacts.
        add(y,when+rng.uniform(.060,.075),gain(metallic(rng,rng.uniform(113,148),.14),rng.uniform(-11,-6)))
    tracks=gain(gain(grit,-5)+gain(y,-3),-9.2)
    latch=chain_hook(rng)
    end=np.zeros(round(2.1*R))
    x=take(542582,21.5,23.94)
    t=np.arange(round(1.88*R))/R
    tail=np.interp((1.06*t-.16*t*t)*R,np.arange(len(x)),x)
    add(end,.106,gain(soften(filt(tail,60,4500),.04,1.57),-10.8))
    return dict(TURBINE=turbine,TRACKS=tracks,LATCH=latch,ROLLOFF=end)

def event(i,name):
    drive=name in ('TURBINE','TRACKS')
    var='MOVING' if drive else ('CLINK' if name=='LATCH' else 'EXIT')
    attr='Continuous="true" BreakOnStop="false" FadeOutType="2" FadeOutTime="0.24" MuteOnVPChange="true"' if drive else 'Continuous="false" BreakOnStop="true"'
    # Omit ViewPoint to permit both cameras. New root is in both interior LODs.
    s=f'    <Sound WwiseData="false" WwiseEvent="custom_misc_sound_{i:02d}" FileName="RR17_M1_{name}" Model="Interior" NodeName="RR17_M1A1" FullScaleDistance="14" {attr} LocalVar="RR17_M1_{var}" Units="Number" Index="0">\n      <Range LowerBound="0.5" />\n'
    if drive:
        # Shared clock for both loops, with the ramp load peaking near 40%.
        # The endpoints are attenuated as vehicle.motion eases to rest.
        if name=='TURBINE':
            keys=[0,5,15,24,38,49,58,68,85,95,100]
            pitch=[.88,.91,.975,1.,1.062,1.074,1.048,1.,.957,.908,.882]
            volume=[29,43,68,81,94,98,93,79,66,45,30]
        else:
            # speed = gradient of the animated path, divided by the track
            # pitch and the recorded step frequency. Silence the slowest
            # two percent to mask extreme resampling at the endpoints.
            keys=[0,2,4,6,8,10,12,14,16,20,30,35,40,45,55,60,65,84,86,88,90,92,94,96,98,100]
            pitch=[.01,.039,.1495,.3149,.51,.7051,.8705,.981,1.0199,1.02,1.0267,
                   1.0291,1.0474,1.0398,1.0397,1.0415,1.02,1.0199,.981,.8705,
                   .7051,.51,.3149,.1495,.039,.01]
            volume=[0,0,.25,4,19,36,54,66,72,78,88,94,98,94,90,89,84,72,65,52,36,17,4,.25,0,0]
        curves=[('Pitch',pitch),('Volume',volume)]
    elif name=='LATCH':
        # Distinct hook sizes. Hold pitch around each crossing in both
        # directions to avoid an artificial pitch sweep through the hit.
        keys=[0,31,33,37,39,61,63,67,69,80,82,86,88,100]
        curves=[('Pitch',[.97,.97,.97,1.045,1.045,.923,.923,1.015,1.015,1.07,1.07,.952,.952,.952])]
    else:
        curves=[]
    clock='POS' if drive else 'CREW'
    for kind,curve in curves:
        s+=f'      <{kind}Curve LocalVar="RR17_M1_{clock}" Units="Number" Index="0">\n'
        for v,out in zip(keys,curve,strict=True):
            s+=f'        <Point SimValue="{v}" Output="{out}" />\n'
        s+=f'      </{kind}Curve>\n'
    return s+'    </Sound>\n'

def patch(src,dest):
    xml=(src/'sound.xml').read_bytes()
    marker=b'</SimVarSounds>'
    assert xml.count(marker)==1 and b'RR17_M1_' not in xml
    dest.mkdir(exist_ok=True,parents=True)
    payload=samples()
    lines='\n    <!-- RR17 M1A1 cargo audio -->\n'
    for i,(name,sample) in enumerate(payload.items(),start=5):
        assert f'custom_misc_sound_{i:02d}'.encode() not in xml.lower()
        wav(dest/('RR17_M1_'+name+'.wav'),sample)
        lines+=event(i,name)
    if b'\r\n' in xml:lines=lines.replace('\n','\r\n')
    out=xml.replace(marker,lines.encode()+marker)
    assert out.replace(lines.encode(),b'')==xml
    ET.fromstring(out)
    (dest/'sound.xml').write_bytes(out)
    return [dest/('RR17_M1_'+name+'.wav')for name in payload]
def demo():
    """Normal speed mix. Use the actual SDK event curves and contact clocks."""
    payload=samples()
    drive_frames=DRIVE_SECONDS*R
    mix=np.zeros((DRIVE_SECONDS+CREW_SECONDS)*R)
    pos=np.clip(np.arange(drive_frames+round(.36*R))*100/drive_frames,0,100)
    for i,name in enumerate(('TURBINE','TRACKS'),5):
        el=ET.fromstring(event(i,name))
        def curve(k):
            return np.interp(pos,*np.array([(float(q.get('SimValue')),float(q.get('Output')))for q in el.find(k+'Curve')]).T)
        x=payload[name]
        # Wrap interpolated samples across the loop seam.
        v=np.interp(np.cumsum(curve('Pitch'))%len(x),np.arange(len(x)+1),np.r_[x,x[0]])
        layer=v*np.sqrt(curve('Volume')*.01)
        mix[:len(layer)]+=soften(layer,.15,.24)
    add(mix,DRIVE_SECONDS,payload['ROLLOFF'])
    el=ET.fromstring(event(7,'LATCH'))
    k,pitch=np.array([(float(q.get('SimValue')),float(q.get('Output')))for q in el.find('PitchCurve')]).T
    for hook in HOOKS:
        x=payload['LATCH']
        at=DRIVE_SECONDS+hook*CREW_SECONDS/100
        # Reflect the slight pitch differences between the six hookups, even
        # when the crew percent crosses a pitch key as the sample tails away.
        phase=np.cumsum(np.interp(hook+np.arange(2*R)*100/(CREW_SECONDS*R),k,pitch))
        sound=np.interp(phase,np.arange(len(x)),x,right=0)
        add(mix,at,sound)
    out=gain(soften(mix,.05,.14),-1.6)
    preview=D/'pv'/'Full-load.wav'
    preview.parent.mkdir(exist_ok=True)
    wav(preview,out)
    return preview

if __name__=='__main__':
    print(demo())
