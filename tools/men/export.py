# Writes the pieces for the game: assets/men_<era>.js (shapes), assets/men_<era>_{c,n,r}.webp (colour, relief, roughness and metal).
import numpy as np,json,base64,mh,forge as G,cloth as K,mats
from forge import at,nrm
from wear import decim_uv
POSE=['shield','rifle','ride']
def near_body(pose):
    if pose not in near_body.c: V=mh.grip(mh.posed(pose),pose); F=np.array([(f[0],f[i+1],f[i+2]) for q in mh.bodyF for f in[mh.F[q]] for i in range(len(f)-2)]); near_body.c[pose]=(V,F,G.Bvh(V,F))
    return near_body.c[pose]
near_body.c={}
def bones(V,bone,pose):
    """how each point moves in the game's poses (k, arm, hip, knee) and which two bones carry it when the man falls"""
    n=len(V); k=np.zeros(n,int); W=np.zeros((n,3)); B=np.zeros((n,3)); x,y=V[:,0],V[:,1]; ride=pose=='ride'; ps='rifle' if pose=='rifle' else 'shield'
    if isinstance(bone,(int,np.integer)) or bone=='string':
        if bone=='string': k[:]=3; B[:]=np.stack([0*x+11,0*x+12,(np.abs(y-1.12)<.1)*1.],1)
        else: k[:]={11:3,12:6,13:0,14:9,15:3}[bone]; B[:]=[bone,bone,0]
        return k,W,B
    if bone=='head': B[:]=[mh.body_bone(0,1,v,ps,0) for v in V]; return k,W,B
    if bone in('trunk','trunkh','soft','cape'):
        for i,v in enumerate(V): B[i]=mh.body_bone(1,1,v,ps,0) if v[1]>1.49 and bone in('soft','trunkh') else mh.trunk_bone(v)
        return k,W,B
    if bone=='skirt':
        k[:]=22 if ride else 21
        for i,v in enumerate(V): B[i]=mh.skirt_bone(v)
        if ride: B[:,2]=0
        return k,W,B
    Vb,F,bv=near_body(pose); f,_,w=bv.near(V,.5); f=np.maximum(f,0); ww=np.stack([1-w[:,0]-w[:,1],w[:,0],w[:,1]],1) if 0 else None
    P=lambda a:at(a[:,None].astype(float),F,f,w)[:,0]; arm,hip,knee,sd=P(mh.armW),P(mh.hipW),P(mh.kneeW),np.where(x>0,1,-1); c=np.stack([((Vb[F[f,j]]-V)**2).sum(1) for j in range(3)],1).argmin(1); vi=F[f,c]; rg=mh.reg[vi].copy(); sg=mh.side[vi]
    if bone.startswith('arm') or bone.startswith('sh'): arm=np.maximum(arm,1. if bone.startswith('arm') else .75)
    cloth=bone=='cloth'; low=cloth&(y<1.)&(arm<.3); k[:]=22 if ride else 20; W[:,0]=np.where(arm>.02,arm*(-1 if pose=='rifle' else 1)*np.where(x<0,-1,1),0)
    if pose=='rifle': W[:,0]=-np.abs(W[:,0])
    W[:,1]=hip*sg; W[:,2]=knee
    if bone=='foot': W[:,1]=sd; W[:,2]=1
    if cloth: W[:,1:]=0
    if ride: W[:,1:]=0
    if not ride: k[low]=21; W[low]=0
    for i in range(n):
        v=V[i]; g=sg[i]; r=rg[i]
        if cloth and arm[i]<.3: B[i]=mh.skirt_bone(v) if y[i]<.97 else mh.trunk_bone(v); 
        else:
            q=v if r in(0,1,2,3,4,5) else mh.base[vi[i]]; a=arm[i]; r_=r if bone!='foot' else 8; B[i]=mh.body_bone(r_,g if bone!='foot' else sd[i],q,ps,1. if bone.startswith(('arm','sh')) else a)
    if ride and cloth: B[(arm<.3)&(y<.97)]=[0,0,0]
    return k,W,B
TILE=.144
def pieces(p,pose):
    """both levels of a piece as plain arrays"""
    out=[]
    for lv in(0,1):
        P=[];N=[];T=[];F=[];S=[];M=[];A=[];n=0
        for l in p.lo:
            L=l[0]; 
            if lv:
                if getattr(L,'l1',None) is None and len(L.F)>60: q=decim_uv(G.Mesh(L.V,L.F),L.uv,max(24,int(len(L.F)*.34))); k_,_,w=G.H_near(L,q.V); q.N=nrm(at(L.N,L.F,k_,w)); q.m=np.full(len(q.F),L.m[0] if len(L.m) else 0); L.l1=q
                L0=L; L=getattr(L,'l1',None) or L
            else: L0=L
            if not len(L.F): continue
            mail=len(L0.m)>0 and L0.m[0]==mats.I['mail']
            if mail: uv=L.uv*[l[1]/TILE,l[2]/TILE]
            else:
                x,y,w,h,r=L0.at; W=p.sheet; u,v=np.clip(L.uv[:,0],0,1),np.clip(L.uv[:,1],0,1); uv=(np.stack([x+v*h,y+u*w],1) if r else np.stack([x+u*w,y+(1-v)*h],1))/W; uv[:,1]=1-uv[:,1]
            bone=l[4] if l[4] is not None else p.bone; P.append(L.V); N.append(L.N); T.append(uv); F.append(L.F+n); S.append(np.full(len(L.V),l[5])); M.append(np.full(len(L.V),int(mail))); A.append([bone]*len(L.V)); n+=len(L.V)
        P,N,T,F,S,M=[np.concatenate(q) for q in(P,N,T,F,S,M)]; A=sum(A,[]); k=np.zeros(len(P),int); W=np.zeros((len(P),3)); B=np.zeros((len(P),3))
        for b in set(A): i=np.array([j for j,q in enumerate(A) if q==b]); k[i],W[i],B[i]=bones(P[i],b,pose)
        area=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1)>1e-9; out.append(dict(P=P,N=nrm(N),T=T,F=F[area],S=S,M=M,k=k,W=W,B=B))
    return out
