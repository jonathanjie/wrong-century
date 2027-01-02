# The sniper's ragged veil, and his hair. Cords knotted into a net fall over hat and shoulders; torn strips of sacking and loose threads are tied to it
# and hang as their weight takes them, lying on whatever is under them. Hundreds of pieces share a small set of painted cloth samples (samples()).
from gear import *
COLS=[(.325,.335,.225),(.400,.375,.255),(.265,.262,.180),(.455,.415,.300),(.235,.262,.180),(.475,.410,.305),(.300,.242,.175)]; SHADE=[.42,.62,.82,1.0]; HAIR=[(.062,.054,.048),(.20,.19,.18)]
NS=len(COLS)*len(SHADE)
def samples(k):
    "the painted samples: flat pieces far above his head, each a colour in one depth of shade. They are baked, never drawn"
    for i in range(NS+len(HAIR)*len(SHADE)):
        h=i>=NS; c=(HAIR[(i-NS)//len(SHADE)] if h else COLS[i//len(SHADE)]); s=SHADE[i%len(SHADE)]; w,l=(.010,.03) if h else (.024,.16); U,Vv=np.meshgrid(np.linspace(0,1,4),np.linspace(0,1,13),indexing='ij'); P=np.stack([(U-.5)*w+i*.05-.9,5+(.5-Vv)*l,0*U],-1); k.add('sample',orient(grid(P),np.array([0,5,-1.])),'hair' if h else 'jute','none',tint=np.array(c)**2.2*s,uv=np.stack([U*w,(1-Vv)*l],-1).reshape(-1,2)[orient(grid(P),np.array([0,5,-1.]))[1]],sid=i)
class Fall:
    "points joined by threads that cannot stretch, falling on solid things"
    def __init__(s,obs): s.ob=[(bvh(V,T),o,V.min(0)-.05,V.max(0)+.05) for V,T,o in obs]
    def out(s,P,ex):
        N=np.zeros_like(P)
        for h,o,lo,hi in s.ob:
            for i in np.where(((P>lo)&(P<hi)).all(1))[0]:
                a,n,_,d=h.find_nearest(Vector(P[i]),.05)
                if a is None: continue
                n=np.array(n); q=P[i]-np.array(a); sd=q@n
                if sd<0 and d>.045: continue
                e=o+ex[i]
                if sd<e and (sd<0 or d<e): P[i]=np.array(a)+n*e if sd<0 or d<1e-5 else np.array(a)+q/d*e; N[i]=n
        return N
def run(f,P,E,L,fix,ex,steps,g=.0011,damp=.86,bend=None,every=1):
    "P points, E pairs with longest lengths L, fix pinned"
    Q=P.copy(); P0=P.copy(); cnt=np.maximum(np.bincount(E.ravel(),minlength=len(P)),1)[:,None]; hitN=np.zeros_like(P); w=(~fix)[:,None].astype(float)
    for it in range(steps):
        v=(P-Q)*damp; v=np.clip(v,-.006,.006); Q=P.copy(); P=P+(v+[0,-g,0])*w
        for _ in range(5):
            d=P[E[:,1]]-P[E[:,0]]; l=np.linalg.norm(d,axis=1); k=np.maximum(0,l-L)/np.maximum(l,1e-9)*.5; c=d*k[:,None]; A=np.zeros_like(P); np.add.at(A,E[:,0],c); np.add.at(A,E[:,1],-c); P=P+A/np.sqrt(cnt)*w
            if bend is not None: d=P[bend[1]]-P[bend[0]]; l=np.linalg.norm(d,axis=1); k=np.minimum(0,l-bend[2])/np.maximum(l,1e-9)*.5*bend[3]; c=d*k[:,None]; np.add.at(P,bend[0],c*w[bend[0]]); np.add.at(P,bend[1],-c*w[bend[1]])
        N=f.out(P,ex); m=(N**2).sum(1)>0; hitN[m]=N[m]; Q[m]=P[m]-(P[m]-Q[m])*.25; P[fix]=P0[fix]
    return P,hitN
def ribbons(C,N,w,rng,curl=.18,torn=True):
    "C[n,m,3] middle lines, N[n,m,3] outward: one strip each, three points wide, torn at the end. Returns V, T, st (place on the sample), Nv"
    n,m=C.shape[:2]; t=nrm(np.gradient(C,axis=1)); S=nrm(np.cross(t,N)); N=nrm(np.cross(S,t)); tw=(rng.normal(size=(n,1))*.5+np.cumsum(rng.normal(size=(n,m))*.16,1))[...,None]; S2=S*np.cos(tw)+N*np.sin(tw); N2=-S*np.sin(tw)+N*np.cos(tw)
    W=w[:,None]*(1+.22*rng.normal(size=(n,m))).clip(.55,1.4); W[:,0]*=.45; W[:,-1]*=.62
    P=np.stack([C-S2*W[...,None]/2,C+N2*(W*curl)[...,None],C+S2*W[...,None]/2],2)
    if torn: L=np.linalg.norm(C[:,-1]-C[:,-2],axis=1)[:,None]; P[:,-1,1]-=t[:,-1]*L*rng.uniform(.2,.9,(n,1)); P[:,-1,0]-=t[:,-1]*L*rng.uniform(0,.7,(n,1)); P[:,-1,2]+=t[:,-1]*L*rng.uniform(-.2,.5,(n,1))
    I=np.arange(n*m*3).reshape(n,m,3); q=[]
    for j in(0,1): a,b,c,d=I[:,:-1,j],I[:,1:,j],I[:,1:,j+1],I[:,:-1,j+1]; q+=[np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)]
    v=np.broadcast_to(np.linspace(0,1,m)[None,:,None],(n,m,3)); u=np.broadcast_to(np.array([.04,.5,.96]),(n,m,3)); own=np.broadcast_to(np.arange(n)[:,None,None],(n,m,3)); return P.reshape(-1,3),np.concatenate(q),np.stack([u,v],-1).reshape(-1,2),(N2*.55+N*.45)[:,:,None].repeat(3,2).reshape(-1,3),own.ravel()
def blades(C,N,w):
    "the same for hairs and threads, one blade each"
    n,m=C.shape[:2]; t=nrm(np.gradient(C,axis=1)); S=nrm(np.cross(t,N))
    if m==2: P=np.stack([C[:,0]-S[:,0]*w[:,None]/2,C[:,1],C[:,0]+S[:,0]*w[:,None]/2],1); return P.reshape(-1,3),np.arange(n*3).reshape(n,3),np.tile([[.3,.02],[.5,.95],[.7,.02]],(n,1)),np.repeat(N[:,0],3,0),np.repeat(np.arange(n),3) # a hair is one long triangle
    W=(w[:,None]*np.linspace(1,.35,m)[None])[...,None]/2; P=np.stack([C-S*W,C+S*W],2); I=np.arange(n*m*2).reshape(n,m,2); a,b,c,d=I[:,:-1,0],I[:,1:,0],I[:,1:,1],I[:,:-1,1]
    return P.reshape(-1,3),np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)]),np.stack([np.broadcast_to(np.array([.3,.7]),(n,m,2)),np.broadcast_to(np.linspace(0,1,m)[None,:,None],(n,m,2))],-1).reshape(-1,2),np.broadcast_to(N[:,:,None],(n,m,2,3)).reshape(-1,3),np.broadcast_to(np.arange(n)[:,None,None],(n,m,2)).ravel()
