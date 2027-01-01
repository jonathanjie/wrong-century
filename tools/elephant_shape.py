"""The war elephant as a distance function: an Indian bull, three metres twenty at the shoulder (the twenty Pyrrhus brought to Italy were Indian).
Two domes on the skull, a level to humped back, small ears, one finger on the trunk. Joints are where the game's bones are."""
import numpy as np
from sdf import *
Z=[-2.16,-2.06,-1.9,-1.6,-1.15,-.6,0,.5,.95,1.35,1.7]
TOP=[2.52,2.72,2.88,3.06,3.19,3.24,3.23,3.2,3.17,3.12,3.0]
BOT=[2.44,2.2,1.98,1.66,1.44,1.33,1.31,1.38,1.52,1.84,2.15]
HW=[.03,.2,.4,.66,.86,.96,.95,.84,.68,.5,.36]
MID=[.5,.5,.5,.5,.47,.45,.45,.47,.5,.5,.5]
TR=curve([[0,2.66,2.30],[0,2.3,2.6],[0,1.8,2.78],[0,1.25,2.76],[0,.8,2.66],[0,.48,2.74],[.0,.36,2.95],[.0,.42,3.12]],7)
TRr=[(0,.27),(.14,.232),(.3,.186),(.5,.142),(.68,.112),(.82,.09),(.93,.076),(1,.07)]
TL=curve([[0,2.66,-1.98],[0,2.42,-2.15],[0,1.8,-2.17],[.0,1.35,-2.09],[0,1.22,-2.06]],5)
EYE=np.array([.392,2.735,2.155]); FL=(.53,.82); HL=(.52,-1.28)
def body(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]; t,b,w,m=[spline(z,Z,v) for v in(TOP,BOT,HW,MID)]; c=b+(t-b)*m; u=(y-c)
    h=np.where(u>0,t-c,c-b); n=np.where(u>0,1.78,2.25); q=((x/w)**n+(np.abs(u)/h)**n+1e-9)**(1/n); k=np.minimum(w,h); d=(q-1)*k*.8
    ex=np.maximum(np.maximum(Z[0]-z,z-Z[-1]),0); return np.sqrt(np.maximum(d,0)**2+ex**2)+np.minimum(d,0)
def foot(p,cx,cz,r,f):
    q=p-np.array([cx,0,cz],F); ry=r+.03*sm(.2,.0,q[:,1])-.045*sm(.1,.3,q[:,1]); rad=np.sqrt(q[:,0]**2+((q[:,2]-(.03 if f else 0))/np.where(q[:,2]>0,1.09,1.0))**2)-ry; v=np.maximum(-q[:,1]+.005,q[:,1]-.36);
    s=smax(rad,v,.05)
    for a in((-62,-31,0,31,62) if f==1 else (-48,-16,16,48)): # toenails
        t=np.radians(a); R=r+.022; n=ell(p,(cx+np.sin(t)*R,.062,cz+np.cos(t)*R*1.07+.02),(.060,.056,.016),ry=-a if 0 else a); s=smin(s,n,.012)
    return s
def legs(p):
    x,z=FL; f=smin(cap(p,(.50,2.42,.84),(.545,1.45,.70),.33,.255,.86),cap(p,(.545,1.5,.70),(.54,.74,.84),.25,.185),.10)
    f=smin(f,ell(p,(.545,1.4,.60),(.15,.22,.14),rx=-14),.14) # point of the elbow
    f=smin(f,ell(p,(.54,.76,.865),(.172,.19,.165)),.07); f=smin(f,cap(p,(.54,.72,.84),(.54,.2,.82),.18,.203),.06); f=smin(f,foot(p,.54,z,.225,1),.05)
    f=smin(f,ell(p,(.54,.42,.66),(.10,.19,.07)),.09) # sinews behind
    g=smin(cap(p,(.43,2.3,-1.22),(.52,1.32,-1.08),.56,.285,.68),ell(p,(.5,1.28,-.93),(.165,.2,.15)),.14)
    g=smin(g,cap(p,(.525,1.3,-1.10),(.53,.68,-1.33),.25,.165),.12); g=smin(g,cap(p,(.47,2.1,-1.55),(.53,.78,-1.45),.30,.09,.75),.14); g=smin(g,ell(p,(.53,.72,-1.45),(.11,.17,.1),rx=18),.09); g=smin(g,cap(p,(.53,.66,-1.35),(.53,.2,-1.28),.148,.172),.06); g=smin(g,foot(p,.53,-1.28,.205,2),.05)
    return f,g
