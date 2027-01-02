# Paint for the attack helicopter: works out every texel's place on the machine, then colour, height, shine and metal from rules. No photographs are used.
# usage: python3 tools/apache_paint.py <hi|lo> <work folder>   (after "apache.py model"); needs a C compiler for rays.c
import sys,os,math,ctypes,subprocess,numpy as np
from PIL import Image
LV,WORK=sys.argv[1:3]; HI=LV=='hi'; HERE=os.path.dirname(os.path.abspath(__file__)); PX=2048 if HI else 1024; SUP=int(os.environ.get('SUP',2))
so=os.path.join(WORK,'rays.so'); subprocess.check_call(['cc','-O3','-ffast-math','-shared','-fPIC',os.path.join(HERE,'rays.c'),'-o',so,'-lm']); L=ctypes.CDLL(so); F=lambda a:a.ctypes.data_as(ctypes.c_void_p); f32=lambda a:np.ascontiguousarray(a,np.float32)
Z=np.load(f'{WORK}/{LV}.npz'); V,N,U,T,mat,grp=[Z[k] for k in('V','N','U','T','mat','grp')]; names=list(Z['names']); G={n:i for i,n in enumerate(names)}
PAINT,DARK,STEEL,INSIDE,HOT,BLADE,RUBBER,CLOTH,HELM,VISOR,BRASSY,LENS,MISSILE,LIGHT,STRAP,WHITE,RED=range(17)
# ---- contact shade, worn edges, tight corners: followed by rays at the final size, kept between runs
def everything():
    out=[]
    def put(n,t=(0,0,0),mir=False): v=V[T[grp==G[n]]]+np.array(t); out.append(v*(-1,1,1) if mir else v)
    for n in names:
        if n in('glass','blade'): continue
        if n in('pod','rack') or n[-1]=='*': put(n); put(n,mir=True)
        elif n=='hellfire':
            for m in(0,1):
                for y in(.03,-.305):
                    for s in(1,-1): put(n,(s*.2-.2,y-.03,0),m)
        else: put(n)
    return f32(np.concatenate(out))
def fill(px,at):
    """which triangle covers each texel, and the values carried by its corners"""
    sv=np.zeros((len(T),3,3),np.float32); sv[...,:2]=U[T]*px; at=f32(at); k=at.shape[-1]; o=np.zeros((px*px,k),np.float32); i=np.full(px*px,-1,np.int32); z=np.zeros(px*px,np.float32); L.rast(len(T),F(sv),F(at),k,px,px,F(z),F(o),F(i),0); return i,o
