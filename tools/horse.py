"""python3 tools/horse.py [shape|maps|all] : builds assets/horse.js, horse_c.webp, horse_n.jpg, horse_m.jpg. First run horse_scan.py.
The colour map is not a picture of one horse: red is the light and dark of the coat, green where the dark points are (legs, muzzle, mane), blue how soon a white marking reaches that place; horse_m blue says where this holds (0: hoof, eye, nostril, which are in their true colours). The game gives each horse its coat."""
import sys,os,json,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import ctypes,numpy as np; from horse_shape import *; import beastbake as B; from beastbake import nrm
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); W=os.environ.get('WORK','/tmp/')+'horse_'; SIZE=int(os.environ.get('SIZE',2048)); what=(sys.argv+['all'])[1]; T0=time.time()
LEV=[(7000,(8,9),(10,6)),(1750,(6,5),(6,4)),(430,(4,3),(0,0)),(215,(3,2),(0,0))]; SK,EI,EO,EY,LI,HA=range(6)
def bones(P,K):
    x,y,z=P.T; lg=np.where(z>-.5,18,22); b=np.full(len(P),16); c=np.full(len(P),17); s=sm(.05,.45,z+(y-1.4)*.25); m=y<1.05; c[m]=lg[m]; s[m]=(sm(1.04,.84,y)*sm(.02,.09,x)*np.where(z>-.5,sm(-.28,-.12,z),sm(-.86,-1.06,z)))[m]; m=y<.7; b[m]=lg[m]; c[m]=lg[m]+1; s[m]=sm(.6,.46,y)[m]; return np.stack([b,c,np.round(s*255)],1)
def parts(l):
    _,er,ey=LEV[l]; o=[]
    for k,s in((EI,0),(EO,1)): P,N,T,_,_=ear(*er,s); o.append((k,P,N,T))
    if ey[0]:
        o.append((EY,*eyeball(ey[0])))
        for up in(0,1): C,r=lid(up,ey[0]); P,N,T,_=tube(C,r,ey[1]); o.append((LI,P,N,T))
    return o
# ---- hair ----
def crest():
    """top line of the neck, from between the ears to the withers"""
    z=np.linspace(.86,.16,60); y=np.full(60,2.4)
    for _ in range(300): i=body(np.stack([z*0+.004,y,z],1).astype(F))>0; y=np.where(i,y-.003,y)
    return np.stack([z*0,y,z],1)
def ribbon(C,Nn,wd,sd,u0,u1,v0=0.,v1=1.):
    """card along a line of points; both faces"""
    n=len(C); sd=nrm(sd); w=np.asarray(wd)[:,None]*.5; P=np.concatenate([C-sd*w,C+sd*w]); N=np.concatenate([Nn-sd*.35,Nn+sd*.35]); N=nrm(N); v=np.linspace(v0,v1,n); U=np.concatenate([np.stack([np.full(n,u0),v],1),np.stack([np.full(n,u1),v],1)]); i=np.arange(n-1); T=np.concatenate([np.stack([i,i+1,i+n+1],1),np.stack([i,i+n+1,i+n],1)]); return P,N,np.concatenate([T,T[:,::-1]]),U
