# The armies of 1812: shakos, bearskins, coats and their facings, cross-belts, packs; and all the clothes of every age.
from kit_f import *
RK=('sword','eagle')
def rosette(p,c,n,r,rings,m='felt'):
    n=nrm(np.asarray(n,float)); s=nrm(np.cross([0,1,0],n)); t=np.cross(n,s); R_=np.array([q[0] for q in rings]); C_=np.array([G.hexc(q[1]) for q in rings])
    def f(u,v): rr=r*v*(1+.025*sin(u*2*pi*16)*sm(.6,1,v)); return np.asarray(c)+np.outer(cos(u*2*pi)*rr,s)+np.outer(sin(u*2*pi)*rr,t)+np.outer(.003*(1-v)+.0012*np.abs(sin(v*pi*3)),n)
    def col(H): v=np.hypot((H.V-c)@s,(H.V-c)@t)/r; i=np.clip(np.searchsorted(-R_,-v,side='right')-1,0,len(R_)-1); return C_[i]*1.7
    p.both(f,64,24,12,2,(6*r,1.6*r),I[m],out=np.asarray(c)-n,col=col,tint=0)
def tuft(p,c,h,r,tip=None,m='crest',tint=2,wid=1.,lean=(0,0,0),n=1,key=None):
    c=np.asarray(c,float)
    def f(u,v,k): th=u*2*pi; rr=r*sin(np.minimum(1,v*1.15+.14)*pi*.93)**.7*(1+k*(.5*(G.noise(V3(cos(th)*4,sin(th)*4,v*h*30)+c,1.,3)-.5)+.5*(G.noise(V3(cos(th)*11,sin(th)*11,v*h*30)+c,1.,2)-.5))); return c+V3(sin(th)*rr*wid,h*v,cos(th)*rr)+np.outer(v**2,lean)
    q=Part('t'); q.both(lambda u,v:f(u,v,1.),70,70,8,6,(2*pi*r,h),I[m],out=c+[0,h/2,0]); q.both(lambda u,v:f(u,v,0),8,6,8,6,(2*pi*r,h),I[m],out=c+[0,h/2,0],key=key); p.hi.append(q.hi[0]); p.lo.append((*q.lo[1][:4],p.bone,tint)); H=p.hi[-1]; p.lo[-1][0].N=q.lo[1][0].N
def cords(p,pts,r=.004,m='cord',tint=5,mv=10,twist=14,lo=True):
    """plaited cord: two strands twisted together"""
    f,L=G.line(pts); t=np.linspace(0,1,max(80,int(L/.0018))); P_,T,A,B=G.frames(f(t)); k=max(6,int(L/.012))
    for g in(0,pi): a=t*k*2*pi+g; sweep(p,P_+A*(cos(a)*r*.55)[:,None]+B*(sin(a)*r*.55)[:,None],r*.62,I[m],lo=False,nv=len(t),nu=7,tint=tint)
    if lo: q=Part('x',bone=p.bone); sweep(q,pts,r*1.1,I[m],mu=4,mv=mv,nv=8,tint=tint,dens=.8,key='cord',av=.5); p.lo+=q.lo
def chin(p,H,m='brass'):
    for g in(1,-1):
        c=cat([H.p(g*1.35,1.705,1,.002),[g*.088,1.64,.085],[g*.068,1.585,.115],[g*.03,1.553,.158],[0,1.55,.166]],6); f,L=G.line(c); q=Part('x',bone=p.bone); sweep(q,c,[(-.0062,-.001),(.0062,-.001),(.0062,.0016),(-.0062,.0016)],I[m],mu=4,mv=8,nv=30,up=[0,1,.3,0],key='chin'+p.name); p.lo+=q.lo; p.hi+=q.hi
        for i in range(24): a=f(np.linspace(i/24,(i+1.25)/24,5)); sweep(p,a+nrm(a.mean(0)-[0,1.62,.05])*.0012,[(-.0068,-.001),(.0068,-.001),(.005,.0016),(-.005,.0016)],I[m],lo=False,nv=5,nu=16,up=[0,1,.3,0],caps=False)
def badge(p,H,y,w,h,m,kind='sun',out=.005):
    """a stamped plate of plain ornament: rays and a grenade, no real device"""
    def f(u,v):
        x=u*2-1; z=v*2-1; 
        if kind=='sun': a=np.arctan2(z,x); R=np.maximum(np.abs(x),np.abs(z)); k=(.78+.22*np.abs(cos(a*8))) ; sc=1/np.maximum(1e-6,np.hypot(x,z)/np.maximum(R,1e-6)); X=x*sc*k; Z=z*sc*k
        else: X=x*np.where(z<0,np.sqrt(np.maximum(.02,1-z*z*.95)),1-.12*(1-np.abs(x))); Z=z
        r=np.hypot(X,Z); em=.005*sm(.34,.22,r)+.0022*np.abs(sin(np.arctan2(Z,X)*12))*sm(.35,.5,r)*sm(1.05,.8,r)+.006*Ga(X/.10)*sm(.2,.35,Z)*sm(.75,.5,Z); return H.p(X*w/.12,y+Z*h,1,out+em)
    thick(p,f,.0015,70,70,7,7,(w*2,h*2),I[m],out=(0,y,0),inner=.1,edge=(1,1,1,1))
