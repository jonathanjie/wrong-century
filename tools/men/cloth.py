# Clothes: cut wide over the standing body, moved into the pose with it, then let fall until the folds settle.
import numpy as np,ctypes as C,mh,forge as G,os,hashlib,pickle
bodyF=[mh.F[i] for i in mh.bodyF]; REST=mh.base; _b={}
def body(pose):
    if pose not in _b: V=mh.posed(pose) if pose!='rest' else REST; M=G.Mesh(V,bodyF); _b[pose]=(M,G.Bvh(M.V,M.F))
    return _b[pose]
def sdf(pose,h=.007,band=.035,extra=None):
    """distance from the body on a grid; extra: meshes worn under this cloth"""
    M,_=body(pose); M=M if extra is None else G.join(M,*extra); b=G.Bvh(M.V,M.F); u=np.unique(M.F); lo=M.V[u].min(0)-.08; n=np.ceil((M.V[u].max(0)+.08-lo)/h).astype(int)+1; g=np.full(n,.95,'f4'); mark=np.zeros(n,bool); c=M.V[M.F].mean(1); e=np.linalg.norm(M.V[M.F[:,1]]-M.V[M.F[:,0]],axis=1)
    pts=np.concatenate([M.V[u],c]); q=np.round((pts-lo)/h).astype(int); mark[tuple(np.clip(q,0,n-1).T)]=True; r=int(np.ceil(band/h))
    from scipy.ndimage import binary_dilation,distance_transform_edt
    d=distance_transform_edt(~mark); I=np.argwhere(d<=r+1); P=lo+I*h; k,t,w=b.near(P,.2); ok=k>=0; N=G.nrm(G.at(M.N,M.F,k,w)); Q=G.at(M.V,M.F,k,w); s=np.where(((P-Q)*N).sum(1)<0,-1,1); g[tuple(I.T)]=t*s
    # deep inside: keep pushing out
    from scipy.ndimage import label
    far=~(d<=r+1); L_,k=label(far); out=L_[0,0,0]; g[far&(L_!=out)]=-band; return g,np.array([*lo,h],'f4'),np.array(n,'i4')
def ring_profile(V,sel,ys,na=48,cz=.0,dy=.02,conv=True):
    """outline of chosen body points at each height: centre z and distance by angle"""
    R=np.zeros((len(ys),na)); P=V[sel]
    for j,y in enumerate(ys):
        q=P[np.abs(P[:,1]-y)<dy]; 
        if len(q)<6: R[j]=R[j-1] if j else .1; continue
        d=np.linspace(0,2*np.pi,na,endpoint=False); D=np.stack([np.sin(d),np.cos(d)],1); R[j]=((q[:,[0,2]]-[0,cz])@D.T).max(0) # support: a round hull, as cloth bridges hollows
    return R
def tube_grid(rows,na):
    """closed tube from rows of points, capped"""
    n=len(rows); V=np.concatenate(rows+[rows[0].mean(0)[None],rows[-1].mean(0)[None]]); F=[]
    for j in range(n-1):
        for i in range(na): a=j*na+i; b=j*na+(i+1)%na; F.append((a,b,b+na,a+na))
    for i in range(na): F.append((n*na,(i+1)%na,i)); F.append((n*na+1,(n-1)*na+i,(n-1)*na+(i+1)%na))
    return V,F
def remesh(parts,vox):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); V=[];F=[];o=0
    for v,f in parts: V.append(v); F+= [tuple(i+o for i in q) for q in f]; o+=len(v)
    me=bpy.data.meshes.new('g'); me.from_pydata([tuple(map(float,v)) for v in np.concatenate(V)],[],F); ob=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(ob); m=ob.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; m.adaptivity=0; e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); return v.reshape(-1,3),np.array([tuple(p.vertices) for p in e.polygons if len(p.vertices)==4])
