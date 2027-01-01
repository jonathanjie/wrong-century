"""python3 tools/elephant.py [shape|maps|all] : builds assets/elephant.js, elephant_c.webp, elephant_n.jpg, elephant_m.jpg
Our own model from first to last (elephant_shape.py); nothing scanned or borrowed. Needs numpy scipy scikit-image fast-simplification xatlas meshoptimizer pillow."""
import sys,os,json,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from elephant_shape import *; import beastbake as B; from beastbake import nrm
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); W=os.environ.get('WORK','/tmp/')+'elephant_'; SIZE=int(os.environ.get('SIZE',2048)); what=(sys.argv+['all'])[1]; T0=time.time()
LEV=[(15000,(14,44),(20,12),(10,6),10),(4200,(7,16),(9,7),(6,4),5),(1050,(3,8),(5,5),(0,0),0),(470,(2,6),(4,4),(0,0),0)]
SK,EF,EB,TU,EY,LI,HA=range(7)
def bones(p,part):
    """bone, second bone, share of the second: the numbers the game's poses use"""
    x,y,z=p.T; b=np.full(len(p),16); c=b.copy(); s=np.zeros(len(p))
    hd=sm(1.02,1.55,z)*sm(1.55,1.95,y-.25*(z-1.3)); c[:]=17; s[:]=hd
    t,d,_=along(p.astype(F),TR); J=[0]
    for q in((0,2.1,2.7),(0,1.6,2.78),(0,1.05,2.72),(0,.6,2.68)): J.append(float(along(np.array([q],F),TR)[0][0]))
    J.append(1.); ids=[0,1,2,13,14]; on=(z>1.9)&(d<.36)&((y<2.62)|(z>2.28))&((t>.06))&~((t<.34)&(d>.255)); mid=[(J[i]+J[i+1])/2 for i in range(5)]
    for i in range(5):
        lo=mid[i-1] if i else 0.; hi=mid[i]; m=on&(t>=lo)&(t<hi) if i<4 else on&(t>=lo); b[m]=17 if i==0 else ids[i-1]; c[m]=ids[i]; s[m]=(sm(0,1,(t-lo)/(hi-lo)) if i<4 else np.minimum(1,sm(0,1,(t-lo)/(hi-lo))))[m]
    ta=(part==SK)&(z<-1.95)&(along(p.astype(F),TL)[1]<.14)|((part==HA)&(z<0)); b[ta]=16; c[ta]=5; s[ta]=sm(2.6,2.3,y)[ta]
    lg=(y<2.45)&(part==SK)&(z<1.5)&~ta; f=z>-.3; up=np.where(f,18,22); w=sm(2.3,1.72,y)*sm(.10,.34,x)*np.where(f,sm(1.5,1.2,z)*sm(.15,.5,z),sm(-.55,-.9,z)); low=sm(1.14,.8,y); k=lg&(y<=1.2); b[lg]=16; c[lg]=up[lg]; s[lg]=w[lg]; b[k]=up[k]; c[k]=up[k]+1; s[k]=low[k]
    e=(part==EF)|(part==EB); b[e]=17; c[e]=3; s[e]=sm(.47,.66,x)[e]; h=(part==TU)|(part==EY)|(part==LI)|((part==HA)&(z>0)); b[h]=17; c[h]=17; s[h]=0; return np.stack([b,c,s*255],1)
def strand(a,d,l,w,sag=1.,n=3):
    """a hair: thin pointed ribbon, seen from both sides"""
    d=nrm(np.array(d,float)); s=nrm(np.cross(d,[.31,.2,.93])); P=[];  N=[]
    for i in range(n+1): t=i/n; c=np.array(a)+d*l*t+np.array([0,-sag*l*t*t*.5,0]); P+=[c-s*w*(1-t)*.5,c+s*w*(1-t)*.5]; N+=[nrm(np.cross(s,d))]*2
    T=[]
    for i in range(n): k=i*2; T+=[[k,k+1,k+3],[k,k+3,k+2]]
    T=np.array(T[:-1]); return np.array(P),np.array(N),np.concatenate([T,T[:,::-1]])
