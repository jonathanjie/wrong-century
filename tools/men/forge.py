# Modelling, baking and looking at things, in numpy with a little C++ (forge.cpp). No graphics card, no Blender render.
import numpy as np,ctypes as C,os,subprocess,hashlib
D=os.path.dirname(os.path.abspath(__file__)); TMP=os.environ.get('MEN_TMP','/tmp/claude-0/s/320955901652/scratchpad/big/h_m_men')
_so=TMP+'/forge_'+hashlib.md5(open(D+'/forge.cpp','rb').read()).hexdigest()[:8]+'.so'
if not os.path.exists(_so): subprocess.check_call(['g++','-O3','-march=native','-ffast-math','-fno-finite-math-only','-shared','-fPIC','-o',_so,D+'/forge.cpp'])
L=C.CDLL(_so); L.bvh_new.restype=C.c_void_p
P_=lambda a:a.ctypes.data_as(C.c_void_p); f4=lambda a:np.ascontiguousarray(a,'f4'); i4=lambda a:np.ascontiguousarray(a,'i4')
def noise(P,fr=1.,oct=3,gain=.5,off=0.):
    P=f4(np.asarray(P)*np.asarray(fr,float)+off); o=np.empty(len(P),'f4'); L.noise(len(P),P_(P),oct,C.c_float(gain),P_(o)); return o
def cells(P,fr=1.,off=0.):
    P=f4(np.asarray(P)*np.asarray(fr,float)+off); a=np.empty(len(P),'f4'); b=np.empty(len(P),'f4'); L.cells(len(P),P_(P),P_(a),P_(b)); return a,b
st=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(v,float)-a)/(b-a),0,1)); mix=lambda a,b,t:a+(b-a)*t; nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def hexc(h): c=np.array([(h>>16&255),(h>>8&255),h&255])/255.; return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
class Bvh:
    def __init__(s,V,F): s.V,s.F=f4(V),i4(F); s.h=C.c_void_p(L.bvh_new(P_(s.V),P_(s.F),len(s.F)))
    def __del__(s): L.bvh_free(s.h)
    def ray(s,o,d,tmax=9.):
        o,d=f4(o),f4(np.broadcast_to(d,np.shape(o))); k=np.empty(len(o),'i4'); t=np.empty(len(o),'f4'); w=np.empty((len(o),2),'f4'); L.ray(s.h,len(o),P_(o),P_(d),C.c_float(tmax),P_(k),P_(t),P_(w)); return k,t,w
    def near(s,p,maxd=1.): p=f4(p); k=np.empty(len(p),'i4'); t=np.empty(len(p),'f4'); w=np.empty((len(p),2),'f4'); L.nearest(s.h,len(p),P_(p),C.c_float(maxd),P_(k),P_(w),P_(t)); return k,t,w
    def ao(s,p,n,rays=16,dist=.2,bias=.001): p,n=f4(p),f4(n); o=np.empty(len(p),'f4'); L.ao(s.h,len(p),P_(p),P_(n),rays,C.c_float(dist),C.c_float(bias),P_(o)); return o
    def lit(s,p,d): p=f4(p); d=f4(d); o=np.empty(len(p),'u1'); L.shadow(s.h,len(p),P_(p),P_(d),C.c_float(6.),P_(o)); return o
