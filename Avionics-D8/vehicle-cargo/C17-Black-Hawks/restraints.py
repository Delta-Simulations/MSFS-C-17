"""Decorative transport restraints for the four static game models."""
import numpy as np
import anchors
from hardware import unit,X,Y,Z,prism,box,rod,sweep

def chocks():
    for x,z,k in [(-1.333,1.13,1.),(1.333,1.13,1.),(0.,-7.762,.55)]:
        for s in [-1,1]:
            adjust=(.00272 if s<0 else .00444) if k==1 else (.00394 if s<0 else .00151)
            front=np.array([x,.0001,z-s*adjust])
            u=Z*s
            outline=np.array([[.125,0],[.364,0],[.378,.015],[.378,.114],[.364,.132],[.271,.132],[.215,.079],[.163,.033]])*k
            w=.352*k
            def extrude(offset,t,m,name):
                p=[front+d*u+y*Y+offset*X for d,y in outline]
                return prism(name,m,p,X*t)
            yield extrude(-w/2,w,204,'Chock')
            for i in [-1,1]:
                yield extrude(w*i*.502,.003*i,205,'Chock ends')
                yield box('Chock stripe',206,front+(w*.5085+.002)*i*X+k*(.074*Y+.313*u),k*np.array([.005,.027,.083]))
            for j in range(4):
                yield box('Chock ribs',205,front+u*.381*k+Y*(.026+.025*j)*k,k*np.array([.321,.009,.010]))
            yield sweep('Handle',201,[front+u*d*k+.06*Y*k+X*x1*k for d,x1 in
                        [(.37,-.085),(.404,-.085),(.424,-.065),(.424,.065),(.404,.085),(.37,.085)]],.009*k,5)

def link(mid,u,v,pitch,mat):
    # Alternate the link plane by a quarter-turn. Dimensions here describe
    # the tube centreline, so each pair just kisses at the crowns.
    r=.0061;w=.0165
    straight=pitch*.5+r-w
    a=np.linspace(-np.pi/2,np.pi/2,5)
    h=(straight+w*np.cos(a))[:,None]*u+w*np.sin(a)[:,None]*v
    return sweep('Oblong link',mat,mid+np.vstack([h,-h]),r,6,True)

def boom_hook(seat, pull, low):
    """Thread a hook around the near edge of the existing eye."""
    _, normal = anchors.eye_frame(np.sign(seat[0]))
    across = unit(normal - pull * np.dot(normal, pull))
    cross_pin = np.cross(pull, across)
    def point(along, offset=0.):
        return seat + along * pull + offset * across

    # The back of the bend sits against the wire. The upper arm passes
    # through the opening, and a sprung keeper closes against the tip.
    curve = [point(.089), point(.056,.005), point(.034,.014),
             point(.018,.019), point(.006,.020)]
    for t in np.linspace(np.pi/2, -np.pi/2, 13):
        radius = .01643 + .0033 * np.sin(t)**2
        curve.append(point(-radius*np.cos(t), radius*np.sin(t)))
    curve.extend([point(.011,-.019), point(.020,-.016), point(.026,-.010)])
    yield sweep('Boom hook',200,curve,.008,8 if low else 12)
    pivot = point(.050,.005)
    yield rod('Keeper',209,pivot,curve[-1],.0027,6)
    yield rod('Keeper pin',203,pivot-.009*cross_pin,pivot+.009*cross_pin,.0035,6)
    yield rod('Hook swivel',201,point(.075),point(.098),.012,8)