def hair(l):
    rng=np.random.default_rng(7); cr=crest(); o=[]; n=[54,18,7,4][l]; seg=[5,3,2,1][l]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(cr,axis=0),axis=1))]; L/=L[-1]
    for q in range(n*[3,2,1,1][l]):
        lay=q//n; u=(q%n+.5+rng.uniform(-.3,.3)*(l<2))/n*.95+.03; r=np.array([np.interp(u,L,cr[:,k]) for k in range(3)]); side=1 if lay and lay==2-l else -1; ln=(.20+.09*np.sin(u*np.pi))*rng.uniform(.75,1.15)*(1 if side<0 else .24)*(.85 if lay==1 and l==0 else 1); wd=[.060,.10,.20,.34][l]*rng.uniform(.8,1.2); t=np.linspace(0,1,seg+1)**1.25; y=r[1]-.006-ln*np.maximum(0,t-.05)**1.1; z=r[2]-.02*t+rng.normal()*.028*t; z=z+(.05*t*t if u<.15 else 0); x=np.maximum(onskin(np.minimum(y,r[1]-.004),z),.012)+.016+.012*lay+.012*t+rng.uniform(0,.008); x[0]=.002; C=np.stack([side*x,y,z],1); tn=nrm(np.gradient(C,axis=0)); gz=np.array([np.interp(min(1,u+.04),L,cr[:,k])-np.interp(max(0,u-.04),L,cr[:,k]) for k in range(3)]); gz=gz/np.linalg.norm(gz)*np.sign(gz[2]); sdv=gz[None]*(1-t[:,None]*.7)+np.array([0,0,1.])*t[:,None]*.7; sdv-=tn*(sdv*tn).sum(1)[:,None]; N=np.stack([side*(.35+.65*t),.75-.5*t,t*0],1); uu=rng.uniform(0,.99-[.25,.3,.5,.9][l]); o.append(ribbon(C,nrm(N),wd*np.interp(t,[0,.3,1],[.9,1,.7]),sdv,uu,uu+[.25,.3,.5,.9][l],.02,1))
    for q in range([7,3,0,0][l]): # forelock
        a=(q+.5)/[7,3,1,1][l]*2-1; ln=rng.uniform(.13,.2); t=np.linspace(0,1,seg+1); y=2.205-(ln+.03)*t; z=.80+.16*np.minimum(1,t*2.2)**.8+.02*t; x=a*.040*(.35+1.0*t)
        for _ in range(60): i=body(np.stack([np.abs(x),y,z],1).astype(F))<.009; z=np.where(i,z+.003,z)
        C=np.stack([x,y,z],1); uu=rng.uniform(0,.75); o.append(ribbon(C,nrm(np.stack([x*6,t*0+.45,t*0+1],1)),np.full(seg+1,.055 if l==0 else .09),np.tile([1.,0,-.2*a],(seg+1,1)),uu,uu+.25))
    n=[30,12,5,3][l]; seg=[8,5,3,2][l]
    for q in range(n): # tail: rooted in a ring round the dock, falling in a curtain
        a=q*2.4; rr=np.sqrt((q+.5)/n); ln=rng.uniform(.85,1.12)*(1-.25*rr*(q%3==0)); t=np.linspace(0,1,seg+1); ox,oz=np.cos(a)*rr,np.sin(a)*rr; w=np.interp(t,[0,.15,.5,1],[.020,.06,.10,.055]); C=np.stack([ox*w,1.575-ln*np.maximum(0,t-.06)*1.0+.02*oz*(t<.1),-1.375-.135*sm(0,.14,t)-.02*t+oz*w*.9],1); C[:,0]+=.02*np.sin(t*4+a)*t; C[:,2]+=.03*np.sin(t*3+q)*t; rad=nrm(np.array([ox,0,oz-.35])); sdv=np.tile(nrm(np.cross(rad,[0,1,0])),(seg+1,1)); uu=rng.uniform(0,.7); o.append(ribbon(C,np.tile(nrm(rad+[0,.25,0]),(seg+1,1)),[.085,.13,.17,.24][l]*np.interp(t,[0,.12,.5,1],[.6,1,1.05,.55]),sdv,uu,uu+.3))
    P=np.concatenate([q[0] for q in o]); N=np.concatenate([q[1] for q in o]); U=np.concatenate([q[3] for q in o]); c=np.cumsum([0]+[len(q[0]) for q in o]); T=np.concatenate([q[2]+k for q,k in zip(o,c)]); return P,N,T,U
