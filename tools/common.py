import bpy,numpy as np,base64,json,sys,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def dec(o,n):
    o.data.calc_loop_triangles(); t=len(o.data.loop_triangles)
    if t>n:
        m=o.modifiers.new('d','DECIMATE'); m.ratio=n/t; m.use_collapse_triangulate=True
        bpy.context.view_layer.objects.active=o
        for x in bpy.data.objects: x.select_set(x==o)
        bpy.ops.object.modifier_apply(modifier='d')
def join():
    ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
    for o in bpy.data.objects: o.select_set(o in ms)
    bpy.context.view_layer.objects.active=ms[0]
    bpy.ops.object.make_single_user(object=True,obdata=True)
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return o
def ao(V,N,T,rays=40,dist=.5):
    bvh=BVHTree.FromPolygons([tuple(v) for v in V],[tuple(t) for t in T]); rng=np.random.default_rng(1); D=rng.normal(size=(rays,3)); D/=np.linalg.norm(D,axis=1)[:,None]; out=np.ones(len(V))
    for i,(v,n) in enumerate(zip(V,N)):
        h=w=0
        for d in D:
            c=float(d@n); 
            if c<0: d=-d; c=-c
            w+=c; r=bvh.ray_cast(Vector(v+n*.004),Vector(d),dist)
            if r[0] is not None: h+=c*(1-r[3]/dist*.5)
        out[i]=1-h/w if w>1e-6 and h==h else 1
    return out
def arrays(o,flip=True):
    """split by loop (uv seams), returns V,N,UV,T,src vertex index; Blender z-up to y-up"""
    me=o.data; me.calc_loop_triangles(); L=len(me.loops); vi=np.empty(L,int); me.loops.foreach_get('vertex_index',vi)
    nr=np.empty(L*3); me.corner_normals.foreach_get('vector',nr); nr=nr.reshape(-1,3)
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[vi]
    uv=np.zeros((L,2)); 
    if me.uv_layers.active: u=np.empty(L*2); me.uv_layers.active.data.foreach_get('uv',u); uv=u.reshape(-1,2)
    T=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',T)
    key=np.round(np.concatenate([co*4000,nr*60,uv*4000],1)).astype(int); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
    V,N,U=co[ix],nr[ix],uv[ix]
    if flip: V=np.stack([V[:,0],V[:,2],-V[:,1]],1); N=np.stack([N[:,0],N[:,2],-N[:,1]],1)
    return V,N,U,inv[T].reshape(-1,3),vi[ix]
def pack(V,N,U,T,**ex):
    s=float(np.abs(V).max()); d=dict(s=s,n=len(V),p=b64(np.round(V/s*32767).astype('<i2')),q=b64(np.round(np.clip(N,-1,1)*127).astype('i1')),u=b64(np.round(np.clip(U-np.floor(U.min(0)),0,1.999)*32767).astype('<u2')),i=b64(T.astype('<u2' if len(V)<65536 else '<u4').ravel()),w=4 if len(V)>=65536 else 2)
    for k,v in ex.items(): d[k]=b64(np.round(np.clip(v,0,1)*255).astype('u1'))
    return d
def save(name,obj): open(os.path.join(os.path.dirname(__file__),'../assets',name+'.js'),'w').write('(window.MODELS=window.MODELS||{})'+''.join('')+';Object.assign(window.MODELS,'+json.dumps(obj,separators=(',',':'))+');\n'); print(name,{k:(v['n'],len(v['i'])*3//4//v['w']//3) for k,v in obj.items()})
