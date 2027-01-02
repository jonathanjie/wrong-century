# Norman, Saxon and fifteenth-century kit, and the Persian robes, caps and wicker shields.
from kit_w import *
def crosses(d,T): d.rectangle([0,0,2000,2000],fill='#a0231a'); d.rectangle([*T(-.13,1),*T(.13,-1)],fill='#dcd2b6'); d.rectangle([*T(-1,.50),*T(1,.36)],fill='#dcd2b6')
def normd(d,T):
    d.rectangle([0,0,2000,2000],fill='#274f80')
    for k in range(5): a=k/5*2*pi+.3; t=np.linspace(0,1,40); q=[(.06*cos(a)+r*.72*cos(a+r*1.5),.42+(.06*sin(a)+r*.72*sin(a+r*1.5))*.55) for r in t]; d.line([T(*p) for p in q],fill='#d9cda8',width=34)
    for y in(-.2,-.4,-.6,-.8): ell(d,T,0,y,.07,'#d9cda8',.04)
    d.line([T(*p) for p in[(.93*sin(a)*1.0,(.93*cos(a)*.3+.7) if cos(a)>0 else .7+1.55*cos(a)*1.05) for a in np.linspace(0,2*pi,120)]],fill='#d9cda8',width=14)
def bend(d,T): d.rectangle([0,0,2000,2000],fill='#971f19'); d.polygon([T(-1,1.1),T(-1,.75),T(1,-.35),T(1,0)],fill='#cfa23c'); [ell(d,T,x,y,.09,'#cfa23c',.055) for x,y in((.35,.7),(.05,.8),(-.4,-.05),(-.1,-.35))]
def arms(d,T):
    d.rectangle([0,0,2000,2000],fill='#b98f35')
    for k in range(4):
        a=k*pi/2; t=np.linspace(0,1,50); A=[(r*cos(a+r*1.25),r*sin(a+r*1.25)) for r in t]; B_=[(r*cos(a+pi/4+r*1.25),r*sin(a+pi/4+r*1.25)) for r in t[::-1]]; d.polygon([T(*p) for p in A+B_],fill='#7c241b')
    a=np.linspace(0,2*pi,100); d.line([T(.93*cos(q),.93*sin(q)) for q in a],fill='#2b2018',width=12)
for n_,f_,w_ in(('p_cross',crosses,.5),('p_norman',normd,.5),('p_bend',bend,.3),('p_arms',arms,.6)): mats.painted(n_,(lambda A:lambda U:A(U[:,0],U[:,1]))(art(f_)),w_,under='board')
def gerrh(tone):
    def look(x):
        U=x.U; i=np.floor(U[:,0]*13); j=np.floor(U[:,1]*46); f=U[:,0]*13-i; g=U[:,1]*46-j; ov=((i+j)%2); h=sin(f*pi)*(.45+.55*ov); n=x.n(60,3); al=np.outer(h*.9+.1,np.array([.42,.29,.135]))*(.7+.6*n)[:,None]
        if tone: y=np.abs(U[:,1]); z=(np.abs(((U[:,0]*3.5)%1)-.5)*2*.10+y*1.0)%.28<.10; al=np.where(z[:,None],al*np.array([.62,.14,.16]),al*np.array([1.5,1.25,.8]))
        return al,np.full(len(al),.72),np.zeros(len(al))
    def bump(P,U,x): i=np.floor(U[:,0]*13); j=np.floor(U[:,1]*46); f=U[:,0]*13-i; g=U[:,1]*46-j; return .0035*sin(f*pi)*(.4+.6*((i+j)%2))*sin(g*pi)**.5
    return look,bump
mats.reg('p_wicker',*gerrh(0)); mats.reg('p_gilt',*gerrh(1))
def kite_out(w,h0,h1): 
    def f(a): s,c=sin(a),cos(a); t=np.maximum(0,-c); return np.where(c>=0,s*w,s*w*np.maximum(0,1-t*t*.12)*(1-.18*t)),np.where(c>=0,c*h0,-h1*t)
    return f