def parts(l):
    """everything but the skin, for one level"""
    _,er,tu,ey,ha=LEV[l]; o=[]
    for k,bk in((EF,0),(EB,1)): P,N,T,_,_=ear(*er,bk); o.append((k,P,N,T))
    C=TUSK[np.round(np.linspace(0,len(TUSK)-1,tu[0])).astype(int)]; P,N,T,_=tube(C,np.interp(np.linspace(0,1,tu[0]),[0,.3,.7,.93,1],[.062,.06,.043,.018,.002]),tu[1]); o.append((TU,P,N,T))
    if ey[0]:
        P,N,T,_=eyeball(ey[0]); o.append((EY,P,N,T))
        for up in(0,1): C,r=lid(up,ey[0]); P,N,T,_=tube(C,r,ey[1]); o.append((LI,P,N,T))
    rng=np.random.default_rng(4)
    if ha:
        C,_=lid(1,16); ax=nrm(np.array([.80,-.05,.60])) # lashes: long, pointing down and out
        for i in range(2,15,1 if l==0 else 3): o.append((HA,*strand(C[i]+ax*.008,ax*.8+np.array([0,-.35,0])+(C[i]-EYE)*6+rng.normal(size=3)*.12,.055,.0045*(1 if l==0 else 2.5),.5)))
    nt=[34,12,5,2][l]; E_=TL[-1]
    for i in range(nt): a=i*2.4; t=rng.uniform(.55,1); q=TL[int((len(TL)-1)*t)]; sd=1 if i%2 else -1; o.append((HA,*strand(q+np.array([abs(.016*np.cos(a)),0,.02*np.sin(a)]),[.10*abs(np.cos(a)),-1,.55*np.sin(a)*(.6 if np.sin(a)>0 else 1)],rng.uniform(.28,.46),[.014,.03,.06,.12][l],.1,3 if l==0 else 2)))
    return o
def build():
    st=float(os.environ.get('STEP','.0105')); v,f=surface(full,(-.021,-.02,-2.35),(1.15,3.62,3.4),st); v=v.astype(F); print('surface',len(f),time.time()-T0); v,f=B.halve(v,f,.0055); n=grad(full,v,.005)
    d=1+1.3*sm(1.5,1.9,v[:,2])+.25*sm(.5,.3,v[:,1]); t=B.collapse(f,v,n*d[:,None],.2,LEV[0][0],.5); u,i=np.unique(t,return_inverse=True); a=v[u].astype(float); t=i.reshape(-1,3); n=n[u].astype(float); n[a[:,0]==0,0]=0; n=nrm(n)
    def whole(P,N,T,l):
        pt=[np.full(len(P),SK)]; Ps,Ns,Ts=[P],[N],[T]; c=len(P)
        for k,p,q,r in parts(l): pt.append(np.full(len(p),k)); Ps.append(p); Ns.append(q); Ts.append(r+c); c+=len(p)
        return np.concatenate(Ps),np.concatenate(Ns),np.concatenate(Ts),np.concatenate(pt)
    P,N,T,pt=whole(a,n,t,0); z=P[:,2]; big=1+.0*z; print('mesh',len(T))
    # head and trunk get twice the picture the back gets: shrink the rest before the flat map is made
    fc=P[T].mean(1); m,i,uv=B.unwrap(P,T,N,SIZE); S=dict(P0=P[m],N0=N[m],T0=i,U0=uv,K0=pt[m])
    lods(S); np.savez(W+'mesh.npz',**S); print('built',time.time()-T0)
def lods(S):
    i,uv=S['T0'],S['U0']; ts=i[(S['K0'][i]==SK).all(1)]
    for l in(1,2,3):
        u,tt=B.lower(S['P0'],ts,uv,LEV[l][0],S['N0'],err=.4,w=[0,.25,.1,.05][l]); p_,n_,uv_=S['P0'][u],S['N0'][u],uv[u]; P=[p_];N_=[n_];U=[uv_];K=[np.full(len(u),SK)];T_=[tt];c=len(u)
        for k,p,q,r in parts(l): # the same pieces with fewer triangles take their place on the flat map from the nearest part of the fine one
            src=np.nonzero(S['K0']==k)[0]; g=S['P0'][src];
            if k==HA: u2=np.repeat(uv[src[:1]],len(p),0)
            else:
                fs=i[(S['K0'][i]==k).all(1)]; ct=S['P0'][fs].mean(1); from scipy.spatial import cKDTree
                # each triangle whole from one chart
                tr=cKDTree(ct); r0=r; p=p[r0].reshape(-1,3); q=q[r0].reshape(-1,3); r=np.arange(len(p)).reshape(-1,3); _,j=tr.query(p[r].mean(1)); tri=fs[j]; aa=S['P0'][tri]; e1,e2=aa[:,1]-aa[:,0],aa[:,2]-aa[:,0]; G=np.stack([e1,e2],2); pin=np.linalg.pinv(G); u2=np.zeros((len(p),2))
                for c3 in range(3): w=np.einsum('nij,nj->ni',pin,p[r[:,c3]]-aa[:,0]); u2[r[:,c3]]=uv[tri[:,0]]+w[:,:1]*(uv[tri[:,1]]-uv[tri[:,0]])+w[:,1:]*(uv[tri[:,2]]-uv[tri[:,0]])
            P.append(p);N_.append(q);U.append(u2);K.append(np.full(len(p),k));T_.append(r+c);c+=len(p)
        S.update({'P%d'%l:np.concatenate(P),'N%d'%l:np.concatenate(N_),'U%d'%l:np.concatenate(U),'K%d'%l:np.concatenate(K),'T%d'%l:np.concatenate(T_)}); print('level',l,len(S['T%d'%l]),c)