def hats():
    SH=dict(a=.1,df=.118,db=.114,y1=1.9,edge=lambda t:1.7+0*t,rad=lambda t,y:1+.16*sm(1.74,1.9,y),h=0.)
    for nm_,pl in(('shako_fr',0),('shako_ru',1)):
        p=part(nm_,bone=13,cage=.01); H=Helm(**SH); dip=lambda y:0
        thick(p,lambda u,v:H.p(wr(u),mix(1.695,1.9,v),1,.0012*(G.noise(V3(sin(wr(u))*3,v*6,cos(wr(u))*3),1.,2)-.5)*3),.003,160,60,28,5,(.75,.21),I['felt'],I['leather'],out=(0,1.8,.06),tint=6,edge=(0,0,1,0)); p.both(lambda u,v:H.p(wr(u),1.9-.012*(1-v)-.004*Ga((v-.5)/.1),v),120,24,28,3,(.75,.12),I['black'],out=(0,1.5,.06))
        band_=lambda y0,y1,m,o=.0028:thick(p,lambda u,v:H.p(wr(u),mix(y0,y1,v),1,o),.0022,160,8,28,1,(.75,abs(y1-y0)),I[m],out=(0,1.8,.06),edge=(0,0,1,1),inner=.1); band_(1.872,1.904,'black'); band_(1.694,1.717,'black')
        for g in(1,-1): [sweep(p,np.array([H.p(g*pi/2+z*.5,1.875,1,.003),H.p(g*pi/2+z*.25,1.80,1,.003),H.p(g*pi/2,1.715,1,.003)]),[(-.008,-.001),(.008,-.001),(.008,.0018),(-.008,.0018)],I['black'],mu=4,mv=2,up=[0,0,1,0]) for z in(1,-1)]
        pk=lambda u,v:(lambda th,w:H.p(th,1.698)+V3(sin(th)*.060*w*np.maximum(0,cos(th*1.36))**.6,-.034*w**1.3*np.maximum(0,cos(th*1.3)),cos(th)*.060*w*np.maximum(0,cos(th*1.36))**.6))(mix(-1.15,1.15,u),1-v); thick(p,pk,.0025,70,20,16,3,(.26,.065),I['black'],I['leather'],out=(0,1.5,.06),edge=(0,0,1,0)); E=pk(np.linspace(0,1,60),np.zeros(60)); sweep(p,E,.0021,I['brass'] if pl==0 else I['black'],nv=90,mv=16,mu=4)
        badge(p,H,1.79,.040,.046,'brass','sun' if pl==0 else 'shield'); rosette(p,H.p(0.,1.873,1,.007),[0,.1,1],.021,[(1,0xa02a22),(.68,0xe8e2d4),(.38,0x27458a)] if pl==0 else [(1,0x1a1a18),(.72,0xb0702c),(.5,0x1a1a18)]); chin(p,H)
        for g in(1,-1): rosette(p,H.p(g*1.35,1.708,1,.006),[g,0,.3],.0155,[(1,0xb0802f),(.5,0xb0802f)],'brass')
        cd=part(nm_+'_cord',bone=13,cage=.008,tint=5)
        if pl:
            for k in(0,.010): t=np.linspace(-1.5,1.5,40); cords(cd,H.p(t,1.868-.085*cos(t*.95)**2-k,1.,.007),.0036,mv=14)
            for g in(1,-1): cords(cd,cat([H.p(g*1.5,1.868,1,.007),H.p(g*1.52,1.80,1,.02),H.p(g*1.5,1.74,1,.03)],6),.0036,mv=5); [tuft(cd,H.p(g*1.5+z*.09,1.74,1,.028)-[0,.045,0],.045,.009,m='cord',tint=5,key='tas') for z in(1,-1)]
            tuft(part('plume_ru',bone=13,cage=.02,tint=2),[0,1.9,.188],.27,.021)
        else: tuft(part('pompon_fr',bone=13,cage=.015,tint=2),[0,1.897,.185],.05,.024,m='wool')
    # bearskin cap
    p=part('bearskin',bone=13,cage=.03,tint=6); H=Helm(a=.104,df=.122,db=.12,y1=1.885,h=.11,edge=lambda t:1.692+0*t,rad=lambda t,y:1+.20*sm(1.7,1.84,y)-.05*sm(1.9,2,y)); bear_=lambda u,v,k:(lambda th,s:H(th,s,.006+k*(.019*(G.noise(V3(sin(th)*7,s*2.6,cos(th)*7),1.,4,.6)-.35)+.013*(G.noise(V3(sin(th)*34,s*5,cos(th)*34),1.,2)-.5)))-V3(0*th,k*.010*G.noise(V3(sin(th)*9,s*3,cos(th)*9),1.,2),0*th))(wr(u),2*(1-v))
    q=Part('t'); q.both(lambda u,v:bear_(u,v,1),260,220,4,4,(.85,.36),I['bearskin'],out=(0,1.85,.06)); q.both(lambda u,v:bear_(u,v,.35),8,8,30,13,(.85,.36),I['bearskin'],out=(0,1.85,.06)); p.hi.append(q.hi[0]); p.lo.append((*q.lo[1][:4],13,6))
    f_=part('bear_fit',bone=13,cage=.01); badge(f_,H,1.775,.054,.056,'brass','sun',.016); tuft(f_,[.145,1.85,.075],.20,.019,key='plg'); t=np.linspace(0,1,40)
    for k in(0,.011): cords(f_,H.p(mix(1.5,-.2,t),1.905-.085*t-k,1,.022),.004,mv=12)
    for k in(0,1): cords(f_,cat([H.p(-.95,1.86,1,.02),[-.135,1.83,.10+k*.02],[-.131,1.79,.095+k*.02]],5),.0034,mv=4); tuft(f_,[-.131,1.735-k*.01,.095+k*.02],.055,.011,m='cord',tint=5,key='tas2')
    chin(f_,H)
    # cuirassier: steel cap, fur turban, brass comb with a black mane, peak, red plume
    p=part('cuir_helm',bone=13,cage=.014); H=Helm(h=.108,y1=1.712,a=.104,df=.121,edge=lambda t:1.69+0*t); dome_(p,H,'gunsteel',n=(150,90,26,8)); pk=lambda u,v:(lambda th,w:H.p(th,1.692)+V3(sin(th)*.050*w*np.maximum(0,cos(th*1.4))**.6,-.016*w,cos(th)*.050*w*np.maximum(0,cos(th*1.4))**.6))(mix(-1.1,1.1,u),1-v); thick(p,pk,.0025,60,16,14,2,(.24,.055),I['black'],I['leather'],out=(0,1.5,.06),edge=(0,0,1,0)); sweep(p,pk(np.linspace(0,1,50),np.zeros(50)),.0024,I['brass'],nv=80,mv=14,mu=4); nk=lambda u,v:(lambda th,w:H.p(th,1.692)+V3(sin(th)*w,-w*.9,cos(th)*w))(mix(2.,2*pi-2.,u),.034*sm(2.,2.7,np.minimum(mix(2.,2*pi-2.,u),2*pi-mix(2.,2*pi-2.,u)))*(1-v)); thick(p,nk,.002,60,12,12,1,(.26,.04),I['gunsteel'],out=(0,1.8,.0),edge=(0,0,1,0))
    tb=lambda u,v,k:(lambda th,a:H.p(th,1.713+.022*sin(a),1,.002+.014*cos(a)+k*.011*(G.noise(V3(sin(th)*9,a*1.1,cos(th)*9),1.,4,.6)-.4)))(wr(u),(v-.5)*pi); q=Part('t'); q.both(lambda u,v:tb(u,v,1),260,40,4,4,(.8,.07),I['bearskin'],out=(0,1.71,.06)); q.both(lambda u,v:tb(u,v,.3),8,4,26,4,(.8,.07),I['bearskin'],out=(0,1.71,.06)); p.hi.append(q.hi[0]); p.lo.append((*q.lo[1][:4],13,0))
    Rr=lambda t,o=0.:(lambda a:V3(0*a,H.y1+(H.h+o)*sin(a),H.zc+(np.where(cos(a)>0,H.df,H.db)+o)*cos(a)))(mix(.25,2.75,np.asarray(t,float)))
    def comb(u,v): # u round the section, v along
        a=u*2*pi; h=.062*sm(-.2,.3,v)*(1-.35*v); b0=Rr(v,.0); n=nrm(b0-[0,H.y1,H.zc]); y=(1-cos(a))/2; return b0+n*((y*h-.004)[:,None])+np.outer(sin(a)*.0085*(1-.35*y),[1,0,0])+n*(.002*np.abs(sin(v*pi*22))*sm(.3,.8,y))[:,None]
    p.both(comb,40,160,8,14,(.14,.33),I['brass'],out=(0,1.72,.06)); tuft(p,Rr(0.02,.05),.035,.011,key=None); H.C=comb
    for g in(1,-1): dome(p,H.p(g*pi/2,1.718,1,.016),[g,0,0],.018,I['brass'],lo=True,sides=14)
    chin(p,H); q=part('cuir_mane',bone=13,cage=.02,tint=6); r=lambda v:Rr(mix(.12,1.,np.minimum(1,v*1.0)),.052*(1-.4*v)); tail=cat([[0,1.875,.05],[0,1.868,-.01],[0,1.80,-.085],[0,1.68,-.118],[0,1.55,-.128],[0,1.42,-.135]],8); ft,_=G.line(tail); tip=cat([[0,1.90,.05],[0,1.905,-.04],[0,1.84,-.13],[0,1.68,-.165],[0,1.53,-.172],[0,1.36,-.165]],8); fe,_=G.line(tip); brush(q,ft,fe,.016,.03,'horsehair',nt=260,mu=14,wave=.9); q=part('cuir_plume',bone=13,cage=.02,tint=2); tuft(q,[.112,1.74,.05],.24,.015)
    # bicorne worn across
    p=part('bicorne',bone=13,cage=.012); W0=.235
    def sd(g):
        def f(u,v): x=(u*2-1)*W0; q=np.sqrt(np.maximum(0,1-(x/W0)**2)); top=1.712+.155*q**.75+.010*sin(u*7+g)+.006*sin(u*19); y=mix(1.690+.032*(1-q),top,v); return V3(x,y,.06+g*((.128*q+.010)*(1-.55*v*v)+.012*sin(v*pi)*q)+.006*sin(u*9+v*2)*v)
        return f
    for g in(1,-1): thick(p,sd(g),.004,140,50,20,6,(.56,.18),I['felt'],I['felt'],out=(0,1.76,.06),tint=6,edge=(0,0,0,1)); sweep(p,sd(g)(np.linspace(0,1,80),np.full(80,.992)),.0032,I['cord'],nv=160,mv=20,mu=4,tint=6)
    p.both(lambda u,v:sd(1)(u,1+0*u)*(v)[:,None]+sd(-1)(u,1+0*u)*(1-v)[:,None]-np.outer(.02*sin(v*pi),[0,1,0]),60,10,20,2,(.5,.1),I['felt'],out=(0,1.4,.06),tint=6); F_=sd(1); q=F_(np.array([.36]),np.array([.62]))[0]; rosette(p,q+[0,0,.005],[-.12,.3,1],.027,[(1,0xa02a22),(.68,0xe8e2d4),(.38,0x27458a)]); strap(p,F_(np.full(8,.36),np.linspace(.15,.66,8))+[0,0,.005],.009,.0022,I['gold'],up=[1,0,0,0],mv=3); dome(p,F_(np.array([.36]),np.array([.15]))[0]+[0,0,.006],[0,0,1],.006,I['gold'])