def rast(W,H,q,face=None): q=f4(q).reshape(-1,9); t=np.empty(W*H,'i4'); b=np.empty((W*H,2),'f4'); z=np.empty(W*H,'f4'); L.rast(W,H,len(q),P_(q),None if face is None else P_(np.ascontiguousarray(face,'u1')),P_(t),P_(b),P_(z)); return t,b,z
at=lambda A,F,k,w:A[F[k,0]]*(1-w[:,:1]-w[:,1:])+A[F[k,1]]*w[:,:1]+A[F[k,2]]*w[:,1:]
class Mesh:
    """V points, F triangles, N normals, U pattern coordinates in metres (per vertex), m surface per triangle, X other values per vertex"""
    def __init__(s,V,F,U=None,m=0,N=None,**X):
        s.V=np.asarray(V,float).reshape(-1,3); F=[(f[0],f[i+1],f[i+2]) for f in F for i in range(len(f)-2)] if not isinstance(F,np.ndarray) else np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]],1) if F.ndim==2 and F.shape[1]==4 else F; s.F=np.asarray(F,int).reshape(-1,3); s.U=np.zeros((len(s.V),2)) if U is None else np.asarray(U,float); s.m=np.full(len(s.F),m) if np.isscalar(m) else np.asarray(m); s.X=X; s.N=N if N is not None else None; s.fix()
    def fix(s,N=None):
        if s.N is None or len(s.N)!=len(s.V): s.normals()
        return s
    def normals(s,weld=1e-5):
        fn=np.cross(s.V[s.F[:,1]]-s.V[s.F[:,0]],s.V[s.F[:,2]]-s.V[s.F[:,0]]); k=np.unique(np.round(s.V/weld).astype(np.int64),axis=0,return_inverse=True)[1].ravel(); a=np.zeros((k.max()+1 if len(k) else 0,3)); [np.add.at(a,k[s.F[:,j]],fn) for j in range(3)]; s.N=nrm(a)[k]; return s
    def copy(s): return Mesh(s.V.copy(),s.F.copy(),s.U.copy(),s.m.copy(),s.N.copy(),**{k:v.copy() for k,v in s.X.items()})
    def move(s,R=None,t=(0,0,0),k=1.):
        if R is not None: s.V=s.V@np.asarray(R).T; s.N=s.N@np.asarray(R).T
        s.V=s.V*k+np.asarray(t); return s
    def flip(s): s.F=s.F[:,::-1].copy(); s.N=-s.N; return s
    def keep(s,f): # triangles to keep
        F=s.F[f]; u,i=np.unique(F,return_inverse=True); return Mesh(s.V[u],i.reshape(-1,3),s.U[u],s.m[f],s.N[u],**{k:v[u] for k,v in s.X.items()})
def join(*M):
    M=[m for m in M if m is not None and len(m.F)]; o=np.cumsum([0]+[len(m.V) for m in M]); K={k for m in M for k in m.X}
    return Mesh(np.concatenate([m.V for m in M]),np.concatenate([m.F+a for m,a in zip(M,o)]),np.concatenate([m.U for m in M]),np.concatenate([m.m for m in M]),np.concatenate([m.N for m in M]),**{k:np.concatenate([m.X.get(k,np.ones((len(m.V),3)) if k=='c' else np.zeros(len(m.V))) for m in M]) for k in K-{'curv'}})
