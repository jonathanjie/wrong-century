# Fits armour and kit to the dressed body: helmets round the head, shells round the chest, belts, straps, strips.
import numpy as np,mh,forge as G,cloth as K; from mats import I; from forge import st,mix,nrm,Part,sweep,thick,dome,cat
pi=np.pi; sin,cos=np.sin,np.cos; Ga=lambda x:np.exp(-x*x); hs=lambda a,b=0.:np.modf(np.abs(np.sin(np.asarray(a)*127.1+b*311.7)*43758.5453))[0]; sm=st; V3=lambda *a:np.stack(np.broadcast_arrays(*a),-1)
class Wear:
    """distance from the spine to the outside of everything given, by angle from the front and height"""
    def __init__(s,pose,*M,smooth=2):
        B=K.body('shield' if pose=='ride' else pose)[0]; q=(mh.armW[B.F]<.5).all(1); M=[B.keep(q)]+list(M); s.pose=pose; A=G.join(*M); b=G.Bvh(A.V,A.F); s.y0,s.y1=.60,1.56; s.na,s.ny=90,80; th,y=np.meshgrid(np.arange(s.na)/s.na*2*pi,np.linspace(s.y0,s.y1,s.ny)); d=V3(sin(th.ravel()),0*th.ravel(),cos(th.ravel())); o=np.stack([0*th.ravel(),y.ravel(),0*th.ravel()+.03],1); k,t,_=b.ray(o+d*.42,-d,.42); R=np.where(k>=0,.42-t,np.nan).reshape(s.ny,s.na)
        for _ in range(60):
            if not np.isnan(R).any(): break
            m=np.nanmean(np.stack([np.roll(R,1,1),np.roll(R,-1,1)]),0) if 1 else 0; R=np.where(np.isnan(R),m,R)
        R=np.nan_to_num(R,nan=.1)
        for _ in range(smooth): R=np.maximum(R*.6,(R*2+np.roll(R,1,1)+np.roll(R,-1,1)+np.vstack([R[:1],R[:-1]])+np.vstack([R[1:],R[-1:]]))/6)
        s.R=R
    def r(s,th,y):
        t=(np.asarray(th)/2/pi*s.na)%s.na; g=np.clip((np.asarray(y)-s.y0)/(s.y1-s.y0)*(s.ny-1),0,s.ny-1.001); i=t.astype(int)%s.na; j=g.astype(int); f,e=t-np.floor(t),g-j; i2=(i+1)%s.na; return mix(mix(s.R[j,i],s.R[j,i2],f),mix(s.R[j+1,i],s.R[j+1,i2],f),e)
    def on(s,th,y,o=0.): th,y=np.broadcast_arrays(np.asarray(th,float),np.asarray(y,float)); r=s.r(th,y)+o; return V3(sin(th)*r,y,.03+cos(th)*r)
def over(M,x,z=0.,y0=1.9):
    """highest cloth at x,z (for straps over the shoulder)"""
    x=np.atleast_1d(x).astype(float); z=np.broadcast_to(np.asarray(z,float),x.shape); k,t,_=G.Bvh(M.V,M.F).ray(V3(x,y0+0*x,z),[0,-1,0],1.); return np.where(k>=0,y0-t,1.45)
wr=lambda u:(u-.5)*2*pi
# ---- the head: th is the angle from the front, s 0..1 runs over the dome and 1..2 down the wall to the edge (same measures as gear.js)
class Helm:
    def __init__(s,a=.101,df=.118,db=.116,y1=1.708,h=.106,zc=.064,edge=lambda t:1.69+0*t,prof=None,rad=None,lean=None,bump=None):
        s.a,s.df,s.db,s.y1,s.h,s.zc,s.edge,s.prof,s.rad,s.lean,s.bump=a,df,db,y1,h,zc,edge,prof,rad,lean,bump
    def p(s,th,y,k=1.,out=0.):
        th,y,k,out=np.broadcast_arrays(*[np.asarray(q,float) for q in(th,y,k,out)]); k0=k; k=k*(s.rad(th,y) if s.rad else 1.); c=cos(th); return V3(sin(th)*(s.a*k+out),y+np.where(k0<.4,out,0),s.zc+c*np.where(c>0,s.df,s.db)*k+c*out+(s.lean(y) if s.lean else 0))
    def __call__(s,th,v,out=0.):
        th,v=np.broadcast_arrays(np.asarray(th,float),np.asarray(v,float)); d=v<1; w=np.clip(v,0,1); rk,ry=s.prof(w) if s.prof else(sin(w*pi/2),cos(w*pi/2)); y=np.where(d,s.y1+s.h*ry,mix(s.y1,s.edge(th),np.clip(v-1,0,1))); return s.p(th,y,np.where(d,rk,1.),out)
