"""Append native Asobo VTX2 meshes and a scrubbable drive animation to the two interior LODs."""
from pathlib import Path
import numpy as np
from vehicle import motion,load,unit,ROOT
from collections import defaultdict
import json, math
VTX=np.dtype([('p','<f4',3),('t','i1',4),('n','i1',4),('uv','<f2',2),('u1','<f2',2),('color','<f2',4)])
FIELDS={'POSITION':(0,5126,'VEC3'),'TANGENT':(12,5120,'VEC4'),'NORMAL':(16,5120,'VEC4'),'TEXCOORD_0':(20,5122,'VEC2'),'TEXCOORD_1':(24,5122,'VEC2'),'COLOR_0':(28,5123,'VEC4')}
NAME='RR17_M1A1'

def vert(p,n,uv,f):
    # Tangent frame for the actual UV channel. Degenerate UVs on solid paint
    # and chain links get an orthogonal fallback, never NaN.
    e1=p[f[:,1]]-p[f[:,0]];e2=p[f[:,2]]-p[f[:,0]]
    du=uv[f[:,1]]-uv[f[:,0]];dv=uv[f[:,2]]-uv[f[:,0]]
    det=du[:,0]*dv[:,1]-du[:,1]*dv[:,0]
    s=np.sign(det[:,None])
    t=np.zeros_like(p);b=np.zeros_like(p)
    for v,buf in (((e1*dv[:,1:]-e2*du[:,1:])*s,t),((e2*du[:,:1]-e1*dv[:,:1])*s,b)):
        np.add.at(buf,f.ravel(),np.repeat(unit(v),3,axis=0))
    tiny=np.linalg.norm(n,axis=1)<1e-5
    if tiny.any():
        generated=np.zeros_like(p)
        np.add.at(generated,f.ravel(),np.repeat(unit(np.cross(e1,e2)),3,axis=0))
        n[tiny]=unit(generated[tiny])
        n[np.linalg.norm(n,axis=1)<1e-5]=[0,1,0]
    t-=n*np.sum(n*t,axis=1)[:,None]
    bad=np.linalg.norm(t,axis=1)<1e-6
    t[bad]=np.cross(n[bad],np.eye(3)[np.argmin(abs(n[bad]),axis=1)])
    t=unit(t)
    v=np.ones(len(p),VTX);v['p']=p
    v['uv']=v['u1']=uv
    v['n'][:,:3]=np.rint(n*127);v['n'][:,3]=127
    v['t'][:,:3]=np.rint(t*127)
    v['t'][:,3]=np.where(np.sum(np.cross(n,t)*b,axis=1)<0,-127,127)
    return v

def groups(data):
    buckets=defaultdict(list)
    for m,p,n,u,f in data:
        buckets[m['stem']].append((m,vert(p,n,u,f),f))
    for stem,items in buckets.items():
        offset=np.cumsum([0]+[len(v) for _,v,_ in items])
        full=np.concatenate([v for m,v,_ in items])
        faces=np.vstack([f+start for (m,v,f),start in zip(items,offset)])
        # Keep every native draw inside 16-bit index space.
        for j in range(0,len(faces),21000):
            f=faces[j:j+21000]
            unique,ix=np.unique(full[f.ravel()],return_inverse=True)
            assert len(unique)<65535
            yield items[0][0],unique,ix.reshape(-1,3)

def qx(a):
    h=np.asarray(a).reshape(-1)/2
    return np.c_[np.sin(h),h*0,h*0,np.cos(h)]