# ---- shapes. Every one is made twice: fine, and as the game draws it. Part collects both.
class Part:
    def __init__(s,name,cage=.012,dens=1.,bone='body',tint=0,ao=()): s.name=name; s.hi=[]; s.lo=[]; s.isl=[]; s.cage=cage; s.dens=dens; s.bone=bone; s.tint=tint; s.ctx=ao
    def both(s,fn,nu,nv,mu,mv,size,m,wrap=False,dens=1.,flip=False,lo=True,bone=None,col=None,tint=None,cu=None,cv=None,out=None,key=None,av=1.):
        """fn(u,v)->points for arrays u,v in 0..1; size (su,sv) metres; cu,cv: optional lists of cuts for the game mesh"""
        def g(us,vs):
            a,b=np.meshgrid(us,vs); P=np.asarray(fn(a.ravel(),b.ravel()),float); w=len(us); h=len(vs); i=np.arange((h-1)*w).reshape(h-1,w)[:,:-1].ravel(); F=np.stack([np.stack([i,i+1,i+w+1],1),np.stack([i,i+w+1,i+w],1)],1).reshape(-1,3); M=Mesh(P,F,np.stack([a.ravel()*size[0],b.ravel()*size[1]],1),m); e=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1)>1e-10; M.F=M.F[e]; M.m=M.m[e]; M.uv=np.stack([a.ravel(),b.ravel()],1); return M
        H=g(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1)); 
        if out is not None: flip=((np.nan_to_num(H.N)*(H.V-np.asarray(out,float))).sum()<0)
        if flip: H.flip()
        if col is not None: H.X['c']=np.broadcast_to(np.asarray(col,float),(len(H.V),3)).copy() if not callable(col) else col(H)
        s.hi.append(H)
        if lo:
            Q=g(np.linspace(0,1,mu+1) if cu is None else np.array(cu),np.linspace(0,1,mv+1) if cv is None else np.array(cv)); 
            if flip: Q.flip()
            k,d,w=H_near(H,Q.V); Q.N=nrm(at(H.N,H.F,k,w)); Q.key=key; cs=[np.linspace(0,1,m_+1) if c_ is None else np.array(c_,float) for m_,c_ in((mu,cu),(mv,cv))]; cs=[c_ if len(c_)<4 else c_[::2] if len(c_)%2 else np.r_[c_[:-1:2],c_[-1]] for c_ in cs]; Q.l1=g(*cs)
            if flip: Q.l1.flip()
            k,d,w=H_near(H,Q.l1.V); Q.l1.N=nrm(at(H.N,H.F,k,w)); s.lo.append((Q,size[0],size[1]*av,dens,bone or s.bone,s.tint if tint is None else tint))
        return s
    def add(s,hi,lo=None,dens=1.,bone=None,tint=None):
        """free meshes; lo needs .uv (0..1 square) and .size"""
        s.hi.append(hi)
        if lo is not None: lo.m=np.full(len(lo.F),hi.m[0])
        if lo is not None: s.lo.append((lo,lo.size[0],lo.size[1],dens,bone or s.bone,s.tint if tint is None else tint))
        return s
    def H(s): return join(*s.hi)
def H_near(H,p):
    b=Bvh(H.V,H.F); return b.near(p,.5)
def frames(pts,up=None,loop=False):
    p=np.asarray(pts,float); n=len(p); T=nrm(np.array([p[min(n-1,i+1)]-p[max(0,i-1)] for i in range(n)]))
    if loop: T[0]=T[-1]=nrm(p[1]-p[-2])
    R=[]; u=np.array(up,float) if up is not None else (np.array([0,1.,0]) if abs(T[0][1])<.9 else np.array([1.,0,0]))
    if up is not None and len(u)==4: R=[(lambda a:(a,np.cross(t,a)))(nrm(u[:3]-t*(t@u[:3]))) for t in T] # a fourth number: the direction of the width
    else:
        for t in T: a=nrm(np.cross(u,t)); b=np.cross(t,a); R.append((a,b)); u=b if up is None else u
    return p,T,np.array([r[0] for r in R]),np.array([r[1] for r in R])
def cat(p,n):
    """smooth line through points"""
    p=np.asarray(p,float); o=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for s in range(n): t=s/n; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(p[-1]); return np.array(o)
def line(p):
    """position along a polyline by share of its length"""
    p=np.asarray(p,float); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); L_=s[-1]; return (lambda t:np.stack([np.interp(np.asarray(t)*L_,s,p[:,j]) for j in range(p.shape[1])],-1)),L_
