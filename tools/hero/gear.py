# Helmet, headset, plate carrier, pouches, belt, pads and boots, built round the man in his rest pose (gear follows the joints afterwards).
from pose import *; from solid import *; from view import *
HB=bvh(B0,tris([f for f in F['body'] if B0[f[0][0],1]>1.45]));
Tw=[f for f in F['body'] if max(abs(W0[x[0]][[BI[b] for S in'LR' for b in sub('upperarm01.'+S)]].sum()) for x in f)<.5]; TB=bvh(B0,tris(Tw))
def near(h,p,o=0): q,n,_,_=h.find_nearest(Vector(p)); n=np.array(n); n=n if n@(np.array(p)-np.array(q))>-1e-9 else n; return np.array(q)+n*o,n
def drape(h,P,o,n=40,smooth=2): # lay a strap along points on a surface
    C=spline(P,n); Q=[near(h,c,o) for c in C]; A=np.array([q[0] for q in Q]); N=np.array([q[1] for q in Q])
    for _ in range(smooth): A[1:-1]=(A[:-2]+2*A[1:-1]+A[2:])/4; N[1:-1]=(N[:-2]+2*N[1:-1]+N[2:])/4
    return A,nrm(N)
# ---------- helmet ----------
HC=np.array([0,1.722,.058]); RX,RY,RZ=.113,.142,.138
def rimy(a): # a: 0 front, pi back. Height of the edge.
    a=np.abs((a+np.pi)%(2*np.pi)-np.pi); s=lambda x,l,h:np.clip((x-l)/(h-l),0,1)**2*(3-2*np.clip((x-l)/(h-l),0,1)); return 1.757+.012*s(a,.7,1.15)-.082*s(a,1.85,2.45)-.004*s(a,2.5,3.1)
def shell(a,t,o=0):
    "a: azimuth, t: 0 edge to 1 crown, o: distance outside the shell"
    a=np.asarray(a,float);t=np.asarray(t,float); y0=(rimy(a)-HC[1])/RY; e0=np.arcsin(np.clip(y0,-.9,.9)); e=e0+(np.pi/2-e0)*t; p=2.35; ce,se=np.cos(e),np.sin(e); k=(np.abs(ce)**p+np.abs(se)**p)**(-1/p); q=2.25; sa,ca=np.sin(a),np.cos(a); m=(np.abs(sa)**q+np.abs(ca)**q)**(-1/q)
    x=RX*sa*m*ce*k; z=RZ*ca*m*ce*k; y=RY*se*k; z=z*np.where(z>0,.98,1.0); d=nrm(np.stack([x/RX**2,y/RY**2,z/RZ**2],-1)); return np.stack([x,y,z],-1)+HC+d*np.asarray(o)[...,None],d
def helmet(k):
    na,nt=72,22; A,Tt=np.meshgrid(np.arange(na)/na*2*np.pi,np.linspace(0,1,nt)**.9,indexing='ij'); rng=np.random.default_rng(3)
    wr=.0009*np.sin(A*9+3*np.sin(Tt*7))*np.sin(Tt*13+A*2)+.0007*np.sin(A*17+Tt*21); wr=wr*np.sin(np.pi*np.clip(Tt,0,1))**.5
    out=shell(A,Tt,.0045+wr)[0]; lip=[shell(A[:,0],0*A[:,0],o)[0]+[0,dy,0] for o,dy in((-.010,.012),(-.0085,-.001),(-.003,-.0035),(.003,-.002))]; g=np.concatenate([np.stack(lip,1),out],1); k.add('helmet',grid(g,cu=True),'cover','head',hi=2)
    inn=shell(A[::2,:12],Tt[::2,:12]*.9+.0,-.0095)[0]; k.add('liner',(lambda q:(q[0],q[1][:,::-1]))(grid(inn,cu=True)),'black','head')
    for s in(1,-1): # rails
        a=np.linspace(.62,2.02,40)*s; top=.335-.05*np.linspace(0,1,40)**2; bot=np.full(40,.085); rows=[]
        for f,o in((0,.004),(.0,.012),(.12,.0135),(.3,.0135),(.36,.0105),(.64,.0105),(.7,.0135),(.88,.0135),(1,.012),(1,.004)): rows.append(shell(a,bot+(top-bot)*f*np.sin(np.linspace(.25,np.pi-.25,40))**.35,o)[0])
        P=np.stack(rows,1); m=grid(P); nn=len(rows); cap=[[0,i,i+1] for i in range(1,nn-1)]+[[39*nn,39*nn+i+1,39*nn+i] for i in range(1,nn-1)]; m=(m[0],np.concatenate([m[1],cap])); m=m if s<0 else (m[0],m[1][:,::-1]); k.add('rail',m,'polymer','head')
        for u in(.18,.42,.66,.86): q,n=shell(s*(.62+1.4*u),.2,.0135); k.add('screw',turnto(cyl(.0042,-.002,.0016,10),q,n),'steel','head')
    # front plate for night vision, with the folded mount
    def plate(w,h,a0,t0,o,th): U,Vv=np.meshgrid(np.linspace(-1,1,9),np.linspace(-1,1,9),indexing='ij'); P=[shell(U*w/2/RZ*.9,t0+Vv*h/2/.2,o+x)[0] for x in(0,th)]; rr=rrect(1.96,1.96,.35,4); ring=[np.stack([shell(rr[:,0]*w/2/RZ*.95,t0+rr[:,1]*h/2/.2,o+x)[0] for x in(0,th*.8,th)],0)]; c=shell(0,t0,o+th)[0]; G=grid(ring[0],cv=True); n=len(rr); v=np.concatenate([G[0],c[None]]); return v,np.concatenate([G[1],[[2*n+i,2*n+(i+1)%n,3*n] for i in range(n)]])
    k.add('shroud',plate(.05,.05,0,.19,.004,.008),'polymer','head'); q,n=shell(0,.19,.012); f=np.stack([np.cross([0,1,0],n)/np.linalg.norm(np.cross([0,1,0],n)),np.cross(n,nrm(np.cross([0,1,0],n))),n],1)
    k.add('mount',xf(merge(box(.030,.040,.007,(0,0,.003)),box(.022,.014,.018,(0,.012,.010),.003),box(.026,.010,.012,(0,-.012,.008),.003),xf(cyl(.0045,-.017,.017,12,axis='x'),t=(0,.012,.016))),f,q),'metal','head')
    # cover: hook-and-loop fields, and a counterweight pouch behind
    for a0,t0,w,h in((1.0,.60,.085,.062),(-1.0,.60,.085,.062),(0,.66,.06,.05)):
        U,Vv=np.meshgrid(np.linspace(-1,1,8),np.linspace(-1,1,8),indexing='ij'); rr=np.maximum(np.abs(U),np.abs(Vv)); P=shell(a0+U*w/2/(.125*np.cos(.5+.7*(t0-.3))),t0+Vv*h/2/.2,.0055+.0014*(rr<.99))[0]; m=grid(P); k.add('loop',orient(m,HC),'velcro','head')
    a=np.pi; q,n=shell(a,.30,.004); f=basis(n); k.add('counterweight',xf(soft(.082,.062,.024,.012,.003,7,7),f,q),'coyote','head')
    k.add('cwstrap',xf(box(.018,.066,.002,(0,0,.0262),.0008,1),f,q),'web','head')
    # bungees from the rails to the front mount
    for s in(1,-1): C=np.array([shell(s*a_,t_,.0075)[0] for a_,t_ in((.70,.24),(.5,.28),(.3,.26),(.16,.24))]); k.add('bungee',tube(spline(C,12),.0019,6),'black','head')
