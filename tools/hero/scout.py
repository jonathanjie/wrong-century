# The sniper's own kit, built round him in his rest pose like the rest: soft hat, light chest rig, belt, rolled mat. His veil comes later (veil.py), once he stands.
from gear import *
# ---------- soft hat ----------
HN=96
def band(): # the crown's foot: the convex line round his head, a little higher in front
    P,a=ring(1.762,.0085,HN,HB,(0,.045)); P[:,1]+=.0075*np.cos(a)+.002*np.sin(3*a+1); return P,a
BAND,BA=band(); BC=BAND.mean(0)
def crown(t,o=0):
    "t: 0 at the band, 1 in the middle of the top; o: outside it. Soft cloth: leaning a little, pressed in on top"
    t=np.asarray(t,float); s=np.interp(t,[0,.16,.34,.50,.62,.74,.87,1],[1,1.018,1.022,1.0,.94,.72,.37,.004]); y=np.interp(t,[0,.16,.34,.50,.62,.74,.87,1],[0,.018,.042,.064,.0755,.082,.0815,.079]); return s,y
def hatpoint(a,t,o=0.):
    a=np.asarray(a,float); i=(a/(2*np.pi)*HN)%HN; j=i.astype(int); f=(i-j)[...,None]; B=BAND[j%HN]*(1-f)+BAND[(j+1)%HN]*f; s,y=crown(t); q=BC+(B-BC)*s[...,None]; y=y+.0045*np.sin(2*a+.8)*t+.0035*np.sin(3*a+2+4*t)*np.sin(np.pi*np.clip(t,0,1)); wr=.0016*np.sin(a*5+6*t)*np.sin(t*9+a*2)+.0011*np.sin(a*11-5*t)*np.sin(np.pi*np.clip(t*1.6,0,1)); d=nrm((B-BC)*[1,0,1]); up=np.clip((t-.5)/.25,0,1)[...,None]; n=nrm(d*(1-up)+np.array([0,1.,0])*up); return q+np.stack([0*y,y,0*y],-1)+n*(wr+o)[...,None],n
def brim(a,u,o=0.):
    "u: 0 at the band, 1 at the edge. It sags before and behind, is pressed up a little at the sides, and no two hands' breadths of it are alike"
    a=np.asarray(a,float);u=np.asarray(u,float); i=(a/(2*np.pi)*HN)%HN; j=i.astype(int); f=(i-j)[...,None]; B=BAND[j%HN]*(1-f)+BAND[(j+1)%HN]*f; d=nrm((B-BC)*[1,0,1]); w=.060+.003*np.cos(2*a); sag=-.30+.16*np.cos(2*a+np.pi)+.07*np.sin(3*a+.6)+.045*np.sin(5*a+2.1)-.05*np.cos(a); y=w*(sag*u**1.35+.10*u+.05*np.sin(7*a+1)*u**3); r=w*u*(1-.035*np.sin(4*a)*u)
    return B+d*r[...,None]+np.stack([0*y,y+o,0*y],-1)
def boonie(k):
    A,T=np.meshgrid(np.arange(HN)/HN*2*np.pi,np.linspace(0,1,22)**.9,indexing='ij'); P=hatpoint(A,T)[0]; m=grid(P,cu=True); uv=np.stack([A*.085,T*.15],-1).reshape(-1,2);
    def corner(m,uv,per): U=uv[m[1]]; w=U[:,:,0]; U=U.copy(); far=np.ptp(w,axis=1)>per/2; U[far,:,0]=np.where(w[far]<per/2,w[far]+per,w[far]); return U
    # the top is a round piece of its own, so that the pattern does not run together in the middle
    t=T.reshape(-1)[m[1]].mean(1); top=t>.56; U=corner(m,uv,2*np.pi*.085); U[top]=(P.reshape(-1,3)[m[1][top]][:,:,[0,2]]-BC[[0,2]])*[1,-1]+[.9,.4]; E=np.stack([np.abs(T-.56)*.13,A*.085,2+0*A],-1).reshape(-1,3); k.add('hat',(np.concatenate([m[0],E],1),m[1]),'cover','head',uv=U)
    u=np.array([0,.14,.28,.42,.56,.70,.84,.95,1.]); A,Uu=np.meshgrid(np.arange(HN*2)/HN*np.pi,u,indexing='ij'); up=brim(A,Uu,.0016+.0011*np.sqrt(np.clip(1-Uu**8,0,1))); lo=brim(A,Uu,-.0016-.0011*np.sqrt(np.clip(1-Uu**8,0,1)))[:,::-1]; G=np.concatenate([up,lo],1); m=grid(G,cu=True); r=np.concatenate([Uu,2.06-Uu[:,::-1]],1); aa=np.concatenate([A,A],1); uv=np.stack([aa*.115,r*.06+.3],-1).reshape(-1,2); E=np.stack([(1-np.concatenate([Uu,Uu[:,::-1]],1))*.06,aa*.115,2+0*aa],-1).reshape(-1,3); k.add('brim',orient((np.concatenate([m[0],E],1),m[1]),BC-[0,.02,0]) if 0 else (np.concatenate([m[0],E],1),m[1]),'cover','head',uv=corner(m,uv,2*np.pi*.115))
    a=np.arange(144)/144*2*np.pi; q,n=hatpoint(a,np.full(144,.14),.0006); b=np.abs(np.sin(a*9))**.6*.0022; n=nrm(n*[1,0,1]); k.add('hatband',strap(q+n*b[:,None],n,.021,.0016,True),'web','head')
    for s in(1,-1):
        for da in(-.16,.16): q,n=hatpoint(np.array([s*np.pi/2+da]),np.array([.40]),.0002); k.add('vent',turnto(lathe([(.0022,0),(.0046,0),(.0050,.0009),(.0042,.0017),(.0026,.0015),(.0022,0)],14),q[0],n[0]),'steel','head')
    # the cord hangs under his jaw
    for s in(1,-1): A_,N=drape(HB,[brim(np.array([s*1.50]),np.array([.06]),-.003)[0],[s*.082,1.735,.072],[s*.080,1.690,.080],[s*.070,1.640,.085],[s*.040,1.607,.110],[s*.012,1.592,.130]],.0030,26,3); A_[0]=brim(np.array([s*1.50]),np.array([.06]),-.003)[0]; k.add('cord',tube(A_,.0016,6),'black','head')
    q,n=near(HB,[0,1.589,.136],.005); k.add('toggle',turnto(xf(cyl(.0055,-.010,.010,12,axis='y'),t=(0,-.004,0)),q,n),'polymer','head'); k.add('cordend',tube(spline([q+[0,-.010,0],q+[.003,-.03,.004],q+[-.004,-.048,.003]],8),.0015,5),'black','neck')
