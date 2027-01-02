# The soldier's body from the CC0 MakeHuman base mesh, in the poses, size and joints the game uses (the same numbers as tools/human.py),
# with other faces. Coordinates are the game's: y up, facing +z, right hand at -x, metres.
import sys,os,json,numpy as np
SRC=os.environ.get('MEN_SRC','/tmp/claude-0/s/320955901652/scratchpad/big/h_m_men/src')+'/'; AS=os.environ.get('MEN_AS','/tmp/claude-0/s/320955901652/scratchpad/as')+'/'
T=SRC+'makehuman/makehuman/data/targets/'
def ease(a,b,v): t=np.clip((np.asarray(v,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def load():
    V=[];U=[];F=[];FT=[];G=[];g=None
    for l in open(AS+'base.obj'):
        a=l.split()
        if not a: continue
        if a[0]=='v': V.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': U.append([float(x) for x in a[1:3]])
        elif a[0]=='g': g=a[1]
        elif a[0]=='f': F.append([int(x.split('/')[0])-1 for x in a[1:]]); FT.append([int(x.split('/')[1])-1 for x in a[1:]]); G.append(g)
    return np.array(V),np.array(U),F,FT,np.array(G)
V0,UV,F,FT,FG=load()
def tgt(V,f,w,mask=None):
    for l in open(f if f[0]=='/' else T+f):
        a=l.split()
        if len(a)==4 and a[0][0]!='#':
            i=int(a[0]); V[i]+=(w if mask is None else w*mask[i])*np.array([float(x) for x in a[1:]])
sk=json.load(open(AS+'default.mhskel')); W=json.load(open(AS+'default_weights.mhw'))['weights']; B=sk['bones']; J=sk['joints']; BN=list(B)
kids={}
for b in B: kids.setdefault(B[b]['parent'],[]).append(b)
def sub(b): return [b]+[x for c in kids.get(b,[]) for x in sub(c)]
n=len(V0); wt={b:np.zeros(n) for b in B}
for b,l in W.items():
    for i,w in l:
        if i<n: wt[b][i]=w
tot=sum(wt.values()); tot[tot==0]=1
for b in wt: wt[b]/=tot
bodyF=[i for i in range(len(F)) if FG[i]=='body']; used=sorted({i for k in bodyF for i in F[k]})
base=V0.copy()
for f,w in(('caucasian-male-young.target',1),('universal-male-young-averagemuscle-averageweight.target',.45),('universal-male-young-maxmuscle-averageweight.target',.55)): tgt(base,AS+f,w)
eyes=sorted({i for k in range(len(F)) if FG[k] in('helper-l-eye','helper-r-eye') for i in F[k]}); ue=sorted(set(used)|set(eyes))
y0=base[ue][:,1].min(); K=1.77/(base[ue][:,1].max()-y0)
def place(V): V=(V-[0,y0,0])*K; return V
jp=lambda V,nm:V[J[nm]].mean(0)
_p=place(base); ZS=jp(_p,B['upperleg01.L']['head'])[2]; base=_p-[0,0,ZS]
H={b:jp(base,B[b]['head']) for b in B}; Tl={b:jp(base,B[b]['tail']) for b in B}
# faces: extra shapes, kept to the head so that helmets and collars still fit
headw=ease(1.50,1.56,base[:,1])*(np.abs(base[:,0])<.14)
def face(spec):
    """spec: list of (target file under data/targets, weight). Returns rest positions."""
    V=V0.copy(); ref=V0.copy()
    for f,w in(('caucasian-male-young.target',1),('universal-male-young-averagemuscle-averageweight.target',.45),('universal-male-young-maxmuscle-averageweight.target',.55)): tgt(ref,AS+f,w)
    V=ref.copy()
    for f,w in spec: tgt(V,f,w,headw)
    return place(V)-[0,0,ZS]
def rot(a,t): a=a/max(np.linalg.norm(a),1e-12); Q=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*Q+(1-np.cos(t))*Q@Q
def between(u,v): u=u/np.linalg.norm(u); v=v/np.linalg.norm(v); a=np.cross(u,v); s=np.linalg.norm(a); return rot(a,np.arctan2(s,u@v)) if s>1e-6 else np.eye(3)
def close_thumb(s,R,Wn,wr,G):
    """turns the three joints of the thumb until its tip lies over the closed fingers"""
    from scipy.optimize import minimize
    N=[f'finger1-{q}.{s}' for q in(1,2,3)]; hd=[H[b] for b in N]+[Tl[N[2]]]; p=[R@(h-wr)+Wn for h in hd]; c=np.mean([G[f'finger{f}-{q}.{s}'][2] for f in(2,3) for q in(1,2,3)],0); a,b=G[f'finger2-2.{s}'][2],G[f'finger2-3.{s}'][2]; m=(a+b)/2; n=(m-c)/np.linalg.norm(m-c); k=G[f'finger5-1.{s}'][2]-G[f'finger2-1.{s}'][2]; k/=np.linalg.norm(k); T=m+n*.017+k*.004
    def chain(x):
        Q=[np.eye(3)]*3; M=np.eye(3); o=p[0]; P=[o]
        for i in range(3): v=x[3*i:3*i+3]; l=np.linalg.norm(v)+1e-9; M=rot(v/l,l)@M; Q[i]=M; o=o+M@(p[i+1]-p[i]); P.append(o)
        return Q,P
    def cost(x):
        Q,P=chain(x); far=sum(max(0,.024-np.linalg.norm(q-c-k*((q-c)@k)))**2 for q in(P[1],P[2],(P[1]+P[2])/2,(P[2]+P[3])/2)); return ((P[3]-T)**2).sum()*400+far*900+.012*(x**2).sum()
    Q,P=chain(minimize(cost,np.zeros(9)).x); return [Q[0],Q[1]@Q[0].T,Q[2]@Q[1].T]
def grip(V,pose):
    """moves the right hand on to the shaft that one-handed men hold; the sleeve follows along the forearm"""
    if pose=='rifle': return V
    a,b=np.array([-.314,1.213,-.011]),np.array([-.300,1.100,.215]); d=b-a; t=np.clip((V-a)@d/(d@d),0,2.2); r=np.linalg.norm(V-a-np.outer(np.minimum(t,1.6),d),axis=1); w=np.minimum(t,1)*np.clip((.17-r)/.06,0,1)*(V[:,0]<-.15); return V+np.outer(w,[-.043,0,0])
def arm(V,s,target,pole,curl,roll,spread=0,thumb=.45,wt=wt):
    n=len(V)
    sh,el,wr=H['upperarm01.'+s],H['lowerarm01.'+s],H['wrist.'+s]; L1,L2=np.linalg.norm(el-sh),np.linalg.norm(wr-el); d=target-sh; D=min(np.linalg.norm(d),(L1+L2)*.995); d=d/np.linalg.norm(d); a=(L1*L1-L2*L2+D*D)/(2*D); hh=np.sqrt(max(0,L1*L1-a*a)); p=pole-d*(pole@d); p/=np.linalg.norm(p); E=sh+d*a+p*hh; Wn=sh+d*D
    R1=between(el-sh,E-sh); R2=between(R1@(wr-el),Wn-E)@R1; G={}
    for b in sub('upperarm01.'+s): G[b]=(R1,sh,sh)
    fa=(Wn-E)/np.linalg.norm(Wn-E); Rr=rot(fa,roll)
    for b in sub('lowerarm01.'+s): G[b]=(R2,el,E)
    for b in sub('wrist.'+s): G[b]=(Rr@R2,wr,Wn)
    G['lowerarm02.'+s]=(rot(fa,roll*.5)@R2,el,E)
    ix,pk=H['finger2-1.'+s],H['finger5-1.'+s]; pn=np.cross(ix-wr,pk-wr); pn/=np.linalg.norm(pn)
    for f in(2,3,4,5,1):
        R,o,t=G['wrist.'+s]; M=R; org=None; th=None
        if f==1 and curl>.5: th=close_thumb(s,R,Wn,wr,G)
        for q in(1,2,3):
            b=f'finger{f}-{q}.{s}'; hd=H[b]; fd=Tl[b]-hd; ax=np.cross(fd,pn)*(1 if s=='L' else -1); ang=(curl if f>1 else curl*thumb)*(1 if q>1 else .8)
            P=R@(hd-wr)+Wn if org is None else org+M@(hd-ph)
            M=M@rot(ax,-ang) if th is None else th[q-1]@M; G[b]=(M,hd,P); org=P; ph=hd
    X=np.zeros_like(V); ww=np.zeros(n)
    for b,(R,o,t) in G.items(): X+=wt[b][:,None]*((V-o)@R.T+t); ww+=wt[b]
    return X+(1-ww)[:,None]*V
POSES={'shield':(np.array([.24,1.1,.2]),np.array([.6,-1,-.3]),.0,np.array([-.3,1.1,.215]),0.),'rifle':(np.array([-.045,1.125,.4]),np.array([.6,-1,0]),-1.1,np.array([-.15,1.115,.13]),.5)}
region=lambda b: 0 if b in sub('neck02') else 1 if b=='neck01' else 5 if b in sub('wrist.L')+sub('wrist.R') else 4 if 'lowerarm' in b else 3 if 'upperarm' in b else 8 if 'foot' in b or 'toe' in b else 7 if 'lowerleg' in b else 6 if 'upperleg' in b else 9 if 'pelvis' in b or b in('root','spine05') else 2
RG=np.array([region(b) for b in BN]); WM=np.stack([wt[b] for b in BN]); reg=RG[WM.argmax(0)]
armW=np.clip(sum(wt[b] for s in'LR' for b in sub('upperarm01.'+s))+.45*(wt['shoulder01.L']+wt['shoulder01.R']),0,1); hipW=np.clip(sum(wt[b] for s in'LR' for b in sub('upperleg01.'+s)),0,1); kneeW=np.clip(sum(wt[b] for s in'LR' for b in sub('lowerleg01.'+s)),0,1); side=np.where(base[:,0]>0,1,-1)
HIP,KNEE=.945,.514
def rest(rel=.0): return base.copy()
def posed(name,V=None,t=1.,curl=1.05,w=None):
    """t 0..1 runs from arms hanging to the finished pose. w: (weights by bone, hip, knee, side) for other points than the body's"""
    wa=wt if w is None else w[0]
    V=(base if V is None else V).copy(); lt,lp,ll,rt,rr=POSES['shield' if name=='ride' else name]
    if t<1:
        q=lambda s,g,x:H['upperarm01.'+s]+(1-t)*(H['wrist.'+s]-H['upperarm01.'+s])+t*(x-H['upperarm01.'+s])
        lt,rt=q('L',1,lt),q('R',-1,rt); ll*=t; rr*=t
    V=arm(V,'R',rt,np.array([-.7,-1,-.4]),curl*(.2+.8*t),rr,wt=wa); V=arm(V,'L',lt,lp,curl*(.2+.8*t),ll,wt=wa)
    return seat(V,t,w) if name=='ride' else V
def seat(V,t=1.,w=None):
    hipW_,kneeW_,side_=(hipW,kneeW,side) if w is None else w[1:]; V=V.copy(); y,z=V[:,1].copy(),V[:,2].copy()
    def rx(py,pz,a):
        nonlocal y,z; c,s=np.cos(a),np.sin(a); dy,dz=y-py,z-pz; y=py+dy*c-dz*s; z=pz+dy*s+dz*c
    h=hipW_*t; rx(KNEE,.03,1.25*kneeW_*t); rx(HIP,0,-1.05*h); x=V[:,0]+side_*h*np.minimum(.24,np.maximum(0,HIP+.05-y)*.75+.05); return np.stack([x,y,z],1)
# --- bones for the game (ragdoll.js numbers), as in units.js
ARMS={'shield':{1:[[.167,1.37,.005],[.3,1.208,-.016],[.231,1.096,.211]],-1:[[-.167,1.38,.005],[-.314,1.213,-.011],[-.296,1.094,.225]]},'rifle':{1:[[.14,1.37,.04],[.073,1.256,.19],[-.046,1.132,.403]],-1:[[-.167,1.38,.005],[-.301,1.219,-.034],[-.143,1.116,.137]]}}
waist=lambda y:float(ease(.94,1.2,y))
def body_bone(r,sg,p,pose,armw):
    x,y,z=p; i=0 if sg>0 else 2; E=lambda a,b,v:float(ease(a,b,v))
    if 3<=r<=5 and armw<.3 and y<1.2: r=10 if y>.99 else 6
    if r==0: return(1,2,E(1.49,1.57,y))
    if r==1: return(1,2,E(1.49,1.58,y))
    if 3<=r<=5:
        if r==5: return(4+i,4+i,0)
        A,Bb,C=[np.array(q) for q in ARMS['rifle' if pose=='rifle' else 'shield'][sg]]; u=lambda P,Q:float((np.array(p)-P)@(Q-P)/((Q-P)@(Q-P)))
        if r==3:
            t=u(A,Bb); return(1,3+i,E(-.2,.35,t)) if t<.55 else(3+i,4+i,.5*E(.75,1.05,t))
        return(3+i,4+i,.5+.5*E(-.05,.25,u(Bb,C)))
    if r==2 and y>.99:
        s=E(.13,.2,abs(x))*E(1.2,1.34,y)*.5; return(1,3+i,s) if s>0 else(0,1,waist(y))
    if r==10: return(0,1,waist(y))
    if y<.16: return(8+i,26 if sg>0 else 27,E(.135,.06,y-.35*max(0,z-.06)))
    return(0,7+i,E(.97,.84,y)*(.5+.5*E(0,.06,sg*x))) if y>.7 else(7+i,8+i,E(.58,.45,y))
def skirt_bone(p): x,y=p[0],p[1]; return(0,7 if x>1e-6 else 9,.98*float(ease(.97,.84,y))*(.5+.5*float(ease(0,.06,abs(x)))))
trunk_bone=lambda p:(0,1,waist(p[1]))
if __name__=='__main__': print(K,y0,ZS,len(used)); [print(k,{s:arm for s in''}) for k in POSES]; print({r:int((reg[used]==r).sum()) for r in range(10)})