def basis(n,up=(0,1,0)): n=nrm(np.array(n,float)); x=nrm(np.cross(up,n)); return np.stack([x,np.cross(n,x),n],1)
def turnto(m,p,n): return xf(m,basis(n) if abs(nrm(np.array(n,float))[1])<.95 else basis(n,(0,0,1)),p)
def orient(m,c): # make faces look away from c
    V,T=m; W=V[:,:3]; n=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]); return (V,T) if (n*(W[T].mean(1)-c)).sum()>0 else (V,T[:,::-1])
def headset(k):
    for s in(1,-1):
        R=basis((s,.0,.10)); c=np.array([s*.083,1.700,.045]); o=rrect(.060,.086,.027,6); prof=[(.92,0),(1,.004),(1.0,.014),(.97,.016),(.97,.019),(1.0,.021),(.97,.032),(.86,.0385),(.55,.041)]; P=np.stack([np.column_stack([o*a,np.full(len(o),b)]) for a,b in prof]); m=grid(P,cv=True); n=len(o); V=np.concatenate([m[0],[[0,0,.0415]]]); L=(len(prof)-1)*n; T=np.concatenate([m[1],[[L+i,L+(i+1)%n,L+n] for i in range(n)]]); k.add('earcup',xf((V,T),R,c),'cup','head')
        k.add('cupcap',xf(box(.030,.052,.004,(0,0,.0415),.0018),R,c),'rubber','head')
        k.add('cuparm',sweep(spline([c+R@np.array([0,.030,.040]),c+R@np.array([0,.052,.036]),shell(s*1.38,.10,.016)[0],shell(s*1.38,.24,.0145)[0]],9),np.tile([s,.2,0.],(9,1)),[(-.008,0),(-.008,.004),(.008,.004),(.008,0)]),'polymer','head')
    R=basis((1,0,.1)); c=np.array([.083,1.700,.045]); a=c+R@np.array([.0,-.030,.034]); bp=spline([a,a+[.006,-.022,.02],[.083,1.640,.115],[.058,1.627,.152],[.034,1.630,.172]],20); k.add('boom',tube(bp,.0021,7),'rubber','head'); k.add('mic',turnto(lathe([(1e-4,-.013),(.006,-.011),(.0078,-.004),(.0078,.005),(.005,.011),(1e-4,.0125)],12),bp[-1],bp[-1]-bp[-2]),'foam','head')
    k.add('cable',tube(spline([c+R@np.array([-.012,-.040,.024]),[.108,1.62,.03],[.112,1.56,.02],[.105,1.50,.045],[.10,1.455,.085]],22),.0023,7),'rubber','neck')