def limbs(pose,g): return [np.array(q,float) for q in mh.ARMS['rifle' if pose=='rifle' else 'shield'][g]]
def facings(W,cloth,pose,sfx,lapel,straps=True):
    """collar, cuffs, lapels, buttons, shoulder straps, turnbacks: each its own piece so that each army gets its colours"""
    bC=G.Bvh(cloth.V,cloth.F); T=cloth
    c=part('collar'+sfx,bone='trunkh',cage=.01,tint=3)
    def cl(u,v): t=mix(.13,2*pi-.13,u); y=mix(1.487,1.549,v)-.012*sm(.2,1,cos(t)); return V3(sin(t)*(.086-.011*v),y+.012*sm(0,-1,cos(t)),.022+.018*v+cos(t)*(.095-.006*v))
    thick(c,cl,.0035,110,20,20,2,(.55,.065),I['broad'],out=(0,1.5,.03),inner=.3); E=np.concatenate([cl(np.zeros(8),np.linspace(0,1,8)),cl(np.linspace(0,1,60),np.ones(60)),cl(np.ones(8),np.linspace(1,0,8))]); sweep(c,E,.0016,I['cord'],lo=False,nv=160,tint=3)
    s=part('stock'+sfx,bone='trunkh',cage=.01); t=np.linspace(-2.2,2.2,40); sweep(s,V3(sin(t)*.067,1.530+.004*cos(t),.036+cos(t)*.083),[(-.017,-.003),(.017,-.003),(.015,.003),(-.015,.003)],I['black'],up=[0,1,0,0],mv=14,mu=4)
    k=part('cuffs'+sfx,bone='arm',cage=.012,tint=3)
    for g in(1,-1):
        Sh,E_,Wr=limbs(pose,g); d=nrm(Wr-E_); ca=T.X['a']>.3 if 'a' in T.X else np.ones(len(T.V),bool); M=T.keep((ca&(T.V[:,0]*g>-.3 if pose=='rifle' else T.V[:,0]*g>0))[T.F].all(1)); L=np.linalg.norm(Wr-E_); near=np.linalg.norm(np.cross(M.V-E_,d),axis=1)<.09; M=M.keep(near[M.F].all(1)); R=Around(M,[mix(E_,Wr,.68),mix(E_,Wr,1.02)],[0,0,1] if abs(d[2])<.8 else [0,1,0],far=.085,nt=24,smooth=8); thick(k,lambda u,v:R.on(wr(u),v,.003+.002*sm(.1,0,v)),.003,70,24,12,3,(.27,.09),I['broad'],out=mix(E_,Wr,.85),edge=(0,0,1,1),bone='armL' if g>0 else 'armR')
        for z in(.25,.6): o=R.on(np.array([pi/2*g]),np.array([z]),.004)[0]; dome(k,o,o-mix(E_,Wr,.68+.34*z),.0062,I['brass'])
    def onc(x,y,o): # a point on the front of the coat
        x,y=np.broadcast_arrays(np.asarray(x,float),np.asarray(y,float)); k_,t_,_=bC.ray(V3(x,y,.5+0*x),[0,0,-1],.6); z=np.where(k_>=0,.5-t_,np.nan); z=np.where(np.isnan(z),W.on(np.arctan2(x,.12),y)[:,2],z); return V3(x,y,z+o)
    th=lambda u,v,o:W.on(u,v,o)
    b=part('buttons'+sfx,bone='trunk',cage=.008)
    if lapel:
        l=part('lapels'+sfx,bone='trunk',cage=.012,tint=5)
        for g in(1,-1):
            wd=(lambda v:mix(.60,.34,v**.8)+.06*sin(v*pi)) if lapel=='closed' else (lambda v:mix(.60,.62,v)); inn=(lambda v:0*v+.02) if lapel=='closed' else (lambda v:mix(.05,.42,sm(.25,1.,v)))
            f=lambda u,v:W.on(g*mix(inn(1-v),wd(1-v),u),mix(1.09 if lapel=='closed' else 1.13,1.458,v),.0055+.0035*sin(u*pi)**.5); thick(l,f,.0025,40,90,5,8,(.10,.37),I['broad'],out=(0,1.25,0),edge=(1,1,1,1),inner=.1,key='lap'); sweep(l,f(np.ones(40)*.985,np.linspace(0,1,40)),.0016,I['cord'],lo=False,nv=90,tint=3); [dome(b,f(np.array([.84]),np.array([.04+i*.152]))[0],W.on(g*.5,1.2)*[1,0,1]-[0,0,.03],.0072,I['brass'],lo=True,sides=12) for i in range(7)]
    else:
        for i in range(7):
            for g in(1,-1): o=W.on(np.array([g*mix(.24,.42,i/6)]),np.array([1.09+i*.058]),.004)[0]; dome(b,o,o*[1,0,1]-[0,0,.03],.0072,I['brass'],lo=True,sides=12)
    if straps:
        q=part('straps'+sfx,bone='sh',cage=.01,tint=3)
        for g in(1,-1): x=np.linspace(.085,.178,10)*g; k_,t_,_=bC.ray(V3(x,0*x+1.9,0*x-.003),[0,-1,0],.8); y=1.9-t_; strap(q,V3(x,np.where(k_>=0,y,1.46)+.003,0*x-.003),.046,.003,I['broad'],up=[0,0,1,0],mv=4); dome(q,[g*.095,np.where(k_>=0,y,1.46)[1]+.006,-.003],[0,1,0],.006,I['brass'])
        q=part('epaulettes'+sfx,bone='sh',cage=.02,tint=2)
        for g in(1,-1):
            x=np.linspace(.09,.200,12)*g; k_,t_,_=bC.ray(V3(x,0*x+1.9,0*x-.003),[0,-1,0],.8); y=np.where(k_>=0,1.9-t_,np.nan); y=np.interp(np.arange(12),np.arange(12)[~np.isnan(y)],y[~np.isnan(y)]); y[-3:]=y[-4]-.004*np.arange(1,4); strap(q,V3(x[:9],y[:9]+.004,0*x[:9]-.003),.052,.005,I['wool'],up=[0,0,1,0],mv=4); c0=np.array([g*.172,y[7]+.008,-.003]); R_=lambda a:np.stack([g*(.012+.044*cos(a)),0*a-.004*cos(a),.062*sin(a)],1); a=np.linspace(-1.85,1.85,50); cords(q,c0+R_(a),.0085,'wool',2,mv=10); q.both(lambda u,v:c0+R_(mix(-1.85,1.85,u))*v[:,None]+[0,.004,0],40,10,10,2,(.2,.06),I['wool'],out=c0-[0,.2,0])
            hi=Part('h'); fr=lambda u,v,k:(lambda a:c0+R_(a)*1.06+np.stack([g*cos(a)*(.008+.012*v),-.062*v-.006*cos(a)*v,.3*.02*sin(a)*v],1)*1.+(k*.0032*np.abs(sin(a*34))[:,None]*np.stack([g*cos(a),0*a,sin(a)],1)))(mix(-1.85,1.85,u)); hi.both(lambda u,v:fr(u,v,1),300,20,4,4,(.24,.065),I['cord'],out=c0,tint=2); hi.both(lambda u,v:fr(u,v,.5),8,8,14,2,(.24,.065),I['cord'],out=c0,tint=2,key='epf'); q.hi.append(hi.hi[0]); q.lo.append((*hi.lo[1][:4],'sh',2)); H2=hi.hi[0].copy().flip(); q.hi.append(H2)
    return onc