def smooth(V,F4,it=3,k=.5):
    e=np.concatenate([F4[:,[0,1]],F4[:,[1,2]],F4[:,[2,3]],F4[:,[3,0]]]); e=np.unique(np.sort(e,1),axis=0); n=len(V); d=np.bincount(e.ravel(),minlength=n).clip(1)[:,None]
    for _ in range(it): s=np.stack([np.bincount(e[:,0],V[e[:,1],j],n)+np.bincount(e[:,1],V[e[:,0],j],n) for j in range(3)],1); V=V+k*(s/d-V)
    return V,e
def rim_edges(F):
    e=np.concatenate([F[:,[i,(i+1)%F.shape[1]]] for i in range(F.shape[1])]); k=np.sort(e,1); _,i,c=np.unique(k,axis=0,return_index=True,return_counts=True); return e[i[c==1]]
def rims(V,F,it=10):
    """even out the cut edges"""
    e=rim_edges(F); n=len(V); d=np.bincount(e.ravel(),minlength=n); q=d>1; V=V.copy()
    for _ in range(it): s=np.stack([np.bincount(e[:,0],V[e[:,1],j],n)+np.bincount(e[:,1],V[e[:,0],j],n) for j in range(3)],1); V[q]+=.5*(s[q]/d[q][:,None]-V[q])
    return V