def head(p):
    P=p.copy(); P[:,0]=np.abs(P[:,0])
    d=ell(P,(0,2.94,1.76),(.45,.47,.47)); d=smin(d,ell(P,(.185,3.24,1.70),(.245,.23,.35),rx=-12,rz=-8),.24)
    d=smin(d,ell(P,(0,2.86,2.03),(.335,.42,.29),rx=-14),.14); d=smin(d,ell(P,(.0,2.58,2.22),(.285,.33,.29),rx=-24),.12)
    d=smin(d,ell(P,(.25,2.47,1.90),(.2,.31,.36),rx=-10),.2); d=smin(d,cap(P,(.27,2.86,2.14),(.40,2.80,1.98),.10,.115),.09)
    d=smin(d,cap(P,(.34,2.62,2.1),(.38,2.68,1.72),.11,.15),.2)
    d=smax(d,-ell(P,(.53,3.0,1.97),(.15,.2,.17)),.12) # hollow of the temple
    d=smin(d,cap(P,(.165,2.66,2.2),(.262,2.3,2.475),.13,.092),.13) # root of the tusk
    d=smin(d,cap(P,(0,2.30,1.9),(0,2.14,2.3),.2,.095),.09); d=smin(d,ell(P,(0,2.09,2.36),(.075,.06,.13),rx=14),.06) # lower jaw and its pointed lip
    d=smax(d,-ell(P,(.0,2.2,2.48),(.155,.045,.17),rx=18),.05) # mouth
    # eye: a shallow pit under a heavy brow; ball, lids and lashes are separate pieces
    d=smin(d,cap(P,(.325,2.80,2.235),(.43,2.80,2.06),.03,.035),.075); d=smin(d,cap(P,(.35,2.665,2.205),(.425,2.68,2.08),.018,.02),.06); e=P-EYE.astype(F); e[:,1]*=1.25; d=smax(d,.046-np.sqrt((e*e).sum(1)),.03)
    return d
def trunk(p):
    P=p.copy(); P[:,0]=np.abs(P[:,0]); t,d,w=along(P,TR); r=spline(t,*zip(*TRr)); back=np.where(w[:,2]<0,1,0)*sm(.0,.3,-w[:,2]/(d+1e-4)); r=r*(1-.10*back*sm(.1,.4,t)); D=d-r
    D=smin(D,cap(P,TR[-3],TR[-1]+[0,.052,.06],.03,.018),.03) # the one finger
    for g in(1,): D=smax(D,-cap(P,TR[-5]+[.029,0,0],TR[-1]+[.029,.0,.05],.021,.025),.012)
    return D
def tail(p): t,d,w=along(p,TL); return d-spline(t,[0,.2,.6,1],[.085,.06,.034,.024])
def fold(p,a,b,r,w):
    """a soft crease along a line: how deep, 0-1"""
    a=np.array(a,F); b=np.array(b,F); d=b-a; q=p-a; t=np.clip(q@d/(d@d),0,1); e=q-t[:,None]*d; s=np.sqrt((e*e).sum(1)); return np.exp(-(s/w)**2)*sm(0,.15,t)*sm(1,.85,t)*r
