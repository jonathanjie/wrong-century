# MakeHuman (CC0) base mesh, morph targets, garments and skeleton, without Blender. y up, z forward, x to the man's left, metres.
import numpy as np,json,os,sys
AS=os.environ['HERO_SRC']+'/'; PK=AS+'makehuman-data/package/'; SK=AS+'ara3d-data/package/assets/textures/'
V0=[];UV=[];F={};g=None
for l in open(AS+'base.obj'):
    a=l.split()
    if not a: continue
    if a[0]=='v': V0.append([float(x) for x in a[1:4]])
    elif a[0]=='vt': UV.append([float(x) for x in a[1:3]])
    elif a[0]=='g': g=a[1]
    elif a[0]=='f': F.setdefault(g,[]).append([tuple(int(y)-1 for y in x.split('/')[:2]) for x in a[1:]])
V0=np.array(V0);UV=np.array(UV);NB=len(V0)
TL=sorted(k for k in json.load(open(PK+'src/json/targets/target-list.json'))['targets']); TB=np.memmap(PK+'public/data/targets/targets.bin',np.int16,'r')
def target(name):
    c=[i for i,k in enumerate(TL) if k.endswith('targets/'+name+'.target')]; assert len(c)==1,(name,c)
    return TB[c[0]*NB*3:(c[0]+1)*NB*3].reshape(NB,3)/1000.
def shape(ws,V=None):
    V=V0.copy() if V is None else V
    for n,w in ws.items():
        for s in(['l-','r-'] if '*' in n else ['']): V=V+w*target(n.replace('*',s))
    return V
def tris(faces,uv=False):
    T=[];U=[]
    for f in faces:
        for i in range(1,len(f)-1): T.append([f[0][0],f[i][0],f[i+1][0]]);U.append([f[0][1],f[i][1],f[i+1][1]])
    return (np.array(T),np.array(U)) if uv else np.array(T)
def garment(path,V):
    "a MakeHuman garment or eye set fitted to the body V: returns V, faces [(v,uv)], uv"
    d=json.load(open(PK+'public/data/proxies/'+path+'/'+path.split('/')[-1]+'.json')); m=d['metadata']; R=np.array(m['ref_vIdxs']);W=np.array(m['weights'],float);O=np.array(m['offsets'],float)
    P=(V[R]*W[:,:,None]).sum(1)+O; uv=np.array(d['uvs'][0]).reshape(-1,2); L=d['faces'];i=0;ff=[]
    while i<len(L):
        t=L[i];c=4 if t&1 else 3;i+=1;f=L[i:i+c];i+=c
        if t&2:i+=1
        u=[0]*c
        if t&8:u=L[i:i+c];i+=c
        if t&16:i+=1
        if t&32:i+=c
        if t&64:i+=1
        if t&128:i+=c
        ff.append(list(zip(f,u)))
    return P,ff,uv,R,np.clip(W,0,1)
sk=json.load(open(AS+'default.mhskel'));BO=sk['bones'];JO=sk['joints'];BN=list(BO);BI={b:i for i,b in enumerate(BN)}
W0=np.zeros((NB,len(BN)))
for b,l in json.load(open(AS+'default_weights.mhw'))['weights'].items():
    for i,w in l:
        if i<NB: W0[i,BI[b]]=w
ok=W0.sum(1)>1e-6; W0[ok]/=W0[ok].sum(1,keepdims=True)
KID={}; [KID.setdefault(BO[b]['parent'],[]).append(b) for b in BN]
def sub(b): return [b]+[x for c in KID.get(b,[]) for x in sub(c)]
def rot(a,t): a=np.asarray(a,float);a=a/np.linalg.norm(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def between(u,v):
    u=u/np.linalg.norm(u);v=v/np.linalg.norm(v);a=np.cross(u,v);s=np.linalg.norm(a);return rot(a,np.arctan2(s,u@v)) if s>1e-7 else np.eye(3)
class Rig:
    "forward kinematics over the MakeHuman skeleton: R[b] is a world turn, head[b] the joint"
    def __init__(s,V): s.V=V;s.H={b:V[JO[BO[b]['head']]].mean(0) for b in BN};s.T={b:V[JO[BO[b]['tail']]].mean(0) for b in BN};s.loc={};s.off={}
    def solve(s):
        s.R={};s.P={}
        for b in BN:
            p=BO[b]['parent']
            chain=[]
            x=b
            while x and x not in s.R: chain.append(x);x=BO[x]['parent']
            for y in reversed(chain):
                p=BO[y]['parent']
                if not p: R=np.eye(3);P=s.H[y].copy()
                else: R=s.R[p];P=s.R[p]@(s.H[y]-s.H[p])+s.P[p]
                P=P+s.off.get(y,0); s.R[y]=s.loc.get(y,np.eye(3))@R if y not in getattr(s,'abs',{}) else s.abs[y]; s.P[y]=P
        return s
    def skin(s,V,W):
        X=np.zeros_like(V)
        for b in BN:
            w=W[:,BI[b]]
            if w.max()>0: X+=w[:,None]*((V-s.H[b])@s.R[b].T+s.P[b])
        return X
def weights_for(P,V,Tb,R=None,Wc=None):
    "skin weights for points near the body, by nearest body vertex blend"
    from scipy.spatial import cKDTree
