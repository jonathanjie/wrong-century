# Puts the whole man together in his stance and writes one file of parts for the baking step.
import sys,pickle,os; KIT=sys.argv[1]
from gear import *; import gear
from show import C
POSE={'chest':'spine01','hips':'root','head':'head','neck':'neck01','thighR':'upperleg02.R','shinL':None,'shinR':None}
def faces_of(mask): return [f for f in F['body'] if all(mask[x[0]] for x in f)]
def submesh(P,ff,uv,lv):
    bpy.ops.wm.read_factory_settings(use_empty=True); u=np.unique([x[0] for f in ff for x in f]); rm=-np.ones(len(P),int);rm[u]=range(len(u)); me=bpy.data.meshes.new('a');me.from_pydata(P[u].tolist(),[],[[int(rm[x[0]]) for x in f] for f in ff]); l=me.uv_layers.new(name='u');l.data.foreach_set('uv',np.array([uv[x[1]] for f in ff for x in f]).ravel()); o=bpy.data.objects.new('a',me);bpy.context.collection.objects.link(o)
    if lv: m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=lv
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();n=len(e.loops);vi=np.empty(n,int);e.loops.foreach_get('vertex_index',vi);co=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',co);U=np.empty(n*2);e.uv_layers[0].data.foreach_get('uv',U);T=np.empty(len(e.loop_triangles)*3,int);e.loop_triangles.foreach_get('loops',T); T=T.reshape(-1,3); return co.reshape(-1,3),vi[T],U.reshape(-1,2)[T] # V, tris, corner uv
def smooth(V,T,it,mask,l=.5):
    n=len(V); S=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); S=np.concatenate([S,S[:,::-1]]); d=np.bincount(S[:,0],minlength=n); V=V.copy()
    for _ in range(it): A=np.stack([np.bincount(S[:,0],V[S[:,1],c],n) for c in range(3)],1)/np.maximum(d,1)[:,None]; V+=(A-V)*(l*mask)[:,None]
    return V
def press(k,V,X):
    "cloth lies under the straps: what would stand out through the rig is pressed down to it"
    from mathutils.kdtree import KDTree
    h=bvh(X,tris([f for f in F['body']])); hi=lambda q:(lambda r:((np.asarray(q)-np.array(r[0]))@np.array(r[1]),np.array(r[1])))(h.find_nearest(Vector(q)))
    K_=[v for q in k.p if q['name'] in('shoulder','shweb','ribs','crosspatch','front','belt') for v in q['V']]; t=KDTree(len(K_)); [t.insert(v,i) for i,v in enumerate(K_)]; t.balance(); H_=np.array([hi(v)[0] for v in K_]); V=V.copy(); n=0
    for i,v in enumerate(V):
        r=t.find_range(v,.045)
        if not r: continue
        a,nn=hi(v); lim=min(H_[j]+.55*max(0,d-.010) for _,j,d in r)-.0016
        if a>lim: V[i]=v-nn*(a-max(lim,.0012)); n+=1
    print('pressed',n); return V
def blouse(k,p,V,R):
    "trouser legs gathered over the tops of the boots"
    V=V.copy(); sh=[q for q in k.p if q['name']=='shaft']
    for S,s in(('L',1),('R',-1)):
        a,b=p.P['lowerleg01.'+S],p.P['foot.'+S]; ax=nrm(b-a); m=(R[:,0]*s>0)&(R[:,1]<.33); q=V[m]; h=q-a; d=h@ax; rad=h-d[:,None]*ax; r=np.linalg.norm(rad,axis=1); u=rad/r[:,None]; x=nrm(np.cross(ax,[0,0,1.])); th=np.arctan2(u@x,u@np.cross(ax,x))
        q0=min(sh,key=lambda o:np.linalg.norm(o['V'].mean(0)-b)); e=q0['V']-a; ed=e@ax; er=np.linalg.norm(e-ed[:,None]*ax,axis=1); top=ed.min(); rs=er[ed<top+.03].max()+.002
        t=np.clip((R[m][:,1]-.204)/.126,0,1); bell=np.sin(np.pi*np.clip(t,0,1)**.55)**1.0; rr=(rs-.003)*(1-t)**2+r*(1-(1-t)**2); rr=rr+bell*(.0095+.003*np.sin(th*5+1.3*s)+.0025*np.sin(th*9+t*5)+.0015*np.sin(th*17-t*7)); dd=np.where(t<1,(top+.012)*(1-t)**1.5+d*(1-(1-t)**1.5)+.050*np.sin(np.pi*np.clip(t,0,1)**.45)**1.4*(1+.18*np.sin(th*3+s)),d); V[m]=a+dd[:,None]*ax+u*rr[:,None]
    return V
