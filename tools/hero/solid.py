# Small modelling kit: every function returns (V,T) in metres. Parts carry a material name and are gathered in a Kit.
import numpy as np,bpy,bmesh
from view import nrm,vnormals
def grid(P,cu=False,cv=False):
    "P[nu,nv,3] -> mesh"
    nu,nv=P.shape[:2]; I=np.arange(nu*nv).reshape(nu,nv); iu=np.arange(nu if cu else nu-1); iv=np.arange(nv if cv else nv-1); a=I[np.ix_(iu,iv)];b=I[np.ix_((iu+1)%nu,iv)];c=I[np.ix_((iu+1)%nu,(iv+1)%nv)];d=I[np.ix_(iu,(iv+1)%nv)]
    return P.reshape(-1,P.shape[-1]),np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)])
def merge(*ms):
    V=[];T=[];o=0
    wd=max(np.shape(v)[1] for v,_ in ms)
    for v,t in ms: v=np.asarray(v,float); V.append(np.pad(v,((0,0),(0,wd-v.shape[1]))));T.append(np.asarray(t)+o);o+=len(v)
    return np.concatenate(V),np.concatenate(T)
def xf(m,R=np.eye(3),t=(0,0,0),s=1): V=np.asarray(m[0],float); return np.concatenate([(V[:,:3]*s)@np.asarray(R).T+np.asarray(t,float),V[:,3:]],1),m[1]
# Columns 3 to 5 of a vertex, when present: distance to the sewn edge, distance along it, kind (1 webbing, 2 pouch or panel). The painter stitches by them.
def lathe(pts,n=24,axis='z'):
    p=np.array(pts,float);a=np.arange(n)/n*2*np.pi; P=np.stack([np.outer(p[:,0],np.cos(a)),np.outer(p[:,0],np.sin(a)),np.repeat(p[:,1:2],n,1)],-1); P={'z':P,'y':P[...,[1,2,0]],'x':P[...,[2,0,1]]}[axis]; v,t=grid(P,cv=True); return v,t[:,::-1]
def cyl(r,z0,z1,n=20,b=.0008,axis='z',r2=None): r2=r if r2 is None else r2; return lathe([(1e-5,z0),(r-b,z0),(r,z0+b),(r2,z1-b),(r2-b,z1),(1e-5,z1)],n,axis)
def bevel(V,F,w,seg=2,ang=.5):
    me=bpy.data.meshes.new('x');me.from_pydata(np.asarray(V).tolist(),[],[list(map(int,f)) for f in F]);bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if w>0: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle()>ang],offset=w,segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
    bmesh.ops.triangulate(bm,faces=bm.faces);bm.verts.index_update();v=np.array([x.co[:] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free();bpy.data.meshes.remove(me);return v,t
def extr(pts,w,x=0,b=.0015,seg=2,axis='x'):
    "outline (z,y) pulled out along x"
    p=np.array(pts,float);n=len(p);V=np.concatenate([np.stack([np.full(n,x+s*w/2),p[:,1],p[:,0]],1) for s in(-1,1)]);F=[list(range(n)),list(range(n,2*n))[::-1]]+[[i,i+n,(i+1)%n+n,(i+1)%n] for i in range(n)]; return bevel(V,F,b,seg)
def box(w,h,d,c=(0,0,0),b=.002,seg=2): return xf(extr([(-d/2,-h/2),(d/2,-h/2),(d/2,h/2),(-d/2,h/2)],w,0,b,seg),t=c)
def rrect(w,h,r,n=5):
    a=np.linspace(0,np.pi/2,n);o=[]
    for k,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))): c=(sx*(w/2-r),sy*(h/2-r)); o+=[(c[0]+r*np.cos(a_+k*np.pi/2),c[1]+r*np.sin(a_+k*np.pi/2)) for a_ in a]
    return np.array(o)
def spline(P,n,closed=False):
    P=np.array(P,float);m=len(P);out=[]
    for t in np.linspace(0,m if closed else m-1,n,endpoint=not closed):
        i=min(int(t),m-1 if closed else m-2);f=t-i;g=(lambda k:P[k%m]) if closed else (lambda k:P[min(max(k,0),m-1)]);a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);out.append(.5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f*f+(-a+3*b-3*c+d)*f**3))
    return np.array(out)
