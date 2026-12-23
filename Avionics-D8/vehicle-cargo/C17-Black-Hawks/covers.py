"""Static transport covers fitted to the local Delta MH-60M geometry.

All coordinates use the gear-compressed, deck-level local frame of hawk.parts.
The seven protective items are visual props and carry no simulator logic.
"""
import numpy as np

# sRGB, metalness, roughness
MATERIALS={
    220:('Red vinyl', (169,39,31),.008,.68),
    221:('Oxblood binding', (93,23,17),.02,.73),
    222:('Black webbing', (36,36,33),.014,.9),
    223:('Eyelets', (180,156,111),.69,.47),
    224:('Flag print', (240,227,206),0.,.78),
    225:('Field canvas', (87,85,65),.007,.86),
    226:('Olive tape', (55,55,42),.013,.83),
    227:('Warning pennant', (195,38,32),.005,.72),
}
X,Y,Z=np.eye(3)
def _surface(name,m,v,f):
    v=np.array(v,float).reshape(-1,3)
    f=np.array(f,np.int32).reshape(-1,3)
    a,b,c=v[f].transpose(1,0,2)
    face=np.cross(b-a,c-a)
    norm=np.linalg.norm(face,axis=1,keepdims=True)
    assert np.min(norm)>1e-13,(name,m)
    n=np.zeros_like(v)
    for group in f.T:
        np.add.at(n,group,face/norm)
    n/=np.maximum(1.e-10,np.linalg.norm(n,axis=1,keepdims=True))
    u=np.c_[v[:,0]-.6*v[:,1],v[:,2]+v[:,1]].astype(np.float32)
    return name,m,v,f,n,u

def _loft(name,sections,mats,cap=None):
    """Sweep CCW sections along the path with independently coloured cuffs."""
    count=len(sections[0])
    i=np.arange(count)
    j=(i+1)%count
    assert len(mats)==len(sections)-1
    for m in dict.fromkeys(mats):
        bands=[t for t,x in enumerate(mats) if x==m]
        sel=sorted(set(bands+[k+1 for k in bands]))
        faces=[]
        for t in bands:
            p=sel.index(t)*count
            faces.extend((np.c_[i+p,j+p,i+p+count], np.c_[i+p+count,j+p,j+p+count]))
        yield _surface(name,m,np.vstack([sections[t] for t in sel]),np.vstack(faces))
    if cap is not None:
        yield _surface(name+' face',cap,np.vstack((sections[-1],np.mean(sections[-1],axis=0))),np.c_[i,j,i*0+count])

def _circle(count):
    t=np.arange(count)*2.*np.pi/count
    return np.c_[np.cos(t),np.sin(t)]

def _padded(name,outline,depth,origin,x,y,z,c,m1,m2,phase):
    # Close-fitting foam plug with a turned lip, a raised cord and a soft quilted face.
    outline=np.array(outline)
    d=outline-c
    ang=np.arctan2(d[:,1],d[:,0])+phase
    folds=(np.sin(ang*6.+.8)*.003+np.sin(ang*13.+2.)*.002)
    normal=d/np.linalg.norm(d,axis=1,keepdims=True)
    rings=[]
    for scale,offset,h,wrinkle in [(1.,-.019,-.031,0),(1.,-.004,-.014,.25),(1.,.000,.001,.45),
                                   (1.,.001,.010,.65),(1.,-.002,.016,.7),(1.,-.008,.016,.75),
                                   (1.,-.010,.013,.75),(.87,.0,.020,1),(.62,0,.022,.7),(.23,0,.024,.28)]:
        p=c+d*scale+normal*offset
        rings.append(origin+p@np.stack([x,y])+z*(depth+h+wrinkle*folds[:,None]))
    yield from _loft(name,rings,[m2,m2,m1,m2,m2,m1,m1,m1,m1],m1)

def _strap(name,m,path,w,thick=0.002):
    w=np.asarray(w)
    norm=np.cross(w,np.gradient(np.array(path),axis=0))
    norm*=thick*.5/np.linalg.norm(norm,axis=1,keepdims=True)
    sections=[p+np.array([-w*.5-d,-w*.5+d,w*.5+d,w*.5-d]) for p,d in zip(path,norm)]
    yield from _loft(name,sections,[m]*(len(sections)-1),m)

