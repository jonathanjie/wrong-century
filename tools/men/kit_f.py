# Feet and legs: sandals, turn-shoes, boots, gaiters, leg-bindings; and the lower half of most clothes.
from kit_c import *
def last(infl=.005,top=.16,sole=.012,vox=.0065,heel=0.,sm_=5,g=1,toe=.012,half=False):
    """a shoe over the left foot: the foot blown up a little, toes bridged, on a flat sole"""
    B=K.body('shield')[0]; V=B.V[np.unique(B.F)]; f=V[(V[:,0]>0)&(V[:,1]<.06)]; c=mh.H['foot.L']; t=mh.H['toe1-1.L'] if 'toe1-1.L' in mh.H else c; d=f[f[:,2].argmax()]-c; d[1]=0; d=nrm(d); s=np.array([d[2],0,-d[0]]); parts=[]
    # slices across the foot, each a hull
    from scipy.spatial import ConvexHull
    L=(f-c)@d; z=np.linspace(L.min()+.002,L.max()-.003,30); P0=V[(V[:,0]>0)&(V[:,1]<top)]; l=(P0-c)@d; rows=[]
    for zz in z:
        k=P0[np.abs(l-zz)<.009]; a=(k-c)@s; y=k[:,1]; m=np.linspace(0,2*pi,41)[:-1]; C_=np.array([(a.max()+a.min())/2,(y.max()+y.min())/2]); S_=np.stack([a,y],1)-C_; D=np.stack([cos(m),sin(m)],1); sp=(S_@D.T).max(0)+infl; ds=(np.roll(sp,-1)-np.roll(sp,1))/(m[1]*2); X=sp*cos(m)-ds*sin(m); Y=sp*sin(m)+ds*cos(m); rows.append(c*[1,0,1]+d*zz+np.outer(X+C_[0],s)+np.outer(np.maximum(Y+C_[1],.004),[0,1,0]))
    e0=rows[0].mean(0)-d*infl; e1=rows[-1].mean(0)+d*toe*.6; sh=lambda r,e,k:e+(r-rows[0 if e is e0 else -1].mean(0))*k; rows=[sh(rows[0],e0,.75)]+rows+[sh(rows[-1],e1,.7)]; parts.append(K.tube_grid(rows,40))
    if top>.13: # the shaft
        ys=np.linspace(.06,top,16 if top<.3 else 40); rw=[]
        for y in ys:
            h=.012; Vs=np.concatenate([V,(B.V[B.F]).mean(1)]); q_=(Vs[:,0]>0)&((Vs-c)@d<.075+max(0,y-.1)*.6)&(Vs[:,1]<.6)
            while (q_&(np.abs(Vs[:,1]-y)<h)).sum()<14: h*=1.3
            k=Vs[q_&(np.abs(Vs[:,1]-y)<h)]; m=np.linspace(0,2*pi,41)[:-1]; C_=k.mean(0); D=np.stack([cos(m),sin(m)],1); sp=((k-C_)[:,[0,2]]@D.T).max(0)+infl*1.3; ds=(np.roll(sp,-1)-np.roll(sp,1))/(m[1]*2); rw.append(np.stack([C_[0]+sp*cos(m)-ds*sin(m),0*m+y,C_[2]+sp*sin(m)+ds*cos(m)],1))
        parts.append(K.tube_grid(rw,40))
    X,F=K.remesh(parts,vox); X,_=K.smooth(X,F,sm_,.5); return X,F,c,d,s,z