def build():
    grid(); v,f=surface(full,(-.021,-.01,-1.62),(.42,2.26,1.14),float(os.environ.get('STEP','.0055'))); v=v.astype(F); print('surface',len(f),time.time()-T0); v,f=B.halve(v,f,.0025)
    # bends count for more on the face and the legs, so those keep more of their triangles than the barrel
    n=grad(full,v,.004); d=1+2.2*sm(.66,.78,v[:,2])*sm(1.42,1.55,v[:,1])+.9*sm(.8,.66,v[:,1]); F0=B.collapse(f,v,n*d[:,None],.2,LEV[0][0],.5); u,i=np.unique(F0,return_inverse=True); a=v[u].astype(float); t=i.reshape(-1,3); a[a[:,0]<.0015,0]=0; n=n[u].astype(float); n[a[:,0]==0,0]=0; n=nrm(n)
    Ps,Ns,Ts,pt=[a],[n],[t],[np.full(len(a),SK)]; c=len(a)
    for k,p,q,r in parts(0): Ps.append(p);Ns.append(q);Ts.append(r+c);pt.append(np.full(len(p),k));c+=len(p)
    quad=np.array([[0,0,0],[.62,0,0],[.62,1.05,0],[0,1.05,0]],float)+[5,0,0]; Ps.append(quad);Ns.append(np.tile([0,0,1.],(4,1)));Ts.append(np.array([[0,1,2],[0,2,3]])+c);pt.append(np.full(4,HA))
    P,N,T,pt=np.concatenate(Ps),np.concatenate(Ns),np.concatenate(Ts),np.concatenate(pt); hz=(P[:,2]>.74)&(P[:,1]>1.5)&(P[:,0]<4); print('mesh',len(T))
    m,i,uv=B.unwrap(P,T,N,1024,2); K=pt[m]; h=np.nonzero(K==HA)[0]; hq=P[m][h]-[5,0,0]; o=uv[h[np.argmin(hq[:,0]+hq[:,1])]]; ex=uv[h[np.argmax(hq[:,0]-hq[:,1])]]-o; ey=uv[h[np.argmax(hq[:,1]-hq[:,0])]]-o
    keep=(K[i]!=HA).all(1); i=i[keep]; S=dict(P0=P[m],N0=N[m],T0=i,U0=uv,K0=K,hq=np.array([o,ex,ey])); ts=i[(K[i]==SK).all(1)]
    from scipy.spatial import cKDTree
    for l in(1,2,3):
        u,tt=B.lower(S['P0'],ts,uv,LEV[l][0],S['N0'],err=.5,w=.15); P_=[S['P0'][u]];N_=[S['N0'][u]];U=[uv[u]];Kk=[np.full(len(u),SK)];T_=[tt];c=len(u)
        for k,p,q,r in parts(l):
            fs_=i[(K[i]==k).all(1)]; tr=cKDTree(S['P0'][fs_].mean(1)); p=p[r].reshape(-1,3); q=q[r].reshape(-1,3); r=np.arange(len(p)).reshape(-1,3); _,j=tr.query(p[r].mean(1)); tri=fs_[j]; aa=S['P0'][tri]; e1,e2=aa[:,1]-aa[:,0],aa[:,2]-aa[:,0]; pin=np.linalg.pinv(np.stack([e1,e2],2)); u2=np.zeros((len(p),2))
            for c3 in range(3): w=np.einsum('nij,nj->ni',pin,p[r[:,c3]]-aa[:,0]); u2[r[:,c3]]=uv[tri[:,0]]+w[:,:1]*(uv[tri[:,1]]-uv[tri[:,0]])+w[:,1:]*(uv[tri[:,2]]-uv[tri[:,0]])
            P_.append(p);N_.append(q);U.append(u2);Kk.append(np.full(len(p),k));T_.append(r+c);c+=len(p)
        S.update({'P%d'%l:np.concatenate(P_),'N%d'%l:np.concatenate(N_),'U%d'%l:np.concatenate(U),'K%d'%l:np.concatenate(Kk),'T%d'%l:np.concatenate(T_)})
    groom(S); np.savez(W+'mesh.npz',**S); print('built',time.time()-T0)
def groom(S):
    for l in range(4):
        p,n_,t_,u_=hair(l); u_=S['hq'][0]+(u_[:,:1]*.96+.02)*S['hq'][1]+(1-(u_[:,1:]*.96+.02))*S['hq'][2]; S.update({'hP%d'%l:p,'hN%d'%l:n_,'hT%d'%l:t_,'hU%d'%l:u_}); print('level',l,len(S['T%d'%l])*2+len(t_))