def put(k,name,m,bone,col,world,hair=False):
    "every piece takes the sample whose shade is nearest to how much sky reaches it"
    V,T,st,Nv,own=m; n=own.max()+1; fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); fl=(fn*Nv[T].mean(1)).sum(1)<0; T=T.copy(); T[fl]=T[fl][:,::-1]; k.veil.append(dict(name=name,V=V,T=T,st=st,Nv=nrm(Nv),own=own,col=np.asarray(col),bone=bone,hair=hair,mat='hair' if hair else 'jute',E=None))
def shade(k):
    "called last, when everything hangs: shade per piece, then one part for each kind"
    from ray import Tree
    V=[];T=[];o=0
    for q in k.p+k.veil:
        if q['name']=='sample': continue
        V.append(q['V']);T.append(q['T']+o);o+=len(q['V'])
    w=Tree(np.concatenate(V),np.concatenate(T)); r=np.random.default_rng(8)
    for q in k.veil:
        a=w.ao(q['V']+q['Nv']*.003,q['Nv'],24,.07); n=q['own'].max()+1; m=np.bincount(q['own'],a,n)/np.bincount(q['own'],minlength=n); s=np.clip(np.digitize(m+r.uniform(-.05,.05,n),[.34,.52,.72]),0,3); q['tm']=(NS if q.pop('hair') else 0)+q.pop('col')*len(SHADE)+s; print(q['name'],n,'tris',len(q['T']),'shades',np.bincount(s,minlength=4)); q['tm']=q['tm'][q['own']]; k.p.append(q)
