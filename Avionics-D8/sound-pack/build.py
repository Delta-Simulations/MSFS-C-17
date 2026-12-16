"""Offline personalized overlay for Delta 4.7.0. No Community writes."""
from pathlib import Path
import hashlib, json, os, re, subprocess, sys, xml.etree.ElementTree as ET
import numpy as np
from scipy import signal, ndimage
from scipy.io import wavfile

sr = 48000
rng = np.random.default_rng(7187)
digest = lambda f: hashlib.file_digest(f.open('rb'),'sha256').hexdigest()
name = 'rr17-c17-sound'
relative = Path('SimObjects/Airplanes/C17/Sound')
original = Path(sys.argv[1]).resolve()
qa = Path(sys.argv[2]).resolve()
pack = qa/name
folder = pack/relative
assert qa.name=='charleston-audio' and 'community' not in str(qa).lower()
assert original.name=='deltasimulations-c17'
assert json.loads((original/'manifest.json').read_text('utf-8-sig'))['package_version']=='4.7.0'
base = original/relative
assert digest(base/'sound.xml')=='460e7f0d614894f5584712c56212c899c4264985fa764382116e79230037f943'
assert digest(base/'DeltaSim_C17.PC.PCK')=='748b6273252cb29bf2bfd623179c21212d87317b3567abbf4965619092d525fc'
folder.mkdir(parents=True,exist_ok=True)
assert folder.resolve()==folder and all(not f.is_symlink() and not f.is_junction() for f in pack.rglob('*'))
decoder = next((qa/'lib/imageio_ffmpeg/binaries').glob('ffmpeg*.exe'))
sources=json.loads((Path(__file__).with_name('sources.json')).read_text())
for id_,entry in sources.items():
    assert digest(qa/'sources'/(id_+'.mp4'))==entry['sha256'],id_
cues={}
def excerpt(id_,s,duration):
    path=qa/'sources'/f'{id_}.mp4'
    cues.setdefault(id_,[]).append([s,duration])
    cmd=[str(decoder),'-v','error','-nostdin','-ss',str(s),'-i',str(path),'-t',str(duration),'-vn','-ac','1','-ar',str(sr),'-f','f32le','-']
    y=np.frombuffer(subprocess.check_output(cmd),dtype='<f4').astype('f8')
    assert abs(len(y)-round(duration*sr))<400 and np.std(y)>.0002
    return y
def band(y,lo,hi):
    return signal.sosfiltfilt(signal.butter(3,[lo,hi],'bandpass',fs=sr,output='sos'),y)
def unit(y):
    return (y-y.mean())/max(y.std(),1e-8)
def even(y):
    # Take out the level ramp of a pass without flattening the short transients.
    e=np.sqrt(np.maximum(1e-10,ndimage.uniform_filter1d(y*y,int(sr*.44))))
    return unit(y/np.maximum(e,e.mean()*.37)**.82)