def shoe(name,top=.13,infl=.005,m='leather',sole='sole',solet=.010,heel=0.,tris=520,cuff=None,seam=True,**k):
    X,F,c,d,s,z=last(infl,top,**k); p=part(name,bone='foot',cage=.012); k_=(X[:,1]>top-.012); F=F[~k_[F].all(1)]; H=G.Mesh(X,F,np.stack([np.arctan2((X-c)@s,X[:,1]-.05)*.06,(X-c)@d],1),I[m]); H.V[:,1]=np.maximum(H.V[:,1],.004); H.X={}; lo=lowpoly(H,tris,iso=70); p.add(H,lo)
    # sole from the outline of the shoe
    low=X[(X[:,1]<.030)]; a=(low-c)@s; l=(low-c)@d; zz=np.linspace(l.min()+.001,l.max()-.001,40); L_=[];R_=[]
    for q in zz: w=a[np.abs(l-q)<.008]; L_.append(w.min()-.0035); R_.append(w.max()+.0035)
    L_,R_=np.array(L_),np.array(R_); mid=(L_+R_)/2; rn=np.sqrt(np.clip((zz-zz[0]+.001)/.022,0,1))*np.sqrt(np.clip((zz[-1]+.001-zz)/.028,0,1)); L_=mid+(L_-mid)*rn; R_=mid+(R_-mid)*rn
    def so(u,v): zq=mix(zz[0]-.004,zz[-1]+.004,v); z2=mix(zz[0],zz[-1],v); return c*[1,0,1]+np.outer(zq,d)+np.outer(mix(np.interp(z2,zz,L_),np.interp(z2,zz,R_),u),s)
    o=np.linspace(0,1,50); E=np.concatenate([so(0*o,o),so(0*o+1,o[::-1])]); sweep(p,E+[0,solet/2+.0005,0],[(-.001,-solet/2),(.0025,-solet/2),(.0025,solet/2),(-.001,solet/2)],I[sole],loop=True,nv=200,mv=18,mu=4,up=[0,1,0]); p.both(lambda u,v:so(u,v)+[0,.001,0],12,40,2,8,(.1,.28),I[sole],out=c+[0,.2,0],dens=.4)
    if heel: hz=lambda v:so(v*0+.5,.02+.24*v); [sweep(p,np.array([c*[1,0,1]+d*(zz[0]+.038)+s*mid[4]+[0,y,0] for y in(-.0,heel)]),[(cos(t)*.030,sin(t)*.036) for t in np.linspace(0,2*pi,17)[:-1]],I[sole],mu=8,mv=1,nv=8,up=[*s,0])]
    p.c,p.d,p.s=c,d,s; p.shoe=H; return p
def sandal():
    """soldier's sandal: nailed sole, straps over the foot and round the ankle"""
    p=shoe('_s',top=.12,infl=.0012,sm_=1,vox=.005); c,d,s=p.c,p.d,p.s; B=K.body('shield')[0]; M=B.keep(((B.V[:,0]>0)&(B.V[:,1]<.25))[B.F].all(1)); b=G.Bvh(M.V,M.F); q=part('sandal',bone='foot',cage=.008); q.hi=p.hi[1:]; q.lo=p.lo[1:]; del P['_s']
    def wrap_(z0,z1,a0,a1,w=.011,n=26,off=.002,y=None,**k): # a strap across the foot from side to side
        t=np.linspace(0,1,n); ang=mix(a0,a1,t); l=mix(z0,z1,t)+(.014*sin(t*pi) if y is None else 0); o=c*[1,0,1]+np.outer(l,d)+[0,.022,0]; D=np.outer(cos(ang),s)+np.outer(sin(ang),[0,1.,0]); kk,r,_=b.ray(o+D*.14,-D,.14); R=np.where(kk>=0,.14-r,np.nan); R=np.interp(t,t[~np.isnan(R)],R[~np.isnan(R)]); R=np.convolve(np.r_[R[0],R,R[-1]],[.25,.5,.25],'valid'); return o+D*(R+off)[:,None]
    for z0,z1,w in((.118,.108,.012),(.088,.075,.010),(.060,.045,.010),(.032,.018,.010),(.004,-.008,.010)): strap(q,wrap_(z0,z1,-.2,pi+.2),w,.0025,I['leather'],mv=7); strap(q,wrap_(z1+.006,z0-.012,-.2,pi+.2,off=.0035),w*.8,.002,I['leather'],lo=False)
    t=np.linspace(0,1,24); o=c*[1,0,1]+np.outer(mix(.125,.01,t),d)+[0,.02,0]; kk,r,_=b.ray(o+[0,.2,0],[0,-1.,0],.2); strap(q,o+np.outer(np.where(kk>=0,.2-r,.03)+.004,[0,1,0]),.010,.0025,I['leather'],mv=6)
    A=mh.H['foot.L']
    for y,tl in((.098,.012),(.125,-.006),(.150,.004)): R=Around(M,[A*[1,0,1]+[0,y-.02,0],A*[1,0,1]+[0,y+.02,0]],[.12,0,1],far=.09,nt=8,smooth=3); a=np.linspace(-pi,pi,50); pts=R.on(a,.5+.5*tl/.02*cos(a),.002); strap(q,pts,.009,.0025,I['leather'],mv=14,up=[0,1,0,0])
    for g in(1,-1): R=Around(M,[A*[1,0,1]+[0,.03,0],A*[1,0,1]+[0,.16,0]],[.12,0,1],far=.09,nt=20,smooth=3); strap(q,R.on(np.full(16,pi+g*.5),np.linspace(.0,1,16),.0022),.011,.0025,I['leather'],mv=4,up=[1,0,0,0])
    return mirror(q)
