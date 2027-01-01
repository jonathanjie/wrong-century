"""From a fine surface to game meshes: fewer triangles, a flat map with room for both halves, and the pictures that go on it. Used by elephant.py and horse.py."""
import numpy as np, base64, ctypes
F=np.float32
def nrm(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def vnormals(V,T,group=None):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); g=np.arange(len(V)) if group is None else group; N=np.zeros((g.max()+1,3)); [np.add.at(N,g[T[:,k]],n) for k in range(3)]; return nrm(N[g])
def halve(v,f,eps=.004):
    """keep the left half and close it exactly on the middle plane"""
    f=f[(v[f][:,:,0]>eps).any(1)]; v=v.copy(); v[v[:,0]<eps,0]=0; u,i=np.unique(f,return_inverse=True); return v[u],i.reshape(-1,3)
def fewer(v,f,n):
    import fast_simplification as fs
    a,b=fs.simplify(v.astype(F),f.astype(np.int32),target_reduction=1-n/len(f),agg=4); a=np.asarray(a,float); b=np.asarray(b); b=b[(b[:,0]!=b[:,1])&(b[:,1]!=b[:,2])&(b[:,0]!=b[:,2])]; return a,b
def weld(v,f,tol=1e-5):
    k,i,j=np.unique(np.round(v/tol).astype(np.int64),axis=0,return_index=True,return_inverse=True); f=j.reshape(-1)[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; return v[i],f
def unwrap(v,f,n,size=2048,pad=4,cost=3.,scale=None):
    """flat map: old vertex of each new one, triangles, uv"""
    import xatlas
    a=xatlas.Atlas(); a.add_mesh((v if scale is None else v*scale).astype(F),f.astype(np.uint32),n.astype(F)); c=xatlas.ChartOptions(); c.max_cost=cost; c.normal_deviation_weight=1.2; c.straightness_weight=3; c.roundness_weight=.02; c.max_iterations=3; p=xatlas.PackOptions(); p.resolution=size; p.padding=pad; p.bilinear=True; p.create_image=False; p.bruteForce=False if hasattr(p,'bruteForce') else None
    a.generate(c,p); m,i,uv=a[0]; print('charts',a.chart_count,'use',a.utilization,'px/m',a.texels_per_unit); return m.astype(int),i.astype(int),uv.astype(float)
def collapse(f,v,at,w,n,err,options=0):
    """fewer triangles on the same points (meshoptimizer, called directly so that long numbers stay long)"""
    from meshoptimizer._loader import lib
    L=lib.meshopt_simplifyWithAttributes; z=ctypes.c_size_t; p=ctypes.c_void_p; L.argtypes=[p,p,z,p,z,z,p,z,p,z,p,z,ctypes.c_float,ctypes.c_uint,p]; L.restype=z; i=np.ascontiguousarray(f,np.uint32).ravel(); v=np.ascontiguousarray(v,F); at=np.ascontiguousarray(at,F); w=np.array([w]*at.shape[1],F); d=np.zeros(len(i),np.uint32); q=lambda a:a.ctypes.data
    k=L(q(d),q(i),len(i),q(v),len(v),12,q(at),at.shape[1]*4,q(w),len(w),None,int(n)*3,err,options,None); return d[:k].reshape(-1,3).astype(int)
def lower(v,f,uv,n,N,err=.05,w=.5):
    """a lower level on the same flat map: seams stay where they are"""
    at=np.concatenate([uv*1.0,N*.25],1).astype(F); g=collapse(f,v,at,w,n,err); u,i=np.unique(g,return_inverse=True); return u,i.reshape(-1,3)
def paint(uv,f,size,cols):
    """every texel of the map: which columns (interpolated), and a mask"""
    O=np.zeros((size*size,cols.shape[1]),F); M=np.full(size*size,-1,np.int32); P=uv*size-.5
    for t,(a,b,c) in enumerate(f):
        p,q,r=P[a],P[b],P[c]; ar=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1])
        if abs(ar)<1e-9: continue
        x0,y0=np.maximum(np.floor(np.minimum(np.minimum(p,q),r)).astype(int),0); x1,y1=np.minimum(np.ceil(np.maximum(np.maximum(p,q),r)).astype(int)+1,size); X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); X=X.ravel(); Y=Y.ravel()
        u=((q[0]-X)*(r[1]-Y)-(r[0]-X)*(q[1]-Y))/ar; v=((r[0]-X)*(p[1]-Y)-(p[0]-X)*(r[1]-Y))/ar; w=1-u-v; e=-.02; k=(u>=e)&(v>=e)&(w>=e)
        if k.any(): i=Y[k]*size+X[k]; M[i]=t; O[i]=u[k,None]*cols[a]+v[k,None]*cols[b]+w[k,None]*cols[c]
    return O,M
def tangents(v,f,uv,M,N):
    """the two directions of the flat map at each texel, as the game works them out from uv"""
    t=f[M]; e1,e2=v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]; d1,d2=uv[t[:,1]]-uv[t[:,0]],uv[t[:,2]]-uv[t[:,0]]; a,b=np.cross(e2,N),np.cross(N,e1); T=a*d1[:,:1]+b*d2[:,:1]; B=a*d1[:,1:]+b*d2[:,1:]; s=np.sqrt(np.maximum((T*T).sum(1),(B*B).sum(1)))[:,None]+1e-20; return T/s,B/s
def spread(img,mask,n=24):
    """colour carried out past the edges of each piece, so that seams do not show when it is made smaller"""
    from scipy.ndimage import distance_transform_edt
    i=distance_transform_edt(~mask,return_distances=False,return_indices=True); return img[i[0],i[1]]
def srgb(c): c=np.clip(c,0,1); return np.where(c<.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def save(path,a,q):
    from PIL import Image
    Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(path,quality=q,**({'method':6} if path.endswith('webp') else {'subsampling':0}))
def order(f,nv):
    import meshoptimizer as mo
    d=np.zeros(f.size,np.uint32); mo.optimize_vertex_cache(d,f.astype(np.uint32).ravel(),f.size,nv); f=d.reshape(-1,3).astype(int); u,i,inv=np.unique(f.ravel(),return_index=True,return_inverse=True); rank=np.argsort(np.argsort(i)); return u[np.argsort(i)],rank[inv].reshape(-1,3)
def packed(v,n,uv,f,extra,lo,hi):
    """one level as text: places in 16 bits between lo and hi, normals and extras in 8"""
    o,f=order(f,len(v)); v,n,uv,extra=v[o],n[o],uv[o],extra[o]; b=lambda a:base64.b64encode(a.tobytes()).decode()
    return dict(n=len(v),t=len(f),p=b(np.round((v-lo)/(hi-lo)*65535).astype('<u2')),r=b(np.round(n*127).astype('i1')),u=b(np.round(np.clip(uv,0,1)*65535).astype('<u2')),x=b(np.round(extra).astype('u1')),k=extra.shape[1],i=b(f.astype('<u2')))