def over(k,tob):
    "the sling's way up beside the padded strap and over his left shoulder"
    Q,NN=k.shl[1]; return [tob('spine01',onfront(.128,1.335,.058)[0])]+[tob('spine01',Q[i]+NN[i]*.015+[.027,0,0]) for i in(5,11,17,23,29,35,41)]
def build():
    p=globals()[KIT]()[0]; X=p.skin(B0,W0); k=Kit(); k.man=X
    if KIT=='sniper': import scout,veil; scout.boonie(k); scout.rig(k); scout.hips(k); boots(k)
    else: helmet(k);headset(k);chinstrap(k);carrier(k) if KIT=='marine' else carrier(k); belt(k); extras(k); holster(k); knees(k); boots(k)
    from scipy_free import nearest
    bi=np.unique([x[0] for f in F['body'] for x in f])
    def skinpts(Q): return p.skin(Q,W0[bi[nearest(B0[bi],Q)]])
    for q in k.p:
        b=q['bone']
        if b=='skin': q['V']=skinpts(q['V'])
        elif b in('shinL','shinR'):
            S=b[-1]; A=p.R['upperleg02.'+S];Bq=p.R['lowerleg01.'+S]; M=Bq@A.T; v=np.array([M[2,1]-M[1,2],M[0,2]-M[2,0],M[1,0]-M[0,1]]); R=rot(v,np.arctan2(np.linalg.norm(v),np.trace(M)-1)*.55)@A; h='lowerleg01.'+S; q['V']=(q['V']-p.H[h])@R.T+p.P[h]
        elif b=='neck': # cable from the ear cup to the strap: top follows the head, bottom the chest
            t=np.clip((1.64-q['V'][:,1])/.16,0,1)[:,None]; q['V']=((q['V']-p.H['head'])@p.R['head'].T+p.P['head'])*(1-t)+((q['V']-p.H['spine01'])@p.R['spine01'].T+p.P['spine01'])*t
        else: n=POSE[b]; q['V']=(q['V']-p.H[n])@p.R[n].T+p.P[n]
    tob=lambda n,v:(np.asarray(v,float)-p.H[n])@p.R[n].T+p.P[n]
    # clothes: settled cloth, pressed flat where kit sits on it
    for part in('shirt','pants'):
        f=f'cl_{KIT}_{part}.npz'
        if not os.path.exists(f): print('no',f); continue
        d=np.load(f); V_,vi,U,T,Rr=d['V'].copy(),d['vi'],d['U'],d['T'],d['R']; Tt=vi[T]
        for l in(.5,-.52)*5: V_=smooth(V_,Tt,1,np.ones(len(V_)),l) # the finest crinkles go, the folds stay
        if part=='pants': V_=blouse(k,p,V_,Rr); m=Rr[Tt][:,:,1].min(1)>.204; Tt,T=Tt[m],T[m]
        if KIT=='sniper' and part=='shirt': V_=press(k,V_,X)
        k.add(part,(V_,Tt),'camo','skin',uv=U[T],rest=Rr)
    # gloves
    hand=sum(W0[:,BI[b]] for S in'LR' for b in sub('wrist.'+S)); wr=np.array([np.linalg.norm(B0-p.H['wrist.'+S],axis=1) for S in'LR']).min(0); gf=faces_of((hand>.5)|(wr<.045)); GV,GT,GU=submesh(X,gf,UV,2); RV,_,_=submesh(B0,gf,UV,2); N=vnormals(GV,GT); off=np.full(len(GV),.0017)
    for S in'LR':
        s=1 if S=='L' else -1; pn=p.restframe(S)[:,1]
        for f in(2,3,4,5):
            c=p.H[f'finger{f}-1.{S}']-pn*.012; off+=.0032*np.exp(-((RV-c)**2).sum(1)/(2*.0095**2))*((vnormals(RV,GT)@pn)<-.2)
    k.add('glove',(GV+N*off[:,None],GT),'glove','skin',uv=GU)
    # weapon
    w=p.w; import gun
    if KIT=='marine':
        G,N_,U_,T_=m4(); k.add('m4',(w(G),T_),'m4','gun',uv=U_[T_],N=N_@w.R.T); dk,br,rb=gun.launcher(); o,g=gun.reddot(-.03)
        for n,m,mt in(('launcher',dk,'gunmetal'),('tube',br,'gunmetal'),('grip',rb,'gunpoly'),('optic',o,'gunmetal'),('lens',g,'lens'),('laser',gun.laser(),'tan')): k.add(n,(np.concatenate([w(m[0][:,:3]),m[0][:,3:]],1),m[1]),mt,'gun')
        a,b,c=w((.028,.03,.215)),w((.0,-.02,-.25)),None; S=[w((.030,.030,.215)),w((.055,-.03,.13))+[.05,.0,.03],*over(k,tob)]
    elif KIT=='sniper':
        for (q,n),m in gun.rifle().items():
            if q!='can': k.add(f'r_{q}_{n}',(w(m[0]),m[1]),dict(chassis='chassis',chassis2='chassis2',pad='gunpoly',steel='boltsteel',glass='glass',metal='gunmetal',metal2='gunsteel')[n],'gun')
        o=over(k,tob); A=w((.030,-.01,.44)); S=[A,A*.62+o[0]*.38+[.045,-.075,.030],A*.28+o[0]*.72+[.035,-.055,.030],*o]
    else:
        for n,m in gun.mg().items(): k.add('mg_'+n,(np.concatenate([w(m[0][:,:3]),m[0][:,3:]],1),m[1]),dict(metal='gunmetal',steel='gunsteel',polymer='gunpoly',brass='brass',link='gunmetal',copper='copper',pouch='cordura',webtab='web')[n],'gun')
        o=over(k,tob); A=w((.030,.0,.30)); S=[A,A*.66+o[0]*.34+[.030,-.050,.035],A*.3+o[0]*.7+[.030,-.040,.035],*o] # hangs in a slack bow
    L=spline(S,46); ctr=tob('spine01',[0.02,1.33,-.0]); N=nrm(L-ctr); k.add('sling',strap(L,N,.028,.0026),'web','sling')
    if KIT=='sniper': k.add('swivel',strap(L[:3]+(L[0]-L[1])*.35,N[:3],.036,.0075),'gunmetal','sling')
    # cargo pockets laid on the trousers
    pk=[q for q in k.p if q['name']=='pants']
    if pk:
        P_,T_=pk[0]['V'],pk[0]['T']; h=bvh(P_,T_)
        for S,s in(('L',1),('R',-1)):
            A=p.P['upperleg01.'+S];Bk=p.P['lowerleg01.'+S]; ax=nrm(Bk-A); out=nrm(p.R['upperleg01.'+S]@np.array([s,0,.12])); out=nrm(out-ax*(out@ax)); fr=np.cross(ax,out); m=A+ax*np.linalg.norm(Bk-A)*.60
            def lay(wd,ht,cy,nu,nv,th,nm,o=.0):
                u=np.linspace(-1,1,nu);v=np.linspace(-1,1,nv); G=np.zeros((nu,nv,3))
                for i,a in enumerate(u):
                    for j,b in enumerate(v):
                        ang=a*wd/2/.095; d=out*np.cos(ang)+fr*np.sin(ang); o_=m+ax*(-b*ht/2-cy); q=h.ray_cast(Vector(o_+d*.25),Vector(-d),.25); G[i,j]=np.array(q[0]) if q[0] is not None else o_+d*.09
                for _ in range(4): G[1:-1,1:-1]=(G[:-2,1:-1]+G[2:,1:-1]+G[1:-1,:-2]+G[1:-1,2:])/4; G[0]=(G[0]*3+G[1])/4*1.0;
                Uu,Vv=np.meshgrid(u,v,indexing='ij'); rr=np.maximum(np.abs(Uu),np.abs(Vv)); nn=nrm(np.cross(np.gradient(G,axis=0),np.gradient(G,axis=1))); nn*=np.sign((nn*(G-m-ax*((G-m)@ax)[...,None])).sum(-1,keepdims=True)); t=th*np.clip((1.02-rr)/.14,0,1)**.5+o*(rr<.99)+.004*np.sin(Uu*3+Vv*4)*np.clip(1-rr,0,1)
                k.add(nm,orient(grid(G+nn*(t-.002)[...,None]),m),'camo','skin',hi=1,proj=(out,ax,fr,m))
            lay(.175,.185,-.0,17,17,.017,'pocket'); lay(.182,.062,.075,17,9,.010,'pocketflap',.016)
            if KIT=='sniper': # a second layer of cloth over each knee
                a_,b_=p.P['lowerleg01.'+S],p.P['foot.'+S]; ax=nrm(nrm(b_-a_)+ax); out=nrm(p.R['lowerleg01.'+S]@np.array([0,0,1.])); out=nrm(out-ax*(out@ax)); fr=np.cross(ax,out); m=a_+ax*.005; lay(.135,.215,.0,15,19,.0075,'kneepatch')
    # the shirt's short standing collar, with its zip
    h=bvh(X,tris(F['body'])); rows=[]; n=56
    for y,o in((1.500,.016),(1.520,.0125),(1.545,.011),(1.560,.0115),(1.566,.0095),(1.560,.0065),(1.535,.006)):
        r=[]; fw=np.interp(y,[1.50,1.566],[.006,.014]); c0=np.array([0,0,np.interp(y,[1.5,1.57],[-.012,.006])])
        for a in np.arange(n)/n*2*np.pi: # open a little at the throat, higher behind
            yy=y+.018-.030*np.cos(a)*.55; c=tob('neck01',[0,yy,c0[2]]); d=p.R['neck01']@np.array([np.sin(a),0,np.cos(a)]); q=h.ray_cast(Vector(c+d*.2),Vector(-d),.2); r.append(np.linalg.norm(np.array(q[0])-c) if q[0] is not None else .06)
        r=np.array(r);
        for _ in range(6): r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
        rows.append([tob('neck01',[0,y+.018-.030*np.cos(a)*.55,c0[2]])+p.R['neck01']@np.array([np.sin(a),0,np.cos(a)])*(r[i]+o+.003+.0012*np.sin(a*7+y*90)) for i,a in enumerate(np.arange(n)/n*2*np.pi)])
    rows=np.array(rows); k.add('collar',grid(rows,cv=True),'camo','skin',hi=1,proj=(p.R['neck01']@np.array([0,0,1.]),p.R['neck01']@np.array([0,1.,0]),p.R['neck01']@np.array([1.,0,0]),rows.mean((0,1))))
    z=rows[:5,0]; zn=p.R['neck01']@np.array([0,.3,.95]); k.add('zip',strap(z+zn*.0012,np.tile(zn,(5,1)),.009,.0016),'black','skin')
    if KIT=='sniper': outward(k.p); veil.scarf(k,p); # what the strips fall on must know its outside
    if KIT=='sniper': veil.shawl(k,p); veil.hatveil(k,p); veil.hairs(k,p); veil.shade(k); veil.samples(k)
    return p,k