def shields_c():
    for n,f,b in(('kite_norman','p_norman',(.05,.045,'iron',1)),('kite_cross','p_cross',None),('kite_bend','p_bend',None)): board(n,.2,1.2,.285,kite_out(.3,.3,.79),lambda x,y,k:-.8*x*x+.05,.3,.56,f,'board','leather',boss=b,studs=26,rr=.008,cy=-.22)
    board('round_huscarl',.2,1.08,.315,circ(.46),lambda x,y,k:.018*(1-k*k),.46,.46,'p_arms','board','leather',boss=(.082,.07,'iron',1),studs=24,rr=.0085)
    for n,f in(('gerrhon','p_wicker'),('gerrhon_gilt','p_gilt')):
        p=board(n,.2,1.0,.28,sq(.31,.5,.28),lambda x,y,k:-.55*x*x+.055,.31,.5,f,f,'leather',rr=.010,t=.018)
        for x in(-.2,0,.2): sweep(p,V3(.2+x+0*np.linspace(0,1,20),1.0+np.linspace(-.48,.48,20),.28-.55*x*x+.062+0*np.linspace(0,1,20)),.010,I['ash'],lo=False,nv=70)
        for y in(-.42,.42): x=np.linspace(-.3,.3,20); sweep(p,V3(.2+x,1.0+y+0*x,.28-.55*x*x+.066),[(-.02,-.003),(.02,-.003),(.02,.003),(-.02,.003)],I['leather'],lo=False,nv=60,up=[0,1,0,0])
# ---- cloth or mail over the head and shoulders
class Cowl:
    def __init__(s,M,grow=.006,lo=1.3,smooth=6,fold=.0,peak=None,fall=1.):
        b=G.Bvh(M.V,M.F); s.na,s.ny=96,70; s.y0,s.y1=lo,1.79; a=np.arange(s.na)/s.na*2*pi; y=np.linspace(s.y0,s.y1,s.ny); A,Y=np.meshgrid(a,y); A,Y=A.ravel(),Y.ravel(); cz=np.interp(Y,[1.45,1.56,1.66],[.0,.03,.064]); s.cz=lambda q:np.interp(q,[1.45,1.56,1.66],[.0,.03,.064]); d=V3(sin(A),0*A,cos(A)); o=V3(0*A,Y,cz); k,t,_=b.ray(o+d*.4,-d,.4); R=np.where(k>=0,.4-t,np.nan).reshape(s.ny,s.na)
        for j in range(s.ny): 
            q=np.isnan(R[j]); R[j]=np.interp(a,np.r_[a[~q]-2*pi,a[~q],a[~q]+2*pi],np.tile(R[j][~q],3)) if (~q).sum()>4 else .02
        from scipy.ndimage import maximum_filter
        R=maximum_filter(np.where(y[:,None]>1.7,np.minimum(R,.14),R),size=(3,5),mode=('nearest','wrap'))
        for j in range(s.ny-2,-1,-1): 
            if y[j]<1.62: R[j]=np.maximum(R[j],R[j+1]*(1-.012*fall)) # hangs from the jaw and the back of the head
        for _ in range(smooth): R=np.maximum(R*.5+.0,(2*R+np.roll(R,1,1)+np.roll(R,-1,1)+np.vstack([R[:1],R[:-1]])+np.vstack([R[1:],R[-1:]]))/6)
        s.R=R+grow; s.fold,s.peak=fold,peak
    def __call__(s,th,y,off=0.):
        th,y=np.broadcast_arrays(np.asarray(th,float),np.asarray(y,float)); t=(th/2/pi*s.na)%s.na; g=np.clip((np.minimum(y,1.765)-s.y0)/(s.y1-s.y0)*(s.ny-1),0,s.ny-1.001); i=t.astype(int)%s.na; j=g.astype(int); f,e=t-np.floor(t),g-j; i2=(i+1)%s.na; r=mix(mix(s.R[j,i],s.R[j,i2],f),mix(s.R[j+1,i],s.R[j+1,i2],f),e)+off; cap_=np.sqrt(np.maximum(0,1-(np.maximum(0,y-1.70)/.103)**2)); r=np.where(y>1.70,np.minimum(r,mix(.118,.112,np.abs(sin(th)))*cap_+off+.004),r); r=r+s.fold*(.5*sin(th*7+y*40)+.3*sin(th*13-y*25))*sm(1.52,1.44,y); z=s.cz(y)+cos(th)*r; x=sin(th)*r; z=z-(s.peak(th,y) if s.peak else 0); return V3(x,y,z)