def chinstrap(k):
    for s in(1,-1):
        j=np.array([s*.078,1.652,.082]); cup=np.array([s*.026,1.602,.155])
        for nm,pts in(('csf',[shell(s*.98,.03,-.006)[0],[s*.088,1.72,.10],j]),('csb',[shell(s*2.25,.06,-.008)[0],[s*.082,1.675,.005],[s*.085,1.655,.045],j]),('csj',[j,[s*.066,1.625,.115],[s*.045,1.607,.142],cup])): A,N=drape(HB,pts,.0022,18); k.add(nm,strap(A,N,.017,.002),'web','head')
        k.add('csbuckle',turnto(box(.024,.018,.006,(0,0,.002),.002),*near(HB,j,.003)),'polymer','head')
    A,N=drape(HB,[[.034,1.606,.148],[.018,1.599,.166],[0,1.597,.172],[-.018,1.599,.166],[-.034,1.606,.148]],.003,17,4); w=.021; sec=np.array([[(-w*q,0),(-w*q,.004),(0,.0062),(w*q,.004),(w*q,0)] for q in .55+.45*np.sin(np.linspace(.15,np.pi-.15,17))]); k.add('chincup',sweep(A,N,sec),'rubber','head')
# ---------- torso ----------
SH=.014
def ring(y,o,n=72,h=TB,c=(0,.02),sm=5):
    a=np.arange(n)/n*2*np.pi; r=[]
    for t in a:
        d=Vector((np.sin(t),0,np.cos(t))); q=h.ray_cast(Vector((c[0],y,c[1]))+d*.5,-d,.6); r.append(.5-q[3] if q[0] is not None else .12)
    r=np.array(r); P=np.stack([np.sin(a)*r,np.cos(a)*r],1); th=np.linspace(0,2*np.pi,360,endpoint=False); Dd=np.stack([np.sin(th),np.cos(th)],1); sup=(P@Dd.T).max(0); ca=np.sin(a)[:,None]*Dd[:,0]+np.cos(a)[:,None]*Dd[:,1]; r=np.where(ca>.05,sup/np.maximum(ca,.05),9).min(1) # convex outline, as a strap would lie
    for _ in range(2): r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
    r=r+o; return np.stack([c[0]+np.sin(a)*r,np.full(n,y),c[1]+np.cos(a)*r],1),a
def front(x,y,s=1):
    "surface the plate lies on, chest (s=1) or back (s=-1)"
    x=np.asarray(x,float);y=np.asarray(y,float); return np.stack([x,y,s*(FZ[s][0]+FZ[s][1]*(y-1.25)+FZ[s][2]*(y-1.25)**2-1.15*x**2)],-1)
FZ={}
for s in(1,-1):
    pts=[]
    for x in np.linspace(-.13,.13,9):
        for y in np.linspace(1.09,1.42,12):
            q=TB.ray_cast(Vector((x,y,s*.6)),Vector((0,0,-s)),1.)
            if q[0] is not None: pts.append((x,y,s*q[0].z+1.15*x*x))
    P=np.array(pts); A=np.stack([0*P[:,0]+1,P[:,1]-1.25,(P[:,1]-1.25)**2],1); w=np.ones(len(P))
    for _ in range(30): c=np.linalg.lstsq(A*w[:,None],P[:,2]*w,rcond=None)[0]; e=P[:,2]-A@c; w=np.where(e>0,4,1)
    c[0]+=max(0,(P[:,2]-A@c).max()-.006)+SH; FZ[s]=c; print('plate',s,c.round(3))
def onfront(x,y,d,s=1):
    p=front(x,y,s); e=1e-3; n=nrm(np.cross(front(x+e,y,s)-p,front(x,y+e,s)-p))*s; return p+n*d,n
def panel(k,s,y0,y1,w,wt,cutx,cuty,th,name):
    o=[(-w/2,y0),(w/2,y0),(w/2,y1-cuty),(wt/2,y1),(-wt/2,y1),(-w/2,y1-cuty)]; # outline, resampled and rounded
    O=[]; m=6
    for i in range(6): a,b=np.array(o[i]),np.array(o[(i+1)%6]); L=np.linalg.norm(b-a); [O.append(a+(b-a)*t) for t in np.linspace(0,1,max(3,int(L/.018)),endpoint=False)]
    O=np.array(O)
    for _ in range(5): O=(np.roll(O,1,0)+2*O+np.roll(O,-1,0))/4
    c=O.mean(0); rings=[(1,.0),(1.012,.004),(1.014,th*.5),(1.006,th-.006),(.985,th-.0015),(.95,th)]; G=[]
    for q,d in rings: e=c+(O-c)*1.0+nrm(O-c)*(q-1)*.25; G.append(onfront(e[:,0],e[:,1],d,s)[0])
    inner=[.8,.6,.4,.2];
    for q in inner: e=c+(O-c)*q; G.append(onfront(e[:,0],e[:,1],th+.0012,s)[0])
    M=grid(np.stack(G),cv=True); n=len(O); V=np.concatenate([M[0],onfront(c[0],c[1],th+.001,s)[0][None]]); L=(len(G)-1)*n; T=np.concatenate([M[1],[[L+i,L+(i+1)%n,L+n] for i in range(n)]]); per=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(O,axis=0),axis=1))]); rr=np.linalg.norm(O-c,axis=1).mean(); ee=[.03,.03,.03,0.,.004,.012]+[rr*(1-q) for q in inner]; E=np.concatenate([np.stack([np.full(n,e),per*(1 if i<6 else inner[i-6]),np.full(n,2.)],1) for i,e in enumerate(ee)]+[[[rr,0,2]]]); V=np.concatenate([V,E],1); m=orient((V,T),front(c[0],c[1],s)-np.array([0,0,s*.05])); k.add(name,m,'cordura','chest',hi=1); return O
