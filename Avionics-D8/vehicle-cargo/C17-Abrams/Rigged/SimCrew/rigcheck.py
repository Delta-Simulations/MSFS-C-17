"""Read-only VFS resolution, MSFS skinning and motion validation."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from native_people import PEOPLE, PEOPLE_ROOT, title, OUT, read, paths
import ramp
class Person:
    def __init__(self,i):
        self.drive=i>=4
        root=OUT/PEOPLE_ROOT/title(i)/'model'
        g=self.g=read(root/'Service.gltf')
        buffers=[]
        for b in g['buffers']:
            f=(PEOPLE/title(i)/'model'/b['uri']).resolve() if '..' in b['uri'] else (root/b['uri'])
            assert f.stat().st_size==b['byteLength']
            buffers.append(f.read_bytes())
        def get(j,kind=None):
            a=g['accessors'][j];b=g['bufferViews'][a['bufferView']]
            if not kind:kind={5120:'i1',5123:'<u2',5126:'<f4'}[a['componentType']]
            d=1 if a['type']=='SCALAR' else 16 if a['type']=='MAT4' else int(a['type'][-1])
            sz=np.dtype(kind).itemsize
            v=np.ndarray((a['count'],d),kind,buffers[b.get('buffer',0)],b.get('byteOffset',0)+a.get('byteOffset',0),(b.get('byteStride',d*sz),sz)).copy()
            assert np.isfinite(v).all()
            return v
        nodes=g['nodes'];self.n=nodes
        self.skeleton=g['skins'][0]['joints']
        self.bind=get(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        self.hip=next(i for i,k in enumerate(nodes) if k['name']=='mixamorig:Hips')
        self.links=[]
        def walk(i,p):
            self.links.append((i,p))
            for k in nodes[i].get('children',[]):walk(k,i)
        walk(g['scenes'][0]['nodes'][0],-1)
        self.tracks=[]
        for a in g['animations']:
            for ch in a['channels']:
                s=a['samplers'][ch['sampler']]
                self.tracks.append((ch['target']['node'],ch['target']['path'],get(s['output'])))
        self.parts=[];self.materials=[]
        for m in g['materials']:
            pbr=m['pbrMetallicRoughness'];tex=None
            if 'baseColorTexture' in pbr:
                ix=g['textures'][pbr['baseColorTexture']['index']]['extensions']['MSFT_texture_dds']['source']
                tex=(PEOPLE/title(i)/'model'/g['images'][ix]['uri']).resolve()
                assert tex.is_file()
            self.materials.append((np.array(pbr.get('baseColorFactor',[1,1,1,1])[:3])**(1/2.2),tex,0.,.82))
        for pr in g['meshes'][0]['primitives']:
            a=pr['attributes']
            def m(v):return v[:,[0,2,1]]*[1,-1,1]
            xyz=m(get(a['POSITION']))*.01
            normal=m(get(a['NORMAL']))/127.
            uv=get(a['TEXCOORD_0'],'<f2')
            joints=get(a['JOINTS_0']).astype(int)
            weights=get(a['WEIGHTS_0']).astype(float)
            weights/=np.maximum(weights.sum(1)[:,None],1)
            assert joints.max()<len(self.bind) and np.allclose(weights.sum(1),1)
            tri=get(pr['indices']).reshape(-1,3)
            assert tri.max()<len(xyz)
            self.parts.append(dict(pos=xyz,norm=normal,uv=uv,joints=joints,weights=weights,tri=tri,mat=np.full(len(tri),pr['material'])))
    def solve(self,k,mixed=True):
        loc=[np.array([o.get(key,default) for o in self.n],float) for key,default in [('translation',[0]*3),('rotation',[0,0,0,1]),('scale',[1]*3)]]
        for i,path,values in self.tracks:
            u=float(mixed) if len(values)==2 else min(max(k,0),len(values)-1)
            j=min(int(u),len(values)-2)
            loc[0 if path=='translation' else 1][i]=values[j]+(values[j+1]-values[j])*(u-j)
        mat=np.broadcast_to(np.eye(4),(len(self.n),4,4)).copy()
        mat[:,:3,:3]=R.from_quat(loc[1]).as_matrix()*loc[2][:,None,:]
        mat[:,:3,3]=loc[0]
        for i,parent in self.links:
            if parent>=0:mat[i]=mat[parent]@mat[i]
        return mat[self.skeleton]@self.bind,mat[self.hip,:3,3]
    def points(self,k,mixed=True,sole=False):
        world,_=self.solve(k,mixed)
        for part in self.parts:
            p=part['pos']
            keep=p[:,1]<.19 if sole else slice(None)
            q=world[part['joints'][keep],:3,:]
            skin=(q*part['weights'][keep,:,None,None]).sum(1)
            yield np.einsum('ijk,ik->ij',skin[:,:,:3],p[keep])+skin[:,:,3]
    def gap(self,k,mixed=True):
        pts=np.vstack(list(self.points(k,mixed,True)))
        return (pts[:,1]-np.interp(pts[:,2],*np.array(ramp.profile()).T)).min()
if __name__=='__main__':
    for i in range(6):
        c=Person(i);poses=[0,120,200,400] if not c.drive else [400]
        for k in poses:
            p=np.vstack(list(c.points(k)))
            print(i,k,p.min(0).round(3),p.max(0).round(3))
        if not c.drive:
            for mixed in (True,False):
                gap=np.array([c.gap(t,mixed) for t in (range(400,776) if mixed else range(1200,824,-1))])
                print('  walk gap mm',np.round(np.percentile(gap,[0,5,50,95,100])*1000,1))
