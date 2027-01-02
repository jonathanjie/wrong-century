# build.py <era A|B|C|D> [parts|look|bake|all]: makes the pieces (kept on disk), shows soldiers, bakes the sheet and writes the pieces for the game.
import sys,time,pickle,os
import numpy as np
T0=time.time(); import eras; from eras import *; import recipes
TMP=G.TMP; era=sys.argv[1]; what=sys.argv[2:] or ['all']; say=lambda *a:print(*a,round(time.time()-T0,1),flush=True); fn=f'{TMP}/cache/era_{era}.pkl'
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/men_'); AT=f'{TMP}/cache/at_{era}.pkl'
def slim(p): # keep the files small
    for h in p.hi: h.X.pop('curv',None); h.X.pop('a',None); h.V,h.N,h.U=[q.astype('f4') for q in(h.V,h.N,h.U)]; h.F=h.F.astype('i4'); h.m=h.m.astype('u1'); h.X={k:v.astype('f4') for k,v in h.X.items()}
    return p
if era=='S': Q={}
elif 'parts' in what or not os.path.exists(fn):
    P.clear(); getattr(eras,era)(); Q={k:p for k,p in P.items() if isinstance(p,Part)}
    need={n for u,r in recipes.U.items() if r['era']==era for n,_ in recipes.parts(u)}; say('missing',sorted(need-set(Q))); say('not used',sorted(set(Q)-need))
    Q={k:p for k,p in Q.items() if k in need}
    for k,p in Q.items(): p.name=k; p.cloth=None; p.C=p.shoe=None
    [slim(p) for p in Q.values()]; pickle.dump((Q,dict(I)),open(fn,'wb')); say('made',len(Q),sum(len(l[0].F) for p in Q.values() for l in p.lo))
else:
    Q,I0=pickle.load(open(fn,'rb')); inv={v:k for k,v in I0.items()}
    for p in Q.values():
        for h in p.hi+[l[0] for l in p.lo]+[l[0].l1 for l in p.lo if getattr(l[0],'l1',None) is not None]:
            if len(h.m): h.m=np.array([I[inv[x]] for x in range(len(inv))])[h.m]
def soft(c,k=.22): g=c@np.array([.3,.59,.11]); return c+(g-c)*k
HEADS_={'spartan':['sp1','sp2'],'greek':['gk1','rm1'],'roman':['rm1','rm2','gk1'],'celt':['ce1','ce2'],'persian':['pe1','pe2'],'african':['af1'],'saxon':['ce1','ce2'],'norman':['no1','gk1'],'late':['no1','rm2','rm1'],'russian':['gd1','no1'],'french':['no1','gk1','rm1'],'guard':['gd1','ce2'],'emperor':['rm2']}
def folk(make=False):
    """heads and limbs, one file each, so that a stopped run can go on"""
    import people; o={}
    for n in people.MEN:
        f=f'{TMP}/cache/man_{n}.pkl'
        if not os.path.exists(f):
            if not make: raise SystemExit('no '+f)
            pickle.dump((slim(people.man(n)),dict(I)),open(f+'~','wb')); os.replace(f+'~',f); say(n)
    f=f'{TMP}/cache/limbs.pkl'
    if not os.path.exists(f): pickle.dump((people.limbs(),dict(I)),open(f,'wb'))
    for n in people.MEN: p,w_=pickle.load(open(f'{TMP}/cache/man_{n}.pkl','rb')); p.name='man_'+n; p.names=w_; o[p.name]=p
    a,w_=pickle.load(open(f,'rb')); [setattr(p,'names',w_) for p in a.values()]; o.update(a); return o
def sheet(R,W,tag):
    import bake; f=f'{TMP}/cache/at_{tag}.pkl'
    ids=[(p.name,i) for p in R for i in range(len(p.lo))]
    if os.path.exists(f) and pickle.load(open(f,'rb'))[0]==ids: A=pickle.load(open(f,'rb'))[1]; [setattr(p.lo[i][0],'at',A.get((p.name,i))) for p in R for i in range(len(p.lo))]
    else: bake.layout(R,W); pickle.dump((ids,{(p.name,i):getattr(p.lo[i][0],'at',None) for p in R for i in range(len(p.lo))}),open(f,'wb'))
    for p in R: p.sheet=W