def loop(y,secs=.52):
    n=int(secs*sr)
    assert len(y)>3*n
    # Place a correlation-compensated crossfade *inside* the loop. The
    # playback boundary is two consecutive samples from the original take.
    a,b=y[-n:],y[:n]
    p=.5-.5*np.cos(np.linspace(0,np.pi,n))
    corr=np.clip(np.corrcoef(a,b)[0,1],-.42,.96)
    joined=(a*(1-p)+b*p)/np.sqrt(1-2*(1-corr)*p*(1-p))
    z=np.r_[y[n:-n],joined]
    j=np.argmin(np.abs(z[len(z)//4:len(z)//2]))+len(z)//4
    return np.roll(z,-j)
def write(label,y,db,one=False):
    y=unit(y)
    if one:
        n=min(280,len(y)//10)
        y[:n]*=np.linspace(0,1,n)
        y[-n:]*=np.linspace(1,0,n)
    y*=min(10**(db/20),.48/max(abs(y)))
    assert np.isfinite(y).all() and abs(y).max()<.5
    wavfile.write(folder/('rr17_'+label+'.wav'),sr,np.rint(y*32767).astype('<i2'))

# Flight-line whine and under-wing airflow. Weight the near-field tonal
# component separately from the broadband rush, which gets its own N1 curve.
idle=excerpt(870315,145.65,11.8)
taxi=excerpt(842153,117.8,9.4)
flow=excerpt(828899,56.0,10.6)
rear=excerpt(870315,216.6,2.57)
depart=excerpt(537723,146.3,3.95)
reverse=excerpt(722757,61.15,6.45)
deck=excerpt(565849,29.35,7.15)
run=excerpt(685401,253.9,13.55)
roll=excerpt(565849,24.87,3.68)
rattle=excerpt(391315,70.35,4.2)
def layer(a,lo,hi):
    return even(band(a,lo,hi))
# Different offsets and lengths per rotor avoid phase-locked copies.
def mix(length,parts,seed):
    ans=np.zeros(round(sr*length))
    for j,(w,s) in enumerate(parts):
        a=loop(s,.35 if len(s)<sr*4 else .52)
        start=(round((seed*1.137+j*.93)*sr))%len(a)
        ans+=w*unit(np.resize(np.roll(a,start),len(ans)))
    return loop(ans,.62)
for i in range(1,5):
    front=mix(8.2+.21*i,[(.62,layer(idle,430,5800)),(.40,layer(taxi,900,7800)),(.46,layer(flow,85,830))],i)
    aft=mix(7.4+.27*i,[(.65,layer(rear,65,870)),(.51,layer(depart,390,5300)),(.25,layer(flow,700,7100))],i)
    starter=mix(6.8+.19*i,[(.58,layer(idle,980,3100)),(.48,layer(flow,3200,9400)),(.33,layer(taxi,240,1100))],i)
    cabin=mix(7.8+.18*i,[(.76,layer(run,54,640)),(.47,layer(deck,280,1500)),(.12,layer(idle,920,2400))],i)
    rev=mix(6.2+.24*i,[(.76,layer(reverse,125,6900)),(.32,layer(reverse,50,390))],i)
    for what,y,db in [('inlet',front,-26),('aft',aft,-25),('starter',starter,-29),('cabin',cabin,-31),('reverse',rev,-26)]:
        write(what+str(i),y,db)
write('wind',loop(layer(deck,190,3200)),-34)
write('roll',loop(layer(run,30,235),.81),-26)
write('tyres',mix(9.1,[(.8,layer(roll,45,450)),(.32,layer(rattle,250,2300))],2),-28)
# Sound-design exercise, not a physical change. Build a non-uniform sequence
# of recorded low impacts with panel buzz and staggered bogie responses.
def impact(length,scale,source,sharpness):
    t=np.arange(round(length*sr))/sr
    env=(-np.expm1(-t*240))*np.exp(-t*sharpness)
    start=int(rng.integers(0,len(source)-len(t)-1))
    crunch=unit(source[start:start+len(t)])
    body=np.sin(2*np.pi*(53*scale*t+.62*(-np.expm1(-t*70))))+.38*np.sin(2*np.pi*91*scale*t)
    return env*(.63*body+.65*crunch+.14*unit(band(rng.normal(size=len(t)),280,1800)))
frame=band(roll,38,280)
bed=np.zeros(int(sr*16.37))
# At the unity pitch 85 kt reference, offsets are based on the installed
# 58.5, 0 and -9.5 ft gear locations. Pitch tracks speed between 38-155 kt.
when=.26
while when<15.45:
    gain=rng.uniform(.10,.55)*(1.85 if rng.random()<.2 else 1)
    for delay,weight,tone in [(0,.68,1.21),(.408,1,.86),(.474,.69,.91)]:
        start=int(sr*(when+delay+rng.uniform(-.005,.005)))
        pulse=impact(.31,tone,frame,16)*gain*weight
        bed[start:start+len(pulse)]+=pulse
    when+=rng.uniform(.16,.47)
write('joints',bed,-31)
write('rattle',loop(band(rattle,235,1900),.4),-35)
for w,tone in [('left',.81),('right',.89),('nose',1.18)]:
    pulse=impact(.68,tone,frame,9)
    if w!='nose':pulse[int(.064*sr):]+=.5*impact(.616,.93,frame,12)
    write(w,pulse,-28 if w!='nose' else -30,True)
print('Rendered 28 mono layers from',len(cues),'USAF recordings.')
# Preserve Delta's Wwise definitions. Mount this directory under the same
# VFS path in an optional package, leaving the original sound bank in place.
extra={k:ET.Element(k) for k in ('EngineSoundStates','SimVarSounds','GroundSounds')}
def control(n,u,i=0):
    return dict(SimVar=n,Units=u,Index=str(i))
def snd(group,event,stem,view,continuous=True,**attrs):
    a=dict(WwiseData='false',WwiseEvent=event,FileName='rr17_'+stem,ViewPoint=view,Continuous=str(continuous).lower())
    if continuous:a.update(FadeOutType='2',FadeOutTime='0.20')
    return ET.SubElement(extra[group],'Sound',a|{k:str(v) for k,v in attrs.items()})
def curve(x,prop,v,points):
    e=ET.SubElement(x,prop+'Curve',v)
    for inp,out in points: ET.SubElement(e,'Point',SimValue=str(inp),Output=str(out))
def curves(x,v,pitch,volume):
    curve(x,'Pitch',v,pitch)
    curve(x,'Volume',v,volume)
def limits(x,n,hi=None):
    r=ET.SubElement(x,'Range',LowerBound=str(n))
    if hi is not None:r.set('UpperBound',str(hi))
def require(x,v,lo,hi=None):
    limits(ET.SubElement(x,'Requires',v),lo,hi)
def sv(slot,kind,stem,view,var,low,**attrs):
    x=snd('SimVarSounds',f'custom_{kind}sound_{slot:02}',stem,view,**var,**attrs)
    limits(x,low)
    return x
speed=control('GROUND VELOCITY','knots')
for i in range(1,5):
    n1=control('TURB ENG N1','percent',i)
    n2=control('TURB ENG N2','percent',i)
    def eng(offset,kind,heading,distance,on):
        return snd('EngineSoundStates',f'custom_engine_sound_{i+offset:02}',kind+str(i),'Outside',
            EngineIndex=i,StateOff='false',StateStart='true',StateOn=on,
            ConeHeading=heading,InsideConeAngle=112,OutsideConeAngle=278,OutsideConeVolume=9160,FullScaleDistance=distance)
    # N1 shapes both the leading-edge whine and the rear/core layer.
    # Use N2 for the starter ramp, audible before significant fan motion.
    x=eng(0,'inlet',0,26,'true')
    curves(x,n1,[(0,.46),(8,.63),(22,.92),(51,1.16),(86,1.47),(110,1.63)],
           [(0,0),(2,0),(9,9),(20,22),(42,31),(66,38),(91,44),(110,44)])
    x=eng(4,'aft',180,32,'true')
    curves(x,n1,[(0,.54),(23,.72),(54,.87),(94,1),(110,1.07)],
           [(0,0),(6,0),(23,3),(50,11),(74,33),(96,57),(110,60)])
    x=eng(8,'starter',0,16,'false')
    curves(x,n2,[(0,.47),(16,.68),(36,.92),(60,1.16),(100,1.23)],
           [(0,0),(3,1),(13,16),(28,29),(41,18),(57,0),(110,0)])
    x=sv(i,'','cabin'+str(i),'Inside',n1,1)
    curves(x,n1,[(0,.49),(15,.58),(26,.67),(54,.78),(90,1),(110,1.09)],
           [(0,0),(2,0),(11,3),(23,7),(48,12),(70,21),(96,38),(110,38)])
    deploy=control('TURB ENG REVERSE NOZZLE PERCENT','percent',i)
    # No forward-thrust replay of reverser recordings.
    x=sv(4+i,'','reverse'+str(i),'Outside',deploy,3,FullScaleDistance=28,
         PositionX=[-14.33,-7.62,7.62,14.33][i-1],PositionY=[.15,.82,.82,.15][i-1],PositionZ=[1.22,4.27,4.27,1.22][i-1])
    require(x,n1,12)
    curves(x,n1,[(0,.55),(24,.76),(63,1.0),(100,1.16)],[(0,0),(15,0),(25,6),(45,34),(85,56),(110,56)])
    x=sv(8+i,'','reverse'+str(i),'Inside',deploy,3)
    require(x,n1,12)
    curves(x,n1,[(0,.38),(25,.5),(80,.68),(110,.75)],[(0,0),(15,0),(25,1),(60,4),(100,7)])
for j,(label,view,volume,pitch) in enumerate([
    ('roll','Inside',[(0,0),(7,1),(30,6),(60,13),(96,22),(155,29)],[(0,.58),(60,.83),(140,1.12)]),
    ('joints','Inside',[(0,0),(9,0),(22,5),(70,18),(102,26),(160,20)],[(0,.36),(36,.43),(85,1),(155,1.82)]),
    ('rattle','Inside',[(0,0),(24,0),(43,6),(85,16),(140,26)],[(0,.59),(85,.94),(160,1.23)]),
    ('tyres','Outside',[(0,0),(7,1),(30,9),(70,19),(110,32),(155,39)],[(0,.5),(80,.92),(160,1.3)])],1):
    x=sv(j,'ground_',label,view,speed,3,**({'FullScaleDistance':16} if view=='Outside' else {}))
    require(x,control('SIM ON GROUND','Bool'),1,1)
    curves(x,speed,pitch,volume)
air=control('AIRSPEED INDICATED','knots')
x=sv(1,'misc_','wind','Inside',air,35)
curves(x,air,[(0,.54),(130,.77),(260,1.04),(380,1.2)],[(0,0),(35,0),(125,6),(235,16),(350,21)])
for event,stem in [('LEFT','left'),('RIGHT','right'),('CENTER','nose')]:
    x=snd('GroundSounds',event+'_TOUCHDOWN',stem,'All',False,FullScaleDistance=14)
    curve(x,'Volume',speed,[(0,0),(10,0),(30,6),(100,32),(180,43)])
text=(base/'sound.xml').read_text('utf-8-sig')
def fragment(el):
    ET.indent(el,space='  ')
    return ET.tostring(el,encoding='unicode')
for tag,el in extra.items():
    end='</'+tag+'>'
    if tag=='GroundSounds':
        assert '<GroundSounds' not in text
        text=text.replace('<EngineSoundStates>',fragment(el)+'\n<EngineSoundStates>')
    else:
        assert text.count(end)==1
        text=text.replace(end,'\n'.join(fragment(e) for e in el)+'\n'+end)
ET.fromstring(text)
(folder/'sound.xml').write_text(text,encoding='utf-8')
def dump(path,obj):
    path.write_text(json.dumps(obj,indent=2)+'\n',encoding='utf-8')
manifest=dict(dependencies=[dict(name=original.name,package_version='4.7.0')],content_type='MISC',
              title='RR17 C-17 | Flight line and flight deck',manufacturer='Boeing',creator='RR17',
              package_version='0.1.0',minimum_game_version='1.39.12')
dump(pack/'manifest.json',manifest)
files=sorted(f for f in folder.iterdir() if f.is_file())
assert len(files)==29
dump(pack/'layout.json',{'content':[dict(path=f.relative_to(pack).as_posix(),size=f.stat().st_size,
      date=f.stat().st_mtime_ns//100+116444736000000000) for f in files]})
dump(qa/'used-cues.json',cues)
credit=['C-17 audio references | U.S. Air Force via DVIDS. Source pages marked PUBLIC DOMAIN.',
        'The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.',
        'https://www.dvidshub.net/about/copyright','',
        'Edited, filtered, looped and mixed for MSFS. The starter, wheel pulses and impacts are sound design using the sources below. Times are source seconds and durations.']
for k,r in sources.items():
    credit.extend(['',r['by']+' | '+r['page'],str(cues[int(k)])])
(qa/'Credits.txt').write_text('\n'.join(credit)+'\n',encoding='utf-8')
print('Staged',pack)
