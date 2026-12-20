import re, operator
from collections import defaultdict
from functools import lru_cache
import numpy as np
from delta_mesh import matrices, raw

def rpn(code,env):
    # Subset exercised by the actual generated XML and wet-contact relay.
    stack=[];active=[True];last=True
    for tok in tokens(code):
        if tok=='if{':active.append(bool(stack.pop()) if active[-1] else False)
        elif tok=='els{':active.append(active[-1] and not last)
        elif tok=='}':last=active.pop()
        elif not active[-1]:continue
        elif tok.startswith('(>'):env[tok[2:-1]]=stack.pop()
        elif tok.startswith('('):stack.append(env[tok[1:-1]])
        elif tok in OPS:
            b=stack.pop();a=stack.pop();stack.append(OPS[tok](a,b))
        else:stack.append(float(tok))
    assert len(active)==1
    return stack
@lru_cache(None)
def tokens(code):return re.findall(r'\([^)]*\)|\S+',code)
OPS={'+':operator.add,'-':operator.sub,'*':operator.mul,'>':operator.gt,'==':operator.eq,'>=':operator.ge,'min':min,'max':max,'and':operator.and_,'or':operator.or_}
def sequence(tree,side,rate):
    env=defaultdict(float)
    drive=tree.find(".//Component[@ID='RR17_AirDeflector_"+side+"_Drive']//UPDATE_CODE").text
    relay=tree.find(".//Component[@ID='ANIM']//UPDATE_CODE").text
    relay=relay[relay.index('(L:C17_PARA_'+side+', bool)'):]
    relay=relay[:relay.index('}',relay.index('els{'))+1]
    param=next(e for e in tree.findall('PartInfo') if e.findtext('Name')=='RR17_AirDeflector_'+side).findtext('Animation/Parameter/Code')
    door='L:C17_PARA_'+side+', bool';manual='L:RR17_AIR_DEFLECTOR_'+side+', bool'
    actuator='A:LIGHT STROBE:'+('2' if side=='L' else '3')+',bool'
    time='E:SIMULATION TIME, seconds'
    moving=0
    def advance(sec,cmd,ext):
        nonlocal moving
        env[door]=cmd;env[manual]=ext
        for _ in range(round(sec*rate)):
            env[time]+=1/rate
            assert not rpn(drive,env) and not rpn(relay,env)
            angle,=rpn(param,env)
            if env[actuator]:
                assert angle==100
                moving=min(100,moving+30/rate)
            else:moving=max(0,moving-30/rate)
            assert 0<=angle<=100
            if moving>1e-6:assert angle==100
        return (angle,moving)
    assert advance(.5,0,0)==(0,0)
    assert advance(2,0,1)==(100,0)
    assert advance(2,0,0)==(0,0)
    assert advance(.6,1,0)[1]==0
    assert advance(.8,0,0)==(0,0)
    assert advance(5,1,0)==(100,100)
    assert advance(1,0,0)[0]==100
    assert advance(1.5,1,0)==(100,100)
    assert advance(3.4,0,0)==(100,0)
    assert advance(1.6,0,0)==(0,0)
    assert advance(5,1,1)==(100,100)
    assert advance(6,0,1)==(100,0)
    assert advance(2,0,0)==(0,0)
    # One-tick reversal at first opening should also hold.
    for _ in range(2*rate):
        if advance(1/rate,1,0)[1]>0:break
    assert advance(5,0,0)==(0,0)