def pals(k,x0,x1,y,d,s=1,w=.025,loop=.038):
    n=max(2,int(round((x1-x0)/loop))*4+1); x=np.linspace(x0,x1,n); b=np.abs(np.sin(np.arange(n)*np.pi/4))*.0016; C=[];N=[]
    for a,q in zip(x,b): p,nn=onfront(a,y,d+q,s); C.append(p);N.append(nn)
    k.add('pals',strap(np.array(C),np.array(N),w,.0019),'web','chest')
MAG=None
def magazine():
    o=[];
    pr=[(0,0,.031,.0112)]
    P=[]
    for t in np.linspace(.45,1,8): y=-.175*(1-t); z=-.020*(1-t)**2; sec=rrect(.0225,.062,.003,3); P.append(np.column_stack([sec[:,1],np.full(len(sec),y),sec[:,0]]) if False else np.column_stack([sec[:,1]+z*1.3,np.full(len(sec),y),sec[:,0]]))
    m=grid(np.stack(P),cv=True); n=len(P[0]); c=np.array([P[-1].mean(0)]); V=np.concatenate([m[0],c]); T=np.concatenate([m[1],[[7*n+i,7*n+(i+1)%n,8*n] for i in range(n)]]); return orient((V,T),V.mean(0))
def carrier(k):
    O=panel(k,1,1.085,1.425,.292,.205,.05,.085,.034,'front'); panel(k,-1,1.075,1.44,.30,.22,.05,.07,.034,'back'); th=.0345
    for y in(1.345,1.385): pals(k,-.088,.088,y,th+.0008)
    for i in range(4): pals(k,-.13,.13,1.11+i*.04,th)
    for i in range(8): pals(k,-.13,.13,1.10+i*.042,th,-1)
    # admin pouch and a plain loop field
    p,n=onfront(.0,1.298,th); f=basis(n); k.add('admin',xf(soft(.175,.082,.020,.010,.003,11,7),f,p),'cordura','chest'); k.add('adminloop',xf(box(.13,.042,.0022,(0,.008,.0235),.0009,1),f,p),'velcro','chest'); k.add('zip',xf(tube(np.array([[x,-.030+.0*x,.0195] for x in np.linspace(-.078,.078,12)]),.0018,6),f,p),'black','chest')
    k.add('light',xf(merge(xf(cyl(.0125,-.035,.028,16,axis='y'),t=(0,0,0)),xf(cyl(.0145,.028,.046,16,axis='y'),t=(0,0,0))),f,p+f@np.array([-.062,.0,.034])),'metal','chest')
    # three open-topped magazine pouches, two magazines in each
    if WHO=='gunner': # belts for the gun instead: two deep boxes with lids, and a slim pouch between
        for x,w_,d_ in((-.092,.112,.066),(.092,.112,.066),(0,.052,.040)):
            p,n=onfront(x,1.145,th+.002); f=basis(n); h_=.135 if w_>.06 else .12; k.add('saw',xf(soft(w_,h_,d_,.012,.006,11,11),f,p),'cordura','chest'); k.add('sawlid',xf(soft(w_+.006,.050,d_*.52,.010,.004,11,7),f,p+f@np.array([0,h_/2-.018,d_*.56])),'cordura','chest')
            for q in((-.028,.028) if w_>.06 else (0,)): k.add('sawstrap',xf(box(.019,.080,.0019,(q,.012,d_*1.08+.006),.0007,1),f,p),'web','chest'); k.add('sawbuckle',xf(box(.024,.021,.0075,(q,-.008,d_*1.08+.006),.0025),f,p),'polymer','chest')
            k.add('sawband',xf(box(w_+.004,.016,.0019,(0,-.045,d_+.0035),.0007,1),f,p),'web','chest')
    for i,x in enumerate((-.089,0,.089) if WHO!='gunner' else ()):
        p,n=onfront(x,1.150,th+.002); f=basis(n)
        for dpt in(0,1):
            tilt=rx(D(1.5*dpt)); m=magazine(); hgt=.083-.010*dpt+(.006 if (i+dpt)%2 else 0); k.add('mag',xf(m,f@tilt@rz(D([1.2,-.8,.6,-1.4,.9,-.5][i*2+dpt])),p+f@np.array([.0,hgt,.0135+dpt*.0245])),'magazine','chest')
            k.add('magpouch',xf(soft(.082,.118-.018*dpt,.0265+.0245*dpt if dpt else .0265,.008,.0025,9,9),f,p+f@np.array([0,-.004-.012*dpt,0])),'cordura','chest')
            zz=.0265*(1+dpt)-.0265*dpt+.0245*dpt; top=.050-.016*dpt
            k.add('magband',xf(box(.0845,.012,.0016,(0,top,.0275+.0245*dpt),.0006,1),f,p),'web','chest')
        for q in(-.022,.022): k.add('pouchweb',xf(box(.0165,.085,.0015,(q,-.02,.0535),.0006,1),f,p),'web','chest')
        y=np.linspace(.095,.03,8); C=np.column_stack([0*y,y,.030+.024*np.sin(np.linspace(.3,1.4,8))]); C=np.concatenate([[[0,.088,.006]],C]); k.add('pull',xf(strap(C,np.tile([0,.3,1.],(9,1)),.011,.0018),f,p),'web','chest')
    # cummerbund
    yc=1.175; hh=.165; n=72; R=[ring(y,SH+.004)[0] for y in np.linspace(yc-hh/2,yc+hh/2,7)]; R=np.array(R); a=np.arange(n)/n*2*np.pi; a=(a+np.pi)%(2*np.pi)-np.pi
    for s in(1,-1):
        ix=[i for i in range(n) if .70<s*a[i]<2.50]; ix=sorted(ix,key=lambda i:s*a[i]); S=R[:,ix]; S=np.array(S); ctr=np.array([0,0,.02]); nn=nrm((S-ctr)*[1,0,1]); o=np.array([0,.007,.0095,.010,.0095,.007,0]); G=np.concatenate([S+nn*o[:,None,None],(S)[::-1][:1]],0); m=orient(grid(G),[0,yc,.02]); k.add('cummer',m,'cordura','chest',hi=1)
        for j in range(4): # webbing rows
            y=yc-.06+j*.040; q=ring(y,SH+.0155)[0][ix]; b=np.abs(np.sin(np.arange(len(ix))*np.pi/2.5))*.0015; nz=nrm((q-ctr)*[1,0,1]); k.add('palsC',strap(spline(q+nz*b[:,None],60),spline(nz,60),.025,.0019),'web','chest')
        # shoulder straps, padded, with buckle and loop keeper
        pt=[onfront(s*.082,1.385,.018)[0],onfront(s*.085,1.425,.012)[0]]; pb=[onfront(s*.085,1.44,.012,-1)[0],onfront(s*.082,1.40,.018,-1)[0]]; top=[np.array([s*.088,y,z]) for y,z in((1.49,.085),(1.53,.045),(1.545,-.005),(1.515,-.048))]
        C=spline(pt+top+pb,44); Q=[];NN=[]
        for c in C:
            q,nq,_,dd=TB.find_nearest(Vector(c)); q=np.array(q);nq=np.array(nq); dq=(c-q)@nq; Q.append(c if dq>.016 else q+nq*.016); NN.append(nq)
        Q=np.array(Q);NN=np.array(NN)
        for _ in range(6): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4; NN[1:-1]=(NN[:-2]+2*NN[1:-1]+NN[2:])/4
        w=.030; k.add('shoulder',sweep(Q,NN,[(-w,0),(-w-.002,.005),(-w+.004,.0105),(0,.0125),(w-.004,.0105),(w+.002,.005),(w,0),(0,-.001)]),'cordura','chest',hi=1); k.add('shweb',strap(Q[4:-4]+NN[4:-4]*.0128,NN[4:-4],.038,.002),'web','chest')
        i=7; f=np.stack([nrm(np.cross(Q[i+1]-Q[i-1],NN[i])),nrm(Q[i+1]-Q[i-1]),NN[i]],1); k.add('buckle',xf(merge(box(.046,.030,.008,(0,0,.018),.003),box(.05,.006,.010,(0,-.014,.019),.002)),f,Q[i]),'polymer','chest'); k.shl=getattr(k,'shl',{}); k.shl[s]=(Q,NN)