# ---- skin ----
def on(Q): Q=np.array(Q,float); return np.stack([onskin(Q[:,0],Q[:,1]),Q[:,0],Q[:,1]],1)
LINES=None
def lines():
    global LINES
    if LINES is None:
        ve=[[(1.945,.962),(1.87,.965),(1.79,.985),(1.72,.995),(1.665,.985)],[(1.87,.965),(1.83,.93),(1.80,.90)],[(1.80,.885),(1.74,.925),(1.69,.955)],[(1.86,.70),(1.70,.55),(1.55,.42),(1.42,.33)],[(1.08,.02),(1.02,-.2),(1.0,-.45),(1.04,-.7)],[(1.02,-.2),(1.10,-.32),(1.14,-.5)],[(.95,.10),(.82,.075),(.68,.075),(.58,.07)],[(1.12,-1.05),(.98,-1.13),(.84,-1.20),(.72,-1.235)],[(1.25,.42),(1.12,.33),(1.02,.22)],[(.45,.045),(.33,.048),(.23,.05)],[(.52,-1.285),(.38,-1.26),(.26,-1.25)]]
        mu=[[(1.60,.02),(1.42,.16),(1.24,.30)],[(1.38,-.03),(1.24,.03),(1.10,.11)],[(1.52,.25),(1.38,.36),(1.26,.42)],[(1.45,-1.22),(1.25,-1.26),(1.02,-1.25)],[(1.50,-1.02),(1.30,-1.12),(1.10,-1.16)],[(1.28,-.86),(1.12,-.86),(1.02,-.90)],[(.98,.13),(.84,.10),(.70,.085)],[(.97,.0),(.84,.01),(.70,.02)],[(1.0,-1.08),(.88,-1.17),(.78,-1.22)],[(1.75,.55),(1.58,.38),(1.45,.30)]]
        LINES=[(curve(on(q),6),.0045,.0013) for q in ve]+[(curve(on(q),6),.030,-.0042) for q in mu]
    return LINES
def relief(P,K):
    x,y,z=P.T; h=np.zeros(len(P),F); w=P+(np.stack([noise(P*14,s)-.5 for s in(1,2,3)],1)*.022).astype(F); sk=(K==SK)|(K==LI)
    for C,wd,ht in lines():
        b0,b1=C.min(0)-.07,C.max(0)+.07; m=sk&((P>b0)&(P<b1)).all(1)
        if m.any(): t,d,_=along(w[m] if wd<.01 else P[m],C); h[m]+=ht*np.exp(-(d/wd)**2)*sm(0,.12,t)*sm(1,.8,t)*(.7+.5*noise(P[m]*20,6) if wd<.01 else 1)
    hf=sk&(y<.098)
    br=sm(.25,.1,z)*sm(-.95,-.7,z)*sm(1.1,1.2,y)*sm(1.55,1.4,y); h+=sk*br*.0009*np.sin(z*58+y*12) # ribs
    mz=sm(1.70,1.60,y)*sm(.88,.95,z); h-=sk*mz*(.0007*(1-cracks(P*np.array([170,120,170],F),21,.25))) # creases of the muzzle
    th=np.exp(-((z-.66)/.05)**2)*np.exp(-((y-1.83)/.09)**2); h+=sk*th*.0016*np.sin((z*.8+y*.5)*190+4*noise(P*12,8)); el=np.exp(-((z+.03)/.05)**2)*np.exp(-((y-1.06)/.07)**2); h+=sk*el*.0025*np.sin((y*.6+z)*130+3*noise(P*10,9)) # skin of throat and elbow
    e=np.linalg.norm(P-EYE,axis=1); h+=sk*.0008*np.sin(e*900)*sm(.05,.03,e)*sm(.0,.01,y-1.99)
    g=noise(P*np.array([420,90,420],F),31)*.5+noise(P*np.array([800,160,800],F),32)*.5; h+=(sk|(K==EO))*.00022*g*(1-mz*.7)*np.where(y<.098,0,1)
    cz=np.where(z>-.5,.12,-1.18); an=np.arctan2(x-.166,z-cz); hh=.0012*noise(np.stack([y*110,x*5,z*5],1).astype(F),15)+.0004*noise(np.stack([an*40,y*12,an*0],1).astype(F),13); h=np.where(hf&(y<.084),hh,h); fr=sm(.083,.09,y)*sm(.115,.10,y); h+=sk*fr*.0016*noise(np.stack([an*26,y*30,an*0],1).astype(F),14); return h