def tails(W,sfx,L=.33,long_=False,ride=False):
    p=part('tails'+sfx,bone='skirt',cage=.014,tint=1); S=SKW(W,1.0,.008)
    for g in(1,-1):
        L_=L+(.18 if long_ else 0); f=lambda u,v:(lambda t,w:S(t,1.03-L_*w,.98)*np.array([1,1,1.])+V3(sin(t),0*t,cos(t))*(.010*sin(u*9+w*3)*w+.004)[:,None]-V3(sin(t)*.05*w*(1-u),0*t,0*t))(g*mix(1.9-.0+.25*(1-v)**1.2,pi+.04,u),1-v); thick(p,f,.003,60,60,7,6,(.2,L_),I['broad'],I['broad'],out=(0,.9,.1),edge=(1,0,1,0),key='tail'); tb_=part('turnbacks'+sfx+('L' if g>0 else 'R'),bone='skirt',cage=.014,tint=3); tf=lambda u,v:f(mix(.999,mix(.35,.72,v),u),v*.96+.01)+V3(sin(mix(2,pi,u))*.0045*g,0*u,-.0045-0*u); thick(tb_,tf,.0025,30,50,4,5,(.10,L_),I['broad'],out=(0,.9,.1),edge=(1,1,1,1),inner=.1,key='tb'); tuft(tb_,f(np.array([.8]),np.array([.07]))[0]+[0,-.01,-.012],.02,.008,m='wool',tint=5,key='tbk'); dome(p,W.on(np.array([g*2.9]),np.array([1.035]),.010)[0],[g*.2,0,-1],.0072,I['brass'],lo=True)
