"""Small toolbox for shapes given as distance functions: points in, distance out. x is half width (the animals are symmetric), y up, z forward; metres."""
import numpy as np, os
F=np.float32
def sm(a,b,v):
    t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*h*k/6
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r,rx=0,rz=0,ry=0):
    """ellipsoid; rx tips it forwards (degrees), rz outwards, ry turns it about the upright"""
    q=p-np.array(c,F); R=np.eye(3)
    for a,(i,j) in((ry,(2,0)),(rx,(1,2)),(rz,(0,1))):
        if a: t=np.radians(a); m=np.eye(3); m[i,i]=m[j,j]=np.cos(t); m[i,j]=-np.sin(t); m[j,i]=np.sin(t); R=R@m
    if rx or rz or ry: q=q@R.astype(F)
    r=np.array(r,F); a=np.sqrt(((q/r)**2).sum(1)); b=np.sqrt(((q/(r*r))**2).sum(1))+1e-9; return a*(a-1)/b
def cap(p,a,b,ra,rb,sx=1):
    """capsule whose radius changes along it; sx under 1 makes it flat from side to side"""
    a=np.array(a,F); b=np.array(b,F); d=b-a; q=p-a; t=np.clip(q@d/(d@d),0,1); e=q-t[:,None]*d; e[:,0]/=sx; return (np.sqrt((e*e).sum(1))-(ra+(rb-ra)*t))*min(1,sx*1.05)
def spline(x,X,Y):
    """smooth curve through points that does not overshoot"""
    X=np.asarray(X,float); Y=np.asarray(Y,float); h=np.diff(X); d=(np.diff(Y.T)/h).T; m=np.zeros_like(Y); m[0]=d[0]; m[-1]=d[-1]
    for i in range(1,len(X)-1):
        a,b=d[i-1],d[i]; w1=2*h[i]+h[i-1]; w2=h[i]+2*h[i-1]; ok=a*b>0; m[i]=np.where(ok,(w1+w2)/(w1/np.where(ok,a,1)+w2/np.where(ok,b,1)),0)
    x=np.clip(x,X[0],X[-1]); i=np.clip(np.searchsorted(X,x)-1,0,len(X)-2); H=h[i]; t=(x-X[i])/H
    if Y.ndim>1: H=H[...,None]; t=t[...,None]
    return ((1+2*t)*(1-t)**2*Y[i]+t*(1-t)**2*H*m[i]+t*t*(3-2*t)*Y[i+1]+t*t*(t-1)*H*m[i+1]).astype(F)
def curve(P,n):
    P=np.array(P,float); o=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(len(P)-1,i+2)]
        for s in range(n): t=s/n; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def along(p,C):
    """nearest place on a line of points: share of its length 0-1, distance, and the way from the line to p"""
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; best=np.full(len(p),1e9,F); T=np.zeros(len(p),F); W=np.zeros_like(p)
    for i in range(len(C)-1):
        a=C[i].astype(F); d=(C[i+1]-C[i]).astype(F); q=p-a; t=np.clip(q@d/(d@d),0,1); e=q-t[:,None]*d; s=(e*e).sum(1); m=s<best; best[m]=s[m]; T[m]=(L[i]+t[m]*(L[i+1]-L[i]))/L[-1]; W[m]=e[m]
    return T,np.sqrt(best),W
# ---- patterns ----
def h3(i,j,k,s=0):
    n=(i.astype(np.int64)*73856093)^(j.astype(np.int64)*19349663)^(k.astype(np.int64)*83492791)^(s*2654435761); n=(n^(n>>13))*1274126177&0x7fffffff; n=(n^(n>>16)); return ((n*48271)&0xffffff).astype(F)/0xffffff
def noise(p,s=0):
    i=np.floor(p); f=(p-i).astype(F); i=i.astype(np.int64); f=f*f*(3-2*f); r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): r=r+h3(i[:,0]+a,i[:,1]+b,i[:,2]+c,s)*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return r