def paintjob(P,N,K,h,ao):
    x,y,z=P.T; n1,n2=fbm(P*3,4,70),fbm(P*14,3,71); g=noise(P*np.array([420,90,420],F),31); val=.42+.16*(n1-.5)+.10*(n2-.5)+.10*(g-.5)+.10*sm(1.1,1.65,y)-.13*sm(1.0,.85,y)*sm(-.95,-.8,z)*sm(.0,-.1,z); dp=cells(P*15+n2[:,None]*.5,55)[0]; val+=.10*(sm(.15,.55,dp)*-1+.5)*sm(.95,1.2,y)*(z<.3)*.5; val*=1-.12*np.clip(-h/.005,0,1)
    fl=z>-.5; kn=np.where(fl,.66,.76); pt=sm(kn+.06,kn-.16,y+.10*(n1-.5)); mz=sm(1.72,1.60,y+.03*n2)*sm(.86,.95,z); pt=np.maximum(pt,mz*.85); e=np.linalg.norm(P-EYE,axis=1); pt=np.maximum(pt,sm(.045,.024,e)*.9); er=(K==EI)|(K==EO); pt=np.where(er,sm(2.20,2.29,y)*.9+.1,pt); dorsal=sm(.03,.012,np.abs(x))*sm(1.55,1.62,y)*(z<.2)*.5; pt=np.maximum(pt,dorsal)
    wob=.05*(n2-.5)+.02*(noise(P*55,77)-.5); front=sm(.80,.95,z+.10*(y-1.9))*(N[:,2]>.15); bl=np.clip(1-(np.abs(x)+wob)/.075,0,1)*front*sm(2.14,2.07,y)*sm(1.57,1.63,y); star=np.clip(1-np.hypot((x+wob*.5)/.055,(y-2.045)/.06)*.62,0,1)*front; so=np.clip(.94-(y+wob*.6)/.62,0,1)*(y<.6)*np.where(fl,.80,1.); wh=np.maximum(np.maximum(bl*.80,star),so)
    c=np.stack([val,pt,wh],1); ro=.52-.10*g+.10*n2+.12*pt*(y<.6); co=np.ones(len(P))
    hf=(y<.085)*(K==SK)*1.; an=noise(np.stack([np.arctan2(x-.166,z-np.where(fl,.12,-1.18))*30,y*6,y*0],1).astype(F),13); hc=np.array([.085,.066,.05])*(.55+.7*an+.10*(noise(np.stack([y*70,x*6,z*6],1).astype(F),15)-.5)+.9*sm(.03,.0,y))[:,None]; hc[y<.006]*=.5; c=c*(1-hf)[:,None]+hc*hf[:,None]; co-=hf; ro=ro*(1-hf)+.48*hf
    q=P.copy(); ns=sm(.004,-.004,cap(q,(.040,1.632,1.052),(.050,1.604,1.034),.0135,.0105))*(K==SK); ns=(ns>.5)*1.; c=c*(1-ns)[:,None]+np.array([.035,.014,.012])*ns[:,None]; co=np.minimum(co,1-ns); mo=sm(.0035,.0,cap(q,(.0,1.567,1.02),(.052,1.598,.958),.0042,.0036))*(K==SK); mo=(mo>.5)*1.; c=c*(1-mo)[:,None]+np.array([.03,.014,.012])*(mo)[:,None]; co=np.minimum(co,1-mo); ro=ro-.2*mz*(1-hf)-.15*mo
    m=K==EI; c[m,0]*=.85; c[m,1]=np.maximum(c[m,1]*.6,.25); m=K==LI; c[m]=np.array([.016,.012,.010]); co[m]=0; ro[m]=.5
    m=K==EY
    if m.any():
        q=nrm(P[m]-EYE); an=np.arccos(np.clip(q@AX,-1,1)); f=np.cross([0,1,0],AX); f/=np.linalg.norm(f); u=np.cross(AX,f); a,b=q@f,q@u; pu=sm(1.05,.9,np.hypot(a/.40,b/.20)); ri=noise(np.stack([np.arctan2(b,a)*10,an*5,an*0],1).astype(F),9); ir=np.array([.024,.009,.004])*(.6+.9*ri)[:,None]; w=sm(.72,.86,an)[:,None]; c[m]=(ir*(1-pu)[:,None]+np.array([.003,.004,.006])*pu[:,None])*(1-w)+np.array([.022,.013,.010])*w; co[m]=0; ro[m]=.05
    return c,np.clip(ro,.05,1),co
