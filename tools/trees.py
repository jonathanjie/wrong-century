# Grows the trees and bushes. Branches reach for free light inside a crown of the right outline, wood thickens towards the foot by what it carries,
# and twig cards (tools/twigs.py) are hung on the thin ends. Written to assets/nature/trees.bin as a few bytes per branch point and per card;
# nature.js turns that into meshes at several levels of detail. Needs numpy and scipy. usage: trees.py
import os,json,numpy as np; from scipy.spatial import cKDTree
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/nature/')
nm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9); UP=np.array([0,1.,0])
def grow(r,sh,h,n,D,tr,trop=.12,dk=2.2,di=14,wander=.25,stems=1,lean=.1):
    """sh(points 0..1 in height, r) -> mask: outline of the crown; tr: height of the bare trunk as a share of h; returns points and parents"""
    A=r.uniform([-1,0,-1],[1,1,1],(n*14,3)); A=A[sh(A)][:n]*[h,h,h]; P=[];F=[]
    for s in range(stems):
        a=r.uniform(0,6.283) if stems>1 else 0; b=np.array([np.cos(a),0,np.sin(a)])*h*.03*(stems>1); d=nm(UP+b*3/h*4*(stems>1)+np.array([r.normal()*lean,0,r.normal()*lean])); i=-1; x=b-UP*D*.4; w=r.normal(size=3)*.05; top=h*tr*(1 if stems==1 else r.uniform(.5,1.2))
        while x[1]<top: P.append(x.copy()); F.append(i); i=len(P)-1; w=w*.8+r.normal(size=3)*lean*.35; d=nm(d+w*[1,0,1]+UP*.08); x=x+d*D
        P.append(x.copy()); F.append(i)
    P=np.array(P); F=list(F); dirs=np.array([nm(P[i]-P[F[i]]) if F[i]>=0 else UP for i in range(len(P))]); act=np.ones(len(A),bool)
    for it in range(400):
        if not act.any(): break
        T=cKDTree(P); d,i=T.query(A[act],distance_upper_bound=di*D); ok=np.isfinite(d)
        if not ok.any():
            g=np.argmax(P[:,1]); q=A[act].mean(0)-P[g]; N=(P[g]+nm(q)*D)[None]; par=[g]
        else:
            S=np.zeros_like(P); np.add.at(S,i[ok],nm(A[act][ok]-P[i[ok]])); par=np.unique(i[ok]); v=nm(nm(S[par])+dirs[par]*.55+UP*trop+r.normal(size=(len(par),3))*wander); N=P[par]+v*D
        k=cKDTree(P).query(N)[0]>D*.45; N=N[k]; par=np.array(par)[k]
        if not len(N): act[np.where(act)[0][:max(1,act.sum()//20)]]=False; continue
        dirs=np.vstack([dirs,nm(N-P[par])]); P=np.vstack([P,N]); F+=list(par); w=np.where(act)[0]; act[w[cKDTree(N).query(A[w])[0]<dk*D]]=False
    return P,np.array(F)
def wood(P,F,r0,exp=2.3):
    """thickness by what hangs on it, r0 at the foot; then chains from thick to thin"""
    n=len(P); W=np.zeros(n); kids=[[] for _ in range(n)]
    for i in range(n):
        if F[i]>=0: kids[F[i]].append(i)
    for i in range(n-1,-1,-1): W[i]=sum(W[k] for k in kids[i]) if kids[i] else 1
    R=r0*(W/W.max())**(1/exp); C=[]; todo=[i for i in range(n) if F[i]<0]
    while todo:
        i=todo.pop(); c=[i] if F[i]<0 else [F[i],i]
        while kids[i]: k=sorted(kids[i],key=lambda k:-W[k]); todo+=k[1:]; i=k[0]; c.append(i)
        C.append(c)
    return R,C,kids,W
def smooth(P,F,kids,n=2):
    P=P.copy()
    for _ in range(n):
        Q=P.copy()
        for i in range(len(P)):
            if F[i]>=0 and kids[i]: Q[i]=(P[i]*2+P[F[i]]+P[max(kids[i],key=lambda k:len(kids[k]))])/4
        P=Q
    return P
def hang(r,P,F,R,o,h):
    """cards: where, which way, turn about the stem, length, picture"""
    thin=[i for i in range(len(P)) if F[i]>=0 and R[i]<=o.get('thin',4)]; c=np.array([0,h*o.get('cy',.62),0]); out=[]; n=o['cards']; per=n/len(thin)
    for i in thin:
        for _ in range(int(per+r.random())):
            t=r.random(); p=P[F[i]]*(1-t)+P[i]*t; d=nm(P[i]-P[F[i]]); ou=nm(p-c); v=nm(d*o.get('along',.7)+ou*o.get('out',.55)+UP*o.get('up',.15)+r.normal(size=3)*o.get('mess',.45)); f=nm(ou*.8+UP*o.get('face',.45)+r.normal(size=3)*.5); out.append((p,v,f,o['ln']*r.uniform(.72,1.15),r.integers(3)))
    return out
def sky(Ps,Ns,L):
    """how much sky each card sees through the others"""
    T=cKDTree(Ps); D=nm(np.array([[np.cos(a)*np.cos(e),np.sin(e),np.sin(a)*np.cos(e)] for e,m in((.15,6),(.65,5),(1.2,3)) for a in np.arange(m)*6.283/m+e*3])); s=np.zeros(len(Ps)); wt=0
    for d in D:
        k=np.zeros(len(Ps)); w=.4+.6*d[1]; wt+=w
        for j in range(1,7): k+=np.minimum(T.query_ball_point(Ps+d*L*.75*j,L*.45,return_length=True),9)
        s+=w*np.exp(-k*.055)
    return s/wt
SP={}
def spec(name,atlas,seeds,f,**o): SP[name]=(atlas,seeds,f,o)
def crown(y0,y1,w,p=1.,q=.6,flat=0):
    """outline: y0..y1 in height, widest w; p shapes the top, q the bottom"""
    def s(A): t=np.clip((A[:,1]-y0)/(y1-y0),0,1); e=w*np.minimum(1,(1-t)**p*1.6)*np.minimum(1,(t+.06)**q*1.5); return (A[:,1]>y0)&(A[:,1]<y1)&(np.hypot(A[:,0],A[:,2])<e)
    return s
def lumps(r,y0,y1,w,n,s):
    """a crown of several round masses, as old trees have"""
    C=[np.array([0,(y0+y1)/2+.08,0])]+[np.array([np.cos(a)*w*r.uniform(.5,.8),r.uniform(y0+s*.5,y1-s*.7),np.sin(a)*w*r.uniform(.5,.8)]) for a in np.arange(n)*6.283/n+r.uniform(0,6.283)]; S=[s*1.25]+[s*r.uniform(.75,1.15) for _ in range(n)]
    return lambda A:np.any([((A-c)*[1,1.25,1]*1).__pow__(2).sum(1)<q*q for c,q in zip(C,S)],0)
def broad(seed,o):
    r=np.random.default_rng(seed); h=o['h']*r.uniform(.9,1.1); P,F=grow(r,o['sh'](r),h,o.get('n',900),h*o.get('D',.03),o['tr'],stems=o.get('stems',1),wander=o.get('wander',.28),trop=o.get('trop',.1),lean=o.get('lean',.1),dk=o.get('dk',2.2)); R,C,K,W=wood(P,F,o['r0'],o.get('exp',2.3)); P=smooth(P,F,K); return h,P,R,C,hang(r,P,F,W,o,h)
def spruce(seed,o):
    """a straight stem with rings of boughs that sink and lift again at the tip"""
    r=np.random.default_rng(seed); h=o['h']*r.uniform(.88,1.1); P=[];R=[];C=[];cards=[]; n=26; c=[]
    for i in range(n+1): t=i/n; P.append([np.sin(t*3+seed)*.06,h*t-.2*(i==0),np.cos(t*2.3)*.06]); R.append(o['rt']*(1-t)**.85+.012); c.append(i)
    C.append(c); y=h*o['y0']
    while y<h*.985:
        t=y/h; m=int(r.integers(4,7)); L0=o['w']*h*(1-t)**o.get('p',.8)*min(1,(t-o['y0'])*9+.55); a0=r.uniform(0,6.283)
        for k in range(m):
            a=a0+k*6.283/m+r.normal()*.2; L=max(.25,L0*r.uniform(.72,1.1)); s=5; b=[]; rise=o.get('rise',-.28)+t*.75; yy=y+r.uniform(-.1,.1)*h*.03
            for j in range(s+1): u=j/s; P.append([np.cos(a)*L*u,yy+L*(rise*u+o.get('lift',.22)*u*u),np.sin(a)*L*u]); R.append(max(.008,L*.012*(1-u*.8))); b.append(len(P)-1)
            C.append(b); q=max(2,int(L/o['ln']*o.get('k',2.6)))
            for j in range(q):
                u=(j+.55)/q; i=min(int(u*s),s-1); f=u*s-i; p=np.array(P[b[i]])*(1-f)+np.array(P[b[i+1]])*f; d=nm(np.array(P[b[i+1]])-np.array(P[b[i]])); sd=np.cross(d,UP)*(1 if j%2 else -1); w=.1 if j==q-1 else .95
                cards.append((p,nm(d*1.0+sd*w*r.uniform(.6,1.1)+UP*r.normal(-.12,.16)),nm(UP+np.array([r.normal(),0,r.normal()])*.3),o['ln']*r.uniform(.75,1.15)*(1-.35*t),int(r.integers(3))))
        y+=h*o.get('gap',.034)*(1.15-.5*t)*r.uniform(.85,1.15)
    return h,np.array(P),np.array(R),C,cards
def willow(seed,o):
    h,P,R,C,cards=broad(seed,o); r=np.random.default_rng(seed+99); out=list(cards)
    for p,v,f,l,k in cards:
        ou=nm(np.array([p[0],0,p[2]])+r.normal(size=3)*.3*[1,0,1]);
        if r.random()<.5 and np.hypot(p[0],p[2])>h*.16:
            q=p.copy()
            for j in range(int(r.integers(2,5))): d=nm(ou*(.35-.1*j)-UP); out.append((q,d,nm(ou+r.normal(size=3)*.4),l,int(r.integers(3)))); q=q+d*l*.72
    return h,P,R,C,out
B=broad
spec('olive','olive',(1,2,3),B,h=5.2,sh=lambda r:lumps(r,.34,1.,.36,6,.2),tr=.2,r0=.24,cards=1750,ln=.62,D=.028,wander=.5,lean=.3,exp=2.05,mess=.6)
spec('holm','holm',(4,5,6),B,h=9,sh=lambda r:lumps(r,.27,1.,.37,7,.215),tr=.2,r0=.3,cards=1900,ln=1.02,D=.027,wander=.35,lean=.14)
spec('maquis','holm',(7,8,9),B,h=2.2,sh=lambda r:lumps(r,.05,1.,.5,5,.3),tr=.07,r0=.045,cards=620,ln=.46,D=.06,n=500,wood=40,stems=5,lean=.3,cy=.2)
spec('umbrella','pine',(10,11,12),B,h=12,sh=lambda r:lumps(r,.58,1.,.3,6,.165),tr=.5,r0=.27,cards=1500,ln=1.0,D=.026,wander=.3,lean=.07,up=.75,out=.35,cy=.5,mess=.35)
spec('oak','oak',(13,14,15),B,h=14,sh=lambda r:lumps(r,.24,1.,.42,8,.225),tr=.2,r0=.42,cards=2300,ln=1.35,D=.025,wander=.38,lean=.08,exp=2.2,n=1100)
spec('hazel','hazel',(16,17,18),B,h=4.4,sh=lambda r:lumps(r,.1,1.,.42,6,.26),tr=.1,r0=.05,cards=900,ln=.72,D=.045,n=600,wood=60,stems=7,lean=.2,cy=.2,up=.3)
spec('birch','birch',(19,20,21),B,h=13,sh=lambda r:crown(.22,1.,.2,.75,.5),tr=.8,r0=.17,cards=1750,ln=.95,D=.026,wander=.2,lean=.05,trop=.3,up=-.25,exp=2.35,n=1000,dk=2.,wood=90)
spec('willow','willow',(22,23,24),willow,h=9.5,sh=lambda r:lumps(r,.34,1.,.37,7,.2),tr=.2,r0=.34,cards=1100,ln=1.15,D=.03,wander=.35,lean=.18,n=700)
spec('spruce','spruce',(25,26,27),spruce,h=16,w=.2,y0=.1,rt=.2,ln=1.15,k=6.5,gap=.03)
spec('cypress','spruce',(28,29),spruce,h=12,w=.075,y0=.04,rt=.16,ln=.95,rise=1.6,lift=.3,gap=.017,p=.5,k=3.4)
def main():
    J={};BIN=b''; tot=0
    for name,(atlas,seeds,f,o) in SP.items():
        J[name]=dict(a=atlas,v=[])
        for sd in seeds:
            h,P,R,C,K=f(sd,o); S=float(max(np.abs(P).max(),h))*1.15; Pc=np.array([k[0]+k[1]*k[3]*.5 for k in K]); s=sky(Pc,None,o['ln']); order=np.random.default_rng(1).permutation(len(K)); q=lambda a:np.round(np.clip(a/S,-1,1)*32767).astype('<i2')
            lim=np.sort([R[c[1]] for c in C if len(c)>1])[::-1]; lim=max(.006,lim[min(o.get('wood',130),len(lim)-1)]); ch=[]
            for c in C:
                e=[c[0]]
                for i in c[1:]:
                    if R[i]<lim and len(e)>1: e.append(i); break
                    e.append(i)
                if R[e[1] if len(e)>1 else 0]<lim: continue
                # straight stretches need no points
                keep=[e[0]]
                for j in range(1,len(e)-1):
                    a,b,g=P[keep[-1]],P[e[j]],P[e[j+1]];
                    if np.dot(nm(b-a),nm(g-b))<.994 or R[keep[-1]]>R[e[j]]*1.3 or j%4==0: keep.append(e[j])
                keep.append(e[-1]); ch.append(keep)
            ch.sort(key=lambda c:-R[c[0]]*len(c)); pts=[i for c in ch for i in c]; lens=np.array([len(c) for c in ch],'<u2')
            sub=[(c[0],max(R[c[1]],1e-3)) for c in ch]; rad=[]
            for c in ch:
                x=[R[i] for i in c]
                if len(rad): x[0]=min(x[0],x[1]*1.35) # a side branch starts at its own thickness
                rad+=x
            a=q(P[pts]).tobytes()+np.round(np.array(rad)/max(rad)*65535).astype('<u2').tobytes()+lens.tobytes()
            kp=q(np.array([K[i][0] for i in order])); by=lambda v:np.round(np.array(v)*127).astype('i1'); kd=by([K[i][1] for i in order]); kf=by([K[i][2] for i in order]); kl=np.round(np.array([K[i][3] for i in order])/(o['ln']*1.4)*255).astype('u1'); kk=np.array([K[i][4] for i in order],'u1'); ks=np.round(s[order]*255).astype('u1')
            b=kp.tobytes()+kd.tobytes()+kf.tobytes()+kl.tobytes()+kk.tobytes()+ks.tobytes(); pad=(-len(a+b))%4
            J[name]['v'].append([len(BIN),round(S,4),round(max(rad),4),len(pts),len(ch),len(K),round(o['ln']*1.4,4),round(h,3)]); BIN+=a+b+b'\0'*pad; print(name,sd,'h %.1f foot %.2f'%(h,max(rad)),'points',len(pts),'chains',len(ch),'cards',len(K),'sky %.2f..%.2f'%(np.percentile(s,5),np.percentile(s,95)),len(a+b)//1000,'kB',flush=True)
    open(O+'trees.bin','wb').write(BIN); open(O+'trees.json','w').write(json.dumps(J,separators=(',',':'))); print(len(BIN)//1000,'kB')
if __name__=='__main__': main()
