"""Delta rotor solids and airlift supports, local to each aircraft."""
import numpy as np
from hardware import X,Y,Z,box,rod,unit
import hawk
from functools import lru_cache

@lru_cache(maxsize=1)
def source():
    # Read just one static blade and its decal in blade coordinates. All
    # four Delta nodes instance these same primitives. No blur or spin.
    g=hawk.model('dap')
    b=(hawk.ROOT/g['buffers'][0]['uri']).read_bytes()
    def attr(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
        dt=np.dtype({5126:'<f4',5123:'<u2',5120:'i1',5122:'<f2'}[a['componentType']])
        k={'VEC3':3,'VEC2':2,'VEC4':4,'SCALAR':1}[a['type']]
        return np.ndarray((a['count'],k),dt,b,v.get('byteOffset',0)+a.get('byteOffset',0),
                          strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize))
    assert all(g['nodes'][i]['mesh']==g['nodes'][59]['mesh'] for i in (77,95,113))
    rows=[]
    for i in (59,58):
        p,=g['meshes'][g['nodes'][i]['mesh']]['primitives']
        a=p['attributes']
        v=attr(a['POSITION']).astype(float)
        f=attr(p['indices']).reshape(-1,3)[:,[0,2,1]].astype(int)
        n=attr(a['NORMAL'])[:,:3].astype(float)
        n/=np.linalg.norm(n,axis=1,keepdims=True)
        uv=attr(a['TEXCOORD_0']).astype(float)
        rows.append((p['material'],v,f,n,uv))
    return rows

def axis(side,outer):
    # The front pair fold past the rear grips and sit one tier lower.
    if outer:
        pivot=np.array([side*1.065,3.176,.607])
        end=np.array([side*.398,2.614,-6.73])
    else:
        pivot=np.array([side*.607,3.325,-.895])
        end=np.array([side*.373,3.018,-8.14])
    u=unit(end-pivot)
    w=unit(np.cross(u,Y))
    up=np.cross(w,u)
    M=np.stack([u,up,w],axis=1)
    assert np.linalg.det(M)>.999
    return pivot,M
def grip(side,outer):
    if outer:
        return np.array([.833,3.25,.532] if side==1 else [-.697,3.25,.696])
    return np.array([.62,3.297,-.807] if side==1 else [-.77,3.291,-.648])

def blades():
    for side in [-1,1]:
        for outer in (False,True):
            base,A=axis(side,outer)
            # Chord datum is different on the root cuff and the full airfoil.
            for m,v,f,n,uv in source():
                pts=(v-[.08,-.081,.141])@A.T+base
                yield 'Blade_%d_%d'%(side,outer),m,pts,f,n@A.T,uv

def supports():
    for side in [-1,1]:
        for outer in (False,True):
            base,A=axis(side,outer)
            pin=base-.079*A[:,2]
            a=grip(side,outer)
            yield rod('Grip adaptor',201,a,pin,.050,10)
            yield rod('Pivot',202,pin-.064*Y,pin+.064*Y,.027)
            yield rod('Pivot nut',201,pin+.061*Y,pin+.078*Y,.035,6)
            for k in (-1,1):
                yield rod('Link plates',201,a+Y*k*.049,pin+Y*k*.049,.021,7)
            loc=-4.01 if not outer else -5.88
            u,up,w=A.T
            seat=base+u*((loc-base[2])/u[2])
            # Captive padded clamps and contrasting edge bindings.
            for shift in (-.047,.047):
                for k in (-1,1):
                    yield box('Buckle',201,seat+u*shift+up*k*.050,(.019,.008,.664),A.T)
            yield box('Support sleeve',207,seat,(.183,.095,.687),A.T)
            yield box('Saddle',208,seat-up*.065,(.202,.036,.694),A.T)
            yield box('Rail',207,seat-up*.098,(.077,.034,.697),A.T)
            for k in (-1,1):
                yield rod('Clamp lock',202,seat+w*k*.334-.111*up,seat+w*k*.334+.064*up,.012,6)
            if outer:
                heel=np.array([side*.165,1.516,loc])
            else:
                heel=np.array([side*.275,2.095,loc])
            top=seat-up*.105
            if not outer:
                heel[0]=side*.135
                top=seat-up*.098-side*.320*w
            yield rod('Red rack',207,heel,top,.022,8)
            yield rod('Foot',201,heel-.064*Y,heel+.09*Y,.043,8)
            yield rod('Stabilizer',207,heel+.12*Y if outer else top-.111*Y,top+side*.254*w,.014,7)
            yield rod('Rail clamp',202,top-.142*Y,top-.046*Y,.028,8)
    yield rod('Rack crossbar',207,[-.30,2.158,-4.01],[.30,2.158,-4.01],.021,8)
def parts():
    yield from blades()
    yield from supports()