def sidepouch(k,a,y,w,h,d,mat='cordura',r=.01,flap=True,name='pouch',o=.017,b='chest',hr=None):
    "a pouch on the cummerbund or belt at azimuth a (0 front, + to his left)"
    q,_=ring(y,SH+o); n=len(q); aa=a/(2*np.pi)*n; i=int(aa)%n; f=aa-int(aa) if aa>=0 else aa-np.floor(aa); i=int(np.floor(aa))%n; p=q[i]*(1-f)+q[(i+1)%n]*f; t=q[(i+2)%n]-q[i-1]; nn=nrm(np.cross(t,[0,1,0])); nn=nn if nn@(p-[0,y,.02])>0 else -nn; R=basis(nn); m=soft(w,h,d,r,.005); z=m[0][:,2]; m[0][:,2]=np.where(z<.004,z-.030,z); k.add(name,xf(m,R,p),mat,b) # the sides run back into the belt
    if flap:
        fl=soft(w+.006,h*.42,d*.5,r,.004,9,7); k.add('flap',xf(fl,R,p+R@np.array([0,h*.31,d*.55])),mat,b); k.add('flapstrap',xf(box(.022,h*.42,.002,(0,h*.17,d*1.07+.005),.0008,1),R,p),'web',b); k.add('flapbuckle',xf(box(.026,.022,.007,(0,-h*.02,d*1.07+.005),.0025),R,p),'polymer',b)
    return p,R