def sweep(C,N,sec,closed=False,caps=True):
    "section (u across, v along the normal N) swept along points C"
    C=np.asarray(C,float);N=np.broadcast_to(np.asarray(N,float),C.shape);t=nrm(np.gradient(C,axis=0)) if not closed else nrm(np.roll(C,-1,0)-np.roll(C,1,0));N=nrm(N-t*(N*t).sum(1,keepdims=True));S=np.cross(t,N);sec=np.array(sec,float); sc=sec if sec.ndim==3 else np.broadcast_to(sec,(len(C),)+sec.shape)
    P=C[:,None]+S[:,None]*sc[...,0:1]+N[:,None]*sc[...,1:2];v,f=grid(P,cu=closed,cv=True)
    if caps and not closed: k=sec.shape[-2];n=len(C)-1; f=np.concatenate([f,[[0,i,i+1] for i in range(1,k-1)],[[n*k,n*k+i+1,n*k+i] for i in range(1,k-1)]])
    return v,f
def strap(C,N,w=.025,th=.0022,closed=False,n=None):
    r=th*.45; h=w/2; x=np.array([-h,-h+r,-h*.35,h*.35,h-r,h,h-r,-h+r]); v,t=sweep(C,N,np.stack([x,[0,th,th*1.08,th*1.08,th,0,-th*.2,-th*.2]],1),closed); C=np.asarray(C); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]); return np.concatenate([v,np.tile(h-np.abs(x),len(C))[:,None],np.repeat(L,8)[:,None],np.ones((len(v),1))],1),t
def tube(C,r,n=8,closed=False):
    a=np.arange(n)/n*2*np.pi; C=np.asarray(C,float); d=np.ptp(C,axis=0); N=np.eye(3)[np.argmin(d)]; return sweep(C,N,np.stack([np.cos(a)*r,np.sin(a)*r],1),closed)
def soft(w,h,d,r=.012,bulge=.006,nu=9,nv=11,edge=.007,taper=0):
    "a filled cloth pouch: front face x(w) y(h), standing d out along z from 0, rounded edges, slightly stuffed"
    u=np.sign(np.linspace(-1,1,nu))*np.abs(np.linspace(-1,1,nu))**.8; v=np.sign(np.linspace(-1,1,nv))*np.abs(np.linspace(-1,1,nv))**.8; U,Vv=np.meshgrid(u,v,indexing='ij')
    X=U*(w/2);Y=Vv*(h/2); b=(1-U**2)*(1-Vv**2); rim=np.maximum(np.abs(U),np.abs(Vv)); Z=d-edge*np.clip((rim-.8)/.2,0,1)**2*.9+bulge*b**.7
    rc=np.minimum(1,1); cx=np.clip((np.abs(U)-(1-2*r/w))/(2*r/w),0,1);cy=np.clip((np.abs(Vv)-(1-2*r/h))/(2*r/h),0,1); q=np.sqrt(cx**2+cy**2);m=q>1e-6; k=np.where(m,np.maximum(cx,cy)/np.where(m,q,1),1); X=np.sign(X)*(np.minimum(np.abs(X),w/2-r)+cx*r*k);Y=np.sign(Y)*(np.minimum(np.abs(Y),h/2-r)+cy*r*k)
    if taper: X=X*(1+taper*Vv)
    da=w/2-np.abs(X);db=h/2-np.abs(Y); F=np.stack([X,Y,Z,np.minimum(da,db),np.where(da<db,Y,X),2+0*X],-1); ring=[(i,0) for i in range(nu)]+[(nu-1,j) for j in range(1,nv)]+[(i,nv-1) for i in range(nu-2,-1,-1)]+[(0,j) for j in range(nv-2,0,-1)]; R0=np.array([F[i,j] for i,j in ring]); c=R0.mean(0)
    R1=R0.copy();R1[:,:2]=R0[:,:2]*1.0;R1[:,2]=d*.55;R1[:,3]=.02;R1[:,:2]+=nrm(R0[:,:2])*.0025;R2=R1.copy();R2[:,2]=0;R2[:,:2]=R0[:,:2]; return merge(grid(F),(lambda g:(g[0],g[1][:,::-1]))(grid(np.stack([R0,R1,R2]),cv=True)))
class Kit:
    def __init__(s): s.p=[]; s.veil=[]
    def add(s,name,m,mat,bone='chest',**k): s.p.append(dict(name=name,V=np.asarray(m[0],float)[:,:3],E=np.asarray(m[0],float)[:,3:6] if np.shape(m[0])[1]>=6 else None,T=np.asarray(m[1],int),mat=mat,bone=bone,**k)); return s.p[-1]