def shape(p):
    P=p.copy(); P[:,0]=np.abs(P[:,0]); y,z=P[:,1],P[:,2]
    b=body(P); f,g=legs(P); b=smin(b,ell(P,(.45,2.33,.84),(.32,.70,.42),rx=8),.24); b=smin(b,ell(P,(.36,2.52,-1.35),(.38,.55,.48)),.2)
    b=smin(b,f,.15); b=smin(b,g,.16)
    n=smin(cap(P,(0,2.72,1.72),(0,2.45,.95),.44,.66,.84),cap(P,(0,2.34,1.75),(0,2.05,1.1),.26,.3,.9),.2); h=head(P); h=smin(h,trunk(P),.13); d=smin(smin(b,n,.18),h,.13); d=smin(d,tail(P),.06)
    # skin that hangs: between elbow and belly, in front of the thigh, under the throat; and the lines where it is pulled in
    d=smin(d,cap(P,(.50,1.50,.42),(.40,1.42,-.05),.10,.05,.5),.2); d=smin(d,cap(P,(.55,1.42,-.82),(.46,1.5,-.35),.07,.05,.5),.22); d=smin(d,cap(P,(0,2.2,1.72),(0,1.75,1.05),.07,.09,.55),.16)
    d=d+fold(P,(.80,2.6,.45),(.62,1.55,.36),.03,.075)+fold(P,(.66,2.9,1.25),(.42,2.1,1.32),.035,.07)+fold(P,(.50,2.9,1.45),(.34,2.2,1.5),.02,.05)+fold(P,(.80,2.1,-.72),(.60,1.5,-.66),.03,.07)
    return d
def sag(p):
    """loose skin: folds a few centimetres wide, in metres outwards. Worked into the surface itself."""
    P=p.copy(); P[:,0]=np.abs(P[:,0]); x,y,z=P.T; h=0
    w=np.stack([x,y,z],1); n=noise(w*3.1,5)-.5; n2=noise(w*7,6)-.5
    hind=sm(-.6,-.8,z); leg=sm(1.75,1.2,y)*(1-sm(1.0,1.5,z)) # rings on the legs, baggy behind the knee and above the foot
    for c,a,s in((.255,.013,.022),(.335,.011,.024),(.43,.008,.022),(.93,.010,.026),(1.02,.012,.028),(1.13,.010,.03),(1.28,.011,.035),(1.44,.009,.035)):
        yy=y+.10*n+.05*n2+(z-np.where(z<0,-1.28,.82))*np.where(z<0,.22,-.10); h=h+leg*a*.8*np.exp(-((yy-c)/s)**2)
    tr=sm(2.25,2.45,z)*sm(2.55,2.2,y) # trunk: thick soft rings
    t,_,wv=along(P,TR); front=sm(-.03,.06,wv[:,2]*.7+wv[:,1]*.7)
    h=h+tr*.0055*np.sin(t*np.interp(t,[0,1],[95,150])+2.4*n)*(.35+.65*front)
    nk=np.exp(-((z-1.28)/.2)**2)*sm(3.1,2.7,y); h=h+nk*.012*np.sin((z*1.0+.25*y)*52+5*n) # neck
    bl=sm(1.95,1.5,y)*sm(-.9,-.5,z)*sm(.6,.3,z); h=h+bl*.007*np.sin(x*34+z*9+5*n) # belly
    rump=sm(-1.0,-1.5,z)*sm(1.3,1.7,y)*sm(2.7,2.2,y); h=h+rump*.009*np.sin(y*26+z*16+6*n)
    fl=np.exp(-((z+.62)/.3)**2)*sm(2.5,2.1,y)*sm(1.3,1.6,y); h=h+fl*.008*np.sin(z*36+y*9+5*n)
    return h
def full(p): return shape(p)-sag(p)*1.0

