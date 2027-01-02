# From fine meshes to pictures: packs every piece of an era on one sheet and takes colour, relief, shade, roughness and metal from the fine model.
import time,os,pickle,numpy as np,forge as G,mats
from forge import nrm,at
from PIL import Image
from scipy.ndimage import distance_transform_edt
ismail=lambda l:len(l[0].m)>0 and l[0].m[0]==mats.I['mail']
def pack(sizes,W,pad=3):
    """rectangles (w,h) in pixels on a square sheet: skyline, tallest first; returns places or None"""
    o=sorted(range(len(sizes)),key=lambda i:(-max(sizes[i]),-min(sizes[i]))); sky=[(0,0,W)]; P={}
    for i in o:
        best=None
        for rot in(0,1):
            w,h=sizes[i][::-1] if rot else sizes[i]; w+=pad*2; h+=pad*2
            for k in range(len(sky)):
                x=sky[k][0]
                if x+w>W: break
                y=0; r=w; j=k
                while r>0: y=max(y,sky[j][1]); r-=sky[j][2] if j>k or True else 0; j+=1
                if y+h<=W and (best is None or (y+h,x)<best[:2]): best=(y+h,x,y,w,h,rot)
        if best is None: return None
        _,x,y,w,h,rot=best; P[i]=(x+pad,y+pad,rot); new=[]; ins=False
        for a,b,c in sky:
            if a+c<=x or a>=x+w: new.append((a,b,c)); continue
            if a<x: new.append((a,b,x-a))
            if not ins: new.append((x,y+h,w)); ins=True
            if a+c>x+w: new.append((x+w,b,a+c-x-w))
        sky=new
    return P
def layout(parts,W):
    """gives every game mesh its place: L.at=(x,y,w,h,rot)"""
    I=[]; keys={}
    for p in parts:
        for l in p.lo:
            if ismail(l): continue
            k=getattr(l[0],'key',None); k=(p.name,k) if k else id(l[0])
            if k in keys: keys[k].append(l); continue
            keys[k]=[l]; I.append((k,l[1]*l[3]*p.dens,l[2]*l[3]*p.dens))
    lo,hi=50.,4000.
    for _ in range(18):
        s=(lo+hi)/2; R=[(max(4,int(np.ceil(a*s))),max(4,int(np.ceil(b*s)))) for _,a,b in I]
        ok=max(max(r) for r in R)<W-8 and sum(a*b for a,b in R)<W*W*.97 and pack(R,W) is not None
        if ok: lo=s
        else: hi=s
    R=[(max(4,int(np.ceil(a*lo))),max(4,int(np.ceil(b*lo)))) for _,a,b in I]; P=pack(R,W)
    for i,(k,_,_) in enumerate(I):
        x,y,r=P[i]; w,h=R[i]
        for l in keys[k]: l[0].at=(x,y,w,h,r)
    print('sheet',W,'texels per metre',round(lo),'pieces',len(I),'filled',round(sum(a*b for a,b in R)/W/W,2),flush=True); return keys
def place(uv,at_):
    """uv 0..1 (v up) -> pixel place, rows down"""
    x,y,w,h,r=at_; u,v=np.clip(uv[:,0],0,1),np.clip(uv[:,1],0,1); return np.stack([x+v*h,y+(u)*w],1) if r else np.stack([x+u*w,y+(1-v)*h],1)