def sweep(part,pts,prof,m,nv=None,mv=None,up=None,loop=False,mu=None,nu=None,round_=True,scale=None,caps=True,**k):
    """prof: closed outline [(x,y)..] in metres (x along 'side', y along 'up'), or a radius. Swept along pts."""
    pts=np.asarray(pts,float); f,Ln=line(pts); 
    if np.isscalar(prof): a=np.linspace(0,2*np.pi,25); prof=np.stack([np.cos(a),np.sin(a)],1)*prof; nu=nu or 16; mu=mu or 6
    else: prof=np.asarray(prof,float); prof=np.concatenate([prof,prof[:1]]) if np.abs(prof[0]-prof[-1]).max()>1e-9 else prof; nu=nu or max(24,(len(prof)-1)*3); mu=mu or len(prof)-1
    g,Lp=line(prof); nv=nv or max(8,int(Ln/.006)); mv=mv or max(1,len(pts)//2); NS=max(200,nv*2); pp,T,A,B=frames(f(np.linspace(0,1,NS+1)),up,loop); I=lambda X,v:np.stack([np.interp(v,np.linspace(0,1,NS+1),X[:,j]) for j in range(3)],-1); sc=scale or (lambda v:np.ones_like(v))
    fn=lambda u,v:(lambda q,s:I(pp,v)+I(A,v)*(q[:,:1]*s)+I(B,v)*(q[:,1:]*s))(g(u),np.asarray(sc(v))[:,None])
    ar=(prof[:-1,0]*prof[1:,1]-prof[1:,0]*prof[:-1,1]).sum(); cu=k.pop('cu',None)
    if cu is None and mu==len(prof)-1: s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))]); cu=s/s[-1]
    part.both(fn,nu,nv,mu,mv,(Lp,Ln),m,flip=ar<0,cu=cu,**k)
    if caps and not loop:
        for e in(0,1): part.both(lambda u,v:(lambda q:I(pp,np.full(len(u),float(e)))+(I(A,np.full(len(u),float(e)))*(q[:,:1])+I(B,np.full(len(u),float(e)))*(q[:,1:]))*(v*np.asarray(sc(np.full(len(u),float(e)))))[:,None])(g(u)),nu,2,mu,1,(Lp,Lp/6),m,flip=(ar>0)==(e==1),cu=cu,**{**k,'dens':k.get('dens',1)*.5,'av':1.})
    return part
def thick(part,fn,t,nu,nv,mu,mv,size,m,mi=None,edge=(1,1,1,1),inner=.3,rim=None,cu=None,cv=None,**k):
    """A sheet with thickness t behind it and rounded edges. edge: u0,u1,v0,v1 closed?"""
    e=1e-3; o_=k.pop('out',None)
    if o_ is not None: # which way is outside?
        u_,v_=np.meshgrid(np.linspace(.1,.9,7),np.linspace(.1,.9,7)); u_,v_=u_.ravel(),v_.ravel(); p0=np.asarray(fn(u_,v_)); k['flip']=bool((np.cross(np.asarray(fn(u_+e,v_))-p0,np.asarray(fn(u_,v_+e))-p0)*(p0-np.asarray(o_,float))).sum()<0)
    def nn(u,v):
        a=np.asarray(fn(np.clip(u+e,0,1),v))-np.asarray(fn(np.clip(u-e,0,1),v)); b=np.asarray(fn(u,np.clip(v+e,0,1)))-np.asarray(fn(u,np.clip(v-e,0,1))); return nrm(np.cross(a,b))
    part.both(fn,nu,nv,mu,mv,size,m,cu=cu,cv=cv,**k); fi=lambda u,v:np.asarray(fn(u,v))-nn(u,v)*t*(-1 if k.get('flip') else 1); kk={**k,'flip':not k.get('flip')}
    part.both(fi,max(8,nu//2),max(8,nv//2),mu,mv,size,m if mi is None else mi,cu=cu,cv=cv,**{**kk,'dens':k.get('dens',1)*inner})
    for i,on in enumerate(edge):
        if not on: continue
        q=(lambda s,i=i:(np.full_like(s,i%2),s)) if i<2 else (lambda s,i=i:(s,np.full_like(s,i%2)))
        def f(u,v,q=q,i=i):
            a,b=q(u); p=np.asarray(fn(a,b)); n=nn(np.clip(a,.004,.996),np.clip(b,.004,.996))*(-1 if k.get('flip') else 1); s=2e-3; c,d=(np.clip(a,s,1-s),b) if i<2 else (a,np.clip(b,s,1-s)); o=nrm(p-np.asarray(fn(c,d))); w=v*np.pi; return p-n*(t/2*(1-np.cos(w)))[:,None]+o*(t*.5*np.sin(w))[:,None]
        L_=size[1] if i<2 else size[0]; fl=(i in(0,3))!=bool(k.get('flip')); part.both(f,nv if i<2 else nu,6,mv if i<2 else mu,1,(L_,t*3),m if rim is None else rim,cu=cv if i<2 else cu,**{**k,'flip':fl})
def dome(part,p,n,r,m,h=.7,lo=False,sides=10,bone=None,k=1.,**kw):
    n=nrm(np.asarray(n,float)); a=nrm(np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0])); b=np.cross(n,a); p=np.asarray(p,float)
    return part.both(lambda u,v:p+(a*np.cos(u*2*np.pi)[:,None]+b*np.sin(u*2*np.pi)[:,None])*(r*np.sin((v*1.0)*np.pi/2))[:,None]+n*(r*h*np.cos(v*np.pi/2))[:,None]-n*.0004,sides,4,6,1,(6*r,1.5*r),m,lo=lo,flip=True,bone=bone,**kw)