def belt(k):
    y=1.005; n=72; a=np.arange(n)/n*2*np.pi; c=np.array([0,0,.02]); S=[ring(y+d*(1+.0),SH+.010+o)[0] for d,o in((-.032,-.008),(-.034,0),(-.030,.006),(0,.008),(.030,.006),(.034,0),(.032,-.008))]; k.add('belt',orient(grid(np.array(S),cv=True),[0,y,.02]),'cordura','hips',hi=1)
    for d in(-.016,.016):
        q=ring(y+d,SH+.0195)[0]; q=spline(q,144,True); b=np.abs(np.sin(np.arange(144)*np.pi/4))*.0013; nn=nrm((q-c)*[1,0,1]); k.add('palsB',strap(q+nn*b[:,None],nn,.022,.0019,True),'web','hips')
    q,nn=ring(y,SH+.022)[0][0],np.array([0,0,1.]); k.add('beltbuckle',xf(merge(box(.062,.042,.012,(0,0,.004),.004),box(.016,.046,.010,(.0,0,.007),.003),box(.012,.030,.012,(.036,0,.003),.003),box(.012,.030,.012,(-.036,0,.003),.003)),np.eye(3),q),'polymer','hips')
def extras(k):
    # left side: 40 mm rounds on the belt, aid pouch behind; right side: dump pouch, holster
    for i,a in enumerate((.42,.80,1.18)): sidepouch(k,a,.985,.056,.098,.044,o=.022,b='hips',name='nadepouch',r=.014)
    sidepouch(k,2.25,.99,.15,.12,.055,o=.022,b='hips',name='ifak',r=.016); sidepouch(k,-2.25,.965,.13,.16,.035,o=.022,b='hips',name='dump',r=.02); sidepouch(k,-.55,.995,.05,.105,.030,o=.022,b='hips',name='pistolmag'); sidepouch(k,-1.05,1.175,.10,.15,.045,o=.018,name='utility',r=.014)
    # radio and whip aerial behind his left arm
    p,R=sidepouch(k,2.05,1.175,.075,.15,.046,o=.018,flap=False,name='radiopouch'); k.add('radio',xf(merge(box(.064,.20,.036,(0,.035,.022),.004),xf(cyl(.009,.135,.158,14,axis='y'),t=(-.016,0,.022)),xf(cyl(.008,.135,.152,14,axis='y'),t=(.004,0,.022))),R,p),'polymer','chest')
    q=p+R@np.array([.020,.135,.022]); k.add('aerialbase',xf(cyl(.008,0,.045,12,axis='y',r2=.005),t=q),'rubber','chest'); k.add('aerial',tube(spline([q+[0,.04,0],q+[.004,.16,-.012],[q[0]-.012,q[1]+.30,q[2]-.035],[q[0]-.045,q[1]+.43,q[2]-.07]],16),.0026,6),'rubber','chest')
    k.add('radioband',xf(box(.079,.013,.002,(0,.060,.0475),.0007,1),R,p),'web','chest')
    # push-to-talk box and its lead
    Q,NN=k.shl[1]; i=11; T=nrm(Q[i+1]-Q[i-1]); f=np.stack([np.cross(T,NN[i]),T,NN[i]],1); k.add('ptt',xf(merge(box(.034,.058,.016,(0,0,.023),.005),xf(cyl(.0095,.03,.0335,16),t=(0,.006,0))),f,Q[i]),'rubber','chest')
    k.add('lead',tube(spline([Q[i]+f@np.array([.004,-.028,.026]),Q[i]+f@np.array([.022,-.06,.030]),onfront(.125,1.33,.046)[0],onfront(.142,1.26,.030)[0],[.172,1.235,.06]],22),.0024,7),'rubber','chest')
    # tourniquet on the right shoulder strap
    Q,NN=k.shl[-1]; i=12; T=nrm(Q[i+1]-Q[i-1]); f=np.stack([np.cross(T,NN[i]),T,NN[i]],1); k.add('tq',xf(merge(soft(.040,.115,.020,.008,.004,7,9)),f,Q[i]+NN[i]*.013),'black','chest'); k.add('tqrod',xf(cyl(.0045,-.045,.045,12,axis='y'),f,Q[i]+NN[i]*.038),'polymer','chest'); k.add('tqtab',xf(merge(box(.042,.018,.003,(0,-.02,.0385),.001),box(.042,.010,.008,(0,.030,.034),.002)),f,Q[i]),'loopgrey','chest')
    # grenade-like smoke canister on his left front, drinking tube over the right shoulder
    tb=spline([[-.055,1.44,-.115],[-.058,1.535,-.06],[-.062,1.545,.02],[-.068,1.49,.10],onfront(-.072,1.40,.040)[0],onfront(-.10,1.33,.042)[0]],30); k.add('hose',tube(tb,.0058,9),'hose','chest'); k.add('bite',turnto(lathe([(1e-4,0),(.0085,0),(.009,.02),(.006,.034),(.0045,.045),(1e-4,.045)],12),tb[-1],tb[-1]-tb[-2]),'rubber','chest')
def holster(k):
    c=np.array([-.205,.80,.010]); R=basis((-1,.05,.12)); o=[(-.045,.075),(.05,.075),(.055,.03),(.035,-.10),(-.028,-.10),(-.05,.0)]
    sh=bevel(np.concatenate([[(x,y,z) for x,y in o] for z in(0,.034)]),[list(range(6))[::-1],list(range(6,12))]+[[i,(i+1)%6,(i+1)%6+6,i+6] for i in range(6)],.006,3); k.add('holster',xf(sh,R,c),'polymer','thighR')
    g=merge(extr([(-.045,.0),(.0,.0),(.018,.095),(-.035,.10)],.028,0,.005),box(.026,.028,.10,(0,-.004,.02),.004)); k.add('pistol',(lambda m:(np.stack([m[0][:,2],m[0][:,1],m[0][:,0]],1)@R.T+c+R@np.array([-.005,.072,.018]),m[1][:,::-1]))(g),'polymer','thighR')
    k.add('hdrop',xf(merge(box(.045,.16,.004,(0,.13,.002),.0015),box(.11,.14,.005,(0,-.005,-.003),.002)),R,c),'cordura','thighR')
