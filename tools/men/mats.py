# What things are made of: colour, roughness, metal and fine relief at any point. Colours are linear. U is in metres along the piece.
import numpy as np
M={}; I={}
class Ctx:
    def __init__(s,P,N,U,c,ao,col): s.P,s.N,s.U,s.c,s.ao,s.col=P,N,U,c,ao,col; s._={}
    def n(s,fr,oct=3,g=.5,off=0.,U=False):
        from forge import noise
        k=(str(fr),oct,g,off,U)
        if k not in s._: s._[k]=noise(np.concatenate([s.U,s.U[:,:1]*0],1) if U else s.P,fr,oct,g,off)
        return s._[k]
class Mat:
    def __init__(s,look,bump=None): s.look=look; s.bump=bump
def reg(name,look,bump=None):
    if name not in I: I[name]=len(I)
    M[I[name]]=Mat(look,bump); return I[name]
st=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(v,float)-a)/(b-a),0,1)); mix=lambda a,b,t:a+(b-a)*t; W=lambda a,b,t:a+(b-a)*t[:,None]
def NZ(P,fr,oct=3,g=.5,off=0.):
    from forge import noise
    return noise(P,fr,oct,g,off)
u3=lambda U:np.stack([U[:,0],U[:,1],U[:,0]*0],1)
DIRT=np.array([.105,.078,.05])
def metal(name,c,rough=.34,tarnish=(.1,.05,.02),amount=.5,dents=.0006,hammer=.00012,cav=None,bright=1.45,edge=60.):
    c=np.array(c); tn=np.array(tarnish); cav=np.array(cav) if cav is not None else tn*.5
    def look(x):
        a=x.n(9,4); b=x.n(38,4,.6,3.); f=x.n(170,2,.5,7.); wear=st(edge*.25,edge*2.2,x.c)*(.55+.45*b); hollow=np.clip(st(.85,.4,x.ao)*.6+st(-10,-90,x.c)*.7,0,1); t=np.clip(amount*st(.42,.72,a*.55+b*.45)+hollow*(.35+.65*b),0,1)*(1-wear*.85); al=c*(.82+.3*f)[:,None]*(.86+.28*a)[:,None]; al=W(al,tn*(.7+.7*b)[:,None],t*.8); al=W(al,cav*(.6+.8*f)[:,None],hollow*.55); al=W(al,np.minimum(c*bright,.95),wear*.75)
        sc=st(.74,.8,x.n((26,420,60),2,.5,11.))*.5+st(.76,.82,x.n((330,30,90),2,.5,5.))*.5; al=al*(1+.25*sc)[:,None]
        if x.col is not None: al=al*x.col
        return al,np.clip(rough+.38*t+.12*(f-.5)-.1*wear+.22*hollow-.05*sc,.12,.95),np.clip(1-.75*t*t-.45*hollow,0,1)
    def bump(P,U,x): return dents*3*NZ(P,26,2)+hammer*5*NZ(P,95,2)+.00006*NZ(P,(40,600,90),2)
    return reg(name,look,bump)
metal('steel',(.50,.49,.47),.34,(.16,.10,.065),.55); metal('iron',(.27,.26,.25),.5,(.13,.075,.045),.8,.0009); metal('blade',(.60,.60,.59),.24,(.24,.2,.17),.35,.0002,.00004,edge=45)
metal('bronze',(.58,.35,.135),.33,(.20,.11,.045),.38,cav=(.055,.05,.03)); metal('brass',(.66,.46,.17),.28,(.24,.14,.05),.45,.0002,.00005); metal('gold',(.80,.55,.18),.3,(.35,.2,.06),.3,.0002,.00004); metal('silver',(.66,.64,.6),.3,(.3,.27,.22),.4,.0002,.00004); metal('gunsteel',(.43,.43,.43),.27,(.2,.15,.11),.3,.00005,.00002)
def cloth(name,c,thread=.0021,slub=.5,fade=.35,dirt=.45,nap=.3,rough=.93,twill=0,pattern=None):
    c=np.array(c)
    def look(x):
        a=x.n(6,3); b=x.n(30,4,.6,2.); f=x.n(240,2,.5,4.); cc=c if pattern is None else pattern(x.U,x)
        al=cc*(.78+.34*b)[:,None]*(.84+.32*f)[:,None]; g=(al@np.array([.3,.59,.11]))[:,None]; hi=st(5,45,x.c)*.6+.4*st(.35,.8,a); al=mix(al,g*1.25+.012,(fade*hi)[:,None]); d=np.clip(st(.85,.35,x.ao)*.55+dirt*st(.5,.8,a*.5+b*.5),0,1); al=W(al,mix(al*.5,DIRT,.5),d*.75)
        if x.col is not None: al=al*x.col
        return al,rough-.05*f,np.zeros(len(al))
    def bump(P,U,x):
        return .0009*slub*(NZ(u3(U),(260,30,1),2)+NZ(u3(U),(30,260,1),2,off=9.))+.0006*nap*NZ(P,210,2)+.0012*NZ(P,42,2)
    return reg(name,look,bump)
