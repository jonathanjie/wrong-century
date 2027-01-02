# quick software preview: list of (V,T,colour or per-vertex colour) -> picture
import numpy as np,ctypes,os
from PIL import Image
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rast.so')); ptr=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def nrm(a): return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def vnormals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); N=np.zeros_like(V); [np.add.at(N,T[:,i],n) for i in range(3)]; return nrm(N)
def raster(V,T,A,eye,tgt,fov,W,H,up=(0,1,0),ortho=None):
    f=nrm(np.array(tgt,float)-eye); r=nrm(np.cross(f,up)); u=np.cross(r,f); q=V-np.array(eye); x,y,z=q@r,q@u,q@f
    if ortho: s=H/2/ortho; P=np.stack([W/2+x*s,H/2-y*s,z],1); iw=1/np.maximum(z+1000,1);
    else: s=H/2/np.tan(np.radians(fov)/2); zz=np.maximum(z,1e-3); P=np.stack([W/2+x/zz*s,H/2-y/zz*s,z],1); iw=np.where(z>.02,1/zz,-1)
    Z=np.full(W*H,1e9,np.float32); O=np.zeros((W*H,A.shape[1]),np.float32); I=np.full(W*H,-1,np.int32)
    T=np.ascontiguousarray(T,np.int32); P=np.ascontiguousarray(P,np.float32); iw=np.ascontiguousarray(iw,np.float32); A=np.ascontiguousarray(A,np.float32)
    L.rast(W,H,len(T),ptr(T),ptr(P),ptr(iw),A.shape[1],ptr(A),ptr(Z),ptr(O),ptr(I)); return Z.reshape(H,W),O.reshape(H,W,-1),I.reshape(H,W),(f,r,u,s)
def view(ms,out,eye=(1.2,1.5,3),tgt=(0,1.1,0),fov=30,W=600,H=760,sun=(.6,1,.8),flat=False,ss=2,bg=.55):
    W*=ss;H*=ss; Vs=[];Ts=[];As=[];o=0
    for m in ms:
        V,T=np.asarray(m[0],float),np.asarray(m[1],int); c=np.asarray(m[2] if len(m)>2 else (.6,.6,.6),float); c=np.broadcast_to(c,(len(V),3)) if c.ndim==1 else c; N=m[3] if len(m)>3 and m[3] is not None else vnormals(V,T)
        if flat: V=V[T.ravel()]; c=c[T.ravel()]; T=np.arange(len(V)).reshape(-1,3); N=np.repeat(nrm(np.cross(V[1::3]-V[::3],V[2::3]-V[::3])),3,0)
        Vs.append(V);Ts.append(T+o);As.append(np.concatenate([N,c,V],1));o+=len(V)
    V=np.concatenate(Vs);T=np.concatenate(Ts);A=np.concatenate(As); eye=np.array(eye,float); Z,O,I,(f,r,u,s)=raster(V,T,A,eye,tgt,fov,W,H); hit=I>=0
    N=nrm(O[...,:3]); C=O[...,3:6]; P=O[...,6:9]; vd=nrm(eye-P); back=(N*vd).sum(-1)<0; N=np.where(back[...,None],-N,N)
    S=nrm(np.array(sun,float)); SW=1400; c0=(V.min(0)+V.max(0))/2; ext=np.linalg.norm(V.max(0)-V.min(0))/2; sz,_,_,(sf,sr,su,_)=raster(V,T,np.zeros((len(V),1)),c0+S*5,c0,0,SW,SW,ortho=ext)
    q=P+N*.002-(c0+S*5); k=SW/2/ext; sx=(SW/2+q@sr*k); sy=(SW/2-q@su*k); d=q@sf; sh=0
    for dx,dy in((-.7,-.7),(.7,-.7),(-.7,.7),(.7,.7)): sh=sh+(d<sz[np.clip(sy+dy,0,SW-1).astype(int),np.clip(sx+dx,0,SW-1).astype(int)]+.004)/4.
    # screen-space closing-in
    ao=np.zeros((H,W)); zz=np.where(hit,Z,1e3); rng=np.random.default_rng(0); n=20; R=.05
    for i in range(n):
        a=i*2.4; rad=(i+.5)/n*R*s/np.median(Z[hit]); dx,dy=int(np.cos(a)*rad),int(np.sin(a)*rad); z2=np.roll(np.roll(zz,dy,0),dx,1); P2=np.roll(np.roll(P,dy,0),dx,1); e=P2-P; l=(e**2).sum(-1); ao+=np.maximum(0,(e*N).sum(-1)-.001)/(l+1e-5)*(l<(2*R)**2)*.02
    ao=np.clip(1-ao*1.1,.25,1); hemi=.5+.5*N[...,1]; ndl=np.clip(N@S,0,1)*sh; h=nrm(vd+S); spec=np.clip((N*h).sum(-1),0,1)**30*.12*sh
    col=C**2.2*((np.array([.30,.33,.4])*hemi[...,None]+np.array([.16,.14,.12])*(1-hemi[...,None]))*ao[...,None]*1.3+np.array([1.9,1.75,1.5])*.62*ndl[...,None])+spec[...,None]
    col=np.where(hit[...,None],col,bg**2.2); col=np.clip(col/(1+col*.25),0,1)**(1/2.2); im=Image.fromarray((col*255).astype(np.uint8)); im=im.resize((W//ss,H//ss),Image.LANCZOS); im.save(out) if out else 0; return im
def sheet(ims,out): W=sum(i.width for i in ims);H=max(i.height for i in ims); s=Image.new('RGB',(W,H)); x=0; [(s.paste(i,(sum(j.width for j in ims[:k]),0))) for k,i in enumerate(ims)]; s.save(out)