# ---- skin ----
def nails(P):
    d=np.full(len(P),9,F)
    for cx,cz,r,an in((.54,.82,.225,(-62,-31,0,31,62)),(.53,-1.28,.205,(-48,-16,16,48))):
        for a in an: t=np.radians(a); R=r+.022; d=np.minimum(d,ell(P,(cx+np.sin(t)*R,.062,cz+np.cos(t)*R*1.07+.02),(.060,.056,.016),ry=a))
    return sm(.006,.0,d)
def creases(P):
    """height in metres: a net of creases at three sizes, long rings on trunk and legs, and a pebbled grain"""
    x,y,z=P.T; w=np.stack([noise(P*6,s)-.5 for s in(11,12,13)],1)*.09; Q=P+w; leg=sm(1.7,1.3,y)*sm(1.9,1.4,z); t,d,wv=along(P,TR); tr=sm(.34,.27,d)*sm(.02,.12,t); hd=sm(1.5,1.8,z)*(1-tr)
    st=np.clip(leg+tr,0,1); net=lambda k,sx,sy,sd,wd: (1-st)*cracks(Q*np.array([sx,sy,sx],F),sd,wd)+st*cracks(Q*np.array([sx*.8,sy*2.1,sx*.8],F),sd+40,wd*1.3)
    big=net(0,12,14,21,.16); mid=net(0,31,36,31,.22); fin=net(0,72,84,81,.3); g=cells(P*np.array([112,126,112],F)+w*60,41)[0]
    soft=1-.65*hd*sm(2.75,3.0,y); nl=nails(P); ring=tr*sm(-.02,.07,wv[:,2]+wv[:,1]*.5)*(1-np.abs(np.sin(t*190+noise(P*9,3)*3)))**3
    return (-.0017*(1-big)*soft*(.35+1.1*noise(P*2.2,7))-.0016*(1-mid)*(.35+.65*soft)*(.5+.9*noise(P*3.3,8))-.0006*(1-fin)-.0004*g-.0045*ring)*(1-nl)-.0004*nl*noise(P*np.array([160,9,160],F),5)
E0=np.array([.445,2.74,1.64]); EO=np.array([.66,0,-.75])
def veins(P):
    """on the ear: branching raised lines from the root, and fine wrinkles"""
    q=P-E0.astype(F); e,u=q@EO.astype(F),q[:,1]; r=np.sqrt(e*e+u*u); a=np.arctan2(u,e)+.18*(noise(P*5,4)-.5)+.08*(noise(P*13,5)-.5); h=0
    for k,(n,r0,wd) in enumerate(((5.,.06,.010),(10.,.24,.007),(21.,.40,.0045))): c=np.abs(((a*n/2.4+.37*k)%1)-.5)*2.4/n*np.maximum(r,.03); h=h+np.exp(-(c/wd)**2)*sm(r0,r0+.1,r)*sm(.75,.45,r)*(.0045,.003,.002)[k]
    return h-.0011*(1-cracks(P*np.array([48,26,48],F)+(noise(P*9,8)*.8)[:,None],51,.25))-.0008*cells(P*110,52)[0]
def relief(P,K):
    h=np.zeros(len(P),F); m=(K==SK)|(K==LI); h[m]=creases(P[m]); m=(K==EF)|(K==EB); h[m]=veins(P[m]); m=K==TU
    if m.any(): q=P[m]; t=along(q,TUSK)[0]; h[m]=-.0006*(1-cracks(np.stack([q[:,0]*30,q[:,1]*30+q[:,2]*4,t*2.2],1),61,.07))*sm(.7,.2,t)+.0002*noise(q*60,3)
    return h
