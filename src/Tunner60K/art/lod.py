"""Build the two distance meshes from the local authored source pair.
Blender 4.5 --background --factory-startup -P art/lod.py
One .blend per LOD, containing both the vehicle and the six unparented
load meshes. Copy the LOD0 animation curves exactly. No pose rebase.
"""
from pathlib import Path
import bpy,bmesh,sys,math,collections
from mathutils import Vector as V,Matrix as M
P=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(P))
from rig import ARM,GATE,BARREL,ROD,Y,TOP,PIVOT,RAM
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
for name in ['tunner_lift','cargo']:
    with bpy.data.libraries.load(str(P/(name+'.blend')),link=False) as (a,b):
        b.objects=list(a.objects)
    for o in b.objects:sc.collection.objects.link(o)
bpy.context.view_layer.update()
original={o.name:(o.parent.name if o.parent else None,tuple(o.location),tuple(o.rotation_euler),tuple(o.scale)) for o in sc.objects}
for lib in list(bpy.data.libraries):
    if not any(b.library==lib for b in bpy.data.user_map()):bpy.data.libraries.remove(lib)
assert not bpy.data.libraries
def truck(n):return bpy.data.materials['TK_'+n]
def freight(n):return bpy.data.materials['Relief • '+n]
green,light,shade,dark,black,rub,steel,alu,chrome,cream,yellow,amber,lamp,red,skin,hi,tint=map(truck,['Forest CARC','Olive CARC','Dark CARC','Chassis','Rubber','Sidewall','Gunmetal','Worn edges','Actuator','Stencil','Safety yellow','Amber lenses','Lights','Rear lamps','Driver','Safety vest','Cab visor'])
net,gold,olive,sack,khaki,bag,tag=map(freight,['Webbing','Ochre ratchet','Olive ratchet','Ivory sacks','Duck canvas','Olive canvas','Inventory'])
wrap=[freight('Wrap '+str(i)) for i in range(6)]
sides=(-1,1)
sin,cos,tau=math.sin,math.cos,math.tau
def add(m,vs,fs,sm=False):
    j=len(verts)
    verts.extend(vs)
    faces.extend([tuple(i+j for i in f) for f in fs])
    mats.extend([m]*len(fs));smooth.extend([sm]*len(fs))