def rimline(H,y,t0,t1,n=40,out=.002): t=np.linspace(t0,t1,n); return H.p(t,y(t) if callable(y) else y,1.,out)
def bead(p,pts,r,m,**k): k.setdefault('mu',4); k.setdefault('nu',10); return sweep(p,pts,r,m,**k)
def flat(w,t,r=.35):
    """outline of a strap: w wide, t thick, soft edges"""
    e=min(t,w)*r; return [(-w/2+e,-t/2),(w/2-e,-t/2),(w/2,-t/2+e),(w/2,t/2-e),(w/2-e,t/2),(-w/2+e,t/2),(-w/2,t/2-e),(-w/2,-t/2+e)]
flo=lambda w,t:[(-w/2,-t/2),(w/2,-t/2),(w/2,t/2),(-w/2,t/2)]
def strap(p,pts,w,t,m,up=None,lo=True,**k):
    """fine: soft-edged strap; game: a box"""
    n=len(p.hi); sweep(p,pts,flat(w,t),m,up=up,lo=False,**k); 
    if lo:
        q=Part('x'); q.bone=p.bone; sweep(q,pts,flo(w,t),m,up=up,**{**k,'mu':4}); p.lo+=q.lo; 
    return p
def shell(p,W,y,t,off,m,mi,bump=None,nu=140,nv=90,mu=26,mv=9,flare=.0,top=None,size=None,cv=None,**k):
    """armour round the chest: y=(top(th),bottom(th))"""
    def f(u,v): th=wr(u); a=y[0](th); b=y[1](th); q=mix(b,a,v); return W.on(th,q,off+(bump(th,q) if bump else 0)+flare*st(b+.05,b,q))
    thick(p,f,t,nu,nv,mu,mv,size or (1.05,.52),m,mi,edge=(0,0,1,1),cv=cv,**k); return f
def yoke(M,x,f0,f1,off,c=(1.33,.0),n=40,hull=1):
    """a line over the shoulder: x(t) for t 0..1, at angles f0..f1 about the shoulder (0 front, pi back), lying on what is worn"""
    b=M if isinstance(M,G.Bvh) else G.Bvh(M.V,M.F); t=np.linspace(0,1,n); a=mix(f0,f1,t); X=np.broadcast_to(x(t) if callable(x) else x,t.shape).astype(float); d=V3(0*a,sin(a),cos(a)); o=V3(X,c[0]+0*a,c[1]+0*a); k,r,_=b.ray(o+d*.4,-d,.4); R=np.where(k>=0,.4-r,np.nan); R=np.interp(t,t[~np.isnan(R)],R[~np.isnan(R)]) if (~np.isnan(R)).any() else 0*t+.15
    for _ in range(10*hull): R=np.maximum(R,np.r_[R[0],(R[:-2]+R[2:])/2,R[-1]])
    for _ in range(4): R=np.r_[R[0],(R[:-2]+2*R[1:-1]+R[2:])/4,R[-1]]
    return o+d*(R+off)[:,None]
def strips(p,at,dirs,n,L,w,t,m,key,bone='skirt',curl=.01,fr=None,frm=None,stud=None,mv=3,lift=.004,seed=0.):
    """hanging strips: at(i)->point, angle; dirs(angle)->direction"""
    for i in range(n):
        q,a=at(i); q=np.asarray(q,float); e=np.asarray(dirs(a),float); l=L*(1+.05*(hs(i,seed)-.5)); s=np.array([cos(a),0,-sin(a)]); o=np.array([sin(a),0,cos(a)]); lf=lift*hs(i,2+seed)+(i%2)*.0025; tw=(hs(i,5+seed)-.5)*.25
        f=lambda u,v,q=q,e=e,l=l,s=s,o=o,lf=lf,tw=tw:q+e*(l*(1-v))[:,None]+s*((u-.5)*w*(1-.12*st(.03,0,v)))[:,None]+o*(lf+curl*sin((1-v)*3)*(1-v)+.004*cos((u-.5)*3)+tw*(u-.5)*w*(1-v))[:,None]
        thick(p,f,t,10,18,1,mv,(w,L),m,edge=(1,1,1,0),key=key,bone=bone,inner=.3)
        if stud: 
            for z in stud[1]: dome(p,f(np.array([.5]),np.array([z]))[0],o,stud[0],stud[2],bone=bone)
        if frm:
            for j in range(9): u=(j+.5)/9; a0=f(np.array([u]),np.array([.005]))[0]; sweep(p,[a0,a0+e*.014+o*.001*(j%2),a0+e*fr],.0021,frm,lo=False,nv=6,nu=6,bone=bone)
        # the fringe of the game mesh is part of the strip's picture