def paintjob(P,N,K,h,ao):
    """colour (linear), roughness"""
    x,y,z=P.T; n1,n2,n3=fbm(P*2.3,4,70),fbm(P*9,3,71),noise(P*60,72); base=np.array([.150,.128,.108])*(.72+.55*n1)[:,None]*(.88+.24*n2)[:,None]; c=base; cr=np.clip(-h/.0042,0,1); c=c*(1-.50*cr)[:,None]; rough=.80-.10*n2+.1*cr
    t,d,_=along(P,TR); tr=sm(.34,.27,d)*sm(.0,.1,t)
    # bare pink, freckled: edges of the ears, the trunk, the cheeks
    er=(K==EF)|(K==EB); q=P-E0.astype(F); r=np.hypot(q@EO.astype(F),q[:,1]); pk=np.where(er,sm(.34,.66,r)*.9+.1,tr*sm(.0,.22,t)*.75+sm(2.0,2.2,z)*sm(2.75,2.4,y)*.5); fr=sm(.52,.66,noise(P*95,80)*.55+fbm(P*22,3,81)*.55+pk*.17-.06)*sm(.15,.5,pk); c=c*(1-fr*.55)[:,None]+np.array([.27,.170,.135])*(fr*.55)[:,None]
    c=np.where((K==EF)[:,None],c*np.array([1.08,.97,.93]),c)
    # dust: thrown over the back, lying in the hollows, and dried mud on the feet
    up=sm(-.1,.85,N[:,1])*sm(1.9,2.9,y); du=np.clip(up*(.35+.8*n1)+.35*cr*sm(1.2,2.6,y)+.22*n2*n1,0,.85); mud=np.clip(sm(1.0,.12,y+.5*(n1-.5))*(.25+.9*n2),0,.85); dust=np.array([.33,.24,.155]); c=c*(1-du*.62)[:,None]+dust*(du*.62)[:,None]; c=c*(1-mud*.6)[:,None]+np.array([.23,.165,.105])*(mud*.6)[:,None]; rough=np.maximum(rough,.82*np.maximum(du,mud)+.15)
    wet=sm(.055,.03,np.sqrt(((P-EYE-np.array([0,-.02,.0]))**2).sum(1))); wet=np.maximum(wet,sm(.05,.015,np.abs(P-np.array([.375,2.66,2.19])).max(1))*.7); c=c*(1-.55*wet)[:,None]; rough=rough-.42*wet # the eye weeps
    ml=sm(.07,.02,np.abs(ell(P,(.0,2.2,2.48),(.155,.045,.17),rx=18)))*(K==SK); c=c*(1-ml*.8)[:,None]+np.array([.30,.10,.085])*(ml*.8)[:,None]; rough=rough-.35*ml
    ns=sm(.025,.008,-cap(P,TR[-5]+[.029,0,0],TR[-1]+[.029,.0,.05],.021,.025)*-1)*(t>.9); c=c*(1-.55*ns)[:,None]
    nl=nails(P)*(K==SK); c=c*(1-nl)[:,None]+(np.array([.25,.195,.14])*(.55+.6*n2)[:,None])*nl[:,None]; rough=rough*(1-nl)+.58*nl; so=sm(.012,.0,y); c=c*(1-.4*so)[:,None]
    m=K==TU
    if m.any(): tt=along(P[m],TUSK)[0]; iv=np.array([.62,.53,.37])*(.84+.25*n1[m]+.1*n2[m])[:,None]; rt=sm(.42,.1,tt)*.75+.25*n2[m]; c[m]=(iv*(1-rt*.6)[:,None]+np.array([.25,.14,.06])*(rt*.6)[:,None])*(1-.5*np.clip(-h[m]/.0012,0,1)*sm(.5,.1,tt))[:,None]; rough[m]=.40+.3*n2[m]*rt
    m=K==EY
    if m.any():
        ax=nrm(np.array([.80,-.05,.60])); q=nrm(P[m]-EYE-ax*.002); an=np.arccos(np.clip(q@ax,-1,1)); ri=noise(np.stack([np.arctan2(q[:,1],q[:,2])*9,an*6,an*0],1).astype(F),9); ir=np.array([.085,.036,.013])*(.55+.9*ri)[:,None]; w1=sm(.20,.24,an)[:,None]; w2=sm(.58,.66,an)[:,None]; e=np.array([.004,.003,.003])*(1-w1)+ir*w1; c[m]=e*(1-w2)+np.array([.10,.06,.045])*w2; rough[m]=.06
    c[K==HA]=[.018,.014,.012]; rough[K==HA]=.5; return c,np.clip(rough,.05,1)