def belts(W,cloth,sfx):
    """cartridge-box and short-sword belts crossing on the chest"""
    p=part('crossbelts'+sfx,bone='trunk',cage=.01,tint=5); b=G.Bvh(cloth.V,cloth.F)
    for g,o,z in((1,.0035,.155),(-1,.0065,.150)):
        # a loop: over shoulder g, down across the chest to the other hip, and up the back
        fx=lambda t:0; n=120; a=np.linspace(0,2*pi,n); nrm_=nrm(np.array([g*.72,-.0,0])+np.array([0,.62,0])); # the belt lies in a tilted plane through the trunk
        c=np.array([g*.0,1.262,.005]); u1=np.array([0,0,1.]); u2=nrm(np.cross(nrm(np.array([g*.80,.50,0]))*0+nrm(np.array([g*-.86,.50,0])),u1)); u2=u2 if u2[1]>0 else -u2; D=np.outer(cos(a),u1)+np.outer(sin(a),u2); k,t,_=b.ray(c+D*.45,-D,.45); R=np.where(k>=0,.45-t,np.nan); R=np.interp(np.arange(n),np.arange(n)[~np.isnan(R)],R[~np.isnan(R)]); 
        for _ in range(40): R=np.maximum(R,(np.roll(R,1)+np.roll(R,-1))/2*.9995)
        for _ in range(3): R=(R*2+np.roll(R,1)+np.roll(R,-1))/4
        q=c+D*(R+o)[:,None]; N_=D; w=.030; A=np.cross(u1,u2)
        thick(p,lambda u,v:(lambda f:f+np.outer((v-.5)*2*w,A))(np.stack([np.interp(u,np.linspace(0,1,n),q[:,j]) for j in range(3)],1)),.003,200,8,26,1,(1.25,2*w),I['buff'],out=c,edge=(0,0,1,1),inner=.1); [sweep(p,q+A*w*.84*s_+D*.0006,.0006,I['cord'],lo=False,nv=240,nu=5,loop=True) for s_ in(1,-1)]
        if g<0: o_=q[np.argmin(np.abs(a-1.9*0-.02))]; pl=part('beltplate'+sfx,bone='trunk',cage=.008); y_=q[2]; thick(pl,lambda u,v:y_+np.outer((u-.5)*.046,nrm(np.cross(A,[0,0,1.])))+np.outer((v-.5)*.050,A)+[0,0,.004]+np.outer(.003*Ga(np.hypot(u-.5,v-.5)/.2),[0,0,1]),.0015,24,24,2,2,(.05,.05),I['brass'],out=(0,1.25,0),inner=.1)
    q=part('boxes'+sfx,bone='skirt',cage=.012); 
    def box(c,s,m,r=.3,R=None,lid=0.):
        def f(u,v): a=u*2*pi; P_=(1-r)+r; e=.28; x=np.sign(cos(a))*np.abs(cos(a))**e; z=np.sign(sin(a))*np.abs(sin(a))**e; k=np.interp(v,[0,.03,.08,.92,.97,1],[.0,.93,1,1,.93,.0]); y=np.interp(v,[0,.03,.08,.92,.97,1],[-1,-1,-.94,.94,1,1]); q_=V3(x*k*s[0],y*s[1],z*k*s[2]); q_=q_ if R is None else q_@R.T; return np.asarray(c)+q_
        q.both(f,80,60,8,5,(2*(s[0]+s[2])*2,2*s[1]+2*s[2]),I[m],out=c,cu=[0,.065,.185,.25,.315,.435,.565,.685,.75,.815,.935,1],cv=[0,.03,.09,.91,.97,1])
    Ry=G.nrm; rot=mh.rot(np.array([0,1.,0]),.75); box([-.135,.945,-.125],[.098,.060,.032],'black',R=rot); d=rot@np.array([0,0,-1.]); fl=lambda u,v:np.array([-.135,.945,-.125])+(V3((u-.5)*.202,mix(-.045,.064,v),0*u-.036-.004*sin(v*pi))@rot.T); thick(q,fl,.003,40,40,4,4,(.2,.11),I['black'],out=[-.135,.945,-.125],edge=(1,1,1,0),inner=.1); rosette(q,fl(np.array([.5]),np.array([.45]))[0]+d*.003,d,.022,[(1,0xc09038),(.5,0xc09038)],'brass'); strap(q,fl(np.full(6,.5),np.linspace(.35,-.25,6))+d*.002,.016,.002,I['black'],up=[*(rot@np.array([1.,0,0])),0],mv=2,lo=False)
    f_=cat([[.19,1.0,-.06],[.205,.86,-.1],[.212,.72,-.143]],6); sweep(q,f_,[(cos(t)*.019,sin(t)*.011) for t in np.linspace(0,2*pi,13)[:-1]],I['black'],up=[0,0,1,0],mv=3,mu=6,nv=40,cu=list(np.linspace(0,1,7)),scale=lambda v:1-.25*v); sweep(q,f_[-4:]+[.0005,0,0],[(cos(t)*.0185,sin(t)*.0118) for t in np.linspace(0,2*pi,13)[:-1]],I['brass'],up=[0,0,1,0],mv=1,mu=6,cu=list(np.linspace(0,1,7)),scale=lambda v:.84-.25*v); sweep(q,cat([[.188,1.0,-.06],[.18,1.05,-.045],[.185,1.10,-.03]],5),.0105,I['brass'],mu=6,mv=2,scale=lambda v:.9+.35*Ga((v-.15)/.1)+.3*Ga((v-.95)/.1))
    h=part('haversack'+sfx,bone='skirt',cage=.014); P_=np.array([-.205,.93,.005]); h.both(lambda u,v:(lambda a,k:P_+V3(.030*sin(a)*k-.01*(1-v),mix(-.085,.07,v)+.008*sin(a*3)*(1-v),.075*cos(a)*k))(u*2*pi,np.interp(v,[0,.05,.3,.9,1],[.0,.7,1.08,.9,.2])*(1+.05*sin(u*19+v*9))),60,50,10,5,(.26,.2),I['hemp'],out=P_)