class Packer:
    def __init__(self,src):
        self.src=src;g=self.g=json.loads(src.read_bytes())
        self.buf,=g['buffers']
        self.raw=bytearray((src.parent/self.buf['uri']).read_bytes())
        assert len(self.raw)==self.buf['byteLength']
        assert not any(n.get('name')==NAME for n in g['nodes'])
        assert g['asset']['extensions']['ASOBO_asset_optimized']['MajorVersion']==4
        self.raw+=b'\0'*(-len(self.raw)%4)
        self.mats={};self.used=set();self.total=0
        self.vb=bytearray();self.ib=bytearray()
        self.vview=len(g['bufferViews']);g['bufferViews'].extend([{},{}])
        self.anim=dict(name=NAME+'_Load',channels=[],samplers=[])
        self.clock=self.animdata(np.arange(401)/96)
        self.animCache={}
    def add(self,k,v):
        x=self.g[k];x.append(v);return len(x)-1
    def material(self,m):
        stem=m['stem']
        if stem in self.mats:return self.mats[stem]
        if stem.startswith('plain'):
            color=np.array(m['color'])/255.
            linear=np.where(color<=.04045,color/12.92,((color+.055)/1.055)**2.4)
            mat=dict(name=NAME+'_'+stem,pbrMetallicRoughness=dict(baseColorFactor=linear.tolist()+[1.],metallicFactor=m['metal'],roughnessFactor=m['rough']),doubleSided=True)
        else:
            def texture(suffix):
                label=stem+'_'+suffix
                self.used.add(label+'.PNG.DDS')
                i=self.add('images',dict(uri=label+'.PNG.DDS',name=label,extras='ASOBO_image_converted_meta'))
                return dict(index=self.add('textures',dict(extensions={'MSFT_texture_dds':{'source':i}})))
            a=texture('ALBD');c=texture('COMP')
            mat=dict(name=stem,pbrMetallicRoughness=dict(baseColorTexture=a,metallicRoughnessTexture=c),occlusionTexture=c)
            if m['normal']:mat['normalTexture']=texture('NORM')
            if m.get('doubleSided'):mat['doubleSided']=True
            if m['mask']:mat.update(alphaMode='MASK',alphaCutoff=.43,doubleSided=True)
        self.mats[stem]=self.add('materials',mat)
        return self.mats[stem]
    def mesh(self,name,data):
        # Like the installed Fuselage.010, all submeshes share a vertex and
        # index accessor. StartIndex is in elements, BaseVertexIndex in records.
        attrs={};start=len(self.vb);istart=len(self.ib);ranges=[];offset=0;count=0
        for m,v,t in groups(data):
            ext=dict(PrimitiveCount=len(t),VertexCount=len(v),VertexVersion=2,VertexType='VTX',UVLength=1.,UV2Length=1.)
            if offset:ext.update(BaseVertexIndex=offset,StartIndex=count)
            ranges.append((self.material(m),ext))
            offset+=len(v);count+=t.size;self.total+=len(t)
            self.vb.extend(v.tobytes())
            self.ib.extend(t[:,[0,2,1]].astype('<u2').tobytes())
        pos=np.frombuffer(self.vb,VTX,count=offset,offset=start)['p']
        assert offset and np.isfinite(pos).all()
        for k,(off,ct,kind) in FIELDS.items():
            acc=dict(bufferView=self.vview,byteOffset=start+off,componentType=ct,count=offset,type=kind,name=name+'_vertices#0_'+k)
            if k=='POSITION':acc.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
            attrs[k]=self.add('accessors',acc)
        ids=self.add('accessors',dict(bufferView=self.vview+1,byteOffset=istart,count=count,componentType=5123,type='SCALAR',name=name+'_indices#0'))
        self.ib+=b'\0'*(-len(self.ib)%4)
        pr=[dict(attributes=attrs,material=m,mode=4,indices=ids,extras={'ASOBO_primitive':ext}) for m,ext in ranges]
        return self.add('meshes',dict(name=name,primitives=pr))
    def node(self,name,mesh,position,parent=None):
        n=dict(name=name,translation=np.asarray(position).tolist(),extensions={'ASOBO_unique_id':{'id':name}})
        if mesh is not None:n['mesh']=mesh
        j=self.add('nodes',n)
        if parent is None:self.g['scenes'][self.g.get('scene',0)]['nodes'].append(j)
        else:self.g['nodes'][parent].setdefault('children',[]).append(j)
        return j
    def animdata(self,values):
        arr=np.asarray(values,dtype='<f4')
        assert np.isfinite(arr).all() and len(arr)==401
        v=self.add('bufferViews',dict(buffer=0,byteLength=arr.nbytes,byteOffset=len(self.raw)))
        self.raw+=arr.tobytes()
        a=dict(componentType=5126,count=len(arr),bufferView=v)
        if arr.ndim==1:a.update(type='SCALAR',min=[0],max=[100/24])
        else:a.update(type='VEC'+str(arr.shape[1]))
        return self.add('accessors',a)
    def channel(self,node,path,values):
        arr=np.array(values,dtype='<f4')
        if path=='rotation':
            assert np.allclose(np.sum(arr*arr,axis=1),1,atol=1e-5)
            assert np.min((arr[1:]*arr[:-1]).sum(1))>0
        self.g['nodes'][node][path]=arr[0].tolist()
        key=arr.tobytes()
        if key not in self.animCache:
            self.animCache[key]=len(self.anim['samplers'])
            self.anim['samplers'].append(dict(input=self.clock,output=self.animdata(arr),interpolation='LINEAR'))
        self.anim['channels'].append(dict(sampler=self.animCache[key],target=dict(node=node,path=path)))
    def plain_mesh(self,name,art):
        data=[]
        for p,f,rgb,metal,rough in art:
            key='plain_rgb_'+'_'.join(map(str,(*rgb,int(metal*100),int(rough*100))))
            m=dict(stem=key,color=rgb,metal=metal,rough=rough)
            p=np.asarray(p,float)
            data.append((m,p,np.zeros_like(p),np.zeros((len(p),2)),np.asarray(f,int)))
        return self.mesh(name,data)
    def tie_down(self,lod,origin):
        import crew_motion, rigging, soldier
        self.anim=dict(name=NAME+'_Hook',channels=[],samplers=[])
        self.animCache={}
        rig=self.node(NAME+'_Rig',None,origin)
        crew=self.node(NAME+'_Crew',None,origin)
        for i,(key,parts) in enumerate(rigging.runs(lod).items()):
            label=NAME+f'_Chain_{i}'
            tr,q,sc,_=rigging.poses(*key,crew_motion.U)
            node=self.node(label,self.plain_mesh(label,parts),tr[0],rig)
            self.channel(node,'translation',tr)
            self.channel(node,'rotation',q)
            self.channel(node,'scale',sc)
            if key in rigging.handles(lod):
                sign,front,_=key
                tr,q,tip=rigging.handle(sign,front,crew_motion.handle_stroke(-sign))
                label=NAME+f'_Lever_{i}'
                handle=self.node(label,self.plain_mesh(label,rigging.handles(lod)[key]),tr[0],node)
                self.channel(handle,'translation',tr)
                self.channel(handle,'rotation',q)
        soldier.create(self,crew,lod,NAME)
        self.add('animations',self.anim)
    def pack(self,parts,lod,treads=None):
        xyz,pitch,dist=motion()
        root=self.node(NAME,self.mesh(NAME,parts['body']['data']),xyz[0])
        self.channel(root,'translation',xyz);self.channel(root,'rotation',qx(pitch))
        self.node(NAME+'_Straps',self.mesh(NAME+'_Straps',parts['secure']['data']),xyz[-1])
        for key,part in parts.items():
            if part['radius']:
                label=NAME+'_'+key
                j=self.node(label,self.mesh(label,part['data']),part['origin'],root)
                self.channel(j,'rotation',qx(dist/part['radius']))
        if treads and not lod:
            data=[]
            for i,(p,f,color,metal,rough) in enumerate(treads.geometry()):
                m=dict(stem='plain_track_'+str(i),color=color,metal=metal,rough=rough)
                p=np.asarray(p,float);f=np.asarray(f,int)
                data.append((m,p,np.zeros_like(p),np.zeros((len(p),2)),f))
            mi=self.mesh(NAME+'_Tread',data)
            for i,(p,angles) in enumerate(treads.poses(dist)):
                j=self.node(NAME+f'_Shoe_{i:03d}',mi,p[0],root)
                self.channel(j,'translation',p)
                self.channel(j,'rotation',qx(np.unwrap(np.ravel(angles))))
        self.add('animations',self.anim)
        self.tie_down(lod,xyz[-1])
        self.g['bufferViews'][self.vview]=dict(buffer=0,byteOffset=len(self.raw),byteLength=len(self.vb),byteStride=36,target=34962,name=NAME+'_VertexND')
        self.raw+=self.vb
        self.g['bufferViews'][self.vview+1]=dict(buffer=0,byteOffset=len(self.raw),byteLength=len(self.ib),target=34963,name=NAME+'_Indices')
        self.raw+=self.ib
        self.buf['byteLength']=len(self.raw)
        opt=self.g['asset']['extensions']['ASOBO_asset_optimized']
        opt['BoundingBoxMin']=np.minimum(opt['BoundingBoxMin'],[-2.1,-3.85,-27.2]).tolist()
    def write(self,dest):
        dest.mkdir(parents=True,exist_ok=True)
        (dest/self.src.name).write_text(json.dumps(self.g,separators=(',',':')),encoding='utf8')
        (dest/self.buf['uri']).write_bytes(self.raw)
        print(self.src.name,self.total,'unique tris',len(self.anim['channels']),'channels',len(self.mats),'materials')
