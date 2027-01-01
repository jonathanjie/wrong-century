# Builds the soldier's body from the CC0 MakeHuman base mesh: shape, pose, joints, levels of detail.
import sys; sys.path.insert(0,__import__('os').path.dirname(__file__)); from common import *
S=sys.argv[1]+'/'
V=[];uvs=[];F=[];FU=[];FT=[];g=None
for l in open(S+'base.obj'):
    a=l.split()
    if not a: continue
    if a[0]=='v': V.append([float(x) for x in a[1:4]])
    elif a[0]=='vt': uvs.append([float(x) for x in a[1:3]])
    elif a[0]=='g': g=a[1]
    elif a[0]=='f' and g in('body','helper-l-eye','helper-r-eye'): F.append([int(x.split('/')[0])-1 for x in a[1:]]); FU.append(g); FT.append([int(x.split('/')[1])-1 for x in a[1:]])
V=np.array(V)
def tgt(f,w):
    for l in open(S+f):
        a=l.split()
        if len(a)==4 and a[0][0]!='#': V[int(a[0])]+=w*np.array([float(x) for x in a[1:]])
tgt('caucasian-male-young.target',1); tgt('universal-male-young-averagemuscle-averageweight.target',.45); tgt('universal-male-young-maxmuscle-averageweight.target',.55)
# Clothes: CC0 MakeHuman garments, pinned to the body by three reference points per vertex.
NB=len(V); CL={}
for cn in('male_casualsuit01','shoes01'):
    d=json.load(open(f'{sys.argv[2]}/{cn}/{cn}.json')); m=d['metadata']; R=np.array(m['ref_vIdxs']); Wc=np.array(m['weights'],float); O=np.array(m['offsets'],float); st=len(V)
    V=np.concatenate([V,(V[R]*Wc[:,:,None]).sum(1)+O]); uv=np.array(d['uvs'][0]).reshape(-1,2); ff=[];fu=[]; L=d['faces']; i=0
    while i<len(L):
        t=L[i]; c=4 if t&1 else 3; i+=1; ff.append([st+x for x in L[i:i+c]]); i+=c
        if t&2: i+=1
        if t&8: fu.append(L[i:i+c]); i+=c
        assert not t&0xf0,t
    CL[cn]=(st,len(V),R,np.clip(Wc,0,1),ff,fu,uv)
sk=json.load(open(S+'default.mhskel')); W=json.load(open(S+'default_weights.mhw'))['weights']; B=sk['bones']; J=sk['joints']
used=sorted({i for f in F for i in f}); y0=V[used][:,1].min(); h=V[used][:,1].max()-y0; k=1.77/h; V=(V-[0,y0,0])*k
jp=lambda n:V[J[n]].mean(0)
H={b:jp(B[b]['head']) for b in B}; Tl={b:jp(B[b]['tail']) for b in B}
V[:,2]-=H['upperleg01.L'][2]; H={b:v-[0,0,0] for b,v in {b:jp(B[b]['head']) for b in B}.items()}; Tl={b:jp(B[b]['tail']) for b in B}
for n in('upperarm01.L','lowerarm01.L','wrist.L','upperleg01.L','lowerleg01.L','foot.L','head'): print(n,H[n].round(3))
kids={}; 
for b in B: kids.setdefault(B[b]['parent'],[]).append(b)
def sub(b): return [b]+[x for c in kids.get(b,[]) for x in sub(c)]
n=len(V); wt={b:np.zeros(n) for b in B}
for b,l in W.items():
    for i,w in l:
        if i<n: wt[b][i]=w
tot=sum(wt.values()); tot[tot==0]=1
for b in wt: wt[b]/=tot
full=np.where(tot[:NB]>1e-6)[0]
from mathutils.kdtree import KDTree
WMx=np.stack([wt[b] for b in B],1); kdt=KDTree(len(full)); [kdt.insert(V[i],int(i)) for i in full]; kdt.balance()
for st,en,R,Wc,*_ in CL.values():
    for j in range(st,en):
        r=R[j-st]; w=Wc[j-st].copy(); w/=max(w.sum(),1e-6); x=(WMx[r]*w[:,None]).sum(0)
        if x.sum()<.5: x=WMx[kdt.find(V[j])[1]]
        WMx[j]=x/x.sum()
for i,b in enumerate(B): wt[b]=WMx[:,i].copy()
def rot(a,t): # axis-angle
    a=a/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def between(u,v): u=u/np.linalg.norm(u); v=v/np.linalg.norm(v); a=np.cross(u,v); s=np.linalg.norm(a); return rot(a,np.arctan2(s,u@v)) if s>1e-6 else np.eye(3)