# ---------- light rig ----------
def rig(k):
    th=.013; O=panel(k,1,1.165,1.300,.300,.285,.012,.02,th,'front'); k.add('pals',strap(*map(np.array,zip(*[onfront(x,1.290,th+.0005) for x in np.linspace(-.13,.13,15)])),.022,.0019),'web','chest')
    def pouch(x,y,w,h,d,lid=True,name='pouch',mat='cordura'):
        p,n=onfront(x,y,th+.001); f=basis(n); k.add(name,xf(soft(w,h,d,.010,.004,9,11),f,p),mat,'chest')
        if lid: k.add('flap',xf(soft(w+.005,h*.40,d*.45,.010,.003,9,7),f,p+f@np.array([0,h*.31,d*.62])),mat,'chest'); k.add('flapstrap',xf(box(.020,h*.44,.0019,(0,h*.13,d*1.07+.004),.0007,1),f,p),'web','chest'); k.add('flapbuckle',xf(box(.025,.020,.007,(0,-h*.05,d*1.07+.004),.0025),f,p),'polymer','chest')
        return p,f
    for x in(-.030,.040): # magazines for the long rifle, two single pouches with a pull each
        p,f=pouch(x,1.222,.062,.118,.030);
    pouch(-.108,1.226,.076,.100,.034,name='utility'); p,f=pouch(.115,1.232,.060,.112,.036,False,'rangepouch')
    k.add('rangefinder',xf(merge(box(.046,.050,.030,(0,.050,.019),.007,3),xf(cyl(.0105,.072,.080,16,axis='y'),t=(.010,0,.022)),xf(cyl(.0075,.072,.079,14,axis='y'),t=(-.012,0,.022))),f,p),'rubber','chest'); k.add('pouchweb',xf(box(.018,.050,.0016,(0,.045,.0375),.0006,1),f,p),'web','chest')
    # a strap round the ribs and two over the shoulders, crossed behind
    a=np.arange(72)/72*2*np.pi; a=(a+np.pi)%(2*np.pi)-np.pi; q=ring(1.215,.0095)[0]; ix=sorted([i for i in range(72) if abs(a[i])>.86],key=lambda i:a[i]%(2*np.pi)); S=spline(q[ix],70); nn=nrm((S-[0,1.215,.02])*[1,0,1]); k.add('ribs',strap(S,nn,.038,.0026),'web','chest'); i=20; k.add('ribbuckle',xf(merge(box(.040,.046,.008,(0,0,.005),.003),box(.010,.050,.011,(.012,0,.005),.003)),basis(nn[i]),S[i]),'polymer','chest')
    k.shl={}
    for s in(1,-1):
        C=spline([onfront(s*.112,1.285,.012)[0],onfront(s*.100,1.37,.004)[0],[s*.092,1.44,.11],[s*.092,1.50,.075],[s*.092,1.535,.030],[s*.088,1.53,-.02],[s*.075,1.49,-.07],onfront(s*.045,1.42,.0,-1)[0],onfront(0,1.345,.002,-1)[0],onfront(-s*.055,1.27,.0,-1)[0],[-s*.10,1.222,-.13]],52); Q=[];NN=[]
        for c in C: b,n,_,_=TB.find_nearest(Vector(c)); b=np.array(b);n=np.array(n); n=n if n@(c-b)>-.02 else n; Q.append(b+n*.0105);NN.append(n)
        Q=np.array(Q);NN=np.array(NN)
        for _ in range(8): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4; NN[1:-1]=(NN[:-2]+2*NN[1:-1]+NN[2:])/4
        for i_,c in enumerate(Q): b,n,_,_=TB.find_nearest(Vector(c)); d=(c-np.array(b))@np.array(n); Q[i_]=c+np.array(n)*max(0,.0085+(.0032 if s<0 and abs(Q[i_,0])<.05 and Q[i_,2]<0 else 0)-d)
        w=.021; i0,i1=6,30; k.add('shoulder',sweep(Q[i0:i1],NN[i0:i1],[(-w,0),(-w-.0015,.004),(-w+.004,.0078),(0,.0092),(w-.004,.0078),(w+.0015,.004),(w,0),(0,-.001)]),'cordura','chest',hi=1); k.add('shweb',strap(Q+NN*np.interp(np.arange(len(Q)),[i0-2,i0+2,i1-3,i1+1],[0,.0095,.0095,0])[:,None],NN,.025,.0021),'web','chest')
        i=4; f=np.stack([nrm(np.cross(Q[i+1]-Q[i-1],NN[i])),nrm(Q[i+1]-Q[i-1]),NN[i]],1); k.add('buckle',xf(merge(box(.034,.024,.007,(0,0,.005),.0025),box(.037,.005,.009,(0,-.011,.006),.002)),f,Q[i]),'polymer','chest'); k.shl[s]=(Q,NN)
    q,n=onfront(0,1.345,.012,-1); k.add('crosspatch',xf(soft(.062,.050,.006,.010,.001,7,7),basis(n),q),'cordura','chest')