cloth('linen',(.62,.55,.42)); cloth('wool',(.56,.53,.48),.0026,.35,.3,.4,1.,.96,1); cloth('felt',(.5,.46,.4),.0026,0,.3,.5,1.3,.97); cloth('broad',(.55,.54,.52),.0016,.1,.25,.3,.6,.94); cloth('hemp',(.44,.36,.24),.0032,.9,.3,.6)
def leather(name,c,rough=.55,worn=(.42,.27,.15),grain=1.,crack=.5):
    c=np.array(c); wn=np.array(worn)
    def look(x):
        a=x.n(12,3); b=x.n(60,3,.6,5.); f=x.n(260,2,.5,1.); w=st(25,140,x.c)*(.3+.7*b); al=c*(.7+.5*b)[:,None]*(.85+.3*a)[:,None]; al=W(al,wn*(.7+.5*f)[:,None],np.clip(w*.7+.25*st(.6,.85,a),0,1)); d=st(.8,.3,x.ao); al=W(al,al*.4+DIRT*.15,d*.8)
        if x.col is not None: al=al*x.col
        return al,np.clip(rough+.2*(b-.5)+.15*d-.1*w,.2,.95),np.zeros(len(al))
    def bump(P,U,x):
        from forge import cells
        p,q=cells(P,300); return .00022*grain*st(.0,.35,q-p)+.0008*crack*NZ(P,55,3)+.0004*NZ(P,150,2)
    return reg(name,look,bump)
leather('leather',(.155,.082,.042)); leather('hide',(.34,.23,.13),.75,(.5,.38,.24)); leather('black',(.022,.019,.017),.36,(.12,.08,.055)); leather('buff',(.62,.57,.46),.8,(.75,.7,.6),.5,.3); leather('red',(.27,.045,.03),.5,(.4,.17,.1)); leather('sole',(.10,.06,.035),.8)
def wood(name,c,c2,rough=.6,shine=0.):
    c,c2=np.array(c),np.array(c2)
    def look(x):
        g=NZ(u3(x.U),(260,7,1),4,.6); h=NZ(u3(x.U),(60,2.2,1),3,.5,4.); b=x.n(30,3); al=W(np.broadcast_to(c,(len(g),3)),c2,st(.3,.75,g*.6+h*.4)); al=al*(.8+.35*b)[:,None]; d=st(.8,.35,x.ao); al=W(al,al*.35,d); w=st(40,200,x.c); al=W(al,al*1.35+.02,w*.6)
        if x.col is not None: al=al*x.col
        return al,np.clip(rough-.15*shine+.2*(g-.5)+.15*d,.2,.95),np.zeros(len(al))
    def bump(P,U,x): return .0005*NZ(u3(U),(260,7,1),3,.6)+.0006*NZ(P,40,2)
    return reg(name,look,bump)
wood('ash',(.42,.28,.155),(.24,.145,.075)); wood('walnut',(.145,.07,.035),(.055,.027,.015),.42,.5); wood('yew',(.45,.26,.11),(.27,.13,.05),.5); wood('board',(.30,.21,.13),(.15,.095,.055),.75); wood('bone',(.62,.55,.40),(.5,.42,.28),.45)
def hair(name,c,c2,rough=.55,fr=520):
    c,c2=np.array(c),np.array(c2)
    def look(x):
        g=NZ(u3(x.U),(fr,9,1),3,.6); h=NZ(u3(x.U),(90,7,1),2,.5,3.); al=W(np.broadcast_to(c,(len(g),3)),c2,st(.25,.8,g*.6+h*.4)); al=al*(.25+.85*st(.2,.9,x.ao))[:,None]
        if x.col is not None: al=al*x.col
        return al,rough+.1*(g-.5),np.zeros(len(al))
    def bump(P,U,x): return .0016*NZ(u3(U),(90,7,1),2,.5,3.)+.0009*NZ(u3(U),(fr,9,1),2,.6)
    return reg(name,look,bump)