def cu(V,F,N,it=2):
    """signed curvature per vertex, 1/metres: + on ridges"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); d=V[e[:,1]]-V[e[:,0]]; l=(d*d).sum(1)+1e-12; c=-(d*N[e[:,0]]).sum(1)*2/l; n=len(V); w=np.bincount(e[:,0],minlength=n).clip(1); o=np.bincount(e[:,0],c,n)/w
    for _ in range(it): o=.5*o+.5*np.bincount(e[:,0],o[e[:,1]],n)/w
    return o
# ---- surfaces at any points of a fine mesh: colour, roughness, metal, normal with its bumps
import mats
def shade(M,k,w,bv=None,ao=None,rays=12,dist=.18):
    F=M.F; P=at(M.V,F,k,w); N=nrm(at(M.N,F,k,w)); U=at(M.U,F,k,w); fn=nrm(np.cross(M.V[F[k,1]]-M.V[F[k,0]],M.V[F[k,2]]-M.V[F[k,0]])); N=np.where(((N*fn).sum(1)<.05)[:,None],fn,N)
    if 'curv' not in M.X: M.X['curv']=cu(M.V,M.F,M.N)
    c=at(M.X['curv'][:,None],F,k,w)[:,0]; col=at(M.X['c'],F,k,w) if 'c' in M.X else None
    if ao is None: ao=(bv or Bvh(M.V,M.F)).ao(P,N,rays,dist) if rays else np.ones(len(P),'f4')
    # pattern directions on the surface
    A,B_,Q=M.V[F[k,0]],M.V[F[k,1]],M.V[F[k,2]]; e1,e2=B_-A,Q-A; u1,u2=M.U[F[k,1]]-M.U[F[k,0]],M.U[F[k,2]]-M.U[F[k,0]]; T=nrm(np.cross(N,np.where(np.abs(N[:,1:2])<.9,[[0,1.,0]],[[1.,0,0]]))); S=np.cross(N,T)
    d11,d12,d22=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1); de=d11*d22-d12*d12+1e-18
    def dU(D): a,b=(D*e1).sum(1),(D*e2).sum(1); x,y=(a*d22-b*d12)/de,(b*d11-a*d12)/de; return u1*x[:,None]+u2*y[:,None]
    UT,US=dU(T),dU(S); al=np.zeros((len(k),3)); ro=np.ones(len(k)); me=np.zeros(len(k)); n2=N.copy(); m=M.m[k]
    for i in np.unique(m):
        q=np.where(m==i)[0]; f=mats.M[i]; x=mats.Ctx(P[q],N[q],U[q],c[q],ao[q],None if col is None else col[q]); a,r,g=f.look(x); al[q]=a; ro[q]=r; me[q]=g
        if f.bump: e=.0007; h0=f.bump(P[q],U[q],x); ht=f.bump(P[q]+T[q]*e,U[q]+UT[q]*e,x); hs=f.bump(P[q]+S[q]*e,U[q]+US[q]*e,x); n2[q]=nrm(N[q]-T[q]*np.clip((ht-h0)/e,-2,2)[:,None]-S[q]*np.clip((hs-h0)/e,-2,2)[:,None])
    return np.clip(al,0,1),np.clip(ro,.05,1),np.clip(me,0,1),n2,ao,P,N
# ---- look at it. items: meshes. Each view: eye, target, fov
SUN=nrm(np.array([.55,.75,.6])); 
def light(al,ro,me,n,ao,P,E,lit,sun=SUN):
    V=nrm(E-P); nl=np.clip((n@sun),0,1); H=nrm(V+sun); nh=np.clip((n*H).sum(1),0,1); nv=np.clip((n*V).sum(1),.02,1); vh=np.clip((V*H).sum(1),0,1); a=ro**2; D=a*a/(np.pi*((nh*nh*(a*a-1)+1)**2)+1e-9); kk=(ro+1)**2/8; G=1/((nl*(1-kk)+kk)*(nv*(1-kk)+kk)); F0=.04*(1-me)[:,None]+al*me[:,None]; F=F0+(1-F0)*((1-vh)**5)[:,None]; sc=np.array([3.1,2.95,2.7]); d=al*(1-me)[:,None]
    R=2*(n*V).sum(1)[:,None]*n-V; sky=lambda y,r:mix(np.array([.16,.14,.11]),mix(np.array([.95,.98,1.02]),np.array([.38,.52,.8]),st(.0,.9,y)[:,None]),st(-.12-.5*r,.12+.5*r,y)[:,None]); am=sky(n[:,1],np.ones(len(n)))*.8; sp=sky(R[:,1],ro)*(F0+(np.maximum(1-ro[:,None],F0)-F0)*((1-nv)**5)[:,None])*(1-.35*ro)[:,None]
    return (d/np.pi+F*(D*G/4)[:,None])*sc*(nl*lit)[:,None]+d*am*ao[:,None]*.75+sp*ao[:,None]*.8
def tone(c): c=np.maximum(c,0)*.95; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return (np.clip(srgb(np.clip(c,0,1)),0,1)*255).astype('u1')
def view(M,eye,to,fov=40,W=500,H=700,ss=2,rays=10,bg=(.30,.33,.36),bv=None,sh=None,ground=True):
    W2,H2=W*ss,H*ss; eye,to=np.array(eye,float),np.array(to,float); f=nrm(to-eye); r=nrm(np.cross(f,[0,1,0])); u=np.cross(r,f); q=M.V-eye; z=q@f; s=H2/2/np.tan(np.radians(fov)/2); scr=np.stack([W2/2+q@r/np.maximum(z,1e-3)*s,H2/2-q@u/np.maximum(z,1e-3)*s,z],1); t,b,_=rast(W2,H2,scr[M.F]); bv=bv or Bvh(M.V,M.F)
    for _ in range(7): # look through the holes in hair and feathers
        k=np.where(t>=0)[0]; g=M.m[t[k]]; cut=np.zeros(len(k),bool)
        for i_ in np.unique(g):
            fa=getattr(mats.M[i_],'alpha',None)
            if fa: q_=g==i_; cut[q_]=fa(at(M.U,M.F,t[k][q_],b[k][q_]))<.45
        if not cut.any(): break
        kc=k[cut]; P0=at(M.V,M.F,t[kc],b[kc]); d0=nrm(P0-eye); k2,_,w2=bv.ray(P0+d0*3e-4,d0,9.); t[kc]=k2; b[kc]=w2
    k=np.where(t>=0)[0]; out=np.ones((W2*H2,3))*np.array(bg)
    if len(k):
        al,ro,me,n,ao,P,N=(sh or shade)(M,t[k],b[k],bv,rays=rays); V=nrm(eye-P); back=(N*V).sum(1)<0; n[back]*=-1; lit=bv.lit(P+N*.002*np.where(back,-1,1)[:,None],SUN); out[k]=light(al,ro,me,n,ao,P,eye,lit)
    im=tone(out).reshape(H2,W2,3).astype(float); return im.reshape(H,ss,W,ss,3).mean((1,3)).astype('u1')
def sheet(M,views,out,W=420,H=620,cols=None,**k):
    from PIL import Image
    bv=Bvh(M.V,M.F); I=[view(M,*v,W=W,H=H,bv=bv,**k) for v in views]; c=cols or len(I); I+= [np.zeros_like(I[0])]*((-len(I))%c); Image.fromarray(np.concatenate([np.concatenate(I[i:i+c],1) for i in range(0,len(I),c)],0)).save(out,quality=90)