def cowl(name,M,m,to,open_=.74,oh=(1.575,1.735),grow=.006,fold=.006,peak=None,t=.003,bone='soft',mail=False,rim=None,rimm=None,tint=0,**k):
    p=part(name,bone=bone,cage=.012,tint=tint); p.mail=mail; C=Cowl(M,grow,to-.04,fold=fold,peak=peak,**k); op=lambda y:open_*np.sqrt(np.maximum(0,1-((y-sum(oh)/2)/((oh[1]-oh[0])/2))**2))
    lo_=(lambda th:to+.02*cos(2*th)-.03*np.maximum(0,cos(th))**3) 
    # rows: crown, down to the top of the opening, beside it, and below
    def f(u,v):
        w=1-v; y=np.interp(w,[0,.22,.30,.62,.68,1],[1.803,1.765,oh[1]+.001,oh[0]-.001,oh[0]-.008,-1]); a=op(np.clip(y,oh[0],oh[1])); th=pi+(u-.5)*2*(pi-np.maximum(a,.0005)); y=np.where(w>.68,mix(oh[0]-.008,lo_(th),(w-.68)/.32),y); return C(th,y)
    thick(p,f,t,180,130,26,17,(.8,.55),I[m],I[m],edge=(0,0,1,0),cv=[0,.08,.16,.24,.32,.35,.38,.44,.5,.56,.62,.68,.70,.74,.80,.88,.94,1],out=(0,1.6,.03),inner=.25)
    y=np.linspace(oh[0]-.001,oh[1]+.001,40); e=np.concatenate([C(op(np.clip(y,*oh)),y),C(-op(np.clip(y[::-1],*oh)),y[::-1])]); sweep(p,e,rim or .0035,I[rimm or m],loop=True,nv=160,mv=22,mu=4)
    p.C=C; return p
