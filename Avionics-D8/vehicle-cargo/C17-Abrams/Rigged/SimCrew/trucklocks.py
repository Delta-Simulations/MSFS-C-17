"""Cosmetic Oshkosh chains in C-17 local metres. Motion and glove targets share a clock."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from motion.motion import smooth,unit,between,norm,continuity
DECK=-1.701824
TIME=np.linspace(136.,168.,401)
def job(i,j):
    side=2*(i%2)-1
    d=1 if i<2 else -1
    x=1.135*side
    sign=side*(1 if j==0 else -1)
    outside=[-1.7274,1.7377 if d>0 else 1.728][i%2]
    floor=np.array([outside if not j else side*.7702,DECK+.023,
        ((7.7535,7.7535) if d>0 else (12.9107,13.4264))[j]])
    eye=np.array([x+sign*(.139 if d>0 else .499),DECK+(.64 if d>0 else .57),8.402 if d>0 else 12.635])
    t=TIME-140.-.58*i-13.5*j
    def step(a,b):return smooth((t-a)/(b-a))[:,None]
    lift=step(.12,1.96)
    # A hook drawn up from the deck, seated and released before working the binder.
    low=floor+np.array([-.115*sign,.072,d*(.15 if d<0 and not j else .26)])
    tip=low+(eye-low)*lift+np.sin(np.pi*lift)*[sign*.035,.119,-d*.112]
    tip+=np.sin(np.pi*step(1.84,2.23))*[0,.028,0]
    strokes=np.zeros_like(lift)
    for a,period in [(3.59,.79),(4.39,.59),(5.17,.97)]:
        strokes+=step(a,a+.34*period)-step(a+.46*period,a+period)
    tension=.37*step(3.59,3.94)+.32*step(4.39,4.65)+.31*step(5.17,5.61)
    # Ratchet head pivots off the deck socket. Turn at the head, never at the mesh centre.
    foot=floor+(eye-floor)*(.18+.054*tension)*(.19+.81*lift)
    foot[:,1]+=.020
    lever=foot+np.cos(.44+strokes*.99)*[0.,0.,d*.185]+np.sin(.44+strokes*.99)*[0.,.185,0.]
    lever+=step(6.3,6.95)*[0.,-.038,0.]
    slack=1.-tension
    def at(u):
        pt=foot+(tip-foot)*u
        arc=np.sin(u*np.pi)
        pt[:,1]=np.maximum(DECK+.022,pt[:,1]-arc*slack[:,0]*(.055+.182*lift[:,0]))
        pt[:,0]+=sign*slack[:,0]*((1.-lift[:,0])*.186*np.sin(u*np.pi*2)+arc*.049)
        pt[:,2]-=d*(1.-lift[:,0])*.175*arc
        return pt
    grip=tip+(lever-tip)*step(2.39,3.46)+np.sin(np.pi*step(2.39,3.46))*[sign*.03,.078,-d*.083]
    return dict(sign=sign,d=d,center=x,eye=eye,floor=floor,t=t,step=step,tip=tip,grip=grip,foot=foot,lever=lever,at=at)

def meshes(n):
    # Model the near links as interlocking elliptical loops. Far runs use a single tube.
    from collections import defaultdict
    parts=defaultdict(list)
    steel='#958b79';light='#c0b8a3';dark='#524e48';red='#b96e39'
    def tube(color,pts,tube_r,closed=False,sections=6):
        pts=np.array(pts,float);cnt=len(pts)
        delta=np.roll(pts,-1,0)-np.roll(pts,1,0)
        if not closed:delta[0]=pts[1]-pts[0];delta[-1]=pts[-1]-pts[-2]
        tan=unit(delta)
        ref=np.eye(3)[np.argmin(abs(tan).max(0))]
        b=unit(np.cross(tan,ref));a=unit(np.cross(b,tan))
        phi=np.arange(sections)[:,None]*2*np.pi/sections
        v=(pts[:,None,:]+tube_r*(np.cos(phi)*a[:,None,:]+np.sin(phi)*b[:,None,:])).reshape(-1,3)
        ix=np.arange(cnt*sections).reshape(cnt,sections)
        m=ix if closed else ix[:-1]
        w=(m+sections)%(cnt*sections)
        tri=np.stack([m,np.roll(m,-1,1),w,w,np.roll(m,-1,1),np.roll(w,-1,1)],axis=-1).reshape(-1,3)
        parts[color].append((v,tri))
    def ring(y,ax,ay,r,color,turn=0.,upto=2*np.pi):
        closed=upto==2*np.pi
        u=np.linspace(.0,upto,14 if not n.lod else 8,endpoint=not closed)
        v=np.c_[ax*np.cos(u),y+ay*np.sin(u),u*0.]
        tube(color,R.from_euler('y',turn).apply(v),r,closed,6 if not n.lod else 4)
    def rod(a,b,r,c):tube(c,[[0,a,0],[0,b,0]],r,False,10 if not n.lod else 5)
    def emit(label):
        rows=[]
        for color,group in parts.items():
            p=[];q=[];base=0
            for v,t in group:p.append(v);q.append(t+base);base+=len(v)
            rows.append((label,color,np.vstack(p),np.vstack(q)))
        parts.clear()
        return n.mesh('RR17_HMV_lock_'+label,rows)
    art={}
    if not n.lod:
        for i in range(4):
            ring(.024+i*.048,.0155,.031,.0058,steel if i%2==0 else light,.47+i*np.pi/2)
    else:rod(0,.192,.013,steel)
    art['links']=emit('links')
    rod(0,.2,.021,dark);rod(.034,.149,.026,steel);rod(.05,.064,.0275,light)
    rod(.138,.158,.03,dark);rod(.174,.2,.032,steel)
    art['barrel']=emit('barrel')
    rod(0,.19,.012,light);rod(.107,.19,.0185,red);rod(.175,.191,.0195,dark)
    art['handle']=emit('handle')
    ring(.001,.034,.044,.009,light,.06,5.63)
    rod(-.058,-.027,.013,steel)
    art['hook']=emit('hook')
    ring(.0,.047,.032,.0085,steel,1.3)
    art['eye']=emit('eye')
    return art

def animate(n,art):
    label='RR17_HMV_Locks'
    root=n.node(label)
    for i in range(4):
        if i%2==0:
            clip=dict(name=label+('F' if i else ''),channels=[],samplers=[])
        for j in range(2):
            info=job(i,j)
            name=f'RR17_HMV_Binder{i}{j}_'
            def run(tag,kind,start,stop,ref):
                v=stop-start
                l=norm(v)
                assert l.min()>.001
                q=between([0.,1.,0.],unit(v))
                node=n.node(name+tag,root,mesh=art[kind])
                n.channel(clip,node,'translation',np.broadcast_to(start,(401,3)))
                n.channel(clip,node,'rotation',continuity(q))
                n.channel(clip,node,'scale',np.c_[np.ones(401),l/ref,np.ones(401)])
            a,b,h=info['floor'],info['foot'],info['tip']
            n.node(name+'socket',root,mesh=art['eye'],translation=a.tolist())
            n.node(name+'tail',root,mesh=art['links'],translation=(a+[0,0,-info['d']*.014]).tolist(),
                   rotation=R.from_euler('x',-info['d']*np.pi/2).as_quat().tolist())
            run('ratchet','barrel',a,b,.2)
            run('tensioner','handle',b,info['lever'],.19)
            count=int(np.clip(round(np.linalg.norm(h[-1]-b[-1])/.192),3,6))
            for k in range(count):run('span'+str(k),'links',info['at'](k/count),info['at']((k+1)/count),.192)
            run('hook','hook',h,h+.055*unit(h-info['at'](.88)),.055)
        if i%2:
            assert 0<len(clip['channels'])<120
            n.put('animations',clip)