def outward(ps):
    "every loose piece is turned so that its faces look out into the open"
    from ray import Tree
    V=np.concatenate([q['V'] for q in ps]); o=0;Ts=[];own=[]
    for i,q in enumerate(ps): Ts.append(q['T']+o);o+=len(q['V']);own.append(np.full(len(q['T']),i))
    T=np.concatenate(Ts);own=np.concatenate(own); lab=np.arange(len(V))
    S=T
    while True:
        m=lab[S].min(1); l=lab.copy(); [np.minimum.at(l,S[:,i],m) for i in range(3)]
        if (l==lab).all(): break
        lab=l
    c=lab[S[:,0]]*1000+own; u,inv=np.unique(c,return_inverse=True); inv=inv.ravel(); r=np.random.default_rng(1); n=nrm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])); a=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)
    key=np.lexsort((r.random(len(T)),inv)); st=np.searchsorted(inv[key],np.arange(len(u))); rank=np.arange(len(T))-st[inv[key]]; pick=key[rank<60]; P=V[T[pick]].mean(1); tr=Tree(V,T); A=tr.ao(P+n[pick]*.0004,n[pick],16,.15);B=tr.ao(P-n[pick]*.0004,-n[pick],16,.15); w=a[pick]; nm=[q['name'] for q in ps]; d=np.bincount(inv[pick],(B-A)*w,len(u))/np.maximum(np.bincount(inv[pick],w,len(u)),1e-12); flip=(d>.05)&~np.isin(np.array(nm)[u%1000],['shirt','pants','glove','m4','scarf']); fl=flip[inv]; print('pieces',len(u),'turned',flip.sum()); o=0; names={}
    for q in ps:
        m=fl[o:o+len(q['T'])]; o+=len(q['T'])
        if m.any():
            names[q['name']]=names.get(q['name'],0)+1; q['T']=q['T'].copy(); q['T'][m]=q['T'][m][:,::-1]
            if q.get('uv') is not None: q['uv']=q['uv'].copy(); q['uv'][m]=q['uv'][m][:,::-1]
    print(names); settle(ps)