NAS=dict(h=.155,y1=1.71,a=.108,df=.126,db=.124,prof=lambda v:(np.maximum(0,1-(1-v)**1.35)**.72,1-v))
def helmets_c(Mail,Cap):
    """Mail: body plus what the mail hood lies on"""
    p=part('nasal',bone=13,cage=.01); H=Helm(**NAS,edge=lambda t:1.69+0*t); dome_(p,H,'steel',n=(150,100,24,9)) # a riveted cone with a nose guard, as in the tapestry
    for i in range(4):
        t=i*pi/2; v=np.linspace(.05,.99,30); sweep(p,H(np.full(30,t),v,.0012),[(-.0135,-.0015),(.0135,-.0015),(.0105,.0025),(-.0105,.0025)],I['iron'],nv=90,mv=7,mu=4,up=[cos(t),0,-sin(t),0],scale=lambda s:.55+.45*s); [dome(p,H(np.array([t]),np.array([z]),.0035)[0],[sin(t),.5,cos(t)],.0042,I['steel']) for z in np.linspace(.2,.95,7)]
    thick(p,lambda u,v:H.p(wr(u),mix(1.686,1.716,v),1,.004+.001*sin(v*pi)),.004,200,10,24,1,(.75,.03),I['iron'],out=(0,1.7,.06)); [dome(p,H.p(a,1.701,1.,.0055),[sin(a),0,cos(a)],.0042,I['steel']) for a in (np.arange(20)+.5)/20*2*pi]
    thick(p,lambda u,v:H.p((u*2-1)*mix(.17,.11,v)*(1-.25*sm(.1,0,v)),mix(1.604,1.705,v),1,.006+.004*cos((u-.5)*pi)),.0035,20,40,4,5,(.035,.1),I['iron'],out=(0,1.65,0)); dome(p,H(np.array([0.]),np.array([0.]),.001)[0],[0,1,0],.012,I['iron'],lo=True)
    # kettle hat
    p=part('kettle',bone=13,cage=.01); H=Helm(a=.116,df=.134,db=.13,h=.108,y1=1.722,edge=lambda t:1.702+0*t); dome_(p,H,'steel',n=(140,80,24,7)); br=lambda u,v:(lambda th,w:H.p(th,1.704)+V3(sin(th)*.062*w,-(.030-.006*cos(2*th))*w**1.3,cos(th)*.062*w))(wr(u),1-v); thick(p,br,.0022,160,24,28,3,(.95,.07),I['steel'],out=(0,1.5,.06),edge=(0,0,1,0)); sweep(p,br(np.linspace(0,1,120),np.zeros(120)),.0026,I['steel'],loop=True,nv=300,mv=28,mu=3,nu=8); v=np.linspace(.05,.97,20); [sweep(p,H(np.full(20,a),v,.0005),[(-.006,0),(0,.005),(.006,0)],I['steel'],lo=False,nv=60,up=[1,0,0,0]) for a in(0,pi)]; [dome(p,H.p(a,1.712,1.,.0015),[sin(a),0,cos(a)],.0042,I['iron']) for a in np.arange(14)/14*2*pi]
    # bascinet: tall skull drawn back, mail from the cheeks; with a pig-faced visor for the French
    BS=dict(a=.110,df=.130,db=.128,h=.150,y1=1.71,prof=lambda v:(np.maximum(0,1-(1-v)**1.75)**.6,1-v),lean=lambda y:-.04*sm(1.76,1.86,y))
    for nm_ in('basc','basc_open'):
        p=part(nm_,bone=13,cage=.012); H=Helm(**BS,edge=lambda t:np.where(np.abs(t)<.86,1.716-.006*cos(t*2),mix(1.625,1.585,sm(.95,2.2,np.abs(t))))); cu_=np.r_[np.linspace(0,.5-.95/2/pi,11),np.linspace(.5-.86/2/pi,.5+.86/2/pi,9),np.linspace(.5+.95/2/pi,1,11)]; dome_(p,H,'steel',n=(300,120,28,11),cu=cu_,cv=[0,.12,.28,.42,.5,.58,.68,.78,.88,.96,1]); t=np.linspace(.955,2*pi-.955,80); sweep(p,H.p(t,H.edge(t)+.004,1.,.002),.0036,I['brass'],nv=160,mv=18,mu=3,nu=8); [dome(p,H.p(a,H.edge(a)+.012,1.,.001),[sin(a),0,cos(a)],.0042,I['brass']) for a in np.linspace(1.0,2*pi-1.0,22)]
        f_=np.concatenate([H.p(np.full(14,.95),np.linspace(1.63,1.712,14),1.,.001),H.p(np.linspace(.86,-.86,24),H.edge(np.linspace(.86,-.86,24)),1.,.001),H.p(np.full(14,-.95),np.linspace(1.712,1.63,14),1.,.001)]); sweep(p,f_,.0034,I['steel'],nv=120,mv=16,mu=4); v=np.linspace(.02,.96,24); sweep(p,np.concatenate([H(np.zeros(24),v[::-1]),H(np.full(24,pi),v)]),.0028,I['steel'],lo=False,nv=120)
        if nm_=='basc':
            def V_(u,v): t=(u*2-1)*1.14; y=mix(1.560,1.730,v); sn=.082*Ga((y-1.622)/.036)*Ga(t/.36); lid=.011*Ga((y-1.672)/.011)*sm(.8,.55,np.abs(t)); return H.p(t,y-.22*sn,1-.11*sm(1.61,1.56,y),.007+sn+lid-.012*sm(.85,1,np.abs(t)/1.14))
            thick(p,V_,.002,130,110,20,16,(.30,.22),I['steel'],I['dark'],out=(0,1.64,-.05)); U_=np.linspace(0,1,30); sweep(p,np.concatenate([V_(U_,0*U_),V_(0*U_+1,U_),V_(U_[::-1],0*U_+1),V_(0*U_,U_[::-1])]),.0026,I['steel'],loop=True,lo=False,nv=300)
            for g in(1,-1):
                t=np.linspace(.10,.60,14); uu=.5+g*t/2.28; sweep(p,V_(uu,np.full(14,.668))+nrm(V_(uu,np.full(14,.668))-[0,1.66,0])*.0008,[(-.004,-.001),(.004,-.001),(.004,.001),(-.004,.001)],I['dark'],nv=40,mv=6,mu=4,up=[0,1,0,0],tint=4)
                for i in range(4):
                    for j in range(4): q=V_(np.array([.5+g*(.06+i*.028)]),np.array([.12+j*.06]))[0]; dome(p,q+nrm(q-[0,1.6,.05])*.0004,nrm(q-[0,1.6,.05]),.0032,I['dark'],h=.1)
                dome(p,H.p(g*1.06,1.716,1.,.010),[g,0,.35],.013,I['brass'],lo=True,sides=14); dome(p,H.p(g*1.06,1.716,1.,.018),[g,0,.35],.006,I['steel'])
    cowl('coif_mail',Mail,'mail',1.365,.72,(1.556,1.724),grow=.006,fold=.006,mail=True,rimm='leather',rim=.0038)
    cowl('aventail',Mail,'mail',1.375,.62,(1.560,1.70),grow=.011,fold=.007,mail=True,rimm='leather',rim=.003,fall=.2)
    cowl('hood',Cap,'wool',1.36,.74,(1.572,1.735),grow=.007,fold=.011,peak=lambda th,y:.035*sm(1.71,1.79,y)*(cos(th)<0),rim=.0045,t=.004)
    # the soft Persian cap: a tall felt crown that has slumped forward, a cloth band, flaps hanging to the shoulders
    q=cowl('tiara',Cap,'felt',1.44,.74,(1.50,1.712),grow=.007,fold=.014,peak=lambda th,y:0*th,rim=.0045,t=.004); C=q.C
    def crown(u,v):
        a=u*2*pi; t=[0,.12,.35,.6,.82,.95,1]; r=np.interp(v,t,[.1095,.111,.104,.086,.060,.030,.001]); w=sm(.1,1,v); cy=np.interp(v,t,[1.716,1.738,1.786,1.832,1.858,1.862,1.858]); cz=.064+np.interp(v,t,[0,0,-.004,.004,.038,.062,.070]); k=1+w*(.06*sin(a*3+v*6)+.045*sin(a*5-v*9))*(1-v); return V3(sin(a)*r*k,cy+cos(a)*r*-.55*w+.006*sin(a*4+v*5)*w,cz+cos(a)*r*1.12*k)
    q.both(crown,140,80,22,9,(.72,.24),I['felt'],out=(0,1.77,.06)); th=np.linspace(-pi,pi,80); sweep(q,V3(sin(th)*.1135,1.722+.003*sin(th*3)+.006*cos(th),.064+cos(th)*.1265),[(-.011,-.0015),(.011,-.0015),(.010,.0022),(-.010,.0022)],I['wool'],up=[0,1,0,0],loop=True,nv=160,mv=24,mu=4,tint=3)
    for g in(1,-1): thick(q,lambda u,v:V3(g*(.085+.004*sin(v*6))-g*.018*(u-.5),mix(1.44,1.60,v),.062+.052*(u-.5)*(1-.2*v)+.055*(1-v)+.005*sin(u*6+v*9)),.003,12,40,2,4,(.06,.17),I['felt'],out=(0,1.52,.02),edge=(1,1,1,0),key='lappet')