def packs(cloth,sfx):
    p=part('pack'+sfx,bone='trunk',cage=.016); hd='cow'
    def rb(c,s,m,nu=90,nv=60,e=.3,bulge=.0,key=None,tint=0):
        def f(u,v): a=u*2*pi; x=np.sign(cos(a))*np.abs(cos(a))**e; z=np.sign(sin(a))*np.abs(sin(a))**e; k=np.interp(v,[0,.04,.12,.88,.96,1],[.0,.9,1,1,.9,0.]); y=np.interp(v,[0,.04,.12,.88,.96,1],[-1,-.99,-.9,.9,.99,1]); w=1+bulge*(1-y*y)*(1-.5*np.abs(x)); return np.asarray(c)+V3(x*k*s[0],y*s[1],z*k*s[2]*w)
        p.both(f,nu,nv,8,5,(4*(s[0]+s[2]),2*s[1]+2*s[2]),I[m],out=c,cu=[0,.065,.185,.25,.315,.435,.565,.685,.75,.815,.935,1],cv=[0,.04,.13,.5,.87,.96,1],tint=tint)
    C=np.array([0,1.268,-.19]); rb(C,[.165,.150,.062],hd,bulge=.12); fl=lambda u,v:V3((u*2-1)*.170,1.425-.20*(1-v)+.006*sin(u*7),-.19-.070*sm(0,.22,1-v)*(1+.10*(1-(u*2-1)**2))-.004*sin(u*pi*2)*(1-v)); thick(p,fl,.004,80,60,8,5,(.34,.24),I[hd],out=(0,1.3,-.15),edge=(1,1,1,0),inner=.1)
    for x in(-.098,0,.098):
        q=V3(0*np.zeros(7)+x,[1.428,1.434,1.40,1.33,1.25,1.16,1.12],[-.13,-.20,-.268,-.277,-.279,-.268,-.24]); strap(p,cat(q,3),.021,.0025,I['buff'],up=[1,0,0,0],mv=6,tint=5); c=np.array([x,1.238,-.283]); sweep(p,[c+[a*.014,b*.012,0] for a,b in((-1,-1),(1,-1),(1,1),(-1,1),(-1,-1))],.0018,I['brass'],lo=False,mu=4,nv=30,loop=False)
    t=np.linspace(-1,1,40); rl=V3(t*.205,1.487-.014*t*t,0*t-.19); q=Part('t',bone='trunk'); rs=lambda k:[(.058*cos(a)*(1+k*.03*sin(a*3)),.055*sin(a)) for a in np.linspace(0,2*pi,25)[:-1]]; sweep(p,rl,rs(1),I['wool'],mu=10,mv=6,nv=120,nu=60,cu=list(np.linspace(0,1,11)),caps=False,tint=7,scale=lambda v:1+.03*sin(v*40)+.02*sin(v*97))
    for g in(1,-1): c=np.array([g*.205,1.473,-.19]); s_=np.array([0,0,1.]); p.both(lambda u,v:c+V3(g*(.004*sin(v*pi*6)),.055*v*sin(u*2*pi+v*0),.058*v*cos(u*2*pi))*1.,40,40,10,2,(.36,.06),I['wool'],out=c-[g,0,0],tint=7,key='rollend')
    for x in(-.13,0,.13): a=np.linspace(0,2*pi,24); sweep(p,V3(x+0*a,1.483+.0585*sin(a),-.19+.0615*cos(a)),[(-.009,-.001),(.009,-.001),(.009,.002),(-.009,.002)],I['buff'],up=[1,0,0,0],mu=4,mv=8,loop=True,tint=5)
    bC=G.Bvh(cloth.V,cloth.F)
    for g in(1,-1): c=yoke(bC,lambda t:g*mix(.128,.150,np.abs(t*2-1)**2),-.30,pi-.55,.004,c=(1.33,.0),n=50); strap(p,c,.034,.003,I['buff'],up=[1,0,0,0],mv=10,tint=5)