def bake(parts,W,keys,ck,limit=125,log=False):
    t0=time.time(); state=pickle.load(open(ck,'rb')) if os.path.exists(ck) else None
    C=np.zeros((W*W,3),'f4'); N=np.zeros((W*W,3),'f4'); N[:,2]=1; R=np.zeros((W*W,3),'f4'); R[:,0]=1; R[:,1]=.8; done=np.zeros(W*W,bool); 
    if state: C,N,R,done=[state[q] for q in('C','N','R','done')]
    seen=set()
    for n_,p in enumerate(parts):
        if state and n_<state['n']: [seen.add((p.name,l[0].key) if getattr(l[0],'key',None) else id(l[0])) for l in p.lo]; continue
        if time.time()-t0>limit: pickle.dump(dict(n=n_,C=C,N=N,R=R,done=done),open(ck,'wb')); print('so far',n_,'of',len(parts),flush=True); raise SystemExit(124)
        if all(ismail(l) for l in p.lo): continue
        H=p.H(); bv=G.Bvh(H.V,H.F)
        for l in p.lo:
            L=l[0]; k=getattr(L,'key',None); k=(p.name,k) if k else id(L)
            if k in seen or ismail(l): continue
            seen.add(k); q=place(L.uv,L.at); x0,y0,w,h,r=L.at; w,h=(h,w) if r else (w,h); x0-=2;y0-=2;w+=4;h+=4; S=np.stack([q[:,0]-x0,q[:,1]-y0,np.ones(len(q))],1); t,b,_=G.rast(w,h,S[L.F]); i=np.where(t>=0)[0]
            if not len(i): continue
            k_,w_=t[i],b[i]; P=at(L.V,L.F,k_,w_); Nn=nrm(at(L.N,L.F,k_,w_)); cg=p.cage; kk,d,ww=bv.ray(P+Nn*cg,-Nn,cg*2.2); fn=np.cross(H.V[H.F[kk,1]]-H.V[H.F[kk,0]],H.V[H.F[kk,2]]-H.V[H.F[kk,0]]); bad=(kk<0)|((fn*Nn).sum(1)<0)
            if bad.any(): k2,_,w2=bv.near(P[bad],.06); kk[bad]=k2; ww[bad]=w2
            ok=kk>=0; i,k_,w_,kk,ww,Nn=i[ok],k_[ok],w_[ok],kk[ok],ww[ok],Nn[ok]
            if not len(i): continue
            al,ro,me,n,ao,_,_=G.shade(H,kk,ww,bv,rays=14)
            # how the game will read the relief: directions of growing u and v on the light mesh
            A,B,D=L.V[L.F[k_,0]],L.V[L.F[k_,1]],L.V[L.F[k_,2]]; uv=np.stack([q[:,0],-q[:,1]],1); e1,e2=B-A,D-A; u1,u2=uv[L.F[k_,1]]-uv[L.F[k_,0]],uv[L.F[k_,2]]-uv[L.F[k_,0]]; d11,d12,d22=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1); de=d11*d22-d12*d12+1e-20; g1=(e1*d22[:,None]-e2*d12[:,None])/de[:,None]; g2=(e2*d11[:,None]-e1*d12[:,None])/de[:,None]; T=g1*u1[:,:1]+g2*u2[:,:1]; Bt=g1*u1[:,1:]+g2*u2[:,1:]; pr=lambda v:v-Nn*(v*Nn).sum(1)[:,None]; T,Bt=pr(T),pr(Bt); sc=1/np.sqrt(np.maximum(np.maximum((T*T).sum(1),(Bt*Bt).sum(1)),1e-12)); T=T*sc[:,None]; Bt=Bt*sc[:,None]
            z=np.maximum((n*Nn).sum(1),.12); a,b_=(n*T).sum(1),(n*Bt).sum(1); tt,tb,bb=(T*T).sum(1),(T*Bt).sum(1),(Bt*Bt).sum(1); dd=tt*bb-tb*tb+1e-6; x,y=(a*bb-b_*tb)/dd,(b_*tt-a*tb)/dd; m=nrm(np.stack([np.clip(x,-2.5,2.5),np.clip(y,-2.5,2.5),z],1))
            o=(y0+i//w)*W+x0+i%w; C[o]=al; N[o]=m; R[o]=np.stack([ao,ro,me],1); done[o]=True
        if log: print(p.name,flush=True)
    ix=distance_transform_edt(~done.reshape(W,W),return_distances=False,return_indices=True); f=(ix[0]*W+ix[1]).ravel(); C,N,R=C[f],N[f],R[f]; C=C*(.45+.55*R[:,:1])
    im=lambda A:Image.fromarray((np.clip(A,0,1)*255+.5).astype('u1').reshape(W,W,3)); return im(G.srgb(C)),im(N*.5+.5),im(R)

def mailtile(W=512,n=16,out=None):
    """riveted rings, each through four others: a picture that repeats every n rings"""
    y,x=np.mgrid[0:W,0:W]/W*n; H=np.zeros((W,W)); ring=np.zeros((W,W)); hsh=lambda i,j,k:np.modf(np.abs(np.sin((i%n)*127.1+(j%(2*n))*311.7+k*74.7)*43758.5453))[0]
    ny=int(round(n*1.5/2))*2
    yy=y/n*ny
    for dj in range(-2,3):
        for di in(-1,0,1,2):
            j=np.floor(yy)+dj; i=np.floor(x-.5*(j%2))+di; cx=i+.5*(j%2)+(hsh(i,j,1)-.5)*.10; cy=j+.5+(hsh(i,j,2)-.5)*.10; dx,dy=x-cx,(yy-cy)/1.5*1.0; r=np.hypot(dx,dy*1.0); a=np.arctan2(dy,dx); R_=.62; wd=.135; tube=np.sqrt(np.maximum(0,1-((r-R_*.86)/wd)**2)); tilt=(.55 if 1 else 0)*(dy*(1 if 0 else 1))*(np.where(j%2==0,1,-1)); h=np.where(np.abs(r-R_*.86)<wd,tube*.5+tilt+1.,0.); rv=np.hypot(dx-R_*.86*np.cos(2.2+hsh(i,j,3)),dy-R_*.86*np.sin(2.2+hsh(i,j,3)))<.13; h=h+np.where((h>0)&rv,.16,0); ring=np.where(h>H,hsh(i,j,4)+1,ring); H=np.maximum(H,h)
    s_=W/n; gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2*.62; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2*.62; N=np.stack([-gx*3.2,gy*3.2,np.ones_like(H)],-1); N/=np.linalg.norm(N,axis=-1,keepdims=True); on=H>0; lev=np.clip((H-.6)/1.3,0,1); rs=np.modf(np.abs(np.sin(ring*991.)*437.))[0]; al=np.where(on[...,None],(.10+.30*lev)[...,None]*np.array([1.,.97,.93])*(.72+.5*rs)[...,None],.012); rust=(rs>.93)&on; al=np.where(rust[...,None],al*[.95,.74,.55],al); ro=np.where(on,.42+.2*rs-.1*lev,.95); me=np.where(on,.85-.35*rust,0.)
    im=lambda A:Image.fromarray((np.clip(A,0,1)*255+.5).astype('u1')); return im(G.srgb(al)),im(N*.5+.5),im(np.stack([on*1.,ro,me],-1))