def plate(W,tn):
    """white harness of about 1415"""
    A_=G.Bvh(*(lambda m:(m.V,m.F))(join_(W,tn))); p=part('breast',bone='trunk',cage=.014); g_=lambda t,y:.020*np.maximum(0,cos(t))**3*Ga((y-1.20)/.12)+.002*Ga((np.abs(y-1.415))/.006)*(cos(t)>.2); f=shell(p,W,(TOP(.01),lambda t:1.0+0*t),.002,.014,I['steel'],I['leather'],bump=g_,nu=220,nv=130,mu=30,mv=10,flare=.006); a=np.linspace(0,1,160); sweep(p,f(a,np.full(160,.998)),.0038,I['steel'],loop=True,nv=300,mv=30,mu=3,nu=8)
    S=SKW(W,1.0,.014)
    q=part('fauld',bone='skirt',cage=.012)
    for i in range(5): thick(q,lambda u,v,i=i:S(wr(u),mix(.955-.042*i,1.005-.042*i,v),1.02)+V3(sin(wr(u)),0*u,cos(wr(u)))*(.0035*(1-v)+.0006*i)[:,None],.0018,170,10,26,1,(1.35,.052),I['steel'],out=(0,.95,0),edge=(0,0,1,0),inner=.15,key='fauld'); [dome(q,S(np.array([b]),np.array([.965-.042*i]),1.02)[0]+[sin(b)*.005,0,cos(b)*.005],[sin(b),0,cos(b)],.0045,I['brass']) for b in (.35,-.35,1.2,-1.2,2.2,-2.2,pi)]
    for g in(1,-1): c=yoke(A_,lambda t:g*mix(.118,.112,np.abs(t*2-1)),.62,pi-.62,.004); strap(p,c,.036,.0035,I['steel'],up=[1,0,0,0],mv=7)