def cuirass(W,cloth):
    A_=G.Bvh(*(lambda m:(m.V,m.F))(G.join(cloth.keep((np.abs(cloth.V[:,0])<.2)[cloth.F].all(1))))); p=part('cuirass',bone='trunk',cage=.014); g_=lambda t,y:.016*np.maximum(0,cos(t))**5*sm(1.03,1.22,y)*sm(1.48,1.34,y); f=shell(p,W,(TOP(.01),lambda t:1.0-.012*Ga(t/.6)),.003,.006,I['gunsteel'],I['red'],bump=g_,nu=220,nv=120,mu=30,mv=10,flare=.012); a=np.linspace(0,1,160)
    for v_ in(.985,.02): sweep(p,f(a,np.full(160,v_)),[(-.006,-.0006),(.006,-.0006),(.006,.0016),(-.006,.0016)],I['brass'],loop=True,nv=300,mv=30,mu=4,up=[0,1,0,0])
    for i in range(34): [dome(p,f(np.array([(i+.5)/34]),np.array([z]))[0]+0,f(np.array([(i+.5)/34]),np.array([z]))[0]*[1,0,1]-[0,0,.03],.0045,I['brass']) for z in(.055,.95)]
    q=f(a,np.full(160,.998)); # red edging shows round the plates
    e=part('cuirass_edge',bone='trunk',cage=.01,tint=3); [sweep(e,f(a,np.full(160,z))-V3(0*a,0*a+(.006 if z<.5 else -.006),0*a),.0065,I['wool'],loop=True,nv=400,mv=30,mu=4,scale=lambda v:1+.18*np.abs(sin(v*pi*90))) for z in(.999,.001)]
    for g in(1,-1): c=yoke(G.join(p.hi[0],cloth),lambda t:g*mix(.118,.112,np.abs(t*2-1)),.66,pi-.66,.004); strap(p,c,.040,.004,I['brass'],up=[1,0,0,0],mv=7); [dome(p,c[i]+[0,.004,0],[0,1,.2],.007,I['brass']) for i in range(6,36,5)]
    belt(p,W,1.055,.030,I['black'],off=.024,buckle=I['brass'])