S=lambda b:mh.H[b]
def axis(s): return np.array([S('upperarm01.'+s),S('lowerarm01.'+s),S('wrist.'+s)])
def cut(hem=.6,sleeve=.45,ease=.05,flare=.10,sease=.045,top=1.50,neck=.075,legs=None,vox=.0105,sflare=0.,pinch=1.,front=0,rise=.9):
    """a tunic (legs None) or trousers (legs: height of the lower end) over the standing body, as quads, with what each point belongs to"""
    trunk=(mh.armW<.45)&np.isin(mh.reg,[2,9,6]+([7] if hem<.5 else [])); trunk[13380:]=False; na=56; T=[]
    if legs is None:
        ys=np.linspace(hem-.02,top,40); R=ring_profile(REST,trunk,ys); R=np.maximum.accumulate(R[::-1]*1,0)[::-1]*0+R
        for j in range(len(ys)-2,-1,-1):
            if ys[j]<.95: R[j]=np.maximum(R[j],R[j+1]*.998)
        k=(ease+flare*np.clip((1.-ys)/.4,0,1.5))*G.st(top+.03,top-.14,ys)+.006; a=np.linspace(0,2*np.pi,R.shape[1],endpoint=False); rows=[]
        for j,y in enumerate(ys):
            s=R[j]; # from a support outline to points
            ds=(np.roll(s,-1)-np.roll(s,1))/(a[1]*2); x=s*np.sin(a)+ds*np.cos(a); z=s*np.cos(a)-ds*np.sin(a); r=np.stack([x,np.full_like(x,y),z],1); r[:,[0,2]]+=np.stack([np.sin(a),np.cos(a)],1)*k[j]; rows.append(r)
        T.append(tube_grid(rows,len(a)))
    else:
        for s in(1,-1):
            sel=np.isin(mh.reg,[2,6,7,8,9])&(mh.armW<.45)&(REST[:,0]*s>-.02)&((mh.reg!=8)|(REST[:,2]<.06)); sel[13380:]=False; ys=np.linspace(legs-.02,top,44); rows=[]; c0=None
            for y in ys:
                h_=.012
                while (sel&(np.abs(REST[:,1]-y)<h_)&((REST[:,0]*s>-.004)|(y>=rise))).sum()<14: h_*=1.3
                q=REST[sel&(np.abs(REST[:,1]-y)<h_)]; q=q[q[:,0]*s>-.004] if y<rise else q; c=(q.max(0)+q.min(0))/2; r=(q.max(0)-q.min(0))/2; 
                if y>rise: c[0]=max(0,1-(y-rise)/.06)*c[0]; 
                e=ease*(1.0+flare*np.clip((rise-y)/.4,0,1))*G.st(top+.03,top-.1,y)+.005; a=np.linspace(0,2*np.pi,40,endpoint=False); rx=min(r[0]+e,9); rows.append(np.stack([c[0]+np.sin(a)*rx,np.full(40,y),c[2]+np.cos(a)*(r[2]+e)],1))
            T.append(tube_grid(rows,40))
    if sleeve:
        for s in'LR':
            A=axis(s); P,Ln=G.line(np.array([A[0]+(A[0]-A[1])*.28*np.array([1,.2,1]),A[0],A[1],A[2]])); g=1 if s=='L' else -1; t=np.linspace(0,1,40); rows=[]; L0=np.linalg.norm(A[0]-(A[0]+(A[0]-A[1])*.28))/Ln; lim=L0+sleeve*(1-L0)+.03; t=np.linspace(0,min(lim,1.06),34); p,Tn,X,Y=G.frames(P(t),up=[0,0,1]); a=np.linspace(0,2*np.pi,28,endpoint=False)
            for j in range(len(t)):
                u=max(0,(t[j]-L0)/(1-L0)); r=G.mix(.058,.033,u**.8)+sease*(1+sflare*u)*(1 if u<.9 else 1); rows.append(p[j]+X[j]*(np.cos(a)*r)[:,None]+Y[j]*(np.sin(a)*r)[:,None])
            T.append(tube_grid(rows,28))
    V,F=remesh(T,vox); V,_=smooth(V,F,3)
    # open the ends
    kill=np.zeros(len(V),bool); arm_=np.zeros(len(V)); 
    if sleeve:
        for s in'LR':
            A=axis(s); g=1 if s=='L' else -1; d=A[2]-A[0]; q=((V-A[0])@d)/(d@d); near=np.linalg.norm(np.cross(V-A[0],d),axis=1)/np.linalg.norm(d)<.075+sease; out=near&(V[:,0]*g>.13); arm_=np.maximum(arm_,np.where(out,np.clip(q,0,2),0)); kill|=out&(q>sleeve)
    kill|=(V[:,1]<(hem if legs is None else legs)+.002)&(arm_<.3); c=S('neck01'); r=np.hypot(V[:,0]/neck,(V[:,2]-c[2]-.005)/(neck*1.05)); 
    if legs is None: kill|=(V[:,1]>top-.2)&(r<1)&(V[:,1]>1.38-front*.1)|(V[:,1]>top-.012)&(np.abs(V[:,0])<neck)
    else: kill|=V[:,1]>top-.006
    F=F[~kill[F].any(1)]; u,i=np.unique(F,return_inverse=True); F=i.reshape(-1,4); V=V[u]; arm_=arm_[u]
    # biggest piece only
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc
    n=len(V); g=sp.coo_matrix((np.ones(len(F)*4),(F.ravel(),np.roll(F,1,1).ravel())),(n,n)); k,l=cc(g,False); l0=np.bincount(l).argmax(); F=F[l[F[:,0]]==l0]; u,i=np.unique(F,return_inverse=True); V=V[u]; F=i.reshape(-1,4); V=rims(V,F,14); return V,F,arm_[u]