def pose(s,target,pole,curl=1.05,roll=0):
    sh,el,wr=H['upperarm01.'+s],H['lowerarm01.'+s],H['wrist.'+s]; L1,L2=np.linalg.norm(el-sh),np.linalg.norm(wr-el); d=target-sh; D=min(np.linalg.norm(d),(L1+L2)*.995); d=d/np.linalg.norm(d); a=(L1*L1-L2*L2+D*D)/(2*D); hh=np.sqrt(max(0,L1*L1-a*a)); p=pole-d*(pole@d); p/=np.linalg.norm(p); E=sh+d*a+p*hh; Wn=sh+d*D
    R1=between(el-sh,E-sh); R2=between(R1@(wr-el),Wn-E)@R1; G={}
    for b in sub('upperarm01.'+s): G[b]=(R1,sh,sh)
    fa=(Wn-E)/np.linalg.norm(Wn-E); Rr=rot(fa,roll)
    for b in sub('lowerarm01.'+s): G[b]=(R2,el,E)
    for b in sub('wrist.'+s): G[b]=(Rr@R2,wr,Wn)
    G['lowerarm02.'+s]=(rot(fa,roll*.5)@R2,el,E)
    ix,pk,mid=H['finger2-1.'+s],H['finger5-1.'+s],H['finger3-1.'+s]; pn=np.cross(ix-wr,pk-wr); pn/=np.linalg.norm(pn)
    for f in range(1,6):
        R,o,t=G['wrist.'+s]; M=R; org=None
        for q in(1,2,3):
            b=f'finger{f}-{q}.{s}'; hd=H[b]; fd=Tl[b]-hd; ax=np.cross(fd,pn)*(1 if s=='L' else -1); ang=(curl if f>1 else curl*.45)*(1 if q>1 else .8)
            if org is None: P=R@(hd-wr)+Wn
            else: P=org+M@(hd-ph)
            M=M@rot(ax,ang*SIGN); G[b]=(M,hd,P); org=P; ph=hd
    X=np.zeros_like(V); ww=np.zeros(n)
    for b,(R,o,t) in G.items(): X+=wt[b][:,None]*((V-o)@R.T+t); ww+=wt[b]
    return X+(1-ww)[:,None]*V, Wn+(Rr@R2)@((mid-wr)*.75)
SIGN=-1
base=V.copy(); N0=None
def body(lt,lp,ll,rt,rr):
    global V
    V=base.copy(); A,hr=pose('R',rt,np.array([-.7,-1,-.4]),1.05,rr); V=A; C,hl=pose('L',lt,lp,1.05,ll); V=base.copy(); print('hands',hr.round(3),hl.round(3)); return C
ROLR=.0
out={}
region=lambda b: 0 if b in sub('neck02') else 1 if b=='neck01' else 5 if b in sub('wrist.L')+sub('wrist.R') else 4 if 'lowerarm' in b else 3 if 'upperarm' in b else 8 if 'foot' in b or 'toe' in b else 7 if 'lowerleg' in b else 6 if 'upperleg' in b else 9 if 'pelvis' in b or b in('root','spine05') else 2
bn=list(B); RG=np.array([region(b) for b in bn]); WM=np.stack([wt[b] for b in bn]); reg=RG[WM.argmax(0)]
arm=sum(wt[b] for s in'LR' for b in sub('upperarm01.'+s))+.45*(wt['shoulder01.L']+wt['shoulder01.R']); hip=sum(wt[b] for s in'LR' for b in sub('upperleg01.'+s)); knee=sum(wt[b] for s in'LR' for b in sub('lowerleg01.'+s))
lips=sum(wt[b] for b in B if b.startswith('oris')); eye=sum(wt[b] for b in B if b.startswith('orbicularis'))
eyeV=np.zeros(n); 
for f,gg in zip(F,FU):
    if gg!='body': eyeV[f]=1
for s,b in(('L','eye.L'),('R','eye.R')): 
    c=H[b]; 