def SKW(W,y0=1.0,off=.004):
    """the skirt's shape: on the waist above, wide enough for the legs below"""
    def f(a,y,k=1.):
        a,y=np.broadcast_arrays(np.asarray(a,float),np.asarray(y,float)); w=st(.02,.17,y0-y); r0=W.r(a,np.full(a.shape,y0))+off; A=V3(sin(a)*r0,y,.03+cos(a)*r0); r=.182+.2*np.maximum(0,1.02-y); B=V3(sin(a)*r*1.06*k,y,cos(a)*r*.92*k); return A*(1-w)[...,None]+B*w[...,None]
    return f
SK=lambda a,y,k=1.:np.array([sin(a)*(.182+.2*max(0,1.02-y))*1.06*k,y,cos(a)*(.182+.2*max(0,1.02-y))*.92*k])
def belt(p,W,y,w,m,off=.006,t=.004,buckle=None,at=0.,bw=.05,tilt=None,**k):
    th=np.linspace(-pi,pi,61); Y=(lambda a:y+tilt(a)) if tilt else(lambda a:y+0*a); pts=W.on(th,Y(th),off); pts[-1]=pts[0]; thick(p,lambda u,v:W.on(wr(u),Y(wr(u))+w*(v-.5),off+.001*sin(v*pi)),t,140,8,20,1,(1.0,w),m,edge=(0,0,1,1),inner=.15,**k)
    for g in(.42,-.42): sweep(p,W.on(th,Y(th)+w*g,off+.0008),.0006,I['cord'],lo=False,nv=160,nu=5,**k)
    if buckle:
        c=W.on(np.array([at]),Y(np.array([at])),off+t+.001)[0]; o=nrm(np.array([sin(at),0,cos(at)])); s=np.array([cos(at),0,-sin(at)]); u=np.array([0,1.,0]); h=w*.62; q=[c+s*a*bw/2*.5+u*b*h for a,b in((-1,-1),(1,-1),(1,1),(-1,1),(-1,-1))]; sweep(p,cat(q,1),.0034,buckle,mv=4,mu=4,loop=False,**k); sweep(p,[c-s*bw*.2+o*.002,c+s*bw*.28+o*.003],.0022,buckle,mu=4,**k)
def cap(M,tris,name,tint=1,dens=1.,**k):
    """free fine mesh (quads V,F) -> Part with a lighter mesh and a flat picture layout"""