at=np.concatenate([V[T],N[T]],-1); cache=f'{WORK}/{LV}_ao.npz'
if not os.path.exists(cache) or os.path.getmtime(cache)<os.path.getmtime(f'{WORK}/{LV}.npz'):
    i,o=fill(PX,at); p=np.nonzero(i>=0)[0]; P,n=f32(o[p,:3]),f32(o[p,3:]/np.linalg.norm(o[p,3:],axis=1)[:,None]); w=everything(); L.tree(len(w),F(w)); rng=np.random.default_rng(1); d=rng.normal(size=(8192,3)); d=f32(d/np.linalg.norm(d,axis=1)[:,None]); R=int(os.environ.get('RAYS',40)); res=np.ones((PX*PX,3),np.float32)
    for c,(nn,mx,lift,r) in enumerate(((n,.9,.003,R),(f32(-n),.030,.0015,R//2),(n,.10,.002,R//2))): a=np.zeros(len(p),np.float32); L.shade(len(p),F(P),F(nn),len(d),F(d),r,ctypes.c_float(mx),ctypes.c_float(lift),F(a)); res[p,c]=a
    np.savez(cache,res=res.reshape(PX,PX,3),on=(i>=0).reshape(PX,PX))
Q=np.load(cache); AO=Q['res']; ON=Q['on']
def soft(a,on,n=1): # smooths ray noise without mixing separate pieces of the sheet
    for _ in range(n):
        s=np.zeros_like(a); w=np.zeros(on.shape,np.float32)
        for dy,dx,k in((0,0,4),(0,1,2),(0,-1,2),(1,0,2),(-1,0,2),(1,1,1),(1,-1,1),(-1,1,1),(-1,-1,1)): m=np.roll(on,(dy,dx),(0,1))*k; s+=np.roll(a,(dy,dx),(0,1))*m[...,None]; w+=m
        a=np.where(on[...,None],s/np.maximum(w,1)[...,None],a)
    return a
AO=soft(AO,ON,2)
# ---- every texel, twice as fine as the final sheet
S=PX*SUP; ids,o=fill(S,at); p=np.nonzero(ids>=0)[0]; t=ids[p]; P,n=o[p,:3].copy(),o[p,3:].copy(); n/=np.linalg.norm(n,axis=1)[:,None]; del o
M,g=mat[t],grp[t]; ao,edge,nook=[np.repeat(np.repeat(AO[...,c],SUP,0),SUP,1).ravel()[p] for c in range(3)]; edge=1-edge
e1,e2=V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]; a1,a2=U[T[:,1]]-U[T[:,0]],U[T[:,2]]-U[T[:,0]]; det=a1[:,0]*a2[:,1]-a1[:,1]*a2[:,0]; det=np.where(abs(det)<1e-14,1e-14,det)[:,None]; TU=(e1*a2[:,1:]-e2*a1[:,1:])/det; TV=(e2*a1[:,:1]-e1*a2[:,:1])/det; lu=np.linalg.norm(TU,axis=1)/S; lv=np.linalg.norm(TV,axis=1)/S; tx=np.maximum(lu,lv)[t].clip(.0005,.05)
x,y,z=P.T; nx,ny,nz=n.T; ax=abs(x); K=len(p); print(LV,'texels',K,'metres per texel %.4f'%np.median(tx*SUP))
def lat(i,j,k): h=(i*374761393+j*668265263+k*2147483647%1274126177)&0xffffffff; h=((h^(h>>13))*1274126177)&0xffffffff; return ((h^(h>>16))&0xffff)/65535.
from concurrent.futures import ThreadPoolExecutor
pool=ThreadPoolExecutor(4)
def noise(a,b,c):
    a,b,c=f32(a),f32(b),f32(c); r=np.empty(len(a),np.float32); n=len(a)//4+1; list(pool.map(lambda i:L.noise(len(a[i:i+n]),F(a[i:i+n]),F(b[i:i+n]),F(c[i:i+n]),F(r[i:i+n])),range(0,len(a),n))); return r
def fbm(f,o=3,s=(1,1,1),off=0):
    r=0;a=.5;q=0
    for i in range(o): r=r+a*noise(x*f*s[0]+off,y*f*s[1]+off*1.7,z*f*s[2]+off*.6); q+=a; a*=.5; f*=2.03
    return r/q
st=lambda a,b,v:(lambda q:q*q*(3-2*q))(np.clip((v-a)/(b-a),0,1))
mix=lambda a,b,k:a+(b-a)*(k[:,None] if np.ndim(a)>1 or np.ndim(b)==1 and np.ndim(k)==1 and len(b)==3 else k)
IS=lambda *q:np.isin(g,[G[k] for k in q if k in G]); m_=lambda *q:np.isin(M,q)
body=IS('body','body*'); skin=m_(PAINT); H=np.zeros(K,np.float32); tint=np.zeros(K,np.float32); riv=np.zeros(K,np.float32); ink=np.zeros(K,np.float32); grime=np.zeros(K,np.float32)
side=abs(nx)>.55; top=ny>.5; under=ny<-.5
wash=.42*(noise(x*7,y*7,z*7)*.9+.55)*np.where(ny>.3,1,.55)
# ---- seams: grooves cut in the skin with a row of rivets on both sides
def seam(d,on,along,w=.0045,pitch=.062,rows=(-.024,.024)):
    global H,riv
    k=(1-st(w*.5,w*.5+np.maximum(tx,w*.6),abs(d)))*on*np.clip(w*1.6/np.maximum(tx*SUP,1e-4),.35,1); H=np.minimum(H,-.0022*k); grime[:]=np.maximum(grime,np.maximum(k*1.15,(1-st(.004,.055,abs(d)))*on*wash))
    for r in rows:
        q=(along/pitch); q=(q-np.floor(q)-.5)*pitch; e=np.hypot(d-r,q); riv=np.maximum(riv,(1-st(.0045,.0045+np.maximum(tx,.003),e))*on)
def sec(zs,on):
    for v in zs: seam(z-v,on,np.where(side,y,x))
def rect(u,v,u0,u1,v0,v1,on,r=.03,raised=0,tone=None,latch=True,pitch=.058):
    """a door or plate on the skin: outline, screws, its own shade of paint, latches"""
    global H,riv,ink,tint
    du,dv=abs(u-(u0+u1)/2)-(u1-u0)/2+r,abs(v-(v0+v1)/2)-(v1-v0)/2+r; d=np.hypot(np.maximum(du,0),np.maximum(dv,0))+np.minimum(np.maximum(du,dv),0)-r; near=on&(d<.05)
    along=np.where(du>dv,v,u); seam(d,near,along,rows=(-.020,),pitch=pitch); ins=on&(d<0)
    if raised: H+=raised*(1-st(-.006,.004,d))*on
    tint+=np.where(ins,(tone if tone is not None else (math.sin(u0*91+v0*37)*.5)*.16),0)
    if latch:
        for q in(.25,.75): k=ins&(abs(u-(u0+(u1-u0)*q))<.022)&(abs(v-(v0+.032))<.010); ink=np.maximum(ink,k*.55); H-=k*.0015
def slats(u,v,u0,u1,v0,v1,on,pitch=.030):
    """a louvred grille"""
    global H
    k=on&(u>u0)&(u<u1)&(v>v0)&(v<v1); q=(v/pitch)%1; H+=np.where(k,-.006+.010*q,0); grime[:]=np.maximum(grime,np.where(k,1-.9*q,0)); tint[:]-=k*.12; rect(u,v,u0-.03,u1+.03,v0-.03,v1+.03,on,.02,0,0,False)
fus=body&skin&~((z>.58)&(y>2.06+.0*z)&(ax<.66)&(y>np.interp(z,[.5,1.4,2.3,3.2,4.1],[2.36,2.19,2.06,1.97,1.91]))); main=fus&(ax<.68)&(y<2.45); boom=main&(z<-2.9); nac=fus&(ax>.72)&(y>1.95)&(z<.9); cheek=IS('body*')&skin&(z>.8)&(y<1.5)&(y>.7)&(ax<1.0); wingp=IS('body*')&skin&(abs(y-1.5)<.14)&(ax>.6)&(z<1.15)&(z>-.1); hump=fus&(ax<.6)&(y>2.05)&(z<.7)&~wingp; fin=fus&(z<-7.6)&(ax<.12)&(y>2.1)
sec((4.28,3.3,2.34,1.38,.48,-.72,-1.9,-2.95,-4.05,-5.2,-6.35,-7.5,-8.3),main&~cheek&~fin&(y<2.5)); sec((-.1,-1.25,-2.3,-3.2),hump&(y>2.5-.0*z))
for v in(1.28,1.88): seam(y-v,main&side&(z<.45)&~cheek&~wingp,z)
for v in(.86,): seam(y-v,main&side&(z>0)&~cheek,z)
seam(ax-.16,main&under,z); seam(ax-.17,hump&top&(z<-.9),z)
# doors along the boom and the sides
for a,b,c,d,f in((-3.85,-3.15,1.42,1.80,0),(-5.05,-4.25,1.50,1.80,.02),(-6.15,-5.45,1.52,1.80,-.05),(-7.3,-6.55,1.60,1.84,.04),(-1.75,-.95,1.36,1.80,-.03),(-2.8,-2.1,1.38,1.82,.05),(-.6,.3,1.60,2.02,.03),(1.5,2.2,1.52,1.84,.04),(2.45,3.2,1.5,1.78,-.04),(3.45,4.15,1.5,1.70,.03)): rect(z,y,a,b,c,d,main&side&~cheek&~wingp,tone=f*1.6)
rect(z,y,-.62,-.15,1.06,1.24,main&side,tone=-.05); slats(z,y,-1.62,-1.15,1.05,1.22,main&side)
slats(z,y,-2.55,-1.95,2.28,2.50,hump&(abs(nx)>.35),.034); rect(x,z,-.14,.14,-1.28,-.78,hump&top,tone=.05); rect(x,z,-.13,.13,-2.75,-1.95,hump&(ny>.3),tone=-.06); slats(x,z,-.09,.09,-3.02,-2.84,hump&(ny>.3)) if 0 else None
# cheeks
sec((3.95,2.62,1.95,1.30),cheek)
for a,b in((2.75,3.80),(2.08,2.5),(1.42,1.84)): rect(z,y,a,b,.92,1.36,cheek&(abs(nx)>.5),tone=.05 if b>3 else -.05,raised=.002)
for a,b in((2.75,3.80),(1.42,2.5)): rect(z,ax,a,b,.70,.90,cheek&top,tone=-.04)
# engine cowlings
sec((.40,-.38,-1.12,-1.5),nac); rect(z,y,-.98,.24,2.16,2.66,nac&(abs(nx)>.55),tone=.07,raised=.003); rect(z,ax,-.28,.28,.84,1.20,nac&top,tone=-.05); rect(z,ax,-1.05,-.48,.84,1.20,nac&top,tone=.05); slats(z,y,-1.44,-1.2,2.24,2.56,nac&(nx>.5)); slats(ax,z,.88,1.16,-1.42,-1.2,nac&top)
# wings, tail surfaces
for v in(.95,1.38,1.98,2.32): seam(ax-v,wingp&(abs(ny)>.5),z)
for v in(.80,.30): seam(z-v,wingp&(abs(ny)>.5),x)
rect(ax,z,2.05,2.30,.42,.70,wingp&top,tone=.06); rect(ax,z,1.06,1.34,.42,.72,wingp&top,tone=-.05)
stab=IS('stab')&skin; zs=z+8.72
for v in(.34,.80,1.25,1.58): seam(ax-v,stab,z)
for v in(.03,-.42): seam(zs-v,stab,x)
rect(ax,zs,.86,1.14,-.32,-.08,stab&top,tone=.05)
for v in(2.5,2.95,3.25): seam(y-v,fin&side,z)
fz=(z+7.95+(y-2.1)*.62)/1.15; seam((fz+.28)*1.1,fin&side&(y>2.3),y); seam((fz+.72)*1.1,fin&side&(y>2.3),y); rect(z,y,-9.0,-8.72,2.62,2.86,fin&side,tone=.06)
# skin is never quite flat between its frames
H+=(fbm(2.6,2,off=7)-.5)*.007*(skin&~IS('pod'))+(noise(x*9,y*9,z*9)-.5)*.0010*skin
H+=riv*.0011*skin; pod=IS('pod'); rack=IS('rack'); hell=IS('hellfire'); zp=z-.92
seam(np.arctan2(y-1.02,x-1.70)%1.2566-.63,pod&skin,z,pitch=.09); ink=np.maximum(ink,(pod&skin&(abs(zp-.42)<.012))*.5)
# ---- paint
C=lambda h:np.array([(lambda c:c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(0,2,4)],np.float32)
col=np.zeros((K,3),np.float32); rough=np.full(K,.6,np.float32); metal=np.zeros(K,np.float32)
def base(k,c,r,m=0): col[k]=C(c); rough[k]=r; metal[k]=m
base(m_(PAINT),'53573f',.60); base(m_(DARK),'2b2c2b',.55,.2); base(m_(STEEL),'8d8f90',.40,.85); base(m_(INSIDE),'1a1b1b',.8); base(m_(HOT),'43423d',.66,.35); base(m_(BLADE),'2d2f2e',.62); base(m_(RUBBER),'222222',.88); base(m_(CLOTH),'6b6d4f',.9); base(m_(HELM),'75775f',.5); base(m_(VISOR),'0a0b0e',.08); base(m_(BRASSY),'a98a4c',.4,.8); base(m_(LENS),'0d0a14',.07,.0); base(m_(MISSILE),'3f4434',.5); base(m_(LIGHT),'8f9a7c',.4); base(m_(STRAP),'4a4b36',.85); base(m_(WHITE),'c9c9c0',.5); base(m_(RED),'8a1712',.25)
big=fbm(.9,3); mid=fbm(5,3,off=3); fine=fbm(34,2,off=5); paint=m_(PAINT,MISSILE)
# every panel was painted on another day
cell=np.floor(z/1.13+3.1).astype(np.int64)*7+np.floor(y/.52+ax*.6).astype(np.int64)*3+np.floor(ax/.8).astype(np.int64); tint+=(lat(cell,cell*3,cell*5).astype(np.float32)-.5)*np.where(ny>.3,.30,.13)*(paint&body); tint=np.where(ny>.3,tint*1.5,tint)
col*=(1+(tint+(big-.5)*.34+(mid-.5)*.20+(fine-.5)*.10)*np.where(paint,1,.5))[:,None]
fade=st(.1,.9,ny)*st(.30,.75,.6*big+.4*mid)*paint; col=mix(col,C('8b886a'),.55*fade); rough+=.10*fade+(mid-.5)*.22*(paint|m_(BLADE,DARK))
patch=st(.60,.64,fbm(1.7,2,off=21))*paint*body; col=mix(col,C('474c37'),.45*patch) # touched up with fresh paint
cov=body&paint&(ax<.13)&(y>1.98)&(z<-3.6)&(z>-7.9); cn=np.floor((z+3.72)/1.36).astype(np.int64); col=mix(col,C('6f7154'),.55*cov*(cn%2==0)); col=mix(col,C('3b4030'),.55*cov*(cn%2!=0))
# dirt runs down the sides, sits in corners and seams
run=st(.52,.80,fbm(7,3,(1,.10,1),11))*st(.25,.8,abs(nx))*paint; nk=1-np.clip(nook,0,1); dirt=np.clip(.55*run+1.1*st(.25,.75,nk)*(.4+mid)+.9*grime,0,1)
col=mix(col,C('28261f'),.62*dirt*np.where(m_(INSIDE,LENS,VISOR),0,1)); rough=mix(rough,np.float32(.82),.5*dirt*(~m_(LENS,VISOR)))
# oil below the rotor head and round the gearboxes
oil=st(.50,.72,fbm(6,3,(1,.25,.35),31))*(hump*st(-2.2,-.2,z)*st(2.5,3.0,y)+ (fin|body)*np.exp(-((y-3.2)**2*9+(z+9.0)**2*7))*.8); col=mix(col,C('1c1a16'),.6*np.clip(oil,0,1)); rough=mix(rough,np.float32(.34),.6*np.clip(oil,0,1))
# soot: thrown back from the exhausts over the boom, the cowling ends, the tail
d=np.clip(-(z+1.9),0,9); wide=.40+.14*d; s1=np.exp(-((ax-.52-.0*d)/np.maximum(wide,.1))**2)*np.exp(-((y-2.15)/(.62+.03*d))**2)*np.exp(-d/3.4)*st(-1.5,-2.5,z) ; s2=nac*st(-.9,-1.6,z)*.75; s3=(stab*np.exp(-((ax-.75)/.55)**2)*.33+fin*.22); hot=m_(HOT)
soot=np.clip((s1*1.9*(fus|hot|m_(DARK,LIGHT,MISSILE))+s2+s3)*(.50+1.0*fbm(3.2,4,(1,1,.35),41)),0,1); col=mix(col,C('0e0d0c'),.88*soot); rough=mix(rough,np.float32(.93),.7*soot); metal*=1-.8*soot
deep=hot*(z<-2.0); k=st(-1.5,-2.42,z); heat=fbm(5,3,off=51); col[hot]=mix(mix(np.tile(C('474740'),(K,1)),C('4a3e34'),k*heat*1.3),C('151312'),np.clip(k*1.05-.25+.5*(heat-.5),0,.93))[hot]; fins=m_(STEEL)&body&(z<-1.9)&(ax>.6)&(y>1.9); col[fins]=C('2a2624'); metal[fins]=.4; rough[fins]=.75
# dust on what faces the sky and on everything near the wheels
dust=np.clip(.95*st(.35,.95,ny)*st(.44,.66,.45*fbm(1.7,2,off=65)+.55*fbm(9,3,(1,1,.45),61))+.75*st(1.25,.2,y)*(.35+mid)*IS('body','body*','yoke','cradle')+.25*st(.55,.85,mid)*m_(RUBBER),0,1)*(~m_(LENS,VISOR,LIGHT,HOT,CLOTH,HELM,INSIDE,BLADE)); col=mix(col,C('a3977a'),.56*dust*(1-.75*soot)); rough=mix(rough,np.float32(.92),.6*dust)
# anti-slip walkways: wing roots, beside the engines
walk=(wingp&top&(ax<1.05)&(z>.02)&(z<.95))|(fus&top&(ax>.42)&(ax<.80)&(abs(y-2.645)<.03)); col=mix(col,C('24251f'),.72*walk*(.6+.6*mid)); rough[walk]=.95; H+=walk*(noise(x*160,y*160,z*160)-.5)*.0016
# worn edges: primer, then bare metal
open_=st(.62,.92,nook); rub=open_*np.clip(edge*1.8-.72+(fbm(16,3,off=71)-.5)*2.6,0,1)*paint*~m_(MISSILE)*np.where(IS('tads','pnvs','stab'),.45,1); chips=open_*st(.745,.79,fbm(38,3,off=81))*st(.56,.68,fbm(2.2,2,off=82))*paint*(body|stab|pod); wear=np.clip(st(.35,.75,rub)+chips*.5,0,1); col=mix(col,C('8d9069'),.75*st(.06,.45,rub)); col=mix(col,C('a9aaa2'),.80*wear); metal=np.maximum(metal,.75*wear); rough=mix(rough,np.float32(.42),.8*wear); H-=wear*.0003
ed=st(.30,.8,edge)*m_(DARK,STEEL,BLADE); col=mix(col,C('8a8a86'),.38*ed*(.4+mid)); metal=np.maximum(metal,.5*ed)
streak=st(.50,.70,noise(x*17,y*5,z*.55+3)*.6+.4*noise(x*41,y*9,z*.8+9)); s4=streak*st(-1.9,-2.7,z)*np.exp(-np.clip(-(z+2.6),0,9)/3.0)*np.exp(-((ax-.30)/.34)**2)*st(-.2,.5,ny)*(body|m_(LIGHT))*(y<2.9)*(y>1.5); s5=.8*streak*(wingp&top)*st(.35,-.1,z); col=mix(col,C('11100e'),.80*np.clip(s4+s5,0,1)); rough=mix(rough,np.float32(.93),.6*np.clip(s4+s5,0,1))
# ---- blades: bare nickel nose, dull yellow tips
bl=IS('blade')&m_(BLADE); nose=bl*st(.066,.072,x)*(z>1.7); col=mix(col,C('77787a'),nose*.8); metal=np.maximum(metal,nose*.75); rough=mix(rough,np.float32(.45),nose); k=bl*(z>7.02)*(z<7.2); col=mix(col,C('a98a2e'),.8*k*(.5+.7*mid)); col=mix(col,C('6d6654'),.45*bl*st(3,7.3,z)*mid)
for v in(1.72,2.9,4.15,5.4): seam(z-v,bl,x,rows=())
tr=np.hypot(y-3.36,z+9.02); tb=IS('tail')&m_(BLADE); col=mix(col,C('a98a2e'),.8*tb*(tr>1.24)*(tr<1.33)*(.5+.7*mid))
# ---- markings. Nothing here can be read: rows of little blocks stand for stencilled text
def words(u,v,u0,v0,w,rows,on,size=.022,seed=1,dark=.7):
    global ink
    r=np.floor((v0-v)/(size*1.7)).astype(np.int64); c=np.floor((u-u0)/(size*.22)).astype(np.int64); inr=((v0-v)%(size*1.7))<size; word=lat(np.floor((u-u0)/(size*.95)).astype(np.int64),r,r*0+seed)>.2; k=on&(u>u0)&(u<u0+w)&(r>=0)&(r<rows)&inr&(lat(c,r+np.floor(((v0-v)%(size*1.7))/(size*.34)).astype(np.int64)*17,c*0+seed)>.42)&word; ink=np.maximum(ink,k*dark)
sd=main&side
for a,b,w,r,q in((2.55,1.72,.4,3,1),(1.55,1.46,.32,2,2),(-.5,1.96,.42,3,3),(-3.75,1.90,.5,2,4),(-5.0,1.46,.34,3,5),(-6.1,1.87,.45,2,6),(-2.75,1.34,.36,2,7)): words(z,y,a,b,w,r,sd&~wingp,seed=q)
for a,b,w,r,q in((-.9,2.60,.4,2,8),(.0,2.24,.3,3,9),(-.34,2.10,.35,1,10)): words(z,y,a,b,w,r,nac&(nx>.5),seed=q)
words(zp,y,.15,1.04,.42,2,pod&skin&side,.03,11); words(zp,y,-.55,1.10,.3,3,pod&skin&side,.018,12); words(z,y,2.9,1.24,.5,2,cheek&(nx>.5),.024,13); words(z,y,-8.95,2.5,.3,2,fin&side,.03,14); zh=z-1.0; words(zh,y,-.25,1.08,.34,2,hell&m_(MISSILE)&side,.022,15)
for v in(.26,): ink=np.maximum(ink,(wingp&top&(abs(z-v)<.008)&((ax*9)%1<.62))*.6)
ink=np.maximum(ink,(stab&top&(abs(zs+.38)<.008)&((ax*9)%1<.62))*.6)
col=mix(col,C('14150f'),np.clip(ink,0,1)*(.45+.5*mid))
def badge(k,c,a=.8): global col; col=mix(col,C(c),a*k*(.55+.6*mid)*(1-.6*soot))
badge(main&~fin&(z>-8.20)&(z<-8.13),'74271c',.75) # keep clear of the tail rotor
tri=lambda u,v,s:np.maximum(abs(u)*1.732+v,-v*2)-s
for zz,yy in((1.02,2.0),(3.0,1.62)): q=tri(z-zz,y-yy,.07); badge(sd&(abs(q)<.016),'7d2a20')
q=abs(z-.47); badge(nac&(q<.012)&(abs(nx)>.4),'9c2b20',.7); badge(pod&skin&(abs(zp-.60)<.018),'a98a2e',.75); badge(pod&skin&(abs(zp-.545)<.012),'6b3a24',.8)
badge(hell&m_(MISSILE)&(abs(zh-.28)<.022),'b8962c',.9); badge(hell&m_(MISSILE)&(abs(zh+.22)<.018),'6b3a24',.9); badge(IS('rocket')&m_(MISSILE)&(zp>.83),'8a7a3a',.6)
badge((IS('body')&m_(DARK)&(y>3.05)&(ax<.03)&(z>1.5)),'3a3a38',.5)
# lenses: coated glass, each its own colour; screens in the cockpit glow faintly in the picture
ln=m_(LENS); jam=ln&body&(ax<.2)&(y>2.9); col[jam]=mix(np.tile(C('07090b'),(K,1)),C('1c2226'),st(2.97,3.17,y))[jam]; rough[jam]=.10; scr=ln&body&(z>1.9)&(y>1.9)&(y<2.5)&(ax<.3); col[scr]=C('0c1a12'); rough[scr]=.15; eye=ln&IS('tads'); sh=np.exp(-((y-1.19+(ax-.19)*1.1-.07)/.030)**2)+.5*np.exp(-((y-1.19+(ax-.19)*1.1-.005)/.014)**2); col[eye]=mix(mix(np.tile(C('05070a'),(K,1)),C('17303a'),st(1.03,1.36,y)),C('7f9aa6'),.55*np.clip(sh,0,1))[eye]; seek=ln&hell; col[seek]=C('2a211c'); rough[seek]=.10; metal[ln&(IS('tads')|IS('pnvs'))]=.35; lamp=m_(LIGHT); col=mix(col,C('c9d2a2'),.75*lamp); dome=m_(HELM)&body&(z<-4); col[dome]=(C('a8a695')*(.75+.5*mid[:,None]))[dome]
# cloth folds, straps, tyre scuffs
cl=m_(CLOTH); H+=cl*(fbm(13,3,(1,.45,1),91)-.5)*.02; col=mix(col,C('4b4e36'),cl*.5*st(.5,.7,fbm(9,2,off=92))); tq=m_(RUBBER)&body; col=mix(col,C('6d6452'),.35*tq*st(.45,.75,mid))
# the flat tops of wings and stabiliser take the boom's own tone, dull all over: pale and smooth they pass for panes of glass from behind
bt=np.median(col[boom&top],0).astype(np.float32); flat=(stab|wingp)*st(.25,.6,ny); col=mix(col,bt*np.float32((1.08,1,.82))*(.50+.30*fbm(4,3,off=77))[:,None]*np.clip(.55+.5*col.mean(1)/max(float(np.median(col[(stab|wingp)&top])),1e-3),.6,1.25)[:,None],.85*flat); rough=np.maximum(rough,.90*flat); metal*=1-.85*flat
line=stab*st(.016,.010,abs(zs+.30)); col=mix(col,C('0b0b0a'),.85*line); H-=line*.002 # hinge of the moving part
# ---- sheets
col*=(.55+.45*np.clip(nook,0,1)**.8)[:,None]; rough=np.clip(rough,.05,1); metal=np.clip(metal,0,1); col=np.clip(col,0,1)
full=lambda v,d=0:(lambda a:(a.__setitem__(p,v),a)[1])(np.full((S*S,)+v.shape[1:],d,np.float32)).reshape((S,S)+v.shape[1:])
h=full(H); on=ids.reshape(S,S)>=0; tt=ids.reshape(S,S)
def slope(ax_,l): # only between texels of one piece: a jump in place on the machine means another piece
    a,b=np.roll(h,1,ax_),np.roll(h,-1,ax_); oa,ob=np.roll(on,1,ax_)&on,np.roll(on,-1,ax_)&on; dh=np.where(oa&ob,(b-a)/2,np.where(ob,b-h,np.where(oa,h-a,0))); return dh/l
LU,LV_=full(lu[t].astype(np.float32),1),full(lv[t].astype(np.float32),1); sx=slope(1,np.maximum(LU,1e-4)); sy=slope(0,np.maximum(LV_,1e-4)); k=1.0
nm=np.stack([-sx*k,-sy*k,np.ones_like(sx)],-1); nm[...,:2]=np.clip(nm[...,:2],-1.1,1.1); nm[~on]=(0,0,1)
def down(a): # to final size, ignoring empty texels
    w=on.reshape(PX,SUP,PX,SUP).sum((1,3)); q=(a*on[...,None]).reshape(PX,SUP,PX,SUP,-1).sum((1,3))/np.maximum(w,1)[...,None]; return q,w>0
def grow(a,m,n=10): # spreads colours outwards so that smaller copies do not pick up the gaps
    a=a.copy(); m=m.copy()
    for _ in range(n):
        s=np.zeros_like(a); w=np.zeros(m.shape,np.float32)
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                if dx or dy: q=np.roll(m,(dy,dx),(0,1)); s+=np.roll(a,(dy,dx),(0,1))*q[...,None]; w+=q
        f=~m&(w>0); a[f]=s[f]/w[f][:,None]; m|=f
    a[~m]=a[m].mean(0); return a
c,w=down(full(col)); c=grow(c,w); c=np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055); nn,_=down(nm); nn=grow(nn,w); nn/=np.linalg.norm(nn,axis=-1)[...,None]
orm,_=down(full(np.stack([np.clip(ao,0,1)**1.15,rough,metal],-1))); orm=grow(orm,w); out=os.path.join(HERE,'../assets/apache'+('' if HI else '_lo')); im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
im(c).save(out+'_c.webp',quality=86,method=6); im(nn*.5+.5).save(out+'_n.jpg',quality=92,subsampling=0,optimize=True); im(orm).save(out+'_orm.webp',quality=82,method=6); print({e:os.path.getsize(out+e)//1024 for e in('_c.webp','_n.jpg','_orm.webp')},'KB')