# ---------- over his shoulders ----------
def shawl(k,p):
    rng=np.random.default_rng(21); by=lambda *n:[q for q in k.p if q['name'] in n]; mg=lambda l:merge(*[(q['V'],q['T']) for q in l])
    ob=[(*mg(by('shirt')),.0035)]+[(*mg(by(n)),.003) for n in('shoulder','collar','scarf','mat','ribs','crosspatch') if by(n)]+[(q['V'],q['T'],.006) for q in k.p if q['bone']=='gun' and q['name'] in('r_body_chassis','r_body_pad')]
    f=Fall(ob); c=p.P['neck01']; R=p.R['spine01']; nt,nr=46,15; th=np.arange(nt)/nt*2*np.pi; a=np.abs((th+np.pi)%(2*np.pi)-np.pi); reach=np.interp(a,[0,.35,.9,1.5,2.2,3.15],[.02,.12,.27,.34,.40,.43])*(1+.10*np.sin(th*5+1)+.07*np.sin(th*9)); r0=.070+.010*np.abs(np.cos(th))
    u=np.linspace(0,1,nr); rr=r0[:,None]+reach[:,None]*u[None]; P=np.stack([np.sin(th)[:,None]*rr*1.05,.115-.13*u[None]*(rr/.3)+0*rr,np.cos(th)[:,None]*rr*.92-.01],-1)@R.T+c; P+=rng.normal(size=P.shape)*.004; I=np.arange(nt*nr).reshape(nt,nr)
    Er=np.stack([I[:,:-1],I[:,1:]],-1).reshape(-1,2); Ec=np.stack([I,np.roll(I,-1,0)],-1).reshape(-1,2); Ec=Ec.reshape(nt,nr,2); E=np.concatenate([Er,Ec.reshape(-1,2)]); X=P.reshape(-1,3); L=np.linalg.norm(X[E[:,1]]-X[E[:,0]],axis=1); L[:len(Er)]*=1.0; L[len(Er):]*=1.04; ex=rng.uniform(.000,.004,len(X)); X,N=run(f,X,E,L,np.zeros(len(X),bool),ex,55); X,N=run(f,X,E,L,np.arange(len(X))%nr==0,ex,110); front=(a[E//nr]<.42).any(1)
    G=X.reshape(nt,nr,3); gn=np.cross(np.roll(G,-1,0)-np.roll(G,1,0),np.gradient(G,axis=1)); gn=nrm(gn); gn*=np.sign((gn*(G-c-[0,-.12,0])).sum(-1,keepdims=True)); Nn=gn.reshape(-1,3)
    # strips: thickest over the shoulder tops and down the back
    def roots(n,dens):
        i=rng.integers(0,nt,n*8); j=rng.random(n*8)*(nr-1.001); aa=a[i]; w=dens(aa,j/(nr-1))*(rr[i,j.astype(int)]+.05)*(aa>.44); s=rng.random(n*8)<w/w.max(); i,j=i[s][:n],j[s][:n]; j0=j.astype(int); fj=(j-j0)[:,None]; q=G[i,j0]*(1-fj)+G[i,j0+1]*fj; nn=nrm(gn[i,j0]*(1-fj)+gn[i,j0+1]*fj); d=nrm(G[i,j0+1]-G[i,j0]); return q,nn,d,aa[i]
    def hang(n,dens,m,lo,hi,lift,rise):
        q,nn,d,aa=roots(n,dens); n=len(q); L_=rng.uniform(lo,hi,n)*np.interp(aa,[0,.9,1.6,3.2],[.55,.8,1.,1.12]); side=nrm(np.cross(nn,d)); d0=nrm(d+side*rng.normal(size=(n,1))*.55+nn*rng.uniform(.1,rise,(n,1))); l=L_/(m-1); P=q[:,None]+d0[:,None]*(np.arange(m)[None,:,None]*l[:,None,None]); P+=side[:,None]*np.cumsum(rng.normal(size=(n,m,1))*.0035,1); I=np.arange(n*m).reshape(n,m); E=np.stack([I[:,:-1],I[:,1:]],-1).reshape(-1,2); LL=np.repeat(l,m-1); b=(I[:,:-2].ravel(),I[:,2:].ravel(),np.repeat(l*1.84,m-2),.5); fix=np.zeros(n*m,bool); fix[I[:,0]]=True; ex=np.repeat(rng.uniform(.002,lift,n),m)*np.tile(np.linspace(.6,1.2,m),n); X,_=run(f,P.reshape(-1,3),E,LL,fix,ex,46,bend=b); C=X.reshape(n,m,3)
        No=np.zeros((n*m,3)); sh=f.ob[0][0]
        for i,x in enumerate(X): a_,n_,_,_=sh.find_nearest(Vector(x)); No[i]=n_
        No=No.reshape(n,m,3); No=nrm(No+[0,.12,0]); ok=~caught(C,True); print('caught or stiff',(~ok).sum(),'of',n); return C[ok],No[ok]
    def caught(C,stiff=False):
        "what would touch the rifle, which moves apart from him; with stiff also what stands off his shoulder without hanging"
        g=Fall([(*merge(*[(q['V'],q['T']) for q in k.p if q['bone']=='gun' and q['name'][:2]=='r_']),0)]).ob[0][0]; near=lambda h,x,r:(lambda a:r if a[0] is None else a[3])(h.find_nearest(Vector(x),r)); out=np.zeros(len(C),bool)
        for i,c in enumerate(C):
            M=np.concatenate([c+(np.roll(c,-1,0)-c)*t for t in(0,.25,.5,.75)])[[j for j in range(4*len(c)) if (j+1)%len(c)]]; d=nrm(np.diff(c,axis=0)); mid=(c[1:]+c[:-1])/2
            out[i]=min(near(g,x,.05) for x in M)<.020 or stiff and sum(abs(a[1])<.75 and near(f.ob[0][0],x,.05)>.014 for a,x in zip(d,mid))>1
        return out
    # the net itself: cords with a knot wherever two cross
    e=E[(rng.random(len(E))<.62)&~front]; C=np.stack([X[e[:,0]],(X[e[:,0]]+X[e[:,1]])/2,X[e[:,1]]],1); free=~caught(C); e,C=e[free],C[free]; put(k,'net',blades(C,np.stack([Nn[e[:,0]]]*3,1),np.full(len(C),.0032)),'skin',rng.choice([2,4,6],len(C)),0)
    C,No=hang(400,lambda a,u:np.interp(a,[0,.5,1.0,3.2],[.5,.9,1.2,1.]),6,.075,.185,.016,.9); put(k,'strip',ribbons(C,No,rng.uniform(.010,.024,len(C)),rng),'skin',rng.choice(7,len(C),p=[.16,.19,.12,.19,.10,.16,.08]),0)
    C,No=hang(400,lambda a,u:np.interp(a,[0,.5,1.0,3.2],[.5,.9,1.1,1.]),5,.05,.17,.020,1.3); put(k,'thread',blades(C,No,rng.uniform(.0022,.0042,len(C))),'skin',rng.choice(7,len(C),p=[.15,.18,.12,.2,.1,.17,.08]),0)
def scarf(k,p):
    "a loose neck cloth in two turns over the collar"
    X=k.man; h=bvh(X,tris(F['body'])); R=p.R['neck01']; to=lambda q:(np.asarray(q)-p.H['neck01'])@R.T+p.P['neck01']; n=84; a=np.arange(n)/n*2*np.pi
    for tn,(y0,o0,rr,ph) in enumerate(((1.520,.020,.0195,.4),(1.550,.016,.0170,2.3))):
        rows=[]; cen=[];out_=[]
        for t in a:
            yy=y0-.020*np.cos(t)+.006*np.sin(2*t+ph); c=to([0,yy,-.004]); d=R@np.array([np.sin(t),0,np.cos(t)]); q=h.ray_cast(Vector(c+d*.25),Vector(-d),.25); r=np.linalg.norm(np.array(q[0])-c) if q[0] is not None else .065; cen.append(min(r,.085)); out_.append((c,d))
        r=np.array(cen)
        for _ in range(10): r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
        g=np.arange(18)/18*2*np.pi; up=R@np.array([0,1.,0])
        for i,t in enumerate(a):
            c,d=out_[i]; w=rr*(1+.16*np.sin(3*t+ph)+.10*np.sin(7*t+2*ph)); f=1+.13*np.sin(5*g+2.2*np.sin(2*t+ph)+3*t)+.07*np.sin(9*g-4*t); rows.append(c+d*(r[i]+o0*.9)+np.outer(np.cos(g)*w*.78*f,d)+np.outer(np.sin(g)*w*1.25*f,up))
        P=np.array(rows); m=grid(P,cu=True,cv=True); ring_=np.repeat(P.mean(1),18,0); fn=np.cross(m[0][m[1][:,1]]-m[0][m[1][:,0]],m[0][m[1][:,2]]-m[0][m[1][:,0]]); m=m if (fn*(m[0]-ring_)[m[1]].mean(1)).sum()>0 else (m[0],m[1][:,::-1]); U=np.stack(np.meshgrid(a*.09,g*rr,indexing='ij'),-1).reshape(-1,2)[m[1]].copy()
        for ax_,per in((0,2*np.pi*.09),(1,2*np.pi*rr)): w_=U[:,:,ax_]; far=np.ptp(w_,axis=1)>per/2; U[far,:,ax_]=np.where(w_[far]<per/2,w_[far]+per,w_[far])
        k.add('scarf',m,'scrim','skin',uv=U)
# ---------- on the hat ----------
def hatveil(k,p):
    from scout import hatpoint,brim
    rng=np.random.default_rng(33); by=lambda *n:merge(*[(q['V'],q['T']) for q in k.p if q['name'] in n]); H=p.H['head'];Rh=p.R['head'];Ph=p.P['head']; to=lambda x:(x-H)@Rh.T+Ph; HX,HT=k.man,tris([x for x in F['body'] if B0[x[0][0],1]>1.50 and abs(B0[x[0][0],0])<.13]); f=Fall([(*by('hat'),.0015),(*by('brim'),.0015),(HX,HT,.006)])
    # a wide-meshed net over the crown
    na=30; A=np.arange(na)/na*2*np.pi; ts=np.array([.20,.34,.48,.60,.72,.84]); cr=[]
    G=np.stack([hatpoint(A+.1*(i%2),np.full(na,t),.0025)[0] for i,t in enumerate(ts)],1); Ng=np.stack([hatpoint(A+.1*(i%2),np.full(na,t),.0025)[1] for i,t in enumerate(ts)],1); S=[];Sn=[]
    for i in range(na):
        for j in range(len(ts)):
            for(i2,j2)in(((i+1)%na,j),(i,j+1)):
                if j2<len(ts) and rng.random()<.8: S.append([G[i,j],(G[i,j]+G[i2,j2])/2+Ng[i,j]*.0015,G[i2,j2]]);Sn.append([Ng[i,j]]*3)
    put(k,'net',blades(to(np.array(S)),np.array(Sn)@Rh.T,np.full(len(S),.0026)),'head',rng.choice([2,4,6],len(S)),0)
    def hang(n,m,lo,hi,thread):
        a=rng.uniform(-np.pi,np.pi,n*3); keep=rng.random(n*3)<np.interp(np.abs(a),[0,.7,1.15,1.5,3.15],[.16,.22,.55,.95,1.]); a=a[keep][:n]; n=len(a); ab=np.abs(a); on=rng.random(n)<.42; t=np.where(on,0,rng.uniform(.10,.66,n)); u=rng.uniform(.15,.95,n); q=np.where(on[:,None],brim(a,u,.004),hatpoint(a,t,.004)[0]); d=nrm(brim(a,np.ones(n))-brim(a,np.zeros(n))); nn=np.where(on[:,None],[0,1.,0],hatpoint(a,t)[1]); side=nrm(np.cross(d,[0,1.,0])); L=rng.uniform(lo,hi,n); cap=np.where(on,(1-u)*.06,.075+t*.10)+np.interp(ab,[0,.95,1.25,1.7,3.15],[-.012,-.004,.018,.040,.062]); L=np.minimum(L,np.maximum(cap,.022)); d0=nrm(d*.9+side*rng.normal(size=(n,1))*.75+nn*rng.uniform(.2,.8,(n,1))); l=L/(m-1); P=q[:,None]+d0[:,None]*(np.arange(m)[None,:,None]*l[:,None,None]); P=to(P); I=np.arange(n*m).reshape(n,m); E=np.stack([I[:,:-1],I[:,1:]],-1).reshape(-1,2); fix=np.zeros(n*m,bool); fix[I[:,0]]=True; b=(I[:,:-2].ravel(),I[:,2:].ravel(),np.repeat(l*1.85,m-2),.5); ex=np.repeat(rng.uniform(.001,.007,n),m); X,_=run(f,P.reshape(-1,3),E,np.repeat(l,m-1),fix,ex,46,bend=b); C=X.reshape(n,m,3); c=to(np.array([0,1.78,.045])); No=nrm(nrm(C-c)+[0,.35,0]); return C,No
    C,No=hang(140,5,.05,.125,0); put(k,'strip',ribbons(C,No,rng.uniform(.008,.018,len(C)),rng),'head',rng.choice(7,len(C),p=[.24,.18,.17,.10,.17,.07,.07]),0); C,No=hang(150,4,.035,.11,1); put(k,'thread',blades(C,No,rng.uniform(.0018,.0034,len(C))),'head',rng.choice(7,len(C)),0)
# ---------- his hair and short beard ----------
def hairs(k,p):
    rng=np.random.default_rng(44); ff=[x for x in F['body'] if min(B0[v[0],1] for v in x)>1.55 and max(B0[v[0],1] for v in x)<1.80 and max(abs(B0[v[0],0]) for v in x)<.095]; T=tris(ff); N=vnormals(B0,BT); A=np.linalg.norm(np.cross(B0[T[:,1]]-B0[T[:,0]],B0[T[:,2]]-B0[T[:,0]]),axis=1); E=p.H['eye.L']; H=p.H['head'];Rh=p.R['head'];Ph=p.P['head']
    def sow(n,dens,L,down,w,grey,lean):
        i=rng.choice(len(T),n,p=A/A.sum()); b=rng.dirichlet((1,1,1),n)[...,None]; q=(B0[T[i]]*b).sum(1); nn=nrm((N[T[i]]*b).sum(1)); s=rng.random(n)<dens(q); q,nn=q[s],nn[s]; n=len(q); d=down(q)+rng.normal(size=(n,3))*.22; d=nrm(d-nn*(d*nn).sum(1,keepdims=True)); l=(L(q)*rng.uniform(.7,1.25,n))[:,None]; C=np.stack([q-nn*.0008,q+nn*l*lean+d*l*.5,q+nn*l*lean*1.25+d*l],1); C=(C[:,[0,2]]-H)@Rh.T+Ph; No=np.stack([nrm(nn+d*.25)@Rh.T]*2,1); return blades(C,No,rng.uniform(*w,n)),(rng.random(n)<grey).astype(int)
    m,c=sow(34000,lambda q:scalp(q)*.45*(q[:,1]<1.772),lambda q:.0075+.006*np.clip((q[:,1]-1.66)/.08,0,1),lambda q:np.stack([0*q[:,0],-1+0*q[:,0],-.55+0*q[:,0]],1),(.0012,.0018),.16,.24); put(k,'hair',m,'head',c,0,True)
    m,c=sow(52000,lambda q:beard(q,E)*.55*(1+.8*(q[:,1]>E[1]-.070)),lambda q:.0035+.0055*np.clip((E[1]-.075-q[:,1])/.03,0,1),lambda q:np.stack([q[:,0]*1.5,-1+0*q[:,0],.25+0*q[:,0]],1),(.0006,.0010),.20,.42); put(k,'beard',m,'head',c,0,True)
def sm(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def scalp(q):
    "how thick the hair stands: short at the temples and the nape, none on the ears"
    x,y,z=np.abs(q[:,0]),q[:,1],q[:,2]; ear=((z-.030)/.034)**2+((y-1.697)/.052)**2; line=1.632+.040*sm(z,-.035,.0)+.0*z; front=.066-.10*np.clip(1.745-y,0,.1); return sm(y,line-.006,line+.014)*sm(z,front+.004,front-.006)*(1-(ear<1)*(x>.062))*sm(x+np.maximum(0,.02-z)*5,.045,.055)
def beard(q,E):
    "moustache, chin and jaw, thin on the cheeks"
    x,y,z=np.abs(q[:,0]),q[:,1],q[:,2]; my=E[1]-.0715; lip=np.exp(-((x/.027)**4+((y-my)/.0070)**4)); top=my+.0195-.42*np.clip(x-.009,0,.05); tache=sm(y,top,top-.011)*sm(y,my-.006,my+.004)*sm(x,.044,.022)*(.55+.45*sm(x,.001,.007)); jaw=sm(y,my+.004-.35*np.clip(x-.02,0,.02)+.9*np.clip(x-.045,0,.05),my-.006-.35*np.clip(x-.02,0,.02)+.9*np.clip(x-.045,0,.05)); low=sm(y,E[1]-.135-.0*x,E[1]-.118)
    side=sm(x,.088,.078)*sm(z,.035,.05); soul=1-.75*np.exp(-((x-.017)/.006)**2-((y-(my-.014))/.006)**2); return np.clip(np.maximum(tache,jaw*low*soul),0,1)*(1-np.clip(lip*1.7,0,1))*side*np.interp(x,[0,.03,.055,.08],[1,1,.62,.5])