LG=bvh(B0,tris([f for f in F['body'] if B0[f[0][0],1]<.95]))
def legring(s,y,o,n=36):
    c=np.array([s*np.interp(y,[.08,.535,.97],[.20,.160,.117]),y,np.interp(y,[.08,.535,.97],[.0,.02,.0])]); P=[]
    for t in np.arange(n)/n*2*np.pi: d=Vector((np.sin(t),0,np.cos(t))); q=LG.ray_cast(Vector(c)+d*.16,-d,.2); r=.16-q[3] if q[0] is not None else .06; P.append(r)
    r=np.array(P);
    for _ in range(3): r=np.maximum(r,(np.roll(r,1)+np.roll(r,-1))/2); r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
    t=np.arange(n)/n*2*np.pi; r=r+o; return np.stack([c[0]+np.sin(t)*r,np.full(n,y),c[2]+np.cos(t)*r],1),c
def knees(k):
    for s,S in((1,'L'),(-1,'R')):
        nu,nv=15,17; u=np.linspace(-1,1,nu);v=np.linspace(-1,1,nv); G=np.zeros((nu,nv,3))
        for j,b in enumerate(v):
            q,c=legring(s,.545+b*.10,.016,72); w=1.02*(1-.28*np.abs(b)**3);
            for i,a_ in enumerate(u): t=(a_*w)/(2*np.pi)*72%72; f=t-int(t); p=q[int(t)%72]*(1-f)+q[(int(t)+1)%72]*f; G[i,j]=p
        for _ in range(3): G[1:-1,1:-1]=(G[:-2,1:-1]+G[2:,1:-1]+G[1:-1,:-2]+G[1:-1,2:])/4
        Uu,Vv=np.meshgrid(u,v,indexing='ij'); nn=nrm(np.cross(np.gradient(G,axis=0),np.gradient(G,axis=1))); nn*=np.sign((nn*((G-c)*[1,0,1])).sum(-1,keepdims=True)); rr=np.maximum(np.abs(Uu),np.abs(Vv)); th=.014*np.clip((1.0-rr)/.18,0,1)**.5
        k.add('kneesoft',orient(grid(G+nn*th[...,None]),c),'cordura','shin'+S,hi=1); m=(rr<.8); sub_=G[2:-2,2:-3]; n2=nn[2:-2,2:-3]; a_=np.linspace(-1,1,sub_.shape[0])[:,None];b_=np.linspace(-1,1,sub_.shape[1])[None]; r2=np.maximum(np.abs(a_),np.abs(b_)); d=.013+.009*np.clip((1-r2)/.25,0,1)**.5+.005*(1-a_**2)*(1-b_**2)+.0035*((np.abs(b_)<.55)&(np.abs(a_)<.55)); k.add('kneecap',orient(grid(sub_+n2*d[...,None]),c),'polymer','shin'+S)
        for y in(.475,.620): q,c=legring(s,y,.014); nq=nrm((q-c)*[1,0,1]); k.add('kneestrap',strap(spline(q,60,True),spline(nq,60,True),.030,.0024,True),'web','shin'+S)