def box(m,p,size):
    a,b,c=(v/2 for v in size);x,y,z=p
    add(m,[(x+i,y+j,z+k) for k in [-c,c] for i,j in [(-a,-b),(a,-b),(a,b),(-a,b)]],
        [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def face(m,p,normal):
    # Single external face for stripes, side decals and shallow relief.
    p=list(map(V,p))
    if (p[1]-p[0]).cross(p[2]-p[0]).dot(V(normal))<0:p.reverse()
    add(m,p,[tuple(range(len(p)))])
def decal(m,p,w,h,n):
    n=V(n)
    u=n.orthogonal().normalized() if n.z else V((0,0,1)).cross(n)
    if n.z:u=V((1,0,0))
    v=n.cross(u)*h*.5;u*=w*.5;p=V(p)
    face(m,[p-u-v,p+u-v,p+u+v,p-u+v],n)
def tube(m,a,b,r,n,cap=True):
    a,b=V(a),V(b)
    mat=(b-a).to_track_quat('Z','Y').to_matrix()
    R=[mat@V((r*cos(tau*i/n),r*sin(tau*i/n),0)) for i in range(n)]
    add(m,[a+v for v in R]+[b+v for v in R],[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],True)
    if cap:
        add(m,[a+v for v in R]+[b+v for v in R],[tuple(reversed(range(n))),tuple(range(n,2*n))])
def plate(m,s,x,y,z,r,n=8):
    face(m,[(x,y+r*cos(tau*i/n),z+r*sin(tau*i/n)) for i in range(n)],(s,0,0))
def wheel(s):
    # Sidewalls roll with the tread, hub faces and the asymmetric paint witness.
    n=12 if far else 20
    def ring(m,x0,r0,x1,r1,sm=True):
        pts=[(s*x,r*cos(tau*i/n),r*sin(tau*i/n)) for x,r in [(x0,r0),(x1,r1)] for i in range(n)]
        f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
        add(m,pts,f if s==1 else [q[::-1] for q in f],sm)
    if far:
        ring(black,-.199,.525,.208,.525)
        plate(black,-s,s*-.199,0,0,.525,n)
        plate(rub,s,s*.208,0,0,.525,n)
        plate(light,s,s*.222,0,0,.31,n)
        plate(shade,s,s*.237,0,0,.195,8)
        decal(cream,(s*.249,0,.141),.085,.253,(s,0,0))
        decal(yellow,(s*.247,0,-.218),.134,.051,(s,0,0))
        return
    plate(black,-s,-.19*s,0,0,.455,n)
    ring(black,-.19,.455,-.147,.525)
    ring(black,-.147,.525,.147,.525)
    ring(rub,.147,.525,.209,.45)
    ring(rub,.209,.45,.216,.299)
    ring(steel,.216,.299,.225,.265)
    ring(green,.225,.265,.182,.223)
    ring(shade,.182,.223,.195,.158)
    ring(light,.195,.158,.232,.106)
    plate(green,s,.232*s,0,0,.106,14)
    for i in range(8):
        a=tau*i/8
        plate(black,s,.198*s,.217*cos(a),.217*sin(a),.032,7)
        plate(alu,s,.225*s,.137*cos(a),.137*sin(a),.019,6)
    for i in range(n):
        a=tau*i/n
        for side in sides:
            frame=M.Rotation(a,3,'X')
            p=[frame@V((side*x,y,z)) for x,y,z in [(0,.526,-.041),(.149,.526,-.012),(.149,.526,.034),(0,.526,.012)]]
            face(rub,p,frame@V((0,1,0)))
    # Broken radial white stripe and yellow countermark turn with this wheel.
    decal(cream,(s*.239,0,.069),.044,.104,(s,0,0))
    decal(cream,(s*.238,0,.221),.054,.127,(s,0,0))
    decal(yellow,(s*.228,0,-.261),.092,.036,(s,0,0))
def cargo(i):
    # Layered colour and wrapped geometric loops still read when a pallet is
    # ~30 pixels tall. Each load retains its native sole, overall bounds and tint.
    cap=[sack,khaki,bag,khaki,sack,bag][i]
    main=gold if i in [1,4] else olive
    tints=[(1,2,3),(4,5,5),(0,1,2),(2,4,5),(1,1,0),(4,5,5)][i]
    top=[1.19,1.22,1.168,1.20,1.136,1.23][i]
    if far:
        box(alu,(0,0,.047),(1.88,2.29,.094))
        box(wrap[tints[0]],(0,0,(top+.094)/2),(1.702,2.08,top-.094))
        box(cap,(0,0,(top+1.49)/2),(1.695,2.073,1.49-top))
    else:
        box(alu,(0,0,.011),(1.88,2.29,.022))
        box(dark,(0,0,.047),(1.861,2.271,.05))
        box(alu,(0,0,.083),(1.88,2.29,.022))
        for axis,r,n in [(0,.937,15),(1,1.142,13)]:
            for s in sides:
                for k in range(n):
                    d=(k-(n-1)/2)*.142
                    decal(steel,(r*s,d,.048) if axis==0 else (d,r*s,.048),.071,.036,(s,0,0) if axis==0 else (0,s,0))
        nx,ny,nz=[(3,4,3),(4,4,3),(3,3,4),(3,4,4),(4,4,3),(3,4,3)][i]
        for layer in range(nz):
            cols=7-nx if layer%2 else nx
            rows=7-ny if layer%2 else ny
            dx=1.71/cols;dy=2.09/rows;dz=(top-.094)/nz
            for a in range(cols):
                for b in range(rows):
                    if 0<a<cols-1 and 0<b<rows-1:continue
                    x,y,z=dx*(a-(cols-1)/2),dy*(b-(rows-1)/2),.094+dz*(layer+.5)
                    box(wrap[tints[(a+2*b+layer)%3]],(x,y,z),(dx-.011,dy-.011,dz-.009))
        box(wrap[tints[-1]],(0,0,top),(1.685,2.08,.018))
        nx,ny=[(3,4),(2,4),(3,3),(2,3),(2,4),(3,4)][i]
        dx=1.70/nx;dy=2.08/ny
        for a in range(nx):
            for b in range(ny):
                cx=dx*(a-(nx-1)/2);cy=dy*(b-(ny-1)/2)
                pts=[]
                for z,k in [(top,.92),(1.419,.998),(1.486,.849)]:
                    pts.extend([(cx+x*dx*k*.5,cy+y*dy*k*.5,z) for x,y in ((-.78,-1),(.78,-1),(1,-.73),(1,.73),(.78,1),(-.78,1),(-1,.73),(-1,-.73))])
                add(cap,pts,[(i+8*j,(i+1)%8+8*j,(i+1)%8+8*j+8,i+8*j+8) for j in range(2) for i in range(8)]+[tuple(range(16,24))],True)
    for axis,r,h,n in [(0,.865,1.502,5 if far else 9),(1,1.057,1.51,5 if far else 7)]:
        span=2.09 if axis==0 else 1.71
        for k in range(n):
            d=(k-(n-1)/2)*span/n
            heavy=k in ([0,n-1] if far else [1,n-2])
            mat=main if heavy else net
            width=(.093 if heavy else .064) if far else (.061 if heavy else .038)
            for s in sides:
                norm=(s,0,0) if not axis else (0,s,0)
                p=(s*r,d,(h+.092)/2) if not axis else (d,s*r,(h+.092)/2)
                decal(mat,p,width,h-.092,norm)
                if not far:
                    pos=(s*(r+.016),d,.128) if not axis else (d,s*(r+.016),.128)
                    decal(steel,pos,.082,.073,norm)
                    if heavy:
                        pos=(s*(r+.021),d,.374) if not axis else (d,s*(r+.021),.374)
                        decal(alu,pos,.085,.134,norm)
            if not axis:decal(mat,(0,d,h),r*2,width,(0,0,1))
            else:decal(mat,(d,0,h),width,r*2,(0,0,1))
        for s in sides:
            norm=(s,0,0) if not axis else (0,s,0)
            for z in ([.27,.788,1.281] if far else [.205,.48,.776,1.064,1.335]):
                decal(net,((r+.007)*s,0,z) if not axis else (0,(r+.007)*s,z),span+.025,.056 if far else .035,norm)
            d=.232 if i%2 else -.232
            decal(tag,((r+.017)*s,d,.794) if not axis else (d,(r+.017)*s,.794),.185,.134,norm)
            if not far:
                decal(steel,((r+.02)*s,d,.764) if not axis else (d,(r+.02)*s,.764),.117,.041,norm)
def linkage(tag):
    if tag.startswith('Hose'):
        for s in sides:
            tube(black,(s*1.336,-.026,0),(s*1.336,1.026,0),.044,3 if far else 5,False)
    elif tag in ['Cylinder','Piston']:
        for s in sides:
            for x in ([1.357] if far else [.586,1.357]):
                r,l,m=(.092,BARREL,green) if tag=='Cylinder' else (.056,ROD,chrome)
                tube(m,(s*x,0,0),(s*x,l,0),r,4 if far else 8,not far)
                if not far:
                    tube(steel,(s*x-.097,0,0),(s*x+.097,0,0),.119,8)
                    tube(shade,(s*x,l-.134,0),(s*x,l-.015,0),r+.011,8)
    else:
        xc=.918 if tag=='Bottom' else 1.152
        for s in sides:
            x=xc*s
            box(green,(x,ARM/2,0),(.178,ARM+.115,.232))
            if not far:
                for k in sides:box(light,(x,ARM/2,k*.113),(.183,ARM,.029))
                for y in [.24,.49,1.02,1.32,1.62]:
                    plate(dark,s,x+s*.093,y,0,.063,8)
                for y in [0,ARM]:
                    tube(shade,(x-s*.139,y,0),(x+s*.145,y,0),.141,10)
                    plate(steel,s,x+s*.149,y,0,.074,8)
        for y in ([ARM] if far else [0,1.31,ARM]):
            box(shade,(0,y,0),(2*xc,.115,.124))
def frame_body(name):
    if name=='Powertrain':
        box(dark,(0,0,.697),(1.913,11.297,.451))
        for s in sides:
            box(shade,(s*.89,0,.846),(.238,11.496,.245))
            for y,d in [(3.56,2.77),(-2.885,4.15)]:
                box(green,(s*1.514,y,1.091),(.809,d,.07))
                if not far:box(light,(s*1.918,y,1.092),(.024,d,.084))
            for y in [5.24,-5.24]:
                box(green,(s*1.155,y,.735),(.653,.424,.598))
                if not far:
                    box(shade,(s*1.482,y,.735),(.035,.331,.461))
                    box(steel,(s*1.511,y,.868),(.024,.124,.032))
            if not far:
                for y in [-4.97,-2.195,-.838,2.196,4.98]:
                    box(dark,(s*1.649,y,.747),(.508,.071,.62))
                for y in [4.267,2.89,-1.52,-2.89,-4.267]:
                    tube(shade,(s*1.24,y,.526),(s*1.24,y,.962),.161,8)
            box(green,(0,s*5.65,.756),(2.99,.351,.639))
            if not far:box(black,(0,s*5.65,.468),(3.03,.353,.091))
            for k in sides:
                decal(black,(k*1.155,s*5.834,.76),.52,.265,(0,s,0))
                for j,m in enumerate([lamp if s==1 else red,lamp,amber]):
                    decal(m,(k*(.998+j*.161),s*5.843,.76),.119,.121,(0,s,0))
                if not far:
                    decal(red,(k*.544,s*5.85,.826),.311,.087,(0,s,0))
        for y in [4.267,2.89,-1.52,-2.89,-4.267]:
            box(dark,(0,y,.525),(3.271,.194,.211))
            if not far:box(shade,(0,y+.24,.866),(2.792,.157,.212))
    elif name=='Service lockers':
        box(green,(0,.675,.72),(3.31,2.825,.76))
        for s in sides:
            decal(dark,(s*1.669,.543,.754),1.05,.53,(s,0,0))
            for j in range(4 if far else 9):
                decal(light,(s*1.68,.543,.545+j*(.122 if far else .051)),.935,.026,(s,0,0))
            for y,w in [(-.366,.573),(1.641,.75)]:
                decal(light,(s*1.669,y,.731),w,.566,(s,0,0))
                if not far:decal(steel,(s*1.686,y,.866),.116,.077,(s,0,0))
            if not far:
                box(steel,(s*1.636,.723,.301),(.053,2.671,.06))
                for y in [-.598,1.866]:
                    box(shade,(s*1.636,y,.397),(.061,.066,.218))
                    box(amber,(s*1.682,y,.86),(.063,.078,.13))
    elif name=='Chassis hardpoints':
        for s in sides:
            for y in [Y,RAM]:
                box(green,(0,s*y,.918),(2.903,.339,.206))
                if not far:
                    box(shade,(s*1.181,s*3.975,.834),(.42,3.551,.129))
    elif name=='Deck hardpoints':
        for s in sides:
            box(green,(0,s*Y,1.349),(2.897,.308,.145))
        for y in [5.09,5.954]:
            box(shade,(-1.556,y,1.025),(.19,.175,.679))
            box(green,(-1.749,y,1.297),(.617,.172,.14))
    elif name=='BridgePlate':
        # model-local to the hinge at Y=7.49 Z=1.59
        box(alu,(0,.193,-.005),(2.694,.394,.046))
        for s in sides:decal(yellow,(s*1.292,.186,.022),.075,.323,(0,0,1))
        if not far:
            for j in range(-4,5):
                decal(steel,(j*.294,.197,.021),.153,.289,(0,0,1))
    elif name=='Conveyor':
        box(green,(0,0,1.46),(3.164,14.938,.214))
        for s in sides:
            box(shade,(s*.913,0,1.345),(.187,14.785,.156))
            box(light,(s*1.486,0,1.612),(.075,14.861,.117))
            box(black,(0,s*7.46,1.477),(3.18,.08,.227))
            for k in sides:decal(yellow,(k*1.31,s*7.502,1.49),.349,.121,(0,s,0))
            if not far:
                for j in range(12):
                    y=(j-5.5)*1.238
                    box(shade,(s*1.516,y,1.71),(.139,.217,.133))
                    box(yellow if j%3==0 else green,(s*1.518,y,1.783),(.115,.157,.023))
        for i in [-1,0,1]:
            x=i*1.067
            box(dark,(x,0,1.568),(.626,14.873,.04))
            if not far:
                for d in sides:box(alu,(x+d*.305,0,1.592),(.039,14.864,.023))
            for j in range(48):
                y=(j-23.5)*.31
                if far:decal(steel,(x,y,1.62),.565,.098,(0,0,1))
                else:
                    # One bent strip with three faces instead of a full occluded cylinder.
                    for k in [-1,0,1]:
                        a=k*.037
                        poly=[(x+u,y+a+t,1.621-abs(a+t)*.556) for u,t in [(-.293,-.0185),(.293,-.0185),(.293,.0185),(-.293,.0185)]]
                        face(steel if j%6 else rub,poly,(0,0,1))
        if not far:
            for j in range(14):box(shade,(0,(j-6.5)*.995,1.362),(3.212,.109,.087))
    elif name=='Walkways':
        for s in sides:
            for a,b in ([(-7.413,7.413)] if s==1 else [(-7.413,4.685),(7.041,7.413)]):
                y=(a+b)/2
                box(green,(s*1.71,y,1.452),(.325,b-a,.229))
                if not far:box(light,(s*1.848,y,1.559),(.074,b-a,.032))
                for t in range(int((b-a)/.89)):
                    m=a+.413+.89*t
                    if not far:
                        box(shade,(s*1.89,m,1.425),(.041,.223,.13))
                        decal(alu,(s*1.921,m,1.435),.133,.058,(s,0,0))
                    if t%2==0:
                        decal(amber,(s*1.903,m+.315,1.437),.126,.08,(s,0,0))
                for m in [a+.111,b-.111]:
                    decal(yellow,(s*1.881,m,1.45),.188,.167,(s,0,0))
            for a,b in [(-6.96,-3.521),(-3.394,-.22),(.12,3.559)]+([(3.684,6.974)] if s==1 else []):
                x=s*1.806
                mid=(a+b)*.5
                box(green,(x,mid,1.693),(.064,b-a,.206))
                for z in [2.065,2.477]:
                    if far:box(green,(x,mid,z),(.069,b-a,.07))
                    else:tube(green,(x,a,z),(x,b,z),.03,6)
                for y in [a,mid,b]:
                    if far:box(green,(x,y,2.016),(.067,.066,.974))
                    else:
                        tube(green,(x,y,1.531),(x,y,2.504),.028,6)
                        box(light,(x,y,1.613),(.113,.085,.201))
                        if y!=mid:tube(yellow,(x,y,2.27),(x,y,2.377),.031,6,False)
                if not far:
                    for y in [mid-.735,mid+.735]:
                        decal(cream,(x+s*.036,y,1.715),.358,.063,(s,0,0))
                        decal(red,(x+s*.041,y+.099,1.715),.151,.063,(s,0,0))
        for y in [-6.476,-5.971]:
            box(green,(1.677,y,.967),(.081,.069,.926))
        for z in [.556,.829,1.105,1.384]:
            box(steel,(1.677,-6.221,z),(.139,.567,.056))
    elif name=='Operator station':
        x=-2.047
        box(green,(x,5.481,.849),(.836,1.954,.573))
        box(shade,(x,5.481,.612),(.863,2,.117))
        box(green,(x,4.586,1.431),(.848,.236,1.598))
        box(green,(x,6.114,1.248),(.833,.649,.236))
        box(shade,(x,5.411,2.377),(.911,1.831,.125))
        box(light,(x,5.411,2.444),(.861,1.746,.032))
        for s in sides:
            u=x+s*.374
            box(green,(u,5.225,1.215),(.091,1.079,.267))
            box(green,(u,4.756,1.837),(.076,.081,1.065))
            box(green,(u,5.756,1.813),(.065,.063,1.043))
            box(green,(u,6.224,1.846),(.082,.081,1.033))
            tube(amber,(u,4.797,2.453),(u,4.797,2.63),.073,6 if far else 10)
            box(lamp,(u,6.327,2.381),(.102,.072,.109))
            decal(lamp,(x+s*.242,6.472,1.049),.139,.127,(0,1,0))
        box(tint,(x,6.233,2.209),(.665,.035,.171))
        for y in [4.926,5.507]:box(shade,(-2.471,y,.595),(.128,.054,.612))
        for z in [.355,.598,.853]:box(alu,(-2.53,5.221,z),(.174,.686,.066))
        box(black,(x,4.856,1.567),(.541,.119,.763))
        box(light,(-2.5,5.981,.907),(.118,.779,.452))
        if not far:
            box(shade,(x,5.893,1.426),(.653,.181,.141))
            for y in [4.799,5.70]:
                tube(yellow,(-2.592,y,1.041),(-2.592,y,1.691),.024,6)
                for z in [1.042,1.69]:tube(yellow,(-2.592,y,z),(-2.414,y,z),.024,6)
            box(dark,(-2.687,5.913,1.942),(.171,.096,.269))
            tube(steel,(-2.68,5.911,1.96),(-2.459,5.911,2.272),.021,6)
            box(dark,(x,5.092,1.186),(.542,.489,.187))
            for j in range(3):decal(cream,(-2.625,5.221,.355+j*.245),.499,.042,(-1,0,0))
            for j in range(7):decal(shade,(x,4.456,.92+j*.065),.624,.033,(0,-1,0))
    elif name=='Ramp operator':
        x=-2.047
        tube(hi,(x,5.1,1.307),(x,5.1,1.812),.207,6)
        tube(skin,(x,5.153,1.818),(x,5.153,2.121),.107,6)
        box(shade,(x,5.182,2.12),(.236,.296,.083))
        for s in sides:
            tube(green,(x+s*.18,5.112,1.683),(x+s*.19,5.603,1.609),.07,5)
            box(yellow,(x+s*.109,5.113,1.984),(.054,.114,.135))
    else:raise ValueError(name)
def build(o):
    n=o.name
    if not far and n in ('Operator station','Ramp operator'):
        dec=o.modifiers.new('Reduce small cab hardware','DECIMATE')
        dec.ratio=.655 if n=='Operator station' else .57
        deps=bpy.context.evaluated_depsgraph_get()
        mesh=bpy.data.meshes.new_from_object(o.evaluated_get(deps),depsgraph=deps)
        o.modifiers.remove(dec)
        clean=bmesh.new()
        clean.from_mesh(mesh)
        bmesh.ops.triangulate(clean,faces=list(clean.faces))
        bmesh.ops.delete(clean,geom=[f for f in clean.faces if f.calc_area()<1e-8],context='FACES')
        clean.normal_update();clean.to_mesh(mesh);clean.free();mesh.update()
        return mesh
    if n.startswith('WHEEL_'):wheel(-1 if n[6]=='L' else 1)
    elif n.startswith('Cargo_'):cargo(int(n[-1])-1)
    elif o.parent and o.parent.name=='LIFT':linkage(n.split('_')[1])
    else:frame_body(n)
    me=bpy.data.meshes.new(n+' distance')
    me.from_pydata(verts,[],faces)
    order=list(dict.fromkeys(mats))
    for m in order:me.materials.append(m)
    for poly,m,sm in zip(me.polygons,mats,smooth):
        poly.material_index=order.index(m);poly.use_smooth=sm
    assert not me.validate(),n
    me.update()
    return me
def group(o):
    if o.name.startswith('WHEEL'):return 'Wheels'
    if o.name.startswith('Cargo_'):return 'Cargo'
    if o.parent and o.parent.name=='LIFT':return 'Lift'
    return o.name
for level in [1,2]:
    far=level==2
    count=collections.Counter()
    for o in sorted(sc.objects,key=lambda o:o.name):
        if o.type!='MESH':continue
        verts=[];faces=[];mats=[];smooth=[]
        o.data=build(o)
        o.data.calc_loop_triangles()
        assert all(p.area>1e-10 for p in o.data.polygons),o.name
        count[group(o)]+=len(o.data.loop_triangles)
    bpy.context.view_layer.update()
    print('LOD',level,'Triangle count',count.total(),count)
    assert original=={o.name:(o.parent.name if o.parent else None,tuple(o.location),tuple(o.rotation_euler),tuple(o.scale)) for o in sc.objects}
    for o in sc.objects:
        if o.name.startswith('Cargo_'):
            print(o.name,tuple(round(k,4) for k in o.dimensions))
            assert max(abs(a-b) for a,b in zip(o.dimensions,(1.88,2.29,1.51)))<.0001
        if o.name.startswith('WHEEL_'):
            assert abs(o.dimensions.z-1.05)<.005
    print('Names, parents, origins, transforms and load envelopes verified',len(original))
    bpy.ops.wm.save_as_mainfile(filepath=str(P/('lod%d.blend'%level)),compress=True)