def texel(Z):
    """for the places in Z (low place, low normal, part): detailed normal, colour, shade, roughness"""
    P,N,K=Z[:,:3].astype(F),nrm(Z[:,3:6]),np.round(Z[:,6]).astype(int); sk=K==SK; n=N.copy(); Q=P.copy()
    if sk.any():
        q=P[sk].copy(); nn=N[sk]
        for _ in range(4): q-=(np.clip(full(q),-.03,.03)[:,None]*nn*.9).astype(F)
        ok=np.abs(full(q))<.004; g=np.stack([full(q+np.eye(3,dtype=F)[k]*.002)-full(q-np.eye(3,dtype=F)[k]*.002) for k in range(3)],1); g=nrm(g); ok&=(g*nn).sum(1)>.2; q=np.where(ok[:,None],q,P[sk]); Q[sk]=q; n[sk]=np.where(ok[:,None],g,nn)
    e=.0011; h=relief(Q,K); g=np.stack([relief(Q+np.eye(3,dtype=F)[k]*e,K)-h for k in range(3)],1)/e; g=np.clip(g,-1.6,1.6); g-=n*(g*n).sum(1)[:,None]; d=nrm(n-g*.85)
    ao=np.ones(len(P));
    if sk.any():
        a=0; w=0
        for r,k in((.02,1.),(.05,.9),(.12,.8),(.3,.7),(.6,.5)): a=a+k*np.clip((r-shape(Q[sk]+(n[sk]*r).astype(F)))/r,0,1); w+=k
        ao[sk]=1-.85*a/w
    er=(K==EF)|(K==EB); ao[er]=.72+.28*sm(.0,.3,np.hypot((Q[er]-E0)@EO,Q[er][:,1]-E0[1])); ao[K==EB]*=.82; ao=np.clip(ao*(1-.4*np.clip(-h/.006,0,1)),.05,1); c,ro=paintjob(Q,d,K,h,ao); return np.concatenate([d,c,ao[:,None],ro[:,None]],1).astype(F)
def maps():
    S=np.load(W+'mesh.npz'); P,N,T,U,K=[S[k+'0'] for k in'PNTUK']; O,M=B.paint(U,T,SIZE,np.concatenate([P,N,K[:,None]],1)); ix=np.nonzero(M>=0)[0]; print('texels',len(ix),time.time()-T0); o=O[ix]; R=chunks(texel,o,60000); print('skin',time.time()-T0)
    t,b=B.tangents(P,T,U,M[ix],nrm(o[:,3:6])); nn=nrm(o[:,3:6]); d=R[:,:3]; n=np.stack([(d*nrm(t)).sum(1),(d*nrm(b)).sum(1),np.maximum((d*nn).sum(1),.1)],1); n=nrm(n); im=np.zeros((SIZE*SIZE,8),F); im[ix]=np.concatenate([n*.5+.5,B.srgb(R[:,3:6]*(.62+.38*R[:,6:7])),R[:,6:8]],1); im=B.spread(im.reshape(SIZE,SIZE,8),(M>=0).reshape(SIZE,SIZE))[::-1]
    np.save(W+'maps.npy',im.astype(np.float16)); B.save(A+'elephant_n.jpg',im[...,:3],84); B.save(A+'elephant_c.webp',im[...,3:6],82); z=np.zeros((SIZE,SIZE)); m=np.stack([im[...,6],im[...,7],z],-1); m=m.reshape(SIZE//2,2,SIZE//2,2,3).mean((1,3)); B.save(A+'elephant_m.jpg',m,86)
def write():
    S=dict(np.load(W+'mesh.npz')); lods(S); lo=np.array([0,-.05,-2.6]); hi=np.array([1.2,3.7,3.6]); o=dict(lo=lo.tolist(),hi=hi.tolist(),l=[]); mean=None
    for l in range(4):
        P,N,T,U,K=[S[k+str(l)] for k in'PNTUK']; P=np.clip(P,lo,hi); o['l'].append(B.packed(P,N,U,T,np.concatenate([bones(P,K),K[:,None]],1),lo,hi))
    im=np.load(W+'maps.npy')[::16,::16,3:6]; o['tone']=[round(float(v),3) for v in (im.astype(float)**2.2).mean((0,1))]; open(A+'elephant.js','w').write('(window.BEASTDATA=window.BEASTDATA||{}).elephant='+json.dumps(o,separators=(',',':'))+';\n'); print([(q['n'],q['t']*2) for q in o['l']],os.path.getsize(A+'elephant.js'))
if what in('shape','all'): build()
if what in('maps','all'): maps()
write(); print(time.time()-T0)