# Stencil strokes for the actual warning text. Strokes are geometric so no extra
# texture atlas, transparency sorting, or hard dependency on a local font is needed.
_LETTERS={
 'R':'06003041423303 2346','E':'40000646 0333','M':'0600234046',
 'O':'103041453616050110','V':'0016263640','B':'060030414233033344453606',
 'F':'400006 0333','L':'000646','I':'0040 2026 0646',
 'G':'41301001051636454323','H':'0006 4046 0343','T':'0040 2026',
}
def _glyphs():
    for i,letter in enumerate('REMOVE BEFORE FLIGHT'):
        if letter==' ':continue
        for stroke in _LETTERS[letter].split():
            coords=np.array([int(x) for x in stroke]).reshape(-1,2)
            for a,b in zip(coords[:-1],coords[1:]):
                t=(b-a)/np.linalg.norm(b-a)
                side=np.array([-t[1],t[0]])*.57
                yield np.array([a-.31*t-side,b+.31*t-side,b+.31*t+side,a-.31*t+side])+[6*i,-3]

def _tag(name,p,width,normal,length,phase=0.,lean=.12,lr=1):
    # A heavy woven warning streamer settles with a slight curl under the grommet.
    down=np.cross(width,normal)
    assert down[1]<-.8
    normal=np.asarray(normal)
    def pts(t,x,d):
        curl=.19*np.sin(t*4.4+phase)+.17*t
        w=width*np.cos(curl)+normal*np.sin(curl)
        offset=.014*np.sin(t*5.2+phase)*t
        return p+length*t*(down+width*lean)+normal*(.003+offset)+w*x+d*normal
    hw=.061*length
    rings=[]
    for t in np.linspace(0,1,18):
        sx=hw*(.74 if t==0 else 1.)
        rings.append(np.array([pts(t,-sx,-.0007),pts(t,sx,-.0007),pts(t,sx,.0007),pts(t,-sx,.0007)]))
    # Width cross face normal gives the direction of the hanging streamer.
    yield from _loft(name+' streamer',rings,[227]*17,227)
    n=_circle(10)
    e=p+.041*length*down+.004*normal
    for side in (1,-1):
        disc=n[:,0,None]*width-n[:,1,None]*down
        ring=[e+disc*.005+normal*(side*.0003),e+disc*.005+normal*(side*.0023),
              e+disc*.0027+normal*(side*.0023),e+disc*.0027+normal*(-side*.0001)]
        if side<0:ring=[r[::-1] for r in ring]
        yield from _loft(name+' eyelet',ring,[223,223,222],222)
    v=[];f=[]
    for quad in _glyphs():
        # Letters flow down the streamer. Their baseline points towards -X.
        for side in [1,-1]:
            j=len(v)
            for u,b in quad:
                v.append(pts(.108+u*.00726,-lr*side*b*hw*.195,side*.0020))
            f.extend([(j,j+2,j+1),(j,j+3,j+2)] if lr>0 else [(j,j+1,j+2),(j,j+2,j+3)])
    yield _surface(name+' RBF',224,v,f)