def settle(ps):
    "what an eye outside meets first must face it: neighbours are wound alike, then every sheet is turned by what the eyes saw"
    from collections import defaultdict
    V=np.concatenate([q['V'] for q in ps]); o=0;Ts=[];own=[]
    for i,q in enumerate(ps): Ts.append(q['T']+o);o+=len(q['V']);own.append(np.full(len(q['T']),i))
    T=np.concatenate(Ts);own=np.concatenate(own); n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); vote=np.zeros(len(T)); t=bvh(V,T); c=V.mean(0)
    for e in(-.3,.15,.7):
        for a in np.linspace(0,2*np.pi,32,endpoint=False):
            f=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]); x=np.array([np.cos(a),0,-np.sin(a)]); y=np.cross(f,x)
            for i in np.arange(-.42,.42,.009):
                for j in np.arange(-.95,1.0,.011):
                    r=t.ray_cast(Vector(c+f*3+x*i+y*j),Vector(-f))
                    if r[0] is not None: vote[r[2]]+=np.sign(n[r[2]]@f)
    _,w=np.unique(V.round(6),axis=0,return_inverse=True); w=w.ravel()[T]; o=0
    for q in ps:
        m=len(q['T']); g=w[o:o+m]; vt=vote[o:o+m]; o+=m
        if q['name'] in('shirt','pants','glove','m4'): continue
        E=defaultdict(list)
        for i,f in enumerate(g):
            for k in range(3): a,b=f[k],f[(k+1)%3]; E[(min(a,b),max(a,b))].append((i,a<b))
        nb=defaultdict(list)
        for l in E.values():
            if len(l)==2: (i,a),(j,b)=l; nb[i].append((j,a==b)); nb[j].append((i,a==b)) # a seam crossed the same way means that one of the two is wound wrongly
        fl=np.zeros(m,int)-1
        for s0 in range(m):
            if fl[s0]>=0: continue
            fl[s0]=0; st=[s0]; comp=[]
            while st:
                i=st.pop(); comp.append(i)
                for j,d in nb[i]:
                    if fl[j]<0: fl[j]=fl[i]^int(d); st.append(j)
            comp=np.array(comp); v=(vt[comp]*(1-2*fl[comp])).sum()
            if v<0: fl[comp]^=1
            elif v==0: fl[comp]=0
        b=fl==1
        if b.any(): print('turned',q['name'],b.sum(),'of',m); q['T']=q['T'].copy(); q['T'][b]=q['T'][b][:,::-1]
        if b.any() and q.get('uv') is not None: q['uv']=q['uv'].copy(); q['uv'][b]=q['uv'][b][:,::-1]