def boots():
    mirror(shoe('turnshoe',top=.125,infl=.0045,m='leather')); mirror(shoe('softboot',top=.20,infl=.005,m='leather')); mirror(shoe('ammo',top=.13,infl=.006,m='black',heel=.012,sm_=4)); sandal()
    # plate shoes: overlapping lames on a pointed shoe
    p=shoe('sabaton',top=.15,infl=.007,m='steel',sm_=5,toe=.03); H=p.shoe; b=G.Bvh(H.V,H.F); c,d,s=p.c,p.d,p.s
    for z in np.linspace(-.02,.15,9):
        a=np.linspace(-.1,pi+.1,30); o=c*[1,0,1]+d*z+[0,.03,0]; D=np.outer(cos(a),s)+np.outer(sin(a),[0,1.,0]); k,r,_=b.ray(o+D*.15,-D,.15); R=np.where(k>=0,.15-r,np.nan)
        if np.isnan(R).all(): continue
        R=np.interp(a,a[~np.isnan(R)],R[~np.isnan(R)]); sweep(p,o+D*(R+.0006)[:,None],[(-.007,-.001),(.007,-.001),(.005,.0022),(-.007,.0008)],I['steel'],lo=False,nv=70,up=[*d,0])
    mirror(p)
    # tall boots, black, with a stiff top over the knee
    p=shoe('jackboot',top=.17,infl=.007,m='black',heel=.016,sm_=6); B=K.body('shield')[0]; M=B.keep(((B.V[:,0]>0)&(B.V[:,1]<.75))[B.F].all(1)); H_=mh.H; kn,an=H_['lowerleg01.L'],H_['foot.L']; R=Around(M,[an+[0,.01,-.004],mix(an,kn,.5)+[0,0,-.006],mix(an,kn,.98),kn+(kn-an)*.16],[.12,0,1],far=.16,smooth=10)
    for n_,o_ in(('jackshaft',.012),('ridingshaft',.011)):
        q=part(n_,cage=.012); tp=1. if n_=='jackshaft' else .80; thick(q,lambda u,v:(lambda th,z:R.on(th,z*tp+(.03*cos(th)*sm(.7,1,z) if tp==1 else .03*cos(th)*sm(.8,1,z)),o_+.004*sm(.75,1,z)*(tp==1)+.0035*(G.noise(V3(sin(th)*3,z*16,cos(th)*3),1.,2)-.5)*sm(.35,.05,z)*2+.002*(G.noise(V3(sin(th)*4,z*9,cos(th)*4),1.,2)-.5)*2))(wr(u),v),.003,110,140,14,10,(.42,.52),I['black'],I['hide'],out=mix(kn,an,.5),edge=(0,0,0,1)); mirror(q)
    mirror(p)
    # gaiters with buttons down the outside; short (below the knee) and long (above it)
    for n_,top_ in(('gaiter',.865),('gaiter_long',1.)):
        q=part(n_,cage=.012,tint=1); z=lambda v:v*top_; f=lambda u,v:R.on(wr(u),z(v),.0075+.0022*(G.noise(V3(sin(wr(u))*3,v*20,cos(wr(u))*3),1.,3)-.5)*2+.0015*sin(v*60+sin(wr(u)*2)*2)*sm(.5,.0,v)+.0025*sm(.97,1,v)); thick(q,f,.002,100,140,14,9,(.4,.45),I['broad'],out=mix(kn,an,.5),edge=(0,0,0,1)); [dome(q,f(np.array([.5+1.62/2/pi]),np.array([y]))[0],[1,0,0],.0055,I['brass'],lo=False) for y in np.linspace(.04,.95,11 if top_<1 else 14)]; sweep(q,f(np.full(40,.5+1.50/2/pi),np.linspace(0,1,40)),.0011,I['cord'],lo=False,nv=90,nu=6,tint=1)
        X=(lambda a:a) ; fl=lambda u,v:(lambda th:R.on(th,0*th,.0085)*(1-v)[:,None]+(R.on(th,0*th,.0095+.0)+np.outer(np.maximum(0,cos(th-.1)),p.d)*.06+np.outer(np.ones(len(th)),[0,-.045,0]))*v[:,None])(wr(u)); q.both(fl,90,20,14,2,(.4,.06),I['broad'],out=an+[0,-.03,-.0]); mirror(q)
    # strips of cloth wound round the shins, 1066
    q=part('bindings',cage=.012,tint=1); k_=.865
    def bd(u,v): th=wr(u); t=v*11+u; f=t-np.floor(t); return R.on(th,v*k_,.006+.004*f**.7+.0012*sin(th*3+np.floor(t)*2))
    q.both(bd,110,330,14,10,(.4,.42),I['wool'],out=mix(kn,an,.5)); mirror(q); P['_leg']=R
