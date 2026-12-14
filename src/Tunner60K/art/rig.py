"""Metric Tunner linkage. Frames local to an untransformed LIFT, X right Y forward Z up.
All long axes modelled along +Y, each rigid beam and ram represented at true length.
Flexible hose segments additionally use Y scaling and overlap at rounded fittings.
"""
import math
PIVOT = .957
TOP = .309
ARM = 2.116
Y = 4.357
RAM = 5.552
GATE = .73
BARREL = 1.799
ROD = 1.782
NSEG = 10

def points(end,h):
    rise = (h-TOP-PIVOT)*.5
    reach = math.sqrt(ARM*ARM-rise*rise)
    lower = (end*Y,PIVOT)
    upper = (end*Y,h-TOP)
    knee = (end*(Y-reach),PIVOT+rise)
    butt = (end*RAM,PIVOT+.041)
    eye = (end*(Y-reach*GATE/ARM),h-TOP-rise*GATE/ARM)
    return lower,upper,knee,butt,eye

def hose(end,h,t):
    # Looped service lines run down from the raised bed, curling around the knee.
    _,upper,knee,_,_=points(end,h)
    hdrop = h-TOP-knee[1]
    y = knee[0]+(end*(Y-1.139)-knee[0])*t-end*(.102+.458*hdrop)*math.sin(math.pi*t)
    z = knee[1]+hdrop*(t - .235*math.sin(math.pi*t))
    return y,z

def lift_pose(objname,deck_height):
    """For every LIFT direct child return ((x,y,z), angle_around_x_radians, (sx,sy,sz))."""
    side,tag=objname.split('_',1)
    end={'FWD':1,'AFT':-1}[side]
    low,high,knee,butt,eye=points(end,deck_height)
    if tag.startswith('Hose'):
        n=int(tag[4:])
        a,b=(hose(end,deck_height,j/NSEG) for j in (n,n+1))
        length=math.dist(a,b)
    else:
        a,b={'Bottom':(low,knee),'Top':(high,knee),'Cylinder':(butt,eye),'Piston':(eye,butt)}[tag]
        length=1
    angle=math.atan2(b[1]-a[1], b[0]-a[0])
    if tag.startswith('Hose') and end<0 and angle<0: angle+=math.tau
    return (0,a[0],a[1]),angle,(1,length,1)