def grip_(p,pose):
    if pose=='rifle': return
    for l in p.lo:
        for L in(l[0],getattr(l[0],'l1',None)):
            if L is not None: L.V=mh.grip(L.V,pose)
class Bin:
    def __init__(s): s.b=bytearray()
    def put(s,a,t): 
        while len(s.b)%4: s.b.append(0)
        o=len(s.b); s.b+=np.ascontiguousarray(a,dtype=t).tobytes(); return o
def write(era,units,find,poseof,out):
    """units: {name:{parts:[(piece,{slot:colour})],heads:[..],...}}"""
    import zlib
    bn=Bin(); J={'parts':{},'units':{}}; D={}
    for u,r in units.items():
        for n,_ in r['parts']:
            if n in D: continue
            p,pose=find(n),poseof(n,u); grip_(p,pose) if p.bone in('body','cloth','arm','armL','armR') and not n.startswith('limbs') else 0; D[n]=pieces(p,pose); e=[]
            for d in D[n]:
                lo=d['P'].min(0); sc=max(1e-6,(d['P'].max(0)-lo).max()); q=np.round((d['P']-lo)/sc*65535); big=len(d['P'])>65535; h=dict(n=len(q),f=len(d['F']),lo=[round(float(x),5) for x in lo],sc=round(float(sc),6),P=bn.put(q,'<u2'),N=bn.put(np.round(d['N']*127),'i1'),T=bn.put(np.clip(np.round((d['T']+(0 if not d['M'].any() else 4*d['M'][:,None]))*4096),0,65535) if d['M'].any() else np.round(np.clip(d['T'],0,1)*65535),'<u2'),W=bn.put(np.round(np.clip(d['W'],-1,1)*127),'i1'),B=bn.put(np.round(np.c_[d['B'][:,:2],d['B'][:,2]*255]),'u1'),K=bn.put(d['k'],'u1'),S=bn.put(d['S']+16*d['M'],'u1'),F=bn.put(d['F'],'<u2')); h['tile']=int(d['M'].any()); e.append(h)
            J['parts'][n]=e
    for u,r in units.items():
        ao=[]; names=[n for n,_ in r['parts']]; L0=[G.Mesh(D[n][0]['P'],D[n][0]['F']) for n in names]; heads=[i for i,n in enumerate(names) if n.startswith('man_')]; body=[i for i in range(len(names)) if i not in heads]; tri=[0,0]
        bvs={i:None for i in heads}
        for h in heads: M=G.join(*[L0[i] for i in body+[h]]); bvs[h]=G.Bvh(M.V,M.F)
        for lv in(0,1):
            for i,n in enumerate(names):
                d=D[n][lv]; b=bvs[i] if i in bvs else bvs[heads[0]]; a=b.ao(d['P']+d['N']*(.0025 if lv==0 else .005),d['N'],40,.22); c=d['P'][d['F']].mean(1); cn=nrm(d['N'][d['F']].mean(1)); ac=b.ao(c+cn*.003,cn,24,.22); hid=(a[d['F']].max(1)<.035)&(ac<.035); v=np.clip(a,0,1); f=d['F'][~hid]; tri[lv]+=len(f) if i not in heads[1:] else 0
                q=np.clip(np.round((.18+.82*v**.8)*254)+1,1,255).astype(int); ao.append((bn.put(q,'u1'),bn.put(f,'<u2'),len(f)))
        J['units'][u]=dict(parts=[[n,{str(s):int(c) for s,c in cs.items()}] for n,cs in r['parts']],ao=ao,**{k:v for k,v in r.items() if k not in('parts',)}); print(u,'triangles',tri,flush=True)
    for e in J['parts'].values():
        for h in e: h.pop('F')
    raw=bytes(bn.b); z=zlib.compress(raw,9); s=base64.b64encode(z).decode(); open(out,'w').write(f"(window.MEN=window.MEN||{{}}).{era}={json.dumps(dict(J,size=len(raw)),separators=(',',':'))};window.MEN.{era}.z='{s}';\n"); print('written',out,len(raw),len(z),len(s),flush=True)