def texel(Z):
    P,N,K=Z[:,:3].astype(F),nrm(Z[:,3:6]),np.round(Z[:,6]).astype(int); sk=K==SK; n=N.copy(); Q=P.copy()
    if sk.any():
        q=P[sk].copy(); nn=N[sk]
        for _ in range(4): q-=(np.clip(full(q),-.02,.02)[:,None]*nn*.9).astype(F)
        ok=np.abs(full(q))<.003; g=nrm(np.stack([full(q+np.eye(3,dtype=F)[k]*.003)-full(q-np.eye(3,dtype=F)[k]*.003) for k in range(3)],1)); ok&=(g*nn).sum(1)>.2; q=np.where(ok[:,None],q,P[sk]); Q[sk]=q; n[sk]=np.where(ok[:,None],g,nn)
    e=.0009; h=relief(Q,K); g=np.stack([relief(Q+np.eye(3,dtype=F)[k]*e,K)-h for k in range(3)],1)/e; g=np.clip(g,-1.3,1.3); g-=n*(g*n).sum(1)[:,None]; d=nrm(n-g*.9); ao=np.ones(len(P))
    if sk.any():
        a=0; w=0
        for r,k in((.008,.7),(.02,1.),(.05,.9),(.12,.8),(.3,.6)): a=a+k*np.clip((r-full(Q[sk]+(n[sk]*r).astype(F)))/r,0,1); w+=k
        ao[sk]=1-.85*a/w
    m=K==EI; ao[m]=.35+.5*sm(2.14,2.29,Q[m][:,1]); ao=np.clip(ao*(1-.12*np.clip(-h/.005,0,1)),.05,1); c,ro,co=paintjob(Q,d,K,h,ao); return np.concatenate([d,c,ao[:,None],ro[:,None],co[:,None]],1).astype(F)
def hairmap(w,h):
    """strands from top to bottom: alpha, light and dark, slope"""
    rng=np.random.default_rng(3); al=np.zeros((h,w)); va=np.full((h,w),.35); dx=np.zeros((h,w)); dep=np.zeros((h,w)); v=np.arange(h)/h
    for i in range(int(w*2.1)):
        x0=rng.uniform(-.02,1.02)*w; cl=np.round(x0/w*9)/9*w; ln=rng.uniform(.55,1.0); c=rng.uniform(.0,.45); x=x0+(cl-x0)*c*v**1.5+rng.normal()*w*.03*np.sin(v*rng.uniform(2,6)+rng.uniform(0,6))*v; r=rng.uniform(.9,2.2)*(w/512)*np.clip((ln-v)/.35,0,1)**.5; z=rng.random(); br=rng.uniform(.22,.62)
        for k in(-3,-2,-1,0,1,2,3):
            xi=np.round(x).astype(int)+k; t=(xi-x)/np.maximum(r,.01); ok=(np.abs(t)<1)&(v<ln)&(xi>=0)&(xi<w); j=np.nonzero(ok)[0]; zz=z+.3*np.sqrt(1-t[j]**2); k2=zz>dep[j,xi[j]]; j=j[k2]; dep[j,xi[j]]=zz[k2]; al[j,xi[j]]=1; va[j,xi[j]]=br*(.6+.5*z); dx[j,xi[j]]=t[ok][k2]*.8
    return al,va,dx