def boots(k):
    P,ff,uv,_,_=garment('clothes/shoes06',V); P=fit(P,K,Y0); shoe=[f for f in ff if P[f[0][0],1]<.125];
    lab=None
    for s,S in((1,'L'),(-1,'R')):
        q=np.unique([x[0] for f in shoe for x in f if P[x[0],0]*s>0]); Q=P[q]; low=Q[Q[:,1]<.11]; c=np.array([low[:,0].mean(),0,low[:,2].mean()]) # foot hull in slices, so toes and gaps do not show
        zs=np.linspace(low[:,2].min()+.004,low[:,2].max()-.002,22); prof=[]
        ax=B0[JO[BO['foot.'+S]['tail']]].mean(0)-B0[JO[BO['foot.'+S]['head']]].mean(0); ya=np.arctan2(ax[0],ax[2]); R=ry(ya); L=(Q-c)@R; z0,z1=L[L[:,1]<.11][:,2].min(),L[L[:,1]<.11][:,2].max()
        def half(z): # width and height of the foot at z
            m=np.abs(L[:,2]-z)<.016; e=L[m]; e=e if len(e) else L; lo=e[e[:,1]<.07]; return lo[:,0].min(),lo[:,0].max(),e[:,1].max()
        zz=np.linspace(z0+.006,z1-.008,20); W=np.array([half(z) for z in zz]);
        for _ in range(2): W[1:-1]=(W[:-2]+2*W[1:-1]+W[2:])/4
        u=(zz-zz[0])/(zz[-1]-zz[0]); top=np.interp(u,[0,.1,.2,.36,.5,.68,.85,.95,1],[.115,.125,.13,.125,.098,.072,.064,.054,.036])
        O=[];
        def sec(z,a,b,t,y0=.022): # a rounded section: flat below, arched above
            h=np.linspace(-np.pi/2-.9,np.pi/2+.9,21); m=(a+b)/2; w=(b-a)/2+.004; x=np.sin(h)*w*np.where(np.abs(h)>np.pi/2,1,1); y=np.where(np.abs(h)<=np.pi/2,np.cos(h),0)**.75*(t-y0-.018)+y0+.018; y=np.where(np.abs(h)>np.pi/2,y0+.018-(np.abs(h)-np.pi/2)/.9*.018,y); x=np.where(np.abs(h)>np.pi/2,np.sign(h)*w*(1-.06*(np.abs(h)-np.pi/2)),x); return np.stack([m+x,y,np.full(21,z)],1)
        G=[sec(z,*W[i][:2],top[i]) for i,z in enumerate(zz)]; e0=G[0].copy(); e0=(e0-e0.mean(0))*[.55,.9,1]+e0.mean(0)-[0,0,.006]; e1=(G[-1]-G[-1].mean(0))*[.6,.75,1]+G[-1].mean(0)+[0,-.002,.008]; e2=(G[-1]-G[-1].mean(0))*[.05,.05,1]+G[-1].mean(0)+[0,-.004,.0105]; G=np.array([(e0-e0.mean(0))*[.05,.05,1]+e0.mean(0)-[0,0,.002],e0]+G+[e1,e2]); m=orient(grid(G,cv=True),[0,.05,0]); k.add('upper',xf(m,R,c),'boot','skin',hi=1)
        # sole with heel, welt and tread
        ol=np.concatenate([np.stack([W[:,1]+.0065,zz],1),[[ (W[-1,0]*.35+W[-1,1]*.65)+.002,zz[-1]+.016],[(W[-1,0]*.65+W[-1,1]*.35)-.002,zz[-1]+.016]],np.stack([W[::-1,0]-.0065,zz[::-1]],1),[[W[0,0]*.65+W[0,1]*.35,zz[0]-.016],[W[0,0]*.35+W[0,1]*.65,zz[0]-.016]]]);
        for _ in range(2): ol=(np.roll(ol,1,0)+2*ol+np.roll(ol,-1,0))/4
        lv=[(.0,.985),(.004,1),(.010,1.0),(.0115,.985),(.0135,.985),(.015,1.0),(.0255,1.012),(.030,1.0),(.032,.94)]; cc=ol.mean(0); tr=np.abs(np.sin(np.arange(len(ol))*np.pi/2))*.0025;
        G=np.array([np.stack([cc[0]+(ol[:,0]-cc[0])*a+0*tr,np.full(len(ol),y)+(tr if y<.005 else 0),cc[1]+(ol[:,1]-cc[1])*a],1) for y,a in lv]); m=grid(G,cv=True); n=len(ol); VV=np.concatenate([m[0],[[cc[0],0.002,cc[1]]]]); m=(VV,np.concatenate([m[1],[[(i+1)%n,i,len(VV)-1] for i in range(n)]])); k.add('sole',xf(orient(m,[cc[0],.015,cc[1]]),R,c),'sole','skin')
        # shaft, padded collar, tongue and laces
        rows=[];
        for y,o in((.085,.006),(.105,.009),(.13,.010),(.155,.010),(.18,.0105),(.205,.011),(.222,.013),(.236,.014),(.243,.010),(.240,.005)): q,cq=legring(s,y,o,40); rows.append(q)
        rows=np.array(rows); f=np.clip((.135-rows[:,:,1])/.05,0,1)[...,None]; k.add('shaft',orient(grid(rows,cv=True),[rows[:,:,0].mean(),.16,rows[:,:,2].mean()]),'boot','skin',hi=1)
        ins=[c+R@np.array([(W[i,0]+W[i,1])/2,top[i]+.0025,zz[i]]) for i in(13,12,11,10,9)]; sh=[]
        for y in(.135,.16,.185,.21): q,_=legring(s,y,.0125,72); fa=int(round(ya*.6/(2*np.pi)*72))%72; sh.append(q[fa])
        cen=spline(np.array(ins+sh),9); tn=nrm(np.gradient(cen,axis=0)); sx=R@np.array([1,0,0.]); nn=nrm(np.cross(sx,tn)); nn*=np.sign(nn[:,2:3]+nn[:,1:2]); k.add('tongue',strap(cen+nn*.001,nn,.040,.004),'boot','skin')
        for i in range(8):
            for d in(1,-1): a_=cen[i]+sx*.021*d+nn[i]*.003; b_=cen[i+1]-sx*.021*d+nn[i+1]*.003; k.add('lace',tube(np.array([a_,(a_+b_)/2+nn[i]*.0035,b_]),.0021,6),'lace','skin')
            for d in(1,-1): k.add('eyelet',turnto(cyl(.004,-.001,.0022,8),cen[i]+sx*.024*d+nn[i]*.001,nn[i]),'steel','skin')
        k.add('bow',merge(*[tube(spline([cen[-1]+nn[-1]*.005,cen[-1]+sx*.022*d+nn[-1]*.014+[0,-.006,0],cen[-1]+sx*.034*d+nn[-1]*.010+[0,-.030,0],cen[-1]+sx*.016*d+nn[-1]*.008+[0,-.022,0],cen[-1]+nn[-1]*.006],14),.0021,6) for d in(1,-1)]),'lace','skin')