def paint(R,W,tag):
    import bake; ck=f'{TMP}/cache/bake_{tag}.pkl'; sheet(R,W,tag); c,n,r=bake.bake(R,W,None,ck); c.save(f'{TMP}/out/{tag}_c.png'); n.save(f'{TMP}/out/{tag}_n.png'); r.save(f'{TMP}/out/{tag}_r.png'); os.path.exists(ck) and os.remove(ck); say('painted',tag)
def store(tag,S=(2048,2048,1024),q=(82,84,76)):
    from PIL import Image
    for k,s,z in zip('cnr',S,q): im=Image.open(f'{TMP}/out/{tag}_{k}.png'); im=im.resize((s,s),Image.LANCZOS) if im.size[0]!=s else im; im.save(f'{OUT}{tag}_{k}.webp',quality=z,method=6); say(k,os.path.getsize(f'{OUT}{tag}_{k}.webp'))
SW_=2048
if era=='S':
    if 'folk' in what: folk(True); say('folk made')
    if 'bake' in what:
        import people
        for n in people.MEN: people.paintman(n)
        people.paintlimb(); mats.reg('iris',people.iris); R=folk(); order=[R[k] for k in R if k.startswith('man_')]+[R['limbs_shield'],R['limbs_rifle'],R['limbs_ride']]
        for p in order:
            inv={v:k for k,v in p.names.items()}
            for h in p.hi: h.m=np.array([I.get(inv[x],0) for x in range(len(inv))])[h.m]
        paint(order,SW_,'S'); store('S',(2048,2048,1024))
if 'bake' in what and era!='S': paint(list(Q.values()),SW_,era); store(era)
if 'out' in what:
    import export; R=folk(); order=[R[k] for k in R if k.startswith('man_')]+[R['limbs_shield'],R['limbs_rifle'],R['limbs_ride']]; sheet(order,SW_,'S'); sheet(list(Q.values()),SW_,era); un={}
    for u,r in recipes.U.items():
        if r['era']!=era: continue
        ps=[(n,c) for n,c in recipes.parts(u)]; ps.append(('limbs_'+r['pose'],{})); ps+=[('man_'+h,{}) for h in HEADS_[r['heads']]]; un[u]=dict(parts=ps,skin=0x8a5a3c if r.get('dark') else 0xffffff)
    PS={}
    for u,r in un.items():
        for n,_ in r['parts']: PS.setdefault(n,recipes.U[u]['pose'])
    for n in list(PS):
        for s in('shield','rifle'):
            if n.endswith('_'+s[0]) and n[:-2] in('tunic','robe','under','sash','coat'): PS[n]=s
    export.write(era,un,lambda n:Q[n] if n in Q else R[n],lambda n,u:PS[n],OUT+era+'.js'); say('out')
def dressed(u,bare=True):
    """the fine model of a whole soldier, in his colours, for looking at"""
    r=recipes.U[u]; B_=K.body(r['pose'])[0].copy(); B_.m[:]=I['skin']; M=[B_]; lin=lambda c:soft(G.hexc(c))/.5
    for n,c in recipes.parts(u):
        p=Q[n]
        for h in p.hi:
            h=h.copy(); t=getattr(p,'tint',0)
            M.append(h)
        # colours by slot, taken from the light meshes' slots
        if p.tint in c: 
            for h in M[-len(p.hi):]: h.X['c']=np.tile(lin(c[p.tint]),(len(h.V),1))*(h.X['c'] if 'c' in h.X else 1)
    return G.join(*M)
mats.dull('skin',(.5,.3,.2),.5)
if 'look' in what and era!='S':
    who=[u for u in recipes.U if recipes.U[u]['era']==era and (len(what)<2 or u in what or not set(what)&set(recipes.U))]; ims=[]
    from PIL import Image
    for u in who:
        M=dressed(u); bv=G.Bvh(M.V,M.F); ims.append(np.concatenate([G.view(M,(1.25,1.55,2.7),(0,1.0,.05),38,W=380,H=600,ss=2,rays=6,bv=bv),G.view(M,(-1.3,1.6,-2.5),(0,1.0,.0),38,W=380,H=600,ss=2,rays=6,bv=bv)],1)); say(u,len(M.F))
    Image.fromarray(np.concatenate([np.concatenate(ims[i:i+3]+[np.zeros_like(ims[0])]*(3-len(ims[i:i+3])),1) for i in range(0,len(ims),3)],0)).save(f'{TMP}/out/look_{era}.jpg',quality=90)
