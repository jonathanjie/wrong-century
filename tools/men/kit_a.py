# Greek, Macedonian, Roman, Carthaginian and Gallic kit. Measures follow gear.js, so hits, hands and bones stay where they were.
from wear import *
import mats,os
from PIL import Image,ImageDraw
P={} # every part by name
def part(name,**k): p=P[name]=Part(name,**k); return p
RED=(.43,.062,.04)
# ---------------------------------------------------------------- pictures on shields: fn(x,y) with x,y in -1..1
def art(draw,N=1024):
    im=Image.new('RGB',(N,N)); d=ImageDraw.Draw(im); T=lambda x,y:((x+1)/2*N,(1-y)/2*N); draw(d,T); a=G.hexc(0); A=np.asarray(im).astype(float)/255; A=np.where(A<.04045,A/12.92,((A+.055)/1.055)**2.4)
    def f(x,y):
        x=np.clip((x+1)/2*N-.5,0,N-1.001); y=np.clip((1-y)/2*N-.5,0,N-1.001); i,j=x.astype(int),y.astype(int); u,v=(x-i)[:,None],(y-j)[:,None]; return (A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v
    return f
def ell(d,T,x,y,r,c,r2=None): r2=r2 or r; d.ellipse([*T(x-r,y+r2),*T(x+r,y-r2)],fill=c)
def lam(d,T): d.rectangle([0,0,2000,2000],fill='#7d1710'); ell(d,T,0,0,.86,'#d8c8a0'); ell(d,T,0,0,.825,'#8a1a12'); d.polygon([T(*q) for q in((-.07,.66),(.10,.66),(.64,-.56),(.41,-.56),(.02,.37),(-.38,-.56),(-.61,-.56))],fill='#dccfa8')
def moon(d,T): d.rectangle([0,0,2000,2000],fill='#3f2450'); ell(d,T,0,0,.78,'#cdbb92'); ell(d,T,0,-.06,.46,'#43285a'); ell(d,T,0,.14,.42,'#cdbb92'); ell(d,T,0,.24,.19,'#8d3320'); [ell(d,T,.87*cos(a),.87*sin(a),.035,'#cdbb92') for a in np.arange(24)/24*2*pi]
def star(d,T):
    d.rectangle([0,0,2000,2000],fill='#8a6a2c'); ell(d,T,0,0,.97,'#a5803a')
    for k in range(16): a=k/16*2*pi; d.polygon([T(.16*cos(a-.19),.16*sin(a-.19)),T(.62*cos(a),.62*sin(a)),T(.16*cos(a+.19),.16*sin(a+.19))],fill='#e0c98a')
    ell(d,T,0,0,.12,'#e0c98a')
def scut(d,T):
    d.rectangle([0,0,2000,2000],fill='#7e1d14')
    for g in(1,-1):
        for h in(1,-1):
            for k in range(6): a0=np.array([g*.14,h*(.12+.05*k)]); a1=np.array([g*(.78-.05*k),h*(.34+.10*k)]); n=np.array([-(a1-a0)[1],(a1-a0)[0]]); n=n/np.hypot(*n)*.022; d.polygon([T(*(a0-n)),T(*(a0+n)),T(*(a1+n*.5+[0,h*.05])),T(*(a1+[g*.03,h*.07])),T(*(a1-n*.5))],fill='#cfa95a')
    d.line([T(-.9,.93),T(.9,.93)],fill='#cfa95a',width=12); d.line([T(-.9,-.93),T(.9,-.93)],fill='#cfa95a',width=12)
def celt(d,T):
    d.rectangle([0,0,2000,2000],fill='#2d5a48'); ell(d,T,0,0,.99,'#31604c',.97)
    for g in(1,-1):
        for t in np.linspace(0,1,80): a=t*5.2; r=.30*(1-t*.75); ell(d,T,g*.02+g*r*sin(a)*1.25,g*(.50+r*cos(a)),.045*(1.15-t*.6),'#d5c59a',.03*(1.15-t*.6))
    for a in np.arange(28)/28*2*pi: ell(d,T,.9*cos(a),.93*sin(a),.03,'#a03c22',.018)
for n_,f_,w_ in(('p_lambda',lam,.5),('p_moon',moon,.5),('p_scutum',scut,.6),('p_celt',celt,.6)): mats.painted(n_,(lambda A:lambda U:A(U[:,0],U[:,1]))(art(f_)),w_,under='board' if n_!='p_scutum' else 'hide')
# ---------------------------------------------------------------- shields. face U runs -1..1 over the board
def board(name,X,Y,Z,out,dish,w,h,face,back,rim,t=.013,rr=.008,boss=None,spine=None,studs=0,grip='hand',cy=0.,rimpart=1.,mu=24,dens=1.,batter=1.,bulge=None,key=None):
    p=part(name,bone=12,cage=.014,dens=dens)
    def f(u,v,d=0.,sgn=1): a=u*2*pi; o=np.stack(out(a),1); x=o[:,0]*v; y=o[:,1]*v; return V3(X+x,Y+y,Z+dish(x,y,v)+d)
    fa=lambda u,v:f(u,v); H=[]
    p.both(fa,220,60,mu,3,(1,1),I[face],out=(X,Y,Z-3),cv=[0,.45,.86,1]); p.both(lambda u,v:f(u,v,-t),160,30,mu,2,(1,1),I[back],out=(X,Y,Z+3),dens=.6)
    for q,z in((0,1),(1,.5)):
        for M,lo in((p.hi[q],0),(p.lo[q][0],1)): M.U=np.stack([(M.V[:,0]-X)/w,(M.V[:,1]-Y-cy)/h],1)*(1 if q==0 else np.array([w,h])*1.); 
        L=p.lo[q][0]; L.uv=np.stack([(L.V[:,0]-X)/w/2+.5,(L.V[:,1]-Y-cy)/h/2+.5],1); p.lo[q]=(L,2*w,2*h,(1. if q==0 else .45)*dens,12,0)
    a=np.linspace(0,1,121); E=f(a,np.ones(121),-t/2); r0=np.ones(121)
    if batter: r0=1-.25*batter*(hs(np.floor(a*23))>.8)
    sweep(p,E,rr,I[rim],nv=360,mv=mu,loop=True,mu=4,scale=lambda v:np.interp(v,a,r0),dens=.7); d0=float(dish(np.zeros(1),np.zeros(1),np.zeros(1))[0])
    for i in range(studs): q=f(np.array([(i+.5)/studs]),np.array([.93]))[0]; dome(p,q+[0,0,.001],[0,0,1],.006,I['iron'])
    if boss:
        R,Hh,m,be=boss; p.both(lambda u,v:V3(X+cos(u*2*pi)*R*np.where(v<.62,sin(v/.62*pi/2),1+(v-.62)/.38*.45),Y+sin(u*2*pi)*R*be*np.where(v<.62,sin(v/.62*pi/2),1+(v-.62)/.38*.45),Z+d0+.004+Hh*np.where(v<.62,cos(v/.62*pi/2)**.8,0)),48,30,14,5,(R*8,R*2.6),I[m],out=(X,Y,Z-1),cv=[0,.3,.5,.62,1])
        for i in range(6): an=(i+.5)/6*2*pi; dome(p,[X+cos(an)*R*1.27,Y+sin(an)*R*1.27*be,Z+d0+.005],[0,0,1],.0075,I['iron'])
    if spine: 
        y=np.linspace(-spine*h,spine*h,40); sweep(p,V3(X+0*y,Y+y,Z+dish(0*y,y,np.abs(y/h))+.004),[(-.017,-.004),(-.010,.010),(0,.0145),(.010,.010),(.017,-.004)],I[spine_m] if (spine_m:='ash') else 0,nv=90,mv=8,up=[0,0,1],scale=lambda v:.25+1.1*sin(np.clip(v,0,1)*pi)**.55)
    # inside: grip, arm band
    if grip=='aspis':
        A=mh.posed('shield'); fa_=(mh.H['lowerarm01.L']); 
        thick(p,lambda u,v:V3(X+.085+(v-.5)*.085,Y+.005+.075*cos(u*pi)*1.,Z+d0-.012-.088*sin(u*pi)),.0025,40,10,10,1,(.25,.085),I['bronze'],out=None)
        sweep(p,cat([[X-.31,Y+.05,Z+dish(np.array([-.31]),np.array([.05]),np.array([.7]))[0]-.02],[X-.27,Y+.02,Z+d0-.075],[X-.27,Y-.05,Z+d0-.075],[X-.31,Y-.09,Z+d0-.055]],5),.006,I['cord'],mu=5)
        for i in range(8): an=(i+.5)/8*2*pi; q=f(np.array([an/2/pi]),np.array([.8]),-t-.004)[0]; dome(p,q,[0,0,-1],.012,I['bronze'])
    else:
        sweep(p,[[X,Y-.085,Z+d0-t-.004],[X,Y-.06,Z+d0-t-.02],[X,Y,Z+d0-t-.028],[X,Y+.06,Z+d0-t-.02],[X,Y+.085,Z+d0-t-.004]],[(-.013,-.008),(.013,-.008),(.013,.008),(-.013,.008)],I['ash'],mu=4,up=[0,0,1]); strap(p,cat([[X+.09,Y+.06,Z+d0-.03],[X+.09,Y+.04,Z+d0-.085],[X+.09,Y-.04,Z+d0-.085],[X+.09,Y-.06,Z+d0-.03]],4),.035,.003,I['leather'],up=[0,0,1] if 0 else None)
    return p
circ=lambda r:lambda a:(sin(a)*r,cos(a)*r)
def sq(w,h,e): return lambda a:(np.sign(sin(a))*np.abs(sin(a))**e*w,np.sign(cos(a))*np.abs(cos(a))**e*h)
pw=lambda b,e:np.maximum(0,b)**e
def shields():
    board('aspis',.2,1.08,.3,circ(.45),lambda x,y,k:np.where(k<.88,.1*pw(1-(np.minimum(k,.9)/.9)**2.6,.5),0),.45,.45,'p_lambda','leather','bronze',rr=.013,grip='aspis',t=.01); p=P['aspis']; a=np.linspace(0,1,241)*2*pi
    p.both(lambda u,v:V3(.2+sin(u*2*pi)*(.400+.05*v),1.08+cos(u*2*pi)*(.400+.05*v),.3+.006+.004*sin(v*pi)),200,12,24,1,(2.7,.06),I['bronze'],out=(.2,1.08,-3))
    for r in(.408,.442): sweep(p,V3(.2+sin(a)*r,1.08+cos(a)*r,.3085+0*a),.0022,I['bronze'],lo=False,nv=400,nu=6,loop=True)
    board('moon',.2,1.08,.3,circ(.45),lambda x,y,k:.045*(1-k*k),.45,.45,'p_moon','board','leather',boss=(.078,.055,'bronze',1),studs=24,rr=.011)
    board('pelta',.32,1.13,.2,circ(.34),lambda x,y,k:.075*pw(1-k**2.4,.5),.34,.34,'bronze','leather','bronze',rr=.007,t=.006); p=P['pelta']
    # Macedonian relief: star in the middle and half-rings round it, beaten into the bronze
    Q=lambda r,a:V3(.32+r*sin(a),1.13+r*cos(a),.2+.075*pw(1-(r/.34)**2.4,.5)+.0015)
    for k in range(7):
        a0=k/7*2*pi; 
        for r_ in(.075,.06,.045): t=np.linspace(-.95,.95,24); c=np.array([.245*sin(a0),.245*cos(a0)]); d=np.array([sin(a0),cos(a0)]); e=np.array([d[1],-d[0]]); q=c+d*(-r_*cos(t*1.5)+.07)[:,None]*1+e*(r_*1.25*sin(t*1.5))[:,None]; rr=np.hypot(q[:,0],q[:,1]); sweep(p,V3(.32+q[:,0],1.13+q[:,1],.2+.075*pw(1-(np.minimum(rr,.339)/.34)**2.4,.5)+.0005),.0028,I['bronze'],lo=False,nv=60,nu=6)
    for k in range(8): a0=k/8*2*pi; t=np.linspace(0,1,12); w=lambda v:1-.95*v; sweep(p,Q(.02+t*.10,np.full(12,a0)),[(-.014,0),(0,.005),(.014,0)],I['bronze'],lo=False,nv=30,scale=w,up=[0,0,1])
    board('scutum',.2,1.0,.28,sq(.355,.55,.66),lambda x,y,k:np.sqrt(np.maximum(0,.46**2-x*x))-.46+.1,.355,.55,'p_scutum','board','bronze',boss=(.062,.07,'bronze',1.5),spine=.9,rr=.0065,mu=28)
    board('thureos',.2,1.02,.3,sq(.33,.56,.92),lambda x,y,k:-.35*x*x+.03,.33,.56,'p_celt','board','leather',boss=(.066,.06,'iron',.85),spine=.88,studs=26,rr=.009)
# ---------------------------------------------------------------- helmets
def dome_(p,H,m='bronze',n=(150,90,28,10),cv=None,t=.0022,inner='leather',cu=None,size=(.75,.34)):
    thick(p,lambda u,v:H(wr(u),2*(1-v)+0*u),t,n[0],n[1],n[2],n[3],size,I[m],I[inner],edge=(0,0,1,0),cu=cu,cv=cv,inner=.25); return H
def roll(p,H,y,r,m,t0=-pi,t1=pi,out=.002,mv=14,lo=True,**k): sweep(p,rimline(H,y,t0,t1,90,out),r,I[m],nv=200,mv=mv,mu=4,lo=lo,loop=abs(t1-t0)>6.2,dens=.8,**k)
def cheek(p,H,t0,t1,yt,yb,m,low=None,shape=None,tuck=.2,relief=None,inner='leather',hinge=True):
    """left cheek piece; mirrored by the caller"""
    def f(u,v): w=1-v; e=shape(w) if shape else(0*w,0*w+1); t=mix(t0,t1,mix(e[0],e[1],u)); y=mix(yt,yb+(low(u) if low else 0),w); q=H.p(t,y,1-tuck*w*w,.0045); return q if relief is None else q+nrm(q-np.array([0,1.6,.03]))*relief(u,w)[:,None]
    thick(p,f,.0018,40,50,5,6,(.10,.13),I[m],I[inner],edge=(1,1,1,0),out=(0,1.6,0)); E=np.concatenate([f(np.zeros(20),np.linspace(1,0,20)),f(np.linspace(0,1,20),np.zeros(20)),f(np.ones(20),np.linspace(0,1,20))]); sweep(p,E[::1],.0017,I[m],lo=False,nv=140,nu=8)
    if hinge: a=f(np.array([.3]),np.array([.985]))[0]; b=f(np.array([.72]),np.array([.985]))[0]; sweep(p,[a+nrm(a-[0,a[1],.05])*.003,b+nrm(b-[0,b[1],.05])*.003],.0035,I[m],lo=False,nv=20)
    return f
def crestbox(p,H,t0,t1,w=.011):
    t=np.linspace(t0,t1,40); d=H; pts=V3(0*t,H.y1+(H.h+.003)*sin(t),H.zc+np.where(cos(t)>0,H.df+.003,H.db+.003)*cos(t)); sweep(p,pts,[(-w,-.003),(w,-.003),(w*.8,.014),(-w*.8,.014)],I['bronze'],up=[1,0,0] if 0 else None,nv=90,mv=12); return pts
def brush(p,root,tip,w0,w1,m,nt=260,mu=30,col=None,bone=13,wave=.5,rows=(0,.35,.7,1.)):
    """a standing crest of hair: root(t), tip(t); thick and ragged"""
    prof=[(-1,0),(-1,.3),(-1.05,.62),(-.92,.9),(0,1.),(.92,.9),(1.05,.62),(1,.3),(1,0)]; f,Ln=G.line(np.array(prof)*[.02,.1]); L=np.linalg.norm(np.diff(root(np.linspace(0,1,40)),axis=0),axis=1).sum()
    def g(u,v,fine):
        q=f(u)/[.02,.1]; s,h=q[:,0],q[:,1]; A,B=root(v),tip(v); e=.25+.75*sm(0,.05,v)*sm(1,.95,v); j=(G.noise(V3(v*L*95,s*2+5,h*.5),1.,2)-.5)+(G.noise(V3(v*L*420,s*3,h*.3),1.,2)-.5)*.6 if fine else 0*v; h2=h*(1+.12*j*sm(.5,1,h)*wave*2); W_=mix(w0,w1,h)*e*(1+(.55*j*h if fine else 0)); return A+(B-A)*h2[:,None]+V3(s*W_,0*s,0*s)
    hi=Part('h'); hi.both(lambda u,v:g(u,v,True),60,nt,4,mu,(Ln*1.1,L),I[m],col=col); lo=Part('l'); lo.both(lambda u,v:g(u,v,False),48,80,8,mu,(Ln*1.1,L),I[m],cu=[0,.14,.3,.42,.5,.58,.7,.86,1]); H_=hi.hi[0]; 
    # strands run from root to tip
    ab=np.stack(np.meshgrid(np.linspace(0,1,61),np.linspace(0,1,nt+1)),-1).reshape(-1,2); q=f(ab[:,0])/[.02,.1]; H_.U=np.stack([ab[:,1]*L+q[:,0]*.3,q[:,1]*.1],1); p.hi+=hi.hi; p.lo+=[(a,b,c,d,bone,2) for a,b,c,d,_,_ in lo.lo]; return p
def helmets():
    # Corinthian: one sheet, long nose guard, eyes cut out, cheeks nearly meeting
    p=part('corinth',bone=13,cage=.01); te=.68; H=Helm(a=.103,df=.126,db=.122,y1=1.712,h=.112,rad=lambda t,y:1+.3*sm(1.605,1.545,y)**2*sm(.1,-.9,cos(t))+.035*np.maximum(0,cos(t))**10-.05*sm(1.64,1.55,y)*sm(.3,-.2,np.abs(cos(t))-.2),edge=lambda t:np.where(np.abs(t)<te,1.687-.004*cos(np.abs(t)*5),mix(1.53,1.552,sm(te,2.4,np.abs(t)))))
    cu_=np.unique(np.r_[np.linspace(0,1,29),.5+(te-.004)/2/pi,.5-(te-.004)/2/pi,.5+(te+.004)/2/pi,.5-(te+.004)/2/pi]); cu_=np.delete(cu_,[i for i in range(len(cu_)) if abs(abs(cu_[i]-.5)*2*pi-te)<.1 and abs(abs(cu_[i]-.5)*2*pi-te)>.005]); dome_(p,H,n=(300,120,28,10),cu=cu_,cv=[0,.12,.28,.42,.5,.58,.68,.78,.88,.96,1])
    ng=lambda u,v:H.p((u*2-1)*mix(.13,.085,v)*(1+.5*sm(.12,0,v)),mix(1.598,1.69,v),1,.005+.009*cos((u-.5)*pi)*sm(0,.25,v)); thick(p,ng,.003,20,40,3,5,(.035,.09),I['bronze'])
    for g in(1,-1):
        def f(u,v,g=g): w=1-v; t=mix(te-.03,.17+.1*w*w,u); tp=1.650+.034*(1-u)**2.2-.010*sin(u*pi); bt=1.53-.028*u*u; return H.p(g*t,mix(tp,bt,w),1+.05*u*w,.0012*sm(.05,.25,u))
        thick(p,f,.0025,50,60,6,7,(.07,.13),I['bronze'],I['leather'],out=(0,1.6,-.05),key='cor_ck',edge=(0,1,1,1)); E=np.concatenate([H.p(g*np.array([te+.004]),np.array([1.684]),1,.003),f(np.linspace(0,1,20),np.ones(20)),f(np.ones(24),np.linspace(1,0,24)),f(np.linspace(1,0,20),np.zeros(20))]); sweep(p,E,.0024,I['bronze'],nv=180,mv=12,mu=3,nu=8)
    roll(p,H,lambda t:H.edge(t),.0024,'bronze',-te+.02,te-.02,mv=6); roll(p,H,lambda t:H.edge(t),.003,'bronze',te+.02,2*pi-te-.02,mv=14); roll(p,H,1.722,.0018,'bronze',lo=False); roll(p,H,1.728,.0012,'bronze',lo=False)
    for g in(1,-1): t=np.linspace(.16,1.25,30); sweep(p,H.p(g*t,1.693+.016*sin((t-.16)/1.09*pi),1.,.0022),.0028*1.,I['bronze'],lo=False,nv=60,nu=8) # raised brows
    q=part('corinth_crest',bone=13,cage=.02,tint=2); R=lambda t,o=0.:(lambda a:V3(0*a,H.y1+(H.h+o)*sin(a),H.zc+(np.where(cos(a)>0,H.df,H.db)+o)*cos(a)))(mix(.42,3.32,np.asarray(t,float))); crestbox(p,H,.42,3.3)
    def tipp(t): a=mix(.42,3.32,t); h=.098*(.72+.28*sin(t*pi)); return V3(0*a,H.y1+(H.h+h)*sin(a)-.05*sm(.7,1,t),H.zc+(H.df+h)*cos(a)+.018*(1-t))
    brush(q,lambda t:R(t,.012),tipp,.0085,.017,'crest',nt=420); r=cat([R(.93,.012),[0,1.62,-.1],[0,1.5,-.122],[0,1.42,-.128]],8); e=cat([R(.93,.07),[0,1.6,-.155],[0,1.45,-.165],[0,1.34,-.160]],8); fr,_=G.line(r); fe,_=G.line(e); brush(q,fr,fe,.009,.016,'crest',nt=160,mu=8)
    # Montefortino: bronze bowl, turned knob, small neck guard, hinged cheek pieces
    p=part('montef',bone=13,cage=.01); H=Helm(h=.1,edge=lambda t:1.686-.01*sm(.5,-1,cos(t)),rad=lambda t,y:1+.03*sm(1.7,1.685,y)); dome_(p,H,n=(150,100,26,9)); roll(p,H,H.edge,.0042,'bronze',mv=26)
    for y,r in((1.701,.0016),(1.706,.0011)): roll(p,H,y,r,'bronze',lo=False)
    t=np.linspace(-pi,pi,160); sweep(p,H.p(t,1.6945,1.,.003),.0016,I['bronze'],lo=False,nv=900,nu=6,loop=True,scale=lambda v:.5+.8*np.abs(sin(v*pi*150)))
    def ng(u,v): th=mix(1.95,2*pi-1.95,u); w=.046*sm(1.95,2.7,np.minimum(th,2*pi-th))*(1-v); q=H.p(th,H.edge(th)); return q+V3(sin(th)*w,-.022*(1-v)*sm(0,.02,w),cos(th)*w)
    thick(p,ng,.0022,70,14,14,2,(.30,.05),I['bronze'],edge=(0,0,1,0)); cheek(p,H,.72,1.62,1.688,1.562,'bronze',low=lambda u:.006*cos(u*9),shape=lambda v:(.16*sin(v*pi*2)*np.where(v<.5,1,.6),1-.34*v),tuck=.3,relief=lambda u,w:.0025*Ga((np.hypot((u-.5)*1.1,w-.45)-.22)/.05)); n0=len(p.hi)
    q=Part('m'); cheek(q,H,-.72,-1.62,1.688,1.562,'bronze',low=lambda u:.006*cos(u*9),shape=lambda v:(.16*sin(v*pi*2)*np.where(v<.5,1,.6),1-.34*v),tuck=.3,relief=lambda u,w:.0025*Ga((np.hypot((u-.5)*1.1,w-.45)-.22)/.05))
    for (a,*r),(b,*_) in zip(q.lo,p.lo[-len(q.lo):]): b.key=a.key='mont_ck%d'%len(r)+str(id(b)%9999)
    p.hi+=q.hi; p.lo+=q.lo; z=H(np.array([0.]),np.array([.0]))[0][2]; top=H.y1+H.h; pr=[(.0155,-.004),(.0125,.003),(.007,.008),(.0075,.011),(.0125,.016),(.0135,.021),(.010,.027),(.003,.030),(.0003,.031)]; g,_=G.line(pr); p.both(lambda u,v:V3(sin(u*2*pi)*g(v)[:,0],top+g(v)[:,1],z+cos(u*2*pi)*g(v)[:,0]),36,40,8,6,(.07,.05),I['bronze'],out=(0,top,z)); H.top=np.array([0,top+.024,z]); P['_mont']=H
    # three upright feathers, and a horse tail, for that knob
    p=part('feathers',bone=13,cage=.01,tint=2)
    for i in range(3):
        a=(i-1)*.28; c=cat([H.top+[a*.02,-.006,0],[a*.1,H.top[1]+.13,H.top[2]-.012],[a*.3,H.top[1]+.25,H.top[2]-.05]],6); f,L=G.line(c); q=lambda v:.0025+.0165*sin(np.minimum(1,v*1.1+.05)*pi*.9)
        def ft(u,v,f=f,a=a,i=i): s=u*2-1; b=f(v); k=q(v)*(1+.0*s); return b+V3(s*k,-.018*np.abs(s)*sm(0,.2,v)*.6,.006*(1-s*s)+.003*sin(v*9+i)*s)
        p.both(ft,24,90,2,6,(.035,L),I['feather'],key='feather',cu=[0,.5,1]); M=p.hi[-1]; M.U=np.stack([M.U[:,1]-np.abs(M.U[:,0]-.0175)*1.2,M.U[:,0]*.2],1); sweep(p,f(np.linspace(0,.97,20))+[0,0,.0075],.0013,I['bone'],lo=False,nv=40,nu=6)
    p=part('tail',bone=13,cage=.02,tint=2); q=H.top; c=cat([q,[0,q[1]+.045,q[2]-.03],[0,q[1]+.02,q[2]-.1],[0,q[1]-.12,q[2]-.17],[0,q[1]-.3,q[2]-.185]],6); f,L=G.line(c); pp,T_,A,B=G.frames(f(np.linspace(0,1,80))); ip=lambda X,v:np.stack([np.interp(v,np.linspace(0,1,80),X[:,j]) for j in range(3)],1)
    def tl(u,v,fine=1): th=u*2*pi; r=(.006+.024*sin(np.minimum(1,v+.1)*pi*.86)); r=r*(1+(.45*(G.noise(V3(cos(th)*5,sin(th)*5,v*3),1.,3)-.5)+.3*(G.noise(V3(cos(th)*16,sin(th)*16,v*3),1.,2)-.5))*fine); return ip(pp,v)+ip(A,v)*(cos(th)*r)[:,None]+ip(B,v)*(sin(th)*r)[:,None]
    p.both(tl,90,120,8,10,(.13,L),I['crest']); M=p.hi[-1]
    # Phrygian: high crown leaning forward, brow peak, bearded cheeks
    p=part('phryg',bone=13,cage=.01); H=Helm(h=.155,y1=1.712,prof=lambda v:(np.maximum(0,1-(1-v)**1.9)**.62,1-v),lean=lambda y:.07*sm(1.74,1.87,y)**1.6,edge=lambda t:1.69+0*t); dome_(p,H,n=(150,110,26,12),size=(.72,.42)); roll(p,H,1.69,.0034,'bronze',mv=26); roll(p,H,1.716,.002,'bronze',lo=False)
    pk=lambda u,v:(lambda th,w:H.p(th,1.69)+V3(sin(th)*w,.006*(1-v),cos(th)*w))(mix(-1.05,1.05,u),.034*cos(mix(-1.05,1.05,u)*1.45)*(1-v)); thick(p,pk,.002,50,12,10,1,(.2,.035),I['bronze'],edge=(0,0,1,0)); nk=lambda u,v:(lambda th:(lambda w:H.p(th,1.69)+V3(sin(th)*w,-.03*(1-v)*sm(0,.02,w),cos(th)*w))(.03*sm(2.2,2.8,np.minimum(th,2*pi-th))*(1-v)))(mix(2.2,2*pi-2.2,u)); thick(p,nk,.002,50,12,10,1,(.24,.04),I['bronze'],edge=(0,0,1,0))
    beard=lambda u,w:.0028*sm(.45,.7,w)*np.abs(sin(u*24+4*sin(w*8))); q=Part('m'); cheek(p,H,.60,1.6,1.69,1.545,'bronze',tuck=.3,shape=lambda v:(.02+.2*sin(v*pi)*np.where(v<.6,1,.5),1-.4*v),relief=beard); cheek(q,H,-.60,-1.6,1.69,1.545,'bronze',tuck=.3,shape=lambda v:(.02+.2*sin(v*pi)*np.where(v<.6,1,.5),1-.4*v),relief=beard); p.hi+=q.hi; p.lo+=q.lo
    # Boeotian: beaten hat with a brim folded down at the sides
    p=part('boeot',bone=13,cage=.01); H=Helm(h=.1,edge=lambda t:1.697+0*t); dome_(p,H,n=(140,80,24,7)); br=lambda u,v:(lambda th,w:H.p(th,1.697)+V3(sin(th),0*th,cos(th))*(w*(.05+.012*cos(2*th)+.012*cos(th)))[:,None]-V3(0*th,(.022+.02*sm(.4,1,np.abs(sin(th)))+.012*sin(th*4))*w**.8,0*th))(wr(u),1-v); thick(p,br,.0022,160,24,28,3,(.9,.06),I['bronze'],edge=(0,0,1,0)); roll(p,H,1.70,.0022,'bronze',lo=False); E=br(np.linspace(0,1,120),np.zeros(120)); sweep(p,E,.0022,I['bronze'],lo=False,nv=300,nu=8,loop=True)
# ---------------------------------------------------------------- what is worn
def muscle(t,y):
    a=np.abs(t); c=cos(t); f=.014*Ga((a-.40)/.32)*Ga((y-1.365)/.052)-.007*Ga((y-1.300-.035*a)/.010)*sm(.95,.5,a)-.006*Ga(t/.045)*sm(1.03,1.1,y)*sm(1.46,1.40,y)+.0065*Ga((a-.17)/.12)*np.abs(sin((y-1.02)*pi/.080))**.7*sm(1.3,1.27,y)*sm(1.03,1.07,y)-.006*Ga((a-.37)/.05)*sm(1.3,1.24,y)+.004*Ga((a-.75)/.2)*np.abs(sin((y-1.1)*pi/.05+a*3))*sm(1.1,1.15,y)*sm(1.3,1.25,y)+.0045*(Ga(np.hypot((a-.47)*.16,y-1.345)/.0055)-.6*Ga((np.hypot((a-.47)*.16,y-1.345)-.012)/.004)); b=-.006*Ga((a-pi)/.07)+.010*Ga((a-2.5)/.32)*Ga((y-1.38)/.07); return np.where(c>0,f,b)
TOP=lambda o=.03:lambda th:1.315+(.165-np.where(cos(th)>0,o*np.maximum(0,cos(th))**6,0))*sm(.2,.66,np.abs(cos(th)))
def join_(W,tn):
    """what the shoulder pieces lie on: a plain shell of the armour and the cloth"""
    q=Part('x'); shell(q,W,(TOP(),lambda t:1.0+0*t),.001,.014,0,0,nu=90,nv=40); return G.join(q.hi[0],tn)
def armour(W,tn,pose='shield',sfx=''):
    S=SKW(W,1.0,.006); SW=lambda a,y:S(np.array([a]),np.array([y]))[0]
    ptz=lambda p,n,rows,L,w,m,key,**k:[strips(p,lambda i,r=r:(SW((i/n+r*.5/n)*2*pi,1.005)+np.array([sin((i/n+r*.5/n)*2*pi),0,cos((i/n+r*.5/n)*2*pi)])*.004*(1-r),(i/n+r*.5/n)*2*pi),lambda a:nrm(SW(a,.82)-SW(a,1.0)),n,L+r*.045,w,.0028,I[m],key,seed=r*3.1,**k) for r in range(rows)]
    def shoulder(p,n,L,m,key,**k):
        for g in(1,-1): strips(p,lambda i:(np.array([g*(.172+.02*cos(mix(-1.35,1.35,(i+.5)/n))),1.452-.03*abs(mix(-1.35,1.35,(i+.5)/n))/1.35,.004+.082*sin(mix(-1.35,1.35,(i+.5)/n))]),g*(pi/2)-g*mix(-1.35,1.35,(i+.5)/n)),lambda a:[sin(a)*.62,-.78,cos(a)*.22],n,L,.03,.0025,I[m],key,bone='body',mv=2,**k)
    A_=G.Bvh(*(lambda m:(m.V,m.F))(join_(W,tn))); p=part('muscle'+sfx,bone='trunk',cage=.014); f=shell(p,W,(TOP(),lambda t:.995-.022*Ga(t/.5)+0*t),.0022,.013,I['bronze'],I['leather'],bump=muscle,nu=260,nv=200,mu=32,mv=12,flare=.014); a=np.linspace(0,1,160); [sweep(p,f(a,np.full(160,v_)),.0032,I['bronze'],loop=True,nv=300,mv=30,mu=3,nu=8) for v_ in(.999,.001)]
    for g in(1,-1):
        sweep(p,W.on(np.full(20,g*1.57),np.linspace(1.30,1.0,20),.0175),.0016,I['bronze'],lo=False,nv=60,nu=8)
        for y in(1.24,1.06): q=W.on(np.array([g*1.5,g*1.64]),y,.019); sweep(p,q,.006,I['bronze'],nv=10,mu=4,mv=1)
        c=yoke(A_,lambda t:g*mix(.118,.112,np.abs(t*2-1)),.62,pi-.62,.004); strap(p,c,.044,.0035,I['bronze'],up=[1,0,0,0],mv=7); [dome(p,c[i]+nrm(c[i]-[c[i][0],1.33,0])*.003,c[i]-[c[i][0],1.33,0],.0085,I['bronze']) for i in(2,-3)]
    p=part('pteryx'+sfx,bone='skirt',cage=.008); ptz(p,22,2,.2,.05,'leather','ptx',stud=(.0065,(.1,.2,.96),I['bronze'])); q=part('pteryx_s'+sfx,cage=.008); shoulder(q,9,.12,'leather','ptxs',stud=(.005,(.12,),I['bronze']))
    # stiffened linen: body wrapped round, yoke pulled down over the shoulders and tied
    p=part('linoth'+sfx,bone='trunk',cage=.014); f=shell(p,W,(TOP(.02),lambda t:.985+0*t),.005,.010,I['linen'],I['linen'],nu=220,nv=120,mu=28,mv=9,bump=lambda t,y:.0022*(np.abs(sin(t*9+.4))**14*-1)+.0015*G.noise(V3(sin(t)*9,y*9,cos(t)*9),1.,3)); [sweep(p,f(a,np.full(160,v_)),.0042,I['leather'],loop=True,nv=300,mv=28,mu=3,nu=8,tint=3) for v_ in(.999,.004)]; E=f(np.full(30,.5-.55/2/pi),np.linspace(.02,.99,30)); 
    for y0,w_ in((1.06,.018),(1.22,.014)): thick(p,lambda u,v:W.on(wr(u),y0+w_*(v-.5),.0165),.001,200,6,26,1,(1.05,w_),I['leather'],tint=3,inner=0.1,edge=(0,0,1,1))
    for g in(1,-1):
        c=yoke(A_,lambda t:g*mix(.112,.088,np.abs(t*2-1)**2),.12,pi-.45,.004); strap(p,c,.074,.005,I['linen'],up=[1,0,0,0],mv=10); n0=c[1]; n=n0+[0,0,.006]; dome(p,n,n-[0,1.3,.03],.011,I['bronze']); strap(p,[n,mix(n,W.on(g*.12,1.20,.02),.5),W.on(g*.1,1.19,.022)],.006,.0025,I['leather'],lo=False)
    p=part('pterug'+sfx,bone='skirt',cage=.008); ptz(p,24,2,.19,.047,'linen','ptl',fr=.016,frm=I['cord'])
    # Roman mail with doubled shoulders, hooked across the chest. Mail has its own picture: uv is rings, no place in the sheet
    p=part('hamata'+sfx,bone='trunk',cage=.01); p.mail=True; shell(p,W,(TOP(),lambda t:.93+0*t),.003,.011,I['mail'],I['mail'],nu=160,nv=100,mu=30,mv=12,flare=.016,bump=lambda t,y:.0045*sin(t*9+y*30)*sm(1.35,1.05,y)+.003*sin(t*17-y*20)*sm(1.1,.95,y),size=(1.05,.55))
    S2=SKW(W,.99,.011); sk=lambda u,v:S2(wr(u),mix(.79,.995,v),1.03)+V3(sin(wr(u)),0*u,cos(wr(u)))*(.007*sin(wr(u)*11+2*sin(wr(u)*3))*(1-v))[:,None]; p.both(sk,160,30,28,3,(1.3,.19),I['mail'],bone='skirt',out=(0,.9,0))
    q=part('hamata_y'+sfx,bone='trunk',cage=.01); q.mail=True
    for g in(1,-1): c=yoke(A_,lambda t:g*mix(.118,.098,np.abs(t*2-1)**2),.15,pi-.35,.004); strap(q,c,.082,.006,I['mail'],up=[1,0,0,0],mv=10)
    h=part('hamata_h'+sfx,bone='trunk',cage=.008); c=cat([W.on(.40,1.335,.034),W.on(.2,1.345,.033),W.on(0,1.338,.032),W.on(-.2,1.345,.033),W.on(-.40,1.335,.034)],6); sweep(h,c,.0055,I['bronze'],nv=60,mv=8,mu=4,scale=lambda v:1+.7*Ga((v-.5)/.06)-.3*sm(.1,0,v)-.3*sm(.9,1,v)); [dome(h,W.on(s,1.337,.036),[s*.4,0,1],.011,I['bronze'],lo=True) for s in(.40,-.40,0.)]
def SK_(a,y,k,out): w=(1.02-y); r=(.182+.2*np.maximum(0,w))*k+out*w+.006*sin(a*11+2*sin(a*3))*sm(.02,.15,w)*1.; return V3(sin(a)*r*1.06,y+0*a,cos(a)*r*.92)
def greave(name='greave'):
    p=part(name,cage=.01); B=K.body('shield')[0]; q=(B.V[:,0]>.02)&(B.V[:,1]<.62); M=B.keep(q[B.F].all(1)); A=mh.H; k,an=A['lowerleg01.L'],A['foot.L']; ax=[an+(an-k)*.02+[0,.035,0],mix(k,an,.5)+[0,0,-.008],k+(k-an)*.10]; R=Around(M,ax,[.12,0,1]); P['_shin']=R
    def f(u,v): th=(u-.5)*2*mix(2.0,2.45,sm(.0,.3,v)*sm(1.,.85,v)+0*v); kn=Ga((v-.90)/.055); return R.on(-th,v+.03*cos(th)*sm(.8,1,v)-.02*cos(th)*sm(.2,0,v),.006+.011*kn*np.maximum(0,cos(th*.9))**2+.004*Ga(th/.12)*sm(.05,.2,v)*sm(.84,.76,v)+.003*Ga((np.abs(th)-.9)/.2)*sin(np.clip(v,0,1)*pi)+.004*Ga((v-.77)/.015)*cos(th*.5)+.002*Ga((v-.965)/.01))
    thick(p,f,.002,110,150,14,11,(.34,.44),I['bronze'],I['leather'],out=mix(ax[0],ax[2],.5)); u=np.linspace(0,1,50); sweep(p,np.concatenate([f(u,0*u+.002),f(0*u+.999,u),f(u[::-1],0*u+.998),f(0*u+.001,u[::-1])]),.0016,I['bronze'],lo=False,nv=400,nu=8,loop=True); return mirror(p)