def harness(pose):
    """arms and legs in plate; arms depend on the pose"""
    B=K.body(pose)[0]; A=mh.ARMS[pose]; two=pose=='rifle'
    for s_,g in(('L',1),('R',-1)):
        Sh,E,Wr=[np.array(q) for q in A[g]]; side=mh.B; V=mh.posed(pose); own=np.array([sum(mh.wt[b][i] for b in mh.sub('shoulder01.'+s_))>.5 for i in range(13380)]); M=B.keep(own[B.F].all(1)); nf=lambda P,Q:nrm(np.cross(np.cross(Q-P,[0,0,1.]),Q-P))*1.
        for nm_,P_,Q_,t0,t1,off,k_ in(('rere',Sh,E,.25,.86,.010,0),('vamb',E,Wr,.16,1.02,.009,1)):
            p=part(f'{nm_}_{pose}_{s_}',bone='arm'+s_,cage=.01); R=Around(M,[mix(P_,Q_,t0),mix(P_,Q_,t1)],[0,0,1] if abs(nrm(Q_-P_)[2])<.8 else [0,1,0],far=.11,smooth=8); thick(p,lambda u,v:R.on(wr(u),v,off+(.006*sm(.15,0,v)+.007*sm(.8,1,v) if k_ else .004*sm(.15,0,v))+.002*Ga(wr(u)/.1)),.0018,90,60,14,5,(.33,.24),I['steel'],out=mix(P_,Q_,.5)); a=np.linspace(0,1,60); [sweep(p,R.on(wr(a),z,off+.0015+(.006*sm(.15,0,z)+.007*sm(.8,1,z) if k_ else .004*sm(.15,0,z))),.0026,I['steel'],lo=False,nv=90,loop=True) for z in(.01,.99)]
            for z in(.3,.72): dome(p,R.on(np.array([1.5*g]),np.array([z]),off+.003)[0],R.on(np.array([1.5*g]),np.array([z]),1.)[0]-mix(P_,Q_,.5),.005,I['brass'])
        # elbow cop with a wing, shoulder in lames
        p=part(f'cop_{pose}_{s_}',bone='arm'+s_,cage=.012); ax=nrm(nrm(Sh-E)+nrm(Wr-E)); O_=-ax; T=nrm(np.cross(Sh-E,Wr-E)); U2=np.cross(O_,T); c=E+O_*.006; p.both(lambda u,v:c+np.outer(sin(v*pi*.5)*cos(u*2*pi)*.060,T)+np.outer(sin(v*pi*.5)*sin(u*2*pi)*.066,U2)+np.outer(cos(v*pi*.5)*.056-.014*(1-cos(v*pi*.5)),O_),60,30,12,4,(.34,.1),I['steel'],out=c); out_=T if T[0]*g>0 else -T; p.both(lambda u,v:c+out_*.058+np.outer((u-.5)*.13*(1-.5*v*v),U2)+np.outer(.052*v*sin(u*pi)**.5-.02,out_*.5+O_*-.9)+np.outer(.014*v,out_),20,14,4,2,(.13,.05),I['steel'],out=c); q=p.lo[-1]; p.lo.append((q[0].copy().flip(),*q[1:])); p.lo[-1][0].uv=q[0].uv; p.lo[-1][0].key=q[0].key='copw'; p.hi.append(p.hi[-1].copy().flip())
        p=part(f'pauld_{pose}_{s_}',bone='sh'+s_,cage=.012); d=nrm(E-Sh); c0=Sh+np.array([-g*.006,.018,0]); X_=np.array([g*1.,.45,0]); X_=nrm(X_-d*(d@X_)); Z_=np.cross(X_,d)
        for i in range(5):
            def L_(u,v,i=i): a=mix(-1.75,1.75,u); r=.083-.0045*i+.004*(1-v)+.002; h=-.052+.034*i+.040*(1-v); dm=np.sqrt(np.maximum(.05,1-(np.maximum(0,-h)/.075)**2)); return c0+np.outer(cos(a)*r*dm,X_)+np.outer(sin(a)*r*1.08*dm,Z_)+np.outer(h+0*u,d)
            thick(p,L_,.0018,50,10,9,1,(.27,.042),I['steel'],out=c0-X_*.05,edge=(1,1,1,0),inner=.15,key=f'paul{i}'); [dome(p,L_(np.array([z]),np.array([.25]))[0]+X_*.001,X_,.004,I['brass']) for z in(.12,.5,.88)]
        # gauntlet: cuff and plates over the back of the hand
        p=part(f'gaunt_{pose}_{s_}',bone='arm'+s_,cage=.012); d=nrm(Wr-E); R=Around(M,[Wr-d*.075,Wr+d*.012],[0,0,1] if abs(d[2])<.8 else [0,1,0],far=.1,smooth=8); thick(p,lambda u,v:R.on(wr(u),v,.012+.018*(1-v)**1.5),.0018,70,30,12,3,(.3,.1),I['steel'],out=Wr)
        h=mh.H; V0=mh.posed(pose); hb=mh.sub('wrist.'+s_); hw=sum(mh.wt[b] for b in hb)[:13380]; HM=B.keep((hw>.6)[B.F].all(1)); HM=inflate(HM,.0045); HM.m[:]=I['steel']; HM.U=HM.V[:,[0,1]]*1.; lo=collapse(HM,420); k_,_,w_=G.H_near(HM,lo.V); lo=lowpoly(HM,420); p.add(HM,lo)