for name,(lt,lp,ll,rt,rr) in {'shield':(np.array([.24,1.1,.2]),np.array([.6,-1,-.3]),.0,np.array([-.3,1.1,.215]),0.),'rifle':(np.array([-.045,1.125,.4]),np.array([.6,-1,0]),-1.1,np.array([-.15,1.115,.13]),.5)}.items():
    P=body(lt,lp,ll,rt,rr); remap=-np.ones(n,int); remap[used]=range(len(used)); FF=[[remap[i] for i in f] for f in F]
    for lod,cnt in(('hi',9000),('mid',2400),('lo',520)):
        reset(); me=bpy.data.meshes.new('b'); me.from_pydata([tuple(v) for v in P[used]],[],FF); o=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(o)
        ul=me.uv_layers.new(name='u'); ul.data.foreach_set('uv',np.array([uvs[i] for f in FT for i in f]).ravel())
        for p in me.polygons: p.use_smooth=True
        ga=me.attributes.new('at','FLOAT_COLOR','POINT'); gb=me.attributes.new('bt','FLOAT_COLOR','POINT'); side=(base[used][:,0]>0).astype(float)
        mouth=np.clip(lips[used]*1.4,0,1)*(np.abs(base[used][:,0])<.03); ga.data.foreach_set('color',np.stack([reg[used]/10,np.clip(arm[used],0,1),np.clip(hip[used],0,1),np.clip(knee[used],0,1)],1).ravel()); gb.data.foreach_set('color',np.stack([side,mouth,eyeV[used],np.ones(len(used))],1).ravel())
        if lod!='lo':
            vg=o.vertex_groups.new(name='keep'); imp=np.where(reg[used]==0,.0,np.where(reg[used]==5,.6 if lod=='hi' else .95,1.)); 
            for i,w in enumerate(imp): vg.add([i],float(w),'REPLACE')
            me.calc_loop_triangles(); m=o.modifiers.new('d','DECIMATE'); m.ratio=cnt/len(me.loop_triangles); m.vertex_group='keep'; m.vertex_group_factor=0; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='d')
        else: dec(o,cnt)
        me=o.data; VV,NN,UU,TT,src=arrays(o,False); a=np.empty(len(me.vertices)*4); me.attributes['at'].data.foreach_get('color',a); a=a.reshape(-1,4)[src]; c=np.empty(len(me.vertices)*4); me.attributes['bt'].data.foreach_get('color',c); c=c.reshape(-1,4)[src]
        A=ao(VV,NN,TT,48 if lod!='lo' else 24,.35); out[f'{name}_{lod}']=pack(VV,NN,UU,TT,r=np.round(a[:,0]*10)/255,a=a[:,1],h=a[:,2],k=a[:,3],d=c[:,0],m=c[:,1],e=c[:,2],o=A)
        print(name,lod,len(TT))
        if lod=='hi': np.savez(S+name+'.npz',V=VV,T=TT,N=NN,r=a[:,0])
    for cn,(st,en,R,Wc,ff,fu,uv) in CL.items():
        # which garment piece each vertex belongs to, read off the garment's texture layout
        if cn=='shoes01': uv=uv*[.31,.31]+[.005,.685]  # shoes share the cloth picture's empty corner
        U0=np.zeros((en-st,2)); 
        for f,g in zip(ff,fu):
            for a,b in zip(f,g): U0[a-st]=uv[b]
        u,v=U0[:,0],U0[:,1]; rr=reg[st:en].copy(); legs=(wt['lowerleg01.L']+wt['lowerleg01.R']+wt['lowerleg02.L']+wt['lowerleg02.R'])[st:en]
        pants=(u>.36)&(u<.715); shoe=np.full(en-st,cn=='shoes01'); rr=np.where(pants,np.where(legs>.5,7,6),np.where(shoe,8,np.where((rr==3)|(rr==4),rr,np.where(rr==5,4,2)))); print('pieces',pants.sum(),shoe.sum())
        for lod,cnt in(('hi',8500),('mid',1900)) if cn!='shoes01' else (('hi',1300),('mid',300)):
            reset(); me=bpy.data.meshes.new('b'); me.from_pydata([tuple(v) for v in P[st:en]],[],[[i-st for i in f] for f in ff]); ul=me.uv_layers.new(name='u'); ul.data.foreach_set('uv',np.array([uv[i] for f in fu for i in f]).ravel()); o=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(o)
            for p in me.polygons: p.use_smooth=True
            ga=me.attributes.new('at','FLOAT_COLOR','POINT'); gb=me.attributes.new('bt','FLOAT_COLOR','POINT'); q=slice(st,en)
            ga.data.foreach_set('color',np.stack([rr/10,np.clip(arm[q],0,1),np.clip(hip[q],0,1),np.clip(knee[q],0,1)],1).ravel()); gb.data.foreach_set('color',np.stack([(base[q][:,0]>0).astype(float)]+[np.ones(en-st)]*3,1).ravel())
            dec(o,cnt); me=o.data; VV,NN,UU,TT,src=arrays(o,False); a=np.empty(len(me.vertices)*4); me.attributes['at'].data.foreach_get('color',a); a=a.reshape(-1,4)[src]; c=np.empty(len(me.vertices)*4); me.attributes['bt'].data.foreach_get('color',c); c=c.reshape(-1,4)[src]
            A=ao(VV,NN,TT,48,.3); out[f"{name}_{'shoe' if cn=='shoes01' else 'cloth'}_{lod}"]=pack(VV,NN,UU,TT,r=np.round(a[:,0]*10)/255,a=a[:,1],h=a[:,2],k=a[:,3],d=c[:,0],o=A); print(name,cn,lod,len(TT))
save('body',out)
