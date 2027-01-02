# the finished game model with its own maps, lit roughly as in the menu
import sys,pickle; from view import *; from bake import grads
KIT=sys.argv[1];
def load(n): return np.asarray(Image.open(f't_{KIT}_{n}.png'))/255.
def meshes(body=True):
    o=[]; h=pickle.load(open(f'head_{KIT}.pkl','rb'))['head']
    if body:
        import os
        for q in pickle.load(open(f'lo_{KIT}.pkl','rb')):
            if q['name']!='sample': o.append((q['V'],q['T'],q['U'],0))
    o.append((h['V'],h['T'],h['U'],1)); [o.append((e['V'],e['T'],e['U'],1)) for e in h['eyes']]; o.append((h['lash']['V'],h['lash']['T'],h['lash']['U'],1)); return o
def gbuf(ms,tx,eye,tgt,fov,W,H,full=0):
    VV=[];NN=[];UU=[];TU=[];TV=[];MM=[];
    for V,T,U,m in ms:
        N=vnormals(V,T)[T].reshape(-1,3); gu,gv=grads(V,T,U); s=np.maximum(np.linalg.norm(gu,axis=1),np.linalg.norm(gv,axis=1))[:,None]+1e-12; VV.append(V[T].reshape(-1,3));NN.append(N);UU.append(U.reshape(-1,2));TU.append(np.repeat(gu/s,3,0));TV.append(np.repeat(gv/s,3,0));MM.append(np.full(len(N),m))
    V,N,U,A,B,M=map(np.concatenate,(VV,NN,UU,TU,TV,MM)); T=np.arange(len(V)).reshape(-1,3); eye=np.array(eye,float)
    at=np.concatenate([N,V,U,A,B,M[:,None]],1)
    # lashes: two passes, cut out by the alpha
    Z,O,I,(f,r,u,s)=raster(V,T,at,eye,tgt,fov,W,H); hit=I>=0;
    def smp(t,uv): h,w=t.shape[:2]; return t[np.clip(((1-uv[...,1])*h).astype(int),0,h-1),np.clip((uv[...,0]*w).astype(int),0,w-1)]
    la=np.where(hit&(O[...,14]>.5),smp(tx['hc'],O[...,6:8])[...,3],1.); cut=(la<.5)
    if cut.any():
        nl=len(ms[-1][1]); T2=T[:-nl]; Z2,O2,I2,_=raster(V,T2,at,eye,tgt,fov,W,H); O[cut]=O2[cut]; hit=np.where(cut,I2>=0,hit)
    m=O[...,14]>.5; uv=O[...,6:8]; g=lambda a,b:np.where(m[...,None],smp(tx[a],uv)[...,:3],smp(tx[b],uv)[...,:3]); C=g('hc','c')**2.2; n=g('hn','n')*2-1; R=g('hr','r'); N=nrm(O[...,:3]); N=nrm(O[...,8:11]*n[...,0:1]+O[...,11:14]*n[...,1:2]+N*n[...,2:3]); P=O[...,3:6]; vd=nrm(eye-P); return (C,N,P,R,hit,vd) if not full else (C,N,P,R,hit,vd,V,T,O)
def shot(ms,tx,eye,tgt,fov,W,H,sun=(.5,.75,.9),ss_=2,env=(.34,.36,.42)):
    W*=ss_;H*=ss_; C,N,P,R,hit,vd,V,T,O=gbuf(ms,tx,eye,tgt,fov,W,H,1); S=nrm(np.array(sun,float))
    SW=1800; c0=(V.min(0)+V.max(0))/2; ext=np.linalg.norm(V.max(0)-V.min(0))/2; sz,_,_,(sf,sr,su,_)=raster(V,T,np.zeros((len(V),1)),c0+S*5,c0,0,SW,SW,ortho=ext); q=P+nrm(O[...,:3])*.004-(c0+S*5); k=SW/2/ext; sh=0
    for dx,dy in((-1,-1),(1,-1),(-1,1),(1,1)): sh=sh+(q@sf<sz[np.clip(SW/2-q@su*k+dy,0,SW-1).astype(int),np.clip(SW/2+q@sr*k+dx,0,SW-1).astype(int)]+.006)/4.
    ro=np.clip(R[...,1:2],.05,1);me=R[...,2:3]; F0=.04*(1-me)+C*me;
    def lit(L,col,sh):
        ndl=np.clip(N@L,0,1)[...,None]; h=nrm(vd+L); nh=np.clip((N*h).sum(-1),0,1)[...,None]; nv=np.clip((N*vd).sum(-1),.05,1)[...,None]; a=ro**4; D=a/(np.pi*(nh*nh*(a-1)+1)**2+1e-7); vh=np.clip((vd*h).sum(-1),0,1)[...,None]; Fr=F0+(1-F0)*(1-vh)**5; G=.25/np.maximum(ndl*(1-.5*ro)+.5*ro,.1)/np.maximum(nv*(1-.5*ro)+.5*ro,.1); return (C*(1-me)+D*Fr*G*np.pi)*ndl*np.array(col)*sh
    col=lit(S,[2.0,1.8,1.5],sh[...,None]); up=.5+.5*N[...,1:2]; col+=(C*(1-me)+F0*.6)*(np.array(env)*up+np.array([.16,.13,.10])*(1-up))*R[...,0:1]*1.6; rim=nrm(np.array([-.8,.5,-.7])); col+=lit(rim,[1.0,1.1,1.3],R[...,0:1]); r_=2*(N*vd).sum(-1,keepdims=True)*N-vd; col+=F0*np.where(r_[...,1:2]>.1,.9,.15)*(1-ro)**2*R[...,0:1]*1.2
    col=np.where(hit[...,None],col,.18); col=col*1.0; col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14); im=Image.fromarray((np.clip(col,0,1)**(1/2.2)*255).astype(np.uint8)); return im.resize((W//ss_,H//ss_),Image.LANCZOS)
if __name__=='__main__':
    tx={k:load(k) for k in('hc','hn','hr')}; full='face' not in sys.argv
    if full: tx.update({k:load(k) for k in('c','n','r')})
    else: tx.update(c=tx['hc'],n=tx['hn'],r=tx['hr'])
    ms=meshes(full); h=pickle.load(open(f'head_{KIT}.pkl','rb'))['head']; e=(h['eyes'][0]['c']+h['eyes'][1]['c'])/2; c=e+[0,-.03,-.03]
    sheet([shot(ms,tx,c+np.array(v),c,f,520,620) for v,f in(((.05,0,1.1),16),((.55,.02,.95),16),((-.5,.02,.95),16))],f'f_{KIT}.png')
    if full:
        c=np.array([.03,.95,.05]); sheet([shot(ms,tx,c+np.array(v),c,28,560,900) for v in((.3,.3,3.9),(1.9,.3,3.4),(-2.2,.3,3.2))],f'g_{KIT}.png')
        c=np.array([.03,1.33,.1]); sheet([shot(ms,tx,c+np.array(v),c,28,760,900) for v in((.15,.2,1.9),(1.1,.15,1.55))],f'i_{KIT}.png')