def inflate(M,t,it=3):
    M=M.copy(); M.X={}; M.N=None; M.normals(); M.V=M.V+M.N*t; M.N=None; M.normals(); return M
def legs_plate():
    B=K.body('shield')[0]; q=(B.V[:,0]>.0)&(B.V[:,1]<.98); M=B.keep(q[B.F].all(1)); H=mh.H; hp,kn,an=H['upperleg01.L'],H['lowerleg01.L'],H['foot.L']
    p=part('cuisse',cage=.01); R=Around(M,[mix(hp,kn,.22),mix(hp,kn,.92)],[.12,0,1],far=.17,smooth=8); P['_thigh']=R; thick(p,lambda u,v:R.on((u-.5)*2*2.5,v,.011+.003*Ga((u-.5)/.03)),.002,90,80,14,6,(.5,.32),I['steel'],out=mix(hp,kn,.5)); a=np.linspace(0,1,50); [sweep(p,R.on((a-.5)*5,np.full(50,z),.012),.003,I['steel'],lo=False,nv=80) for z in(.01,.99)]; mirror(p)
    p=part('poleyn',cage=.012); R=Around(M,[mix(hp,kn,.80),mix(kn,an,.16)],[.12,0,1],far=.17,smooth=10)
    for i,(z0,z1,o_) in enumerate(((.0,.34,.0135),(.66,1.,.0135),(.25,.75,.018))): thick(p,lambda u,v:R.on((u-.5)*2*1.75,mix(z0,z1,v),o_+(.012*Ga((v-.5)/.3)*Ga((u-.5)/.22) if i==2 else 0)),.002,60,30,10,4 if i==2 else 1,(.34,.07),I['steel'],out=kn,edge=(1,1,1,1))
    p.both(lambda u,v:R.on(1.5+.35*(u-.5)*2*(1-v*.3),.5+.30*(u-.5)*0+.42*(v-.5)*0+.0*u+(.26*cos(u*2*pi)*v),.02+.018*v+0*u)+np.outer(v*sin(u*2*pi)*.035,[0,0,1.]),30,8,8,2,(.15,.05),I['steel'],out=kn); mirror(p)
    p=part('greave_full',cage=.01); R=Around(M,[mix(kn,an,.12),mix(kn,an,.97)],[.12,0,1],far=.15,smooth=6); thick(p,lambda u,v:R.on(wr(u),v,.009+.005*sm(.15,0,v)*0+.006*sm(.88,1,v)),.002,90,110,14,8,(.4,.36),I['steel'],out=mix(kn,an,.5)); [sweep(p,R.on(np.full(40,t),np.linspace(0,1,40),.010),.0018,I['steel'],lo=False,nv=90) for t in(1.57,-1.57)]; mirror(p)