def fbm(p,o=4,s=0): return sum(noise(p*2.03**k+17*k,s)*.5**k for k in range(o))/(2-.5**(o-1))
def cells(p,s=0,jit=.9):
    """distance to the nearest and second nearest of scattered points, and a number for each cell"""
    i=np.floor(p).astype(np.int64); f=(p-i).astype(F); d1=np.full(len(p),9,F); d2=d1.copy(); idn=np.zeros(len(p),F)
    for a in(-1,0,1):
        for b in(-1,0,1):
            for c in(-1,0,1):
                I,J,K=i[:,0]+a,i[:,1]+b,i[:,2]+c; x=a+.5+(h3(I,J,K,s)-.5)*jit-f[:,0]; y=b+.5+(h3(I,J,K,s+1)-.5)*jit-f[:,1]; z=c+.5+(h3(I,J,K,s+2)-.5)*jit-f[:,2]; d=x*x+y*y+z*z
                m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); idn[m]=h3(I,J,K,s+3)[m]; d1=np.where(m,d,d1)
    return np.sqrt(d1),np.sqrt(d2),idn
def cracks(p,s=0,w=.12,jit=.9):
    """0 on the line between two cells, 1 inside"""
    a,b,_=cells(p,s,jit); return sm(0,w,b-a)
_fn=None
def _run(q): return _fn(q)
def chunks(fn,p,n=150000):
    """a function over many points, on every core"""
    global _fn
    if len(p)<=n: return fn(p)
    import multiprocessing as mp; _fn=fn; q=[p[i:i+n] for i in range(0,len(p),n)]
    with mp.get_context('fork').Pool(int(os.environ.get('CORES','4'))) as P: return np.concatenate(P.map(_run,q,chunksize=1))
# ---- surface from distance ----
def surface(fn,lo,hi,step):
    """triangles of the zero surface; only the blocks it runs through are worked out finely"""
    from skimage.measure import marching_cubes
    lo=np.array(lo,float); n=np.ceil((np.array(hi)-lo)/step/8).astype(int)*8; c=[lo[k]+np.arange(0,n[k]+1,8)*step for k in range(3)]; G=np.stack(np.meshgrid(*c,indexing='ij'),-1).reshape(-1,3).astype(F)
    D=chunks(fn,G).reshape(len(c[0]),len(c[1]),len(c[2])); V=np.empty(n+1,F); from scipy.ndimage import zoom,map_coordinates
    A=np.empty(n,bool); bl=np.abs(D); near=np.zeros(n//8,bool)
    for a in(0,1):
        for b in(0,1):
            for d in(0,1): near|=bl[a:a+near.shape[0],b:b+near.shape[1],d:d+near.shape[2]]<step*8*1.9
    sg=np.sign(D)[:-1,:-1,:-1]; V[:-1,:-1,:-1]=np.kron(np.where(near,0,sg*step*9),np.ones((8,8,8),F)); V[-1]=V[:,-1]=V[:,:,-1]=step*9
    ix=np.argwhere(near)*8; o=np.stack(np.meshgrid(*[np.arange(9)]*3,indexing='ij'),-1).reshape(-1,3)
    for k in range(0,len(ix),6000):
        I=(ix[k:k+6000,None]+o[None]).reshape(-1,3); V[I[:,0],I[:,1],I[:,2]]=chunks(fn,(lo+I*step).astype(F))
    v,f,_,_=marching_cubes(V,0,allow_degenerate=False); return v*step+lo,f
def grad(fn,p,e=.002):
    g=np.stack([chunks(fn,p+np.eye(3,dtype=F)[k]*e)-chunks(fn,p-np.eye(3,dtype=F)[k]*e) for k in range(3)],1); return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
def tube(C,r,n,cap_=True):
    """round tube: points, normals, triangles, uv (round, along)"""
    C=np.asarray(C,float); t=np.gradient(C,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); s=np.cross(t,[0,.3,1.]); s/=np.linalg.norm(s,axis=1,keepdims=True); q=np.cross(t,s); a=np.linspace(0,2*np.pi,n+1); r=np.asarray(r)[:,None,None]
    N=s[:,None]*np.cos(a)[None,:,None]+q[:,None]*np.sin(a)[None,:,None]; P=C[:,None]+N*r; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; U=np.stack(np.broadcast_arrays(np.linspace(0,1,n+1)[None],(L/L[-1])[:,None]),-1)
    i=(np.arange(len(C)-1)[:,None]*(n+1)+np.arange(n)[None]).ravel(); T=np.concatenate([np.stack([i,i+n+2,i+1],1),np.stack([i,i+n+1,i+n+2],1)]); P=P.reshape(-1,3); N=N.reshape(-1,3); k=(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])*N[T[:,0]]).sum(); return P,N,(T if k>0 else T[:,::-1]),U.reshape(-1,2)