hair('horsehair',(.05,.042,.038),(.018,.014,.012)); hair('crest',(.42,.36,.27),(.6,.53,.4)); hair('bearskin',(.030,.024,.021),(.010,.008,.007),.7,300); hair('feather',(.5,.46,.4),(.34,.3,.25),.8,700); hair('cow',(.30,.17,.085),(.19,.10,.05),.7,420); hair('wicker',(.44,.32,.16),(.28,.19,.09),.7)
def dull(name,c,rough=.7,me=0.): c=np.array(c); return reg(name,lambda x:(np.broadcast_to(c,(len(x.P),3))*(.8+.4*x.n(50,3))[:,None]*(1 if x.col is None else x.col),np.full(len(x.P),rough),np.full(len(x.P),me)))
dull('dark',(.012,.011,.01),.85); dull('cord',(.5,.46,.38),.85); dull('enamel',(.3,.3,.3),.4)
def mail(name='mail'): # only for looking at work here: in the game mail has a picture of its own (mailtile.py)
    def h(U):
        q=U/np.array([.0092,.0072]); q=q.copy(); q[:,0]+=.5*(np.floor(q[:,1])%2); r=(q-np.floor(q))-.5; d=np.hypot(r[:,0],r[:,1]*.85); return st(.17,.05,np.abs(d-.37))
    def look(x): r=h(x.U); al=np.array([.34,.33,.31])*(.12+.9*r)[:,None]*(.75+.5*x.n(20,3))[:,None]; return al,.42+.2*(1-r),np.clip(.3+.7*r,0,1)
    return reg(name,look,lambda P,U,x:.0011*h(U))
mail()
def scr(P):
    """cuts and scrapes in a few directions"""
    o=0
    for a,f,t in((.5,11,.80),(1.25,19,.815),(2.5,13,.805)): c,s=np.cos(a),np.sin(a); q=np.stack([P[:,0]*c+P[:,1]*s,P[:,1]*c-P[:,0]*s,P[:,2]],1); o=o+st(t,t+.02,NZ(q,(f,300,20),2,.5,21.+f))
    return np.clip(o,0,1)
def painted(name,fn,wear=.5,rough=.6,under='board',thick_=.0004):
    """fn(U)->(colour n x 3) in linear light; chips show the wood"""
    def look(x):
        al,ro,_=M[I[under]].look(x); c=np.asarray(fn(x.U)); b=x.n(34,4,.6,8.); f=x.n(150,3,.6,2.); a=x.n(7,3,.5,6.); e=st(20,90,x.c); chip=st(.0,.05,b*.55+f*.45-(.70-.13*wear)+.22*e+.06*(a-.5)); s=scr(x.P); chip=np.clip(chip+s*.75*wear,0,1); x._['chip']=chip
        c=c*(.78+.35*b)[:,None]; g=(c@np.array([.3,.59,.11]))[:,None]; c=mix(c,g,.14+.2*a[:,None]); d=np.clip(st(.85,.4,x.ao)*.7+.45*st(.5,.8,a*.6+b*.4),0,1); c=W(c,c*.35+DIRT*.45,d*.7); return W(c,al*1.1,chip),np.clip(mix(rough+.15*f+.2*d,ro+.1,chip),0,1),np.zeros(len(c))
    def bump(P,U,x):
        b,f,a=NZ(P,34,4,.6,8.),NZ(P,150,3,.6,2.),NZ(P,7,3,.5,6.); e=st(20,90,x.c); ch=st(.0,.05,b*.55+f*.45-(.70-.13*wear)+.22*e+.06*(a-.5)); return -thick_*ch+.0003*f-.0006*scr(P)*wear
    return reg(name,look,bump)