def maps():
    S=np.load(W+'mesh.npz'); P,N,T,U,K=[S[k+'0'] for k in'PNTUK']; lines(); O,M=B.paint(U,T,SIZE,np.concatenate([P,N,K[:,None]],1)); ix=np.nonzero(M>=0)[0]; print('texels',len(ix),time.time()-T0); o=O[ix]; R=chunks(texel,o,60000); print('skin',time.time()-T0)
    t,b=B.tangents(P,T,U,M[ix],nrm(o[:,3:6])); nn=nrm(o[:,3:6]); d=R[:,:3]; n=nrm(np.stack([(d*nrm(t)).sum(1),(d*nrm(b)).sum(1),np.maximum((d*nn).sum(1),.1)],1)); im=np.zeros((SIZE*SIZE,10),F); im[ix]=np.concatenate([n*.5+.5,B.srgb(R[:,3:6]*np.concatenate([.65+.35*R[:,6:7],np.ones((len(R),2))],1)),R[:,6:9],np.ones((len(R),1))],1); im=B.spread(im.reshape(SIZE,SIZE,10),(M>=0).reshape(SIZE,SIZE))
    o,ex,ey=S['hq']*SIZE; c=np.array([o,o+ex,o+ey,o+ex+ey]); x0,y0=np.floor(c.min(0)).astype(int); x1,y1=np.ceil(c.max(0)).astype(int); Lx,Ly=np.linalg.norm(ex),np.linalg.norm(ey); al,va,dx=hairmap(int(Lx),int(Ly)); Y,X=np.mgrid[y0:y1,x0:x1]; q=np.stack([X+.5,Y+.5],-1)-o; a=(q@ex)/Lx**2; b=(q@ey)/Ly**2; i=np.clip((a*al.shape[1]).astype(int),0,al.shape[1]-1); j=np.clip(((1-b)*al.shape[0]).astype(int),0,al.shape[0]-1); nx=dx[j,i][...,None]*(ex/Lx)[None,None]; nz=np.sqrt(np.clip(1-(nx**2).sum(-1),.1,1)); e=np.zeros(nx.shape[:2]+(10,),F); e[...,0:2]=nx*.5+.5; e[...,2]=nz*.5+.5; e[...,3]=B.srgb(va[j,i]); e[...,4]=1; e[...,5]=0; e[...,6]=.55+.45*(1-j/al.shape[0]*0); e[...,7]=.46; e[...,8]=1; e[...,9]=al[j,i]; im[y0:y1,x0:x1]=e
    im=im[::-1]; np.save(W+'maps.npy',im.astype(np.float16)); B.save(A+'horse_n.jpg',im[...,:3],84); B.save(A+'horse_c.webp',im[...,[3,4,5,9]],84); m=im[...,6:9].reshape(SIZE//2,2,SIZE//2,2,3).mean((1,3)); B.save(A+'horse_m.jpg',m,88)
def tone(U):
    """what the picture shows round each point, seen from far off: light and dark, points, white, coat or not"""
    global IM
    if IM is None: im=np.load(W+'maps.npy')[::-1].astype(F); n=SIZE//64; a=im[...,[3,4,5,8]]**np.array([2.2,2.2,2.2,1],F)*im[...,9:10]; a=a.reshape(64,n,64,n,4).mean((1,3)); w=im[...,9:10].reshape(64,n,64,n,1).mean((1,3)); IM=a/np.maximum(w,.02)
    return np.clip(IM[np.clip((U[:,1]*64).astype(int),0,63),np.clip((U[:,0]*64).astype(int),0,63)],0,1)**np.array([1/2.2]*3+[1])*255
IM=None
def write():
    S=np.load(W+'mesh.npz'); lo=np.array([-.45,-.05,-1.75]); hi=np.array([.45,2.4,1.2]); o=dict(lo=lo.tolist(),hi=hi.tolist(),l=[])
    for l in range(4):
        P,N,T,U,K=[S[k+str(l)] for k in'PNTUK']; q=B.packed(np.clip(P,lo,hi),N,U,T,np.concatenate([bones(P,K),K[:,None]]+([tone(U)] if l==3 else []),1),lo,hi); P,N,T,U=[S['h'+k+str(l)] for k in'PNTU']; b=bones(np.stack([np.abs(P[:,0])*0,np.maximum(P[:,1],1.1),P[:,2]],1),None); b[P[:,2]<-1]=[16,17,0]; q['h']=B.packed(np.clip(P,lo,hi),N,U,T,np.concatenate([b,np.full((len(P),1),HA)]+([tone(U)] if l==3 else []),1),lo,hi); o['l'].append(q)
    open(A+'horse.js','w').write('(window.BEASTDATA=window.BEASTDATA||{}).horse='+json.dumps(o,separators=(',',':'))+';\n'); print([(q['n'],q['t']*2,q['h']['t']) for q in o['l']],os.path.getsize(A+'horse.js'))
if what in('shape','all'): build()
if what=='hair': grid(); S=dict(np.load(W+'mesh.npz')); groom(S); np.savez(W+'mesh.npz',**S)
if what in('maps','all'): maps()
write(); print(time.time()-T0)