def lowpoly(H,tris,iso=66.,margin=.02):
    """a light copy of a fine mesh with a flat layout: bpy's collapse and projection"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); w=np.unique(np.round(H.V,6),axis=0,return_index=True,return_inverse=True); V=H.V[w[1]]; F=w[2].ravel()[H.F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; me=bpy.data.meshes.new('g'); me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,f)) for f in F]); o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    if tris<len(F): m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/len(F); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(iso),island_margin=margin,area_weight=.3,rotate_method='AXIS_ALIGNED'); bpy.ops.object.mode_set(mode='OBJECT'); return grab(o.data,H)
def grab(me,H):
    me.calc_loop_triangles(); n=len(me.loops); vi=np.empty(n,int); me.loops.foreach_get('vertex_index',vi); uv=np.empty(n*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); T=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',T); k=np.round(np.c_[vi,uv*16384]).astype(int); _,i,v=np.unique(k,axis=0,return_index=True,return_inverse=True); M=G.Mesh(co[vi[i]],v.ravel()[T].reshape(-1,3)); M.uv=uv[i]; lo,hi=M.uv.min(0),M.uv.max(0); M.uv=(M.uv-lo)/(hi-lo).max(); k,d,w=G.H_near(H,M.V); M.N=nrm(G.at(H.N,H.F,k,w))
    a=np.linalg.norm(np.cross(M.V[M.F[:,1]]-M.V[M.F[:,0]],M.V[M.F[:,2]]-M.V[M.F[:,0]]),axis=1).sum()/2; e1,e2=M.uv[M.F[:,1]]-M.uv[M.F[:,0]],M.uv[M.F[:,2]]-M.uv[M.F[:,0]]; b=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()/2; s=np.sqrt(a/max(b,1e-6)); M.size=(s*M.uv[:,0].max(),s*M.uv[:,1].max()); M.uv=M.uv/M.uv.max(0); return M
def charts(M,H,R,arm,legs=False):
    """M light mesh, H fine mesh with its standing positions R. Returns light meshes with flat layouts and sizes"""
    k,d,w=G.H_near(H,M.V); M.N=nrm(G.at(H.N,H.F,k,w)); Rm=G.at(R,H.F,k,w); am=G.at(arm[:,None],H.F,k,w)[:,0]; F=M.F; cx=Rm[F].mean(1); ca=am[F].mean(1); out=[]; lab=np.zeros(len(F),int)
    if legs: lab=np.where(cx[:,0]>0,1,2)
    else: lab[(ca>.03)&(cx[:,0]>0)]=1; lab[(ca>.03)&(cx[:,0]<0)]=2
    for l in range(3):
        q=lab==l
        if not q.any(): continue
        g=1 if l==1 else -1
        if l==0: fn=lambda P:(np.arctan2(P[:,0],P[:,2]-.02),P[:,1]); rr=.2; off=0.
        elif legs: fn=lambda P,g=g:((np.arctan2((P[:,0]-g*(.085+.11*np.clip((.95-P[:,1])/.9,0,1)))*g,P[:,2]+.0)),P[:,1]); rr=.1; off=-pi/2
        else:
            A=K.axis('L' if g>0 else 'R'); D=A[2]-A[0]; L_=np.linalg.norm(D); D=D/L_; x=nrm(np.cross(D,[0,0,1.])); z=np.cross(D,x); fn=lambda P,A=A,D=D,x=x,z=z:(np.arctan2((P-A[0])@x*g,(P-A[0])@z),-((P-A[0])@D)); rr=.075; off=0. if 1 else 0
        f=F[q]; c,_=fn(cx[q]); c=(c-off+pi)%(2*pi)-pi; a,b=fn(Rm[f.ravel()]); a=(a-off+pi)%(2*pi)-pi; c3=np.repeat(c,3); a=a+2*pi*np.round((c3-a)/2/pi); uv=np.stack([a*rr,b],1); kk,i,v=np.unique(np.c_[f.ravel(),np.round(uv*4096).astype(int)],axis=0,return_index=True,return_inverse=True); m=G.Mesh(M.V[f.ravel()[i]],v.ravel().reshape(-1,3),N=M.N[f.ravel()[i]]); uv=uv[i]; lo,hi=np.percentile(uv,.0,axis=0),uv.max(0); m.uv=(uv-lo)/(hi-lo); m.size=tuple(hi-lo); m.X['arm']=am[f.ravel()[i]]; out.append(m)
    return out
def collapse(H,tris):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); w=np.unique(np.round(H.V,6),axis=0,return_index=True,return_inverse=True); V=H.V[w[1]]; F=w[2].ravel()[H.F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; me=bpy.data.meshes.new('g'); me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,f)) for f in F]); o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(F)); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); T=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',T); return G.Mesh(v.reshape(-1,3),T.reshape(-1,3))
def pattern(V,arm,pose='rest',sleeves=True):
    """cloth coordinates in metres: round the body and up, or round the arm and along it"""
    U=np.stack([np.arctan2(V[:,0],V[:,2]-.03)*.2,V[:,1]],1)
    for s in'LR':
        A=K.axis(s); d=A[2]-A[0]; L=np.linalg.norm(d); q=(arm>.02)&((V[:,0]>0)==(s=='L')); w=V[q]-A[0]; d=d/L; x=nrm(np.cross(d,[0,0,1.])); z=np.cross(d,x); U[q]=np.stack([np.arctan2(w@x,w@z)*.065,-(w@d)],1)
    return U
import pickle,hashlib
class Around:
    """the surface of something round an axis (a shin, a forearm, a foot): th from 'front', t along the axis"""
    def __init__(s,M,axis,front,far=.16,nt=60,na=48,smooth=2,hollow=False):
        s.f,s.L=G.line(np.asarray(axis,float)); t=np.linspace(0,1,nt); s.pp,s.T,_,_=G.frames(s.f(t)); fr=np.asarray(front,float); s.Z=nrm(fr-s.T*(s.T@fr)[:,None]); s.X=np.cross(s.Z,-s.T) if 0 else np.cross(s.T,s.Z); b=G.Bvh(M.V,M.F); a=np.arange(na)/na*2*pi; A,I_=np.meshgrid(a,np.arange(nt)); A,I_=A.ravel(),I_.ravel(); d=s.X[I_]*sin(A)[:,None]+s.Z[I_]*cos(A)[:,None]; o=s.pp[I_]
        k,r,_=b.ray(o+d*far,-d,far) if not hollow else b.ray(o,d,far); R=np.where(k>=0,far-r if not hollow else r,np.nan).reshape(nt,na)
        for _ in range(30):
            if not np.isnan(R).any(): break
            import warnings; warnings.simplefilter('ignore'); R=np.where(np.isnan(R),np.nanmean(np.stack([np.roll(R,1,1),np.roll(R,-1,1),np.vstack([R[:1],R[:-1]]),np.vstack([R[1:],R[-1:]])]),0),R)
        R=np.nan_to_num(R,nan=.05)
        for _ in range(smooth): R=(R*2+np.roll(R,1,1)+np.roll(R,-1,1)+np.vstack([R[:1],R[:-1]])+np.vstack([R[1:],R[-1:]]))/6
        s.R,s.nt,s.na=R,nt,na
    def on(s,th,t,off=0.):
        th,t,off=np.broadcast_arrays(*[np.asarray(q,float) for q in(th,t,off)]); q=(th/2/pi*s.na)%s.na; g=np.clip(t*(s.nt-1),0,s.nt-1.001); i=q.astype(int)%s.na; j=g.astype(int); f,e=q-np.floor(q),g-j; I2=(i+1)%s.na; r=mix(mix(s.R[j,i],s.R[j,I2],f),mix(s.R[j+1,i],s.R[j+1,I2],f),e)+off; I3=lambda A:A[j]*(1-e)[:,None]+A[j+1]*e[:,None]; X,Z,P=nrm(I3(s.X)),nrm(I3(s.Z)),I3(s.pp); return P+X*(sin(th)*r)[:,None]+Z*(cos(th)*r)[:,None]
def mirror(p,bone=None):
    """the same thing on the other side, sharing its picture"""
    for h in list(p.hi):
        m=h.copy(); m.V[:,0]*=-1; m.N[:,0]*=-1; m.F=m.F[:,::-1].copy(); p.hi.append(m)
    for i,(q,a,b,d,bo,ti) in enumerate(list(p.lo)):
        if getattr(q,'key',None) is None: q.key='%s_m%d'%(p.name,i)
        def mr(q):
            m=q.copy(); m.uv=q.uv.copy(); m.V[:,0]*=-1; m.N[:,0]*=-1; m.F=m.F[:,::-1].copy(); return m
        m=mr(q); m.key=q.key
        if getattr(q,'l1',None) is not None: m.l1=mr(q.l1)
        p.lo.append((m,a,b,d,(bone if bone is not None else bo),ti))
    return p
CACHE=G.TMP+'/cache/'; os_=__import__('os'); os_.makedirs(CACHE,exist_ok=True)
def garb(name,pose,cutk,lims=(),mat='linen',tris=2600,tint=(1,1,1),dens=1.,under=None,sub=1,uv=None,bone='cloth',lm='',post=None,**dk):
    """cut, drape (kept on disk), and wrap up as a part"""
    import inspect
    key=hashlib.md5(repr((pose,'v2',sorted(cutk.items()),sorted((k,str(v)) for k,v in dk.items()),lm,sub,tris,8147,[len(m.V) for m in(under or [])])).encode()).hexdigest()[:10]; fn=CACHE+name+'_'+key+'.pkl'
    if os_.path.exists(fn): X,F,U,a,lo=pickle.load(open(fn,'rb'))
    else:
        V,F,a=K.cut(**cutk); X,_=K.drape(pose,V,F,a,lims,extra=under,**dk); U=pattern(V,a); R=V.copy()
        if post: X=post(X,F,a)
        for _ in range(sub): X,F,(U,a,R)=K.sub2(X,F,[U,a,R])
        H=G.Mesh(X,F,U,0); lo=charts(collapse(H,tris),H,R,a,bool(cutk.get('legs'))); pickle.dump((X,F,U,a,lo),open(fn,'wb')); print('draped',name,len(F),flush=True)
    H=G.Mesh(X,F,U,I[mat]); H.X['c']=np.tile([tint],(len(X),1)).astype(float); H.X['a']=a; p=Part(name,cage=.02,bone=bone,tint=1); p.hi.append(H); [p.add(H,l,dens) for l in lo]; p.hi=[H]; p.cloth=H; return p
band=K.band
def rimcord(p,H,r,m,key=None,lo=False,off=.0,**k):
    """a roll along every cut edge (hems)"""
    F=H.F; e=K.rim_edges(F); nx={a:b for a,b in e}; 
    while nx:
        a,b=nx.popitem(); L=[a,b]
        while L[-1] in nx: L.append(nx.pop(L[-1]))
        if len(L)<12: continue
        P=H.V[L][::3]; P=np.concatenate([P,P[:1]]) if L[0]==L[-1] or 1 else P; f,Ln=G.line(P); P=f(np.linspace(0,1,max(12,int(Ln/.012)))); sweep(p,P,r,m,lo=lo,nv=int(Ln/.005),nu=8,caps=False,**k)
# ---- feet
def foot(g=1): # the left foot; mirror() makes the right one
    B=K.body('shield')[0]; q=(B.V[:,0]>0)&(B.V[:,1]<.2); M=B.keep(q[B.F].all(1)); V=M.V; z=V[:,2]; return M

def each(p,f):
    for M in p.hi: f(M)
    for l in p.lo:
        f(l[0])
        if getattr(l[0],'l1',None) is not None: f(l[0].l1)
def seated(p):
    """the same piece on a rider: thighs forward, knees bent, as the game seats him"""
    B=K.body('shield')[0]; q=(mh.armW[B.F]<.4).all(1); b=G.Bvh(B.V,B.F[q]); F=B.F[q]
    def one(M):
        k,_,w=b.near(M.V,.6); h,n=[G.at(a[:,None],F,k,w)[:,0] for a in(mh.hipW,mh.kneeW)]; y=M.V[:,1]; h=h*(st(-.13,.07,M.V[:,2]) if p.bone=='skirt' else 1.); h=np.maximum(h*st(1.0,.9,y),st(.97,.80,y)*(n<.01)*(p.bone!='skirt')); s=np.where(M.V[:,0]>0,1,-1); M.V=mh.seat(M.V,1.,(None,h,n,s)); M.N=None; M.normals()
    each(p,one); p.seated=True; return p
def copy_(p,name):
    import copy as c; q=c.deepcopy(p); q.name=name; return q
def trimband(p,w=.03,m='wool',tint=3,off=.0022,which=lambda c,L:True,n=.02,**k):
    """a woven band sewn along the hems"""
    H=p.cloth; F=H.F; e=K.rim_edges(F); nx={a:b for a,b in e}; b=G.Bvh(H.V,H.F)
    while nx:
        a0,b0=nx.popitem(); L=[a0,b0]
        while L[-1] in nx: L.append(nx.pop(L[-1]))
        P=H.V[L]; Ln=np.linalg.norm(np.diff(P,axis=0),axis=1).sum()
        if Ln<.12 or not which(P.mean(0),Ln): continue
        f,_=G.line(np.concatenate([P,P[:1]])); t=np.linspace(0,1,max(24,int(Ln/.006))); Q=f(t); kk,_,ww=b.near(Q,.1); N=nrm(G.at(H.N,F,kk,ww)); T=nrm(np.roll(Q,-1,0)-np.roll(Q,1,0)); I_=np.cross(N,T); c=Q.mean(0); 
        # towards the cloth: step both ways and see which stays on it
        d1=b.near(Q+I_*.02,.1)[1].mean(); d2=b.near(Q-I_*.02,.1)[1].mean(); I_=I_ if d1<d2 else -I_; rows=[]
        for s in(0,.33,.66,1.): R=Q+I_*w*s; kk,_,ww=b.near(R,.1); R=G.at(H.V,F,kk,ww)+nrm(G.at(H.N,F,kk,ww))*off; rows.append(R)
        rows=np.stack(rows); ip=lambda u,v:np.stack([(lambda a:a)(np.array([np.interp(u_,t,rows[int(r)][:,j])*(1-(r-int(r)))+np.interp(u_,t,rows[min(3,int(r)+1)][:,j])*(r-int(r)) for u_,r in zip(u,v*3)])) for j in range(3)],1); p.both(ip,len(t),6,max(10,int(Ln/n/1.6)),1,(Ln,w),I[m],out=c,tint=tint,**k); hh=p.hi[-1]; kk,_,ww=b.near(hh.V,.1); 
        if (hh.N*nrm(G.at(H.N,F,kk,ww))).sum()<0: hh.flip(); q=p.lo[-1]; p.lo[-1]=(q[0].flip(),*q[1:])
    return p

def cloak(name,pose,fn,n=(44,40),tris=1500,mat='wool',pins=None,steps=420,extra=None,tint=1,bone='cape',**dk):
    """a sheet hung on the shoulders: fn(u,v) gives it at the start, v=0 at the top; pinned along the top"""
    key=hashlib.md5(repr((name,pose,n,tris,steps,sorted((k,str(v)) for k,v in dk.items()),[round(float(x),4) for x in np.asarray(fn(np.array([.2,.7]),np.array([.3,.9]))).ravel()],[len(m.V) for m in(extra or [])])).encode()).hexdigest()[:10]; fc=CACHE+name+'_'+key+'.pkl'
    if os_.path.exists(fc): X,F,U,lo=pickle.load(open(fc,'rb'))
    else:
        a,b=np.meshgrid(np.linspace(0,1,n[0]+1),np.linspace(0,1,n[1]+1)); a,b=a.ravel(),b.ravel(); V=np.asarray(fn(a,b),float); w=n[0]+1; i=np.arange(n[1]*w).reshape(n[1],w)[:,:-1].ravel(); F=np.stack([i,i+w,i+w+1,i+1],1); pf=(lambda V_:np.where(b<1e-6,0.,1.)) if pins is None else (lambda V_:pins(a,b)); X,_=K.drape(pose,V,F,None,(),pins=pf,extra=extra,steps=steps,raw=True,**dk); uv=np.stack([a,1-b],1); L=np.linalg.norm(np.diff(V.reshape(n[1]+1,w,3)[n[1]//2],axis=0),axis=1).sum(); Hh=np.linalg.norm(np.diff(V.reshape(n[1]+1,w,3)[:,w//2],axis=0),axis=1).sum(); U=uv*[L,Hh]
        X,F,(U,uv)=K.sub2(X,F,[U,uv]); H=G.Mesh(X,F,U,0); ms=decim_uv(G.Mesh(X,F),uv,tris); ms.size=(L,Hh); k,_,ww=G.H_near(H,ms.V); ms.N=nrm(G.at(H.N,H.F,k,ww)); lo=ms; pickle.dump((X,F,U,lo),open(fc,'wb')); print('draped',name,len(F),flush=True)
    H=G.Mesh(X,F,U,I[mat]); p=Part(name,cage=.02,bone=bone,tint=tint); p.add(H,lo); b2=H.copy(); p.cloth=H; q=lo.copy().flip(); q.uv=lo.uv; q.size=lo.size; q.key=lo.key=name+'_2'; q.dark=.55; p.add(H.copy().flip(),q); p.hi=p.hi[:1]; return p
def decim_uv(M,uv,tris,keepb=True):
    """collapse that carries the flat layout along"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); w=np.unique(np.round(M.V,6),axis=0,return_index=True,return_inverse=True); V=M.V[w[1]]; inv=w[2].ravel(); F0=M.F; F=inv[F0]; ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]; F0=F0[ok]; me=bpy.data.meshes.new('g'); me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,f)) for f in F]); 
    L=me.uv_layers.new(name='u'); kept=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',kept); 
    if len(me.loops)==F.size: L.data.foreach_set('uv',uv[F0.ravel()].astype('f4').ravel())
    o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(F)); m.use_collapse_triangulate=True; e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n=len(e.loops); vi=np.empty(n,int); e.loops.foreach_get('vertex_index',vi); u=np.empty(n*2); e.uv_layers.active.data.foreach_get('uv',u); u=u.reshape(-1,2); co=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',co); co=co.reshape(-1,3); T=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('loops',T); k=np.round(np.c_[vi,u*8192]).astype(int); _,i,v=np.unique(k,axis=0,return_index=True,return_inverse=True); R=G.Mesh(co[vi[i]],v.ravel()[T].reshape(-1,3)); R.uv=u[i]; return R