def veil_col(q): import veil; a=np.array([np.array(c)*s**.45 for c in veil.COLS+veil.HAIR for s in veil.SHADE]); return a[q['tm']]
def paint(k,man=True):
    ms=[];
    for q in k.p:
        if q['name']!='sample': ms.append((q['V'],q['T'],veil_col(q) if 'st' in q else C.get(q['mat'],dict(camo=(.42,.45,.32),m4=(.2,.2,.21),gunmetal=(.2,.2,.21),gunpoly=(.15,.15,.15),gunsteel=(.3,.3,.3),tan=(.5,.42,.3),brass=(.7,.5,.2),copper=(.6,.35,.2),foammat=(.33,.35,.27),scrim=(.36,.34,.23),chassis=(.46,.40,.30),chassis2=(.37,.32,.24),boltsteel=(.5,.5,.5),glass=(.1,.2,.25)).get(q['mat'],(.5,.5,.5)))))
    if man: ms.append((k.man,tris([f for f in F['body'] if B0[f[0][0],1]>1.49 and abs(B0[f[0][0],0])<.2]),(.8,.62,.52)))
    return ms
if __name__=='__main__':
    p,k=build(); outward(k.p) if KIT!='sniper' else None; pickle.dump(dict(parts=k.p,man=k.man,pose=dict(R=p.R,P=p.P,H=p.H),gun=(p.w.R,p.w.o)),open(f'man_{KIT}.pkl','wb')); print('tris',sum(len(q['T']) for q in k.p)); ms=paint(k); c=np.array((.03,.95,.05))
    sheet([view(ms,None,eye=c+e,tgt=c,fov=29,W=480,H=800) for e in(np.array([.5,.35,3.9]),np.array([2.6,.35,2.9]),np.array([-2.6,.35,2.9]),np.array([1.0,.35,-3.8]))],f'b_{KIT}.png')
    c=np.array((.03,1.38,.1)); sheet([view(ms,None,eye=c+e,tgt=c,fov=29,W=640,H=720) for e in(np.array([.2,.15,1.6]),np.array([1.0,.15,1.25]),np.array([-1.0,.15,1.25]))],f'c_{KIT}.png')