# ---- what is made as separate pieces ----
def ear(nu,nv,back,g=1):
    """Left ear, small and folded over at the top as Indian elephants have it. Front (away from the head) or back face: points, and u (root to edge), angle."""
    A=np.radians([100,92,80,66,48,28,8,-12,-32,-50,-66,-78,-88,-98,-106]); Ro=[.30,.37,.47,.565,.62,.645,.65,.66,.69,.735,.765,.74,.62,.45,.33]
    v=np.linspace(0,1,nv+1); a=A[0]+(A[-1]-A[0])*v; rho=spline(-a,-A,Ro)*1.02; rho=rho*(1-.03*np.maximum(0,np.sin(a*9+1))**6-.055*np.exp(-((a+.62)/.035)**2)-.035*np.exp(-((a+1.02)/.03)**2)-.03*np.exp(-((a-.1)/.025)**2)+.008*np.sin(a*23))
    u=1-(1-np.linspace(0,1,nu+1))**1.35; U,a=np.meshgrid(u,a,indexing='ij'); rho=np.broadcast_to(rho,U.shape); root=np.stack([.455-.02*v,3.03-.60*v,1.60+.10*v],1)[None]
    o=np.array([.66,0,-.75]); n=np.array([.75,0,.66]); up=np.array([0,1.,0]); C=np.array([.445,2.74,1.64])
    curl=sm(.25,1.15,a); t=np.clip((U-.74)/.26,0,1); th=t*curl*3.3; r=.26*rho/3.3; ue=np.where(U>.74,.74*rho+np.where(curl>.01,r/np.maximum(curl,.01)*np.sin(th),t*.26*rho),U*rho)
    dn=np.where(U>.74,r/np.maximum(curl,.01)*(1-np.cos(th)),0)+.055*np.sin(np.minimum(U*3.2,np.pi))*(1-.4*curl)+.022*np.sin(a*5.5+U*3)*U*U+.014*np.sin(a*13+U*5)*U**3-.05*U*U*sm(.2,-1.2,a)
    Q=C+o*(ue*np.cos(a))[...,None]+up*(ue*np.sin(a))[...,None]+n*dn[...,None]; w=(1-sm(0,.3,U))[...,None]; P=(root*(1-U[...,None])+(Q)*U[...,None])*w+Q*(1-w)
    N=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9; N*=np.sign((N@n).mean()); th=.011*(1-U)+.0035; th=th*np.sqrt(np.clip((1-U)*14,0,1)); P=P+N*(th*(-1 if back else 1))[...,None]; N=N*(-1 if back else 1)
    i=np.arange(nu)[:,None]*(nv+1)+np.arange(nv)[None]; i=i.ravel(); T=np.concatenate([np.stack([i,i+1,i+nv+2],1),np.stack([i,i+nv+2,i+nv+1],1)]); k=(np.cross(P.reshape(-1,3)[T[:,1]]-P.reshape(-1,3)[T[:,0]],P.reshape(-1,3)[T[:,2]]-P.reshape(-1,3)[T[:,0]])*N.reshape(-1,3)[T[:,0]]).sum()
    return P.reshape(-1,3),N.reshape(-1,3),(T if k>0 else T[:,::-1]),U.ravel(),a.ravel()
TUSK=curve([[.215,2.42,2.34],[.27,2.16,2.54],[.315,1.88,2.84],[.305,1.72,3.16],[.27,1.72,3.42]],10)
def eyeball(n=10):
    a=np.array([.80,-.05,.60]); a/=np.linalg.norm(a); f=np.cross([0,1,0],a); f/=np.linalg.norm(f); u=np.cross(a,f); th=np.linspace(0,1.75,n//2+1); ph=np.linspace(0,2*np.pi,n+1); N=(a[None,None]*np.cos(th)[:,None,None]+(f[None,None]*np.cos(ph)[None,:,None]+u[None,None]*np.sin(ph)[None,:,None])*np.sin(th)[:,None,None]); P=EYE+a*.002+N*.034; i=(np.arange(n//2)[:,None]*(n+1)+np.arange(n)[None]).ravel(); T=np.concatenate([np.stack([i,i+n+2,i+1],1),np.stack([i,i+n+1,i+n+2],1)]); P=P.reshape(-1,3); N=N.reshape(-1,3); k=(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])*N[T[:,0]]).sum(); return P,N,(T if k>0 else T[:,::-1]),np.stack([th[:,None]*np.cos(ph)[None]*.5,th[:,None]*np.sin(ph)[None]*.5],-1).reshape(-1,2)
def lid(up,n):
    """an eyelid as a soft roll round the ball, from corner to corner"""
    a=np.array([.80,-.05,.60]); a/=np.linalg.norm(a); f=np.cross([0,1,0],a); f/=np.linalg.norm(f); u=np.cross(a,f); t=np.linspace(-1,1,n+1); h=(.0165 if up else -.019)*np.sqrt(np.maximum(0,1-t**2))+.003*t; x=t*.041; d=np.sqrt(np.maximum(0,.0375**2-h*h-(x*.72)**2)); C=EYE+f*x[:,None]+u*h[:,None]+a*(d+.0015)[:,None]; C[:,1]+=(.006 if up else -.004); return C,np.interp(np.abs(t),[0,.8,1],[.0105,.0085,.005])