# ---------- belt, pouches and the rolled mat ----------
def hips(k):
    belt(k)
    p,R=sidepouch(k,1.62,.975,.062,.150,.050,o=.020,b='hips',name='canpouch',r=.014,flap=False) # the suppressor, in a sleeve on his left
    for (q,mt),m in __import__('gun').rifle().items():
        if q=='can': k.add('can',xf((np.stack([m[0][:,0],m[0][:,2]-.915,m[0][:,1]-.022],1),m[1][:,::-1]),R,p+R@np.array([0,.020,.026])),'gunmetal','hips')
    k.add('canband',xf(box(.065,.018,.002,(0,.045,.0535),.0007,1),R,p),'web','hips')
    sidepouch(k,.95,.985,.058,.100,.038,o=.020,b='hips',name='smokepouch',r=.014); sidepouch(k,-1.75,.975,.105,.135,.042,o=.020,b='hips',name='utility',r=.016); sidepouch(k,-.62,.99,.085,.085,.030,o=.020,b='hips',name='kit',r=.012)
    # foam mat, rolled, in two straps behind him
    c=np.array([0,1.105,-.185]); q=TB.ray_cast(Vector((0,1.105,-.6)),Vector((0,0,1)))[0]; r0=.056; c[2]=q[2]-r0-.016; L=.215; n=150; f=np.linspace(0,2*np.pi*4.3,n); r=.010+(r0-.010)*f/f[-1]; r*=1+.018*np.sin(f*2.2+1); sp=np.stack([r*np.cos(f+2.2),r*np.sin(f+2.2)],1); t=nrm(np.gradient(sp,axis=0)); nn=np.stack([t[:,1],-t[:,0]],1); h=.0040
    sec=np.concatenate([sp+nn*h,(sp-nn*h)[::-1]]); xs=np.array([-L,-L+.002,-.14,-.075,0,.075,.14,L-.002,L]); sq=np.array([1,1,1,1,1,1,1,1,1.]); G=np.array([np.column_stack([np.full(len(sec),x),c[1]+sec[:,0]*g*(1-.035*np.exp(-((abs(x)-.105)/.03)**2)),c[2]+sec[:,1]*g*(1-.035*np.exp(-((abs(x)-.105)/.03)**2))]) for x,g in zip(xs,sq)]); m=grid(G,cv=True); N=2*n; cap=[]
    for i in range(n-1): a,b,d,e=i,i+1,N-2-i,N-1-i; cap+=[[a,d,b],[a,e,d]]
    cap=np.array(cap); o=(len(xs)-1)*N; k.add('mat',(m[0],np.concatenate([m[1],cap,cap[:,::-1]+o])),'foammat','hips')
    for x in(-.105,.105):
        a=np.linspace(0,2*np.pi,41)[:-1]; P=np.column_stack([np.full(40,x),c[1]+np.cos(a)*(r0+.0035),c[2]+np.sin(a)*(r0+.0035)]); k.add('matstrap',strap(P,P-[x,c[1],c[2]],.025,.0022,True),'web','hips'); P=spline([[x,c[1]-.010,c[2]+r0+.004],[x,c[1]-.045,c[2]+r0+.006],[x,1.035,c[2]+r0-.002],[x,1.0,c[2]+r0+.004]],9); k.add('mathang',strap(P,np.tile([0,0,-1.],(9,1)),.025,.0022),'web','hips'); k.add('matbuckle',xf(box(.034,.026,.007,(0,0,.003),.0025),basis((0,.35,-1)),[x,c[1]+.018,c[2]-r0-.002]),'polymer','hips')