def run(a,b,num,low):
    # Fit each tensioner in the direction of that station's chain.
    foot=b+anchors.SWIVEL_HEIGHT*Y
    u=unit(a-foot);v=unit(np.cross(u,Y));w=np.cross(v,u)
    if low:
        # One sagging strip per chain, with its original attachment points.
        yield rod('Deck ring',201,b+.001*Y,b+.011*Y,.056,6)
        yield rod('Swivel',201,b+.008*Y,b+.026*Y,.015,4)
        yield rod('Deck hook',200,b+.023*Y,foot+.045*u,.014,4)
        yield rod('Tensioner',202,foot+.035*u,foot+.28*u,.022,5)
        if num in anchors.BOOM_RUNS:
            yield from boom_hook(a,-u,True)
            end=a-.089*u
        else:
            yield rod('Lug',201,a+.01*u,a-.044*u,.028,6)
            yield rod('Shackle',202,a-.04*u,a-.138*u,.018,4)
            end=a-.136*u
        start=foot+.278*u
        yield sweep('Chain',200,[start,(start+end)/2-.008*Y,end],.014,5)
        return
    L=np.linalg.norm(a-foot)
    def p(t,x=0,y=0):return foot+t*u+x*v+y*w
    def shaft(name,m,x,y,r,n=8):return rod(name,m,p(x),p(y),r,n)
    # Recess surround, swivel cross pin, raised D ring and grab hook.
    yield rod('Socket',201,b+.001*Y,b+.008*Y,.056,16)
    yield rod('Socket plate',209,b+.008*Y,b+.011*Y,.045,12)
    yield rod('Swivel',202,b+.016*Y-.043*v,b+.016*Y+.043*v,.012,6)
    yield sweep('D ring',202,[b+.016*Y-.032*v,b+.037*Y-.032*v,b+.053*Y-.020*v,
         b+.053*Y+.020*v,b+.037*Y+.032*v,b+.016*Y+.032*v],.009,8)
    yield sweep('Deck hook',200,[p(.055,0,.008),p(.012,0,.027),p(-.006,0,.024),
          p(-.018,0,.010),p(-.012,0,-.005),p(.003,0,-.01),p(.023,0,-.006)],.008,7)
    yield shaft('Threaded rod',202,.034,.14,.011)
    yield shaft('Collar',201,.092,.119,.021,6)
    yield shaft('Tensioner',202,.115,.232,.018)
    yield shaft('Lock',203,.218,.241,.022,6)
    yield shaft('Jaw',201,.235,.288,.017)
    for side in [-1,1]:
        yield box('Tensioner plates',202,p(.217,.018*side),(.139,.007,.039),(u,v,w))
    yield rod('Cross pin',201,p(.264,-.032),p(.264,.032),.009,6)
    yield rod('Overcenter lever',209,p(.256,0,.018),p(.123,0,.032),.011,6)
    yield box('Catch',203,p(.147,0,.031),(.025,.031,.012),(u,v,w))
    for t in (.062,.068,.074,.08,.086):yield shaft('Thread',201,t,t+.002,.012,7)
    for t in (.178,.264):
        yield rod('Fastener',202,p(t,-.031),p(t,.031),.006,6)
    if num in anchors.BOOM_RUNS:
        yield from boom_hook(a,-u,low)
        start,stop=.278,L-.089
    else:
        # Aircraft lug with a captured steel eye seated just through the skin.
        yield shaft('Lug',201,L-.034,L+.010,.028)
        yield shaft('Lug shoulder',209,L-.037,L-.026,.033,8)
        yield sweep('Shackle',202,[p(L-.018,-.02),p(L-.054,-.024),p(L-.075,-.018),
                                 p(L-.082),p(L-.075,.018),p(L-.054,.024),p(L-.018,.02)],.009,6)
        yield rod('Shackle pin',201,p(L-.044,-.033),p(L-.044,.033),.008,6)
        yield sweep('Sling hook',200,[p(L-.138),p(L-.093,0,.018),p(L-.078,0,.018),p(L-.066,0,.009),
                             p(L-.066,0,-.007),p(L-.078,0,-.016),p(L-.099,0,-.014)],.0095,6)
        yield shaft('Hook swivel',201,L-.148,L-.121,.014)
        start,stop=.278,L-.136
    length=stop-start
    count=max(4,round(length/.048))
    pitch=length/count
    assert .042<pitch<.053
    phase=.24*np.sin(2.38*num)
    for j in range(count):
        t=start+(j+.5)*pitch
        arc=t-start
        sag=.008*(1-((2*arc/length)-1)**2)
        tang=unit(u+.032*(2*arc/length-1)/length*Y)
        roll=phase+j*np.pi*.5+.28*arc/length
        norm=np.cos(roll)*v+np.sin(roll)*np.cross(v,tang)
        yield link(p(t)-Y*sag,tang,norm,pitch,200 if j%5 else 209)

def parts(variant,slot,low=False):
    endpoints=anchors.runs(variant,slot)
    assert len(endpoints)==12
    for i,(a,b) in enumerate(endpoints):
        yield from run(a,b,i,low)