def verify_model(src, original, g, b, xml, model_name):
    assert b.startswith(original) and len(b) == g['buffers'][0]['byteLength']
    for k in ['accessors','animations','bufferViews','materials','meshes','nodes','images','textures']:
        if k=='meshes':
            from copy import deepcopy
            meshes=deepcopy(g[k][:len(src[k])])
            old=src[k][74]['primitives'][0];new=meshes[74]['primitives'][0]
            for entry in ['attributes','indices']:new[entry]=old[entry]
            new['extras']['ASOBO_primitive']['PrimitiveCount']=old['extras']['ASOBO_primitive']['PrimitiveCount']
            assert meshes==src[k],k
        else:assert src[k]==g[k][:len(src[k])],k
    assert g['scenes'][0]['nodes'][:len(src['scenes'][0]['nodes'])]==src['scenes'][0]['nodes']
    nodes={n['name']:i for i,n in enumerate(g['nodes']) if i>=len(src['nodes'])}
    assert len(nodes)==len(g['nodes'])-len(src['nodes'])
    assert set(nodes.values())==set(g['scenes'][0]['nodes'][len(src['scenes'][0]['nodes']):])
    for name in ('RR17_SATCOM','RR17_Roof','RR17_L_Shield','RR17_R_Shield'):assert name in nodes
    assert xml.find('.//LOD').get('ModelFile').lower()==(model_name+'.gltf').lower()
    vis=xml.find(".//Component[@Node='RR17_SATCOM']//VISIBILITY_CODE").text
    for hidden in [0,1]:assert rpn(vis,{'L:RR17_HIDE_SATCOM, bool':hidden})==[not hidden]
    for v in g['bufferViews'][len(src['bufferViews']):]:
        assert v['byteOffset']%4==0 and v['byteOffset']+v['byteLength']<=len(b)
    tris=0
    for k,name in enumerate(nodes):
        node=g['nodes'][nodes[name]];assert node['extensions']['ASOBO_unique_id']['id']==name
        for prim in g['meshes'][node['mesh']]['primitives']:
            attrs=prim['attributes'];count=g['accessors'][attrs['POSITION']]['count']
            opts=prim['extras']['ASOBO_primitive'];start=opts.get('StartIndex',0)
            ix=raw(g,b,prim['indices'],'<H',1).ravel()[start:start+opts['PrimitiveCount']*3]
            assert len(ix)==opts['PrimitiveCount']*3 and ix.max()<count
            assert np.isfinite(raw(g,b,attrs['POSITION'],'<f',3)).all()
            normals=raw(g,b,attrs['NORMAL'],'i1',4)[:,:3]
            assert np.allclose(np.linalg.norm(normals,axis=1),127,atol=1.2)
            assert np.isfinite(raw(g,b,attrs['COLOR_0'],'<e',4)).all()
            tris+=len(ix)//3
    for side in 'LR':
        aname='RR17_AirDeflector_'+side
        a=next(a for a in g['animations'] if a['name']==aname)
        targetids={ch['target']['node'] for ch in a['channels']}
        assert targetids=={i for n,i in nodes.items() if n.startswith('RR17_'+side+'_')}
        assert xml.find(".//Animation[@name='"+aname+"']") is not None
        for sp in a['samplers']:
            assert np.allclose(raw(g,b,sp['input'],'<f',1).ravel(),np.arange(101)/24)
            key=sp['output'];x=raw(g,b,key,'<f',int(g['accessors'][key]['type'][-1]))
            assert len(x)==101 and np.isfinite(x).all()
            if x.shape[1]==4:assert np.allclose(np.linalg.norm(x,axis=1),1)
        for rate in [10,20,30]:sequence(xml,side,rate)
    # Check compiled pose matrices independently of the original geometry checks.
    for j in range(11):
        t=j/10
        x=matrices(g,b,{'RR17_AirDeflector_L':t,'RR17_AirDeflector_R':t})
        for side in 'LR':
            i=nodes['RR17_'+side+'_Shield'];c=np.r_[g['nodes'][i]['translation'],1]
            if j==0:assert np.isclose(abs(x[i][0,3]),abs(c[0]))
            if j==10:assert abs(x[i][0,3])>abs(c[0])+.08
        assert np.isclose(x[nodes['RR17_L_Shield']][0,3],-x[nodes['RR17_R_Shield']][0,3],atol=.025)
    assert len(nodes) == 43
    print(model_name, 'passed glTF structure, animations, and door/deflector sequencing at three rates')