def drape(pose,V,F,arm_=None,lims=(),steps=420,it=9,stretch=1.,bend=.12,fric=1.2,off=.004,grav=9.8,damp=1.2,self_=.0,raw=False,pins=None,extra=None,wind=(0,0,0),follow=.0,tag=''):
    """lims: functions of the standing positions giving the furthest distance from the body (belts, cuffs, straps)"""
    M0,b=body('rest'); k,_,w=b.near(V,.6)
    if arm_ is not None: # the hanging hands are close to the hem: cloth of the trunk must not take their weights
        lb=M0.F[(mh.armW[M0.F]<.5).all(1)]; b2=G.Bvh(M0.V,lb); q=arm_<.02; inv=np.where((mh.armW[M0.F]<.5).all(1))[0]; k2,_,w2=b2.near(V[q],.6); k[q]=inv[k2]; w[q]=w2
    idx=np.where(k>=0,np.array([mh.F[0][0]])[0],0); T=body('rest')[0].F[np.maximum(k,0)]; ww=np.stack([1-w.sum(1),w[:,0],w[:,1]],1); idx=T[np.arange(len(V)),ww.argmax(1)]
    e0=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1),axis=0); n=len(V); d=np.bincount(e0.ravel(),minlength=n).clip(1)
    def sm(x,it=14):
        for _ in range(it): x=.4*x+.6*(np.bincount(e0[:,0],x[e0[:,1]],n)+np.bincount(e0[:,1],x[e0[:,0]],n))/d
        return x
    wt={b_:sm(mh.wt[b_][idx]) if mh.wt[b_][idx].max()>1e-4 else np.zeros(n) for b_ in mh.B}; tot=sum(wt.values()); wt={b_:v/np.maximum(tot,1e-6) for b_,v in wt.items()}
    X=V.copy() if pose=='rest' or raw else mh.posed(pose,V,1.,w=(wt,sm(mh.hipW[idx]),sm(mh.kneeW[idx]),np.where(V[:,0]>0,1,-1)))
    dg=np.concatenate([F[:,[0,2]],F[:,[1,3]]]); nb=[[] for _ in range(n)]
    # bending: points two steps apart along the grid
    import scipy.sparse as sp; A=sp.coo_matrix((np.ones(len(e0)*2),(np.r_[e0[:,0],e0[:,1]],np.r_[e0[:,1],e0[:,0]])),(n,n)).tocsr(); A2=(A@A).tocoo(); q=A2.row<A2.col; bd=np.stack([A2.row[q],A2.col[q]],1); un=A2.data[q]==1; bd=bd[un]
    Cn=np.concatenate([e0,dg,bd]); Ln=np.linalg.norm(V[Cn[:,0]]-V[Cn[:,1]],axis=1)*stretch; K=np.r_[np.full(len(e0),.95),np.full(len(dg),.35),np.full(len(bd),bend)]; rs=np.random.default_rng(1); o=rs.permutation(len(Cn)); Cn,Ln,K=Cn[o],Ln[o],K[o]
    g,go,gn=sdf(pose,extra=extra); lim=np.full(n,9.); 
    for f in lims: lim=np.minimum(lim,f(V))
    wgt=np.ones(n) if pins is None else pins(V); x=G.f4(X+np.random.default_rng(2).normal(size=X.shape)*.0006); G.L.cloth(n,G.P_(x),G.P_(G.f4(wgt)),G.P_(G.f4(lim)),len(Cn),G.P_(G.i4(Cn)),G.P_(G.f4(Ln)),G.P_(G.f4(K)),G.P_(np.ascontiguousarray(g)),G.P_(go),G.P_(gn),steps,C.c_float(1/240),it,C.c_float(fric),C.c_float(off),C.c_float(damp),C.c_float(grav),C.c_float(self_),0,G.P_(G.f4(wind)))
    return x.astype(float),idx
def sub2(V,F,X=()):
    """twice as fine, smoothed"""
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1); u,i=np.unique(e,axis=0,return_inverse=True); i=i.ravel(); n,m=len(V),len(F); mids=lambda A:np.concatenate([A,(A[u[:,0]]+A[u[:,1]])/2,A[F].mean(1)]); E=[n+i[k*m:(k+1)*m] for k in range(4)]; c=n+len(u)+np.arange(m); F2=np.concatenate([np.stack([F[:,0],E[0],c,E[3]],1),np.stack([E[0],F[:,1],E[1],c],1),np.stack([c,E[1],F[:,2],E[2]],1),np.stack([E[3],c,E[2],F[:,3]],1)]); V2=mids(V); V2,_=smooth(V2,F2,2,.35); return V2,F2,[mids(a) for a in X]
band=lambda y,h,l:(lambda V:np.where(np.abs(V[:,1]-y)<h,l,9.))