def _side(lr):
    # Trace the curved, asymmetric openings at the 0.331 m station. The inside
    # edge steps around the existing particle separator on each side.
    rim=[(.852,2.336),(.861,2.304),(.881,2.28),(.917,2.251),(.962,2.238),
         (.991,2.24),(1.029,2.257),(1.059,2.29),(1.082,2.336),(1.097,2.395),
         (1.099,2.45),(1.093,2.503),(1.071,2.574),(1.052,2.613),(1.022,2.657),
         (.991,2.69),(.952,2.709),(.912,2.714),(.875,2.703),(.848,2.68),
         (.826,2.648),(.817,2.61),(.82,2.575),(.846,2.546),(.87,2.495),
         (.885,2.443),(.88,2.402),(.867,2.367)]
    yield from _padded('Inlet plug',rim,.331,np.zeros(3),X,Y-.0218*Z,Z,np.array([.965,2.49]),220,221,lr)
    handle=np.array([[.987,2.535,.289],[.987,2.512,.301],[.987,2.496,.325],
                     [.987,2.483,.332],[.987,2.425,.334],[.987,2.415,.326],
                     [.987,2.401,.305],[.987,2.389,.291]])
    yield from _strap('Inlet pull tab',222,handle,.032*X,.004)
    yield from _tag('Inlet pull tab',np.array([.99,2.428,.334]),X,Z,.287,lr*.75,lr*.04,lr)
    # Upswept exhausts have a long airfoil outline. Match the curved opening
    # and use two web loops to lift out the foam core.
    exhaust=[(.736,2.632),(.741,2.37),(.752,2.052),(.862,2.052),(.98,2.052),
             (1.08,2.052),(1.2,2.052),(1.193,2.27),(1.189,2.468),(1.184,2.65),
             (1.178,2.81),(1.167,3.018),(1.152,3.138),(1.128,3.228),
             (1.099,3.299),(1.069,3.346),(1.039,3.382),(1.022,3.39),
             (.995,3.383),(.919,3.334),(.875,3.302),(.837,3.264),(.81,3.217),
             (.788,3.147),(.765,3.036),(.745,2.914),(.736,2.797)]
    yield from _padded('Exhaust plug',exhaust,2.698,np.zeros(3),X,-Z-.0218*Y,Y,np.array([.97,2.65]),220,221,lr)
    for z in [-2.31,-3.034]:
        points=[[x,2.698+z*.0218+h,z] for x,h in [(0.872,.011),(.897,.027),(.926,.044),
                (.957,.052),(.997,.052),(1.028,.046),(1.065,.024),(1.088,.011)]]
        yield from _strap('Exhaust pull tab',222,points,.036*Z,.005)
    yield from _strap('Exhaust leash',221,[[1.049,2.667,-2.304],[1.089,2.676,-2.304],
            [1.185,2.678,-2.304],[1.216,2.655,-2.304],[1.229,2.638,-2.304],
            [1.235,2.577,-2.304]],.031*Z,.004)
    yield from _tag('Exhaust leash',np.array([1.234,2.61,-2.304]),-Z,X,.35,lr*.5,.06,lr)
    # Separate pitot guards so the flags do not float above the cockpit.
    circle=_circle(12)@np.stack([X,Y])
    p=np.array([1.0068,2.3918,0.])
    rings=[p+a*Z+b*circle for a,b in [(2.261,.017),(2.268,.022),(2.281,.022),(2.286,.019),
            (2.408,.019),(2.415,.021),(2.439,.021),(2.444,.019),(2.467,.018),(2.474,.013)]]
    yield from _loft('Pitot sleeve',rings,[221,221,221,220,222,222,222,220,221],220)
    yield from _strap('Pitot leash',221,[[1.007,2.38,2.429],[1.019,2.357,2.452],[1.022,2.347,2.467]],.017*X,.004)
    t=.26
    yield from _tag('Pitot',np.array([1.023,2.356,2.462]),X*np.cos(t)-Z*np.sin(t),
                    X*np.sin(t)+Z*np.cos(t),.265,lr*.7,.40 if lr==1 else .46,lr)

def _sensor():
    # Bottom-up soft bag, gathered into the groove on the FLIR collar.
    # Clockwise when viewed from above so the bottom cap faces down.
    t=np.linspace(0,2*np.pi,40,endpoint=False)
    u,v=np.cos(t),np.sin(t)
    outline=np.sign(np.c_[u,v])*abs(np.c_[u,v])**.70
    wave=.0032*np.sin(12*t)+.002*np.sin(7*t+.1)
    cross=outline@np.stack([X,Z])
    rings=[]
    for y,w,d,k in [(.826,.178,.18,0),(.817,.189,.19,.1),(.812,.205,.204,.8),
                    (.787,.227,.213,1),(.758,.236,.218,.87),(.745,.241,.221,.74),
                    (.733,.244,.218,.52),(.71,.242,.218,.35),(.707,.241,.22,.54),
                    (.637,.24,.222,.9),(.569,.236,.221,1),(.532,.228,.207,1),
                    (.49,.206,.184,.92),(.461,.173,.159,.7),(.448,.142,.129,.3),
                    (.443,.129,.116,.28),(.443,.097,.081,.22),(.442,.05,.038,.12)]:
        rings.append([0,y,4.631]+cross*np.array([w,0.,d])+cross*(wave*k)[:,None])
    yield from _loft('FLIR boot',rings,[226,226,225,225,226,226,226,226,225,
                                      225,225,225,225,225,226,225,225],225)
    yield from _strap('FLIR strap',222,[[-.123,.751,4.822],[-.122,.737,4.841],[-.118,.701,4.851],
                                      [-.113,.679,4.851],[-.108,.676,4.839]],.036*X,.004)
    yield from _tag('FLIR',np.array([-.115,.696,4.848]),X,Z,.316,.68,-.16)

def parts():
    """Mirrored guards with distinct drape on each side, plus the nose boot."""
    for lr in (1,-1):
        for label,mat,p,f,n,u in _side(lr):
            scale=np.array([lr,1,1])
            if lr<0:f=f[:,::-1].copy()
            yield label+(' R' if lr<0 else ' L'),mat,p*scale,f,n*scale,u
    yield from _sensor()

if __name__=='__main__':
    items=list(parts())
    for label,m,p,f,n,u in items:
        assert np.isfinite(p).all() and np.isfinite(n).all() and np.isfinite(u).all()
        assert np.allclose(np.linalg.norm(n,axis=1),1,atol=.0001),label
        assert f.max()<len(p) and f.min()>=0
        assert m in MATERIALS
    print('Covers verified',len(items),sum(len(a[3]) for a in items),'triangles')
