# From the built man to a game model: what the camera can never see goes, the rest is thinned, unwrapped and painted.
import sys,pickle,os,time; KIT=sys.argv[1]; SIZE=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 2048; STAGE=sys.argv[3] if len(sys.argv)>3 else 'all'
import bpy,numpy as np
SRC=os.environ['HERO_SRC'] # where the downloads are
from view import *; from ray import Tree
from solid import merge
LOOSE=lambda q:'st' in q # strips, threads and hairs: they take their colour from the painted samples
WHOLE={'front','back','cummer','belt','shoulder'} # they lie behind open webbing: a face missing there is a hole to look through
BUD=dict(back=1100,front=1100,cummer=700,shirt=9000,pants=8000,glove=7500,m4=99999,helmet=3000,hat=2200,brim=2800,scarf=1200,r_body_metal=4800,r_body_metal2=2700,r_body_pad=900,r_body_chassis=1184,r_body_chassis2=500,r_legs_metal=700,can=800,mat=1800,**(dict(eyelet=26) if KIT=='sniper' else {}))
def visible(parts,res=(700,1100)):
    "how often each triangle is seen: from all round, and from where the title camera goes"
    V=np.concatenate([q['V'] for q in parts]); o=0;Ts=[]
    for q in parts: Ts.append(q['T']+o);o+=len(q['V'])
    T=np.concatenate(Ts); al=np.zeros(len(T)); fr=np.zeros(len(T)); W,H=res; c=np.array([0,.92,.05]); Z0=np.zeros((len(V),1))
    for a in np.linspace(0,2*np.pi,28,endpoint=False):
        for e in(-.12,.22,.6):
            d=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]); _,_,I,_=raster(V,T,Z0,c+d*4.2,c,27,W*2,H*2); n=np.bincount(I[I>=0],minlength=len(T)); al+=n
            if np.cos(a-.35)>.55 and e<.5: fr+=n
    return al,fr
def dec(V,T,U,n,keep=None,ang=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('d'); u,inv=np.unique(T,return_inverse=True); me.from_pydata(V[u].tolist(),[],inv.reshape(-1,3).tolist()); me.update()
    if len(me.polygons)!=len(T): raise SystemExit('degenerate')
    if U is not None: l=me.uv_layers.new(name='u'); l.data.foreach_set('uv',np.asarray(U).reshape(-1,2).ravel())
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('d',me); bpy.context.collection.objects.link(o)
    if n<len(T): m=o.modifiers.new('m','DECIMATE'); m.ratio=n/len(T); m.use_collapse_triangulate=True; m.delimit={'UV'} if False else set()
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); co=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',co); L=np.empty(len(e.loops),int); e.loops.foreach_get('vertex_index',L); t=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('loops',t); uu=None
    if U is not None: uu=np.empty(len(e.loops)*2); e.uv_layers[0].data.foreach_get('uv',uu); uu=uu.reshape(-1,2)[t].reshape(-1,3,2)
    return co.reshape(-1,3),L[t].reshape(-1,3),uu
def stage_lo():
    d=pickle.load(open(f'man_{KIT}.pkl','rb')); ps=d['parts']; t0=time.time(); al,fr=visible(ps); print('seen',time.time()-t0,(al>0).mean(),(fr>0).mean()); o=0; out=[]; tot=0
    for q in ps:
        n=len(q['T']); a,f=al[o:o+n],fr[o:o+n]; o+=n; T=q['T']; seen=np.zeros(len(q['V']),bool); seen[T[a>0].ravel()]=1
        for _ in range(3): m=seen[T].any(1); seen[T[m].ravel()]=1 # and a margin round what is seen
        if q['name'] in WHOLE: m[:]=True
        ar=np.linalg.norm(np.cross(q['V'][T[:,1]]-q['V'][T[:,0]],q['V'][T[:,2]]-q['V'][T[:,0]]),axis=1); m&=ar>1e-12
        if q['name']=='sample': m[:]=True
        if m.sum()<4: continue
        q=dict(q); q['hV'],q['hT'],q['hU'],q['hE']=q['V'],q['T'],q.get('uv'),q.get('E'); keep=m.sum(); big=np.linalg.norm(np.ptp(q['V'],axis=0)); area=ar[m].sum()/2; fs=(f[m]>0).mean()
        if LOOSE(q): q.update(T=T[m],front=float(fs),area=area); tot+=m.sum(); out.append(q); continue
        b=len(T) if q['name']=='sample' else BUD.get(q['name'],min(keep,max(24,int(keep*(.5 if fs>.2 else .34))))) ; b=min(b,keep); v,t,u=dec(q['V'],T[m],None if q.get('uv') is None else q['uv'][m],b); q.update(V=v,T=t,uv=u,front=float(fs),area=area); tot+=len(t); out.append(q)
    print('parts',len(ps),'->',len(out),'tris',sum(len(q['T']) for q in ps),'->',tot,time.time()-t0)
    import collections; c=collections.Counter(); [c.update({q['name']:len(q['T'])}) for q in out]; print(c.most_common(60)); unwrap([q for q in out if not LOOSE(q)]); dress(out); pickle.dump(out,open(f'lo_{KIT}.pkl','wb')); print('done',time.time()-t0)
def dress(ps):
    "every loose piece is laid on its sample on the finished sheet"
    A={}
    for q in ps:
        if q['name']=='sample': v=q['V'][q['T']].reshape(-1,3); lo,hi=q['V'].min(0),q['V'].max(0); s=(v-lo)/np.maximum(hi-lo,1e-9); A[q['sid']]=np.linalg.lstsq(np.column_stack([s[:,0],1-s[:,1],np.ones(len(s))]),q['U'].reshape(-1,2),rcond=None)[0]
    for q in ps:
        if LOOSE(q): st=np.clip(q['st'],.03,.97); M=np.array([A[i] for i in range(len(A))])[q['tm']]; q['U']=np.einsum('ni,nij->nj',np.column_stack([st,np.ones(len(st))]),M)[q['T']]
def unwrap(ps):
    "one sheet for all: garments keep their own cut, the rest is unwrapped by angle; what is only seen from behind gets half the room"
    bpy.ops.wm.read_factory_settings(use_empty=True); obs=[]
    for i,q in enumerate(ps):
        me=bpy.data.meshes.new(str(i)); me.from_pydata(q['V'].tolist(),[],q['T'].tolist()); l=me.uv_layers.new(name='u'); o=bpy.data.objects.new(str(i),me); bpy.context.collection.objects.link(o); q['ob']=o
        if q['uv'] is not None: l.data.foreach_set('uv',q['uv'].reshape(-1,2).ravel())
        else: obs.append(o)
        [p.__setattr__('use_smooth',True) for p in me.polygons]
    for o in bpy.data.objects: o.select_set(o in obs)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(74),island_margin=0,area_weight=.3,correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
    for q in ps:
        me=q['ob'].data; u=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,3,2); V,T=q['V'],q['T']; isl=islands(T,u); a3=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)/2; e1,e2=u[:,1]-u[:,0],u[:,2]-u[:,0]; a2=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; k=np.ones(len(T))
        for i in np.unique(isl): m=isl==i; k[m]=np.sqrt(a3[m].sum()/max(a2[m].sum(),1e-12))
        w=1.0 if q['front']>.25 else .8 if q['front']>.06 else .5
        if q['name'] in('m4','launcher','tube','grip','optic','glove') or q['name'].startswith(('mg_','r_')) or q['name']=='sample': w*=1.25
        if q['mat'] in('camo',) and q['name'] in('shirt','pants'): w*=1.0
        q['k']=w; u=u*k[:,None,None]*w; me.uv_layers[0].data.foreach_set('uv',u.ravel())
    for o in bpy.data.objects: o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); t=time.time(); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.0011,shape_method='CONCAVE'); print('pack',time.time()-t); bpy.ops.object.mode_set(mode='OBJECT'); cov=0
    for q in ps: me=q.pop('ob').data; u=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,3,2); q['U']=u; e1,e2=u[:,1]-u[:,0],u[:,2]-u[:,0]; cov+=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()/2
    print('islands',sum(len(np.unique(islands(q['T'],q['U']))) for q in ps)); import collections; cc=collections.Counter(); [cc.update({q['name']:len(np.unique(islands(q['T'],q['U'])))}) for q in ps]; print(cc.most_common(14))
    print('sheet used',cov, 'range',min(q['U'].min() for q in ps),max(q['U'].max() for q in ps))
def islands(T,u):
    key=np.round(u.reshape(-1,2)*1e5).astype(np.int64); k=key[:,0]*10000019+key[:,1]; _,c=np.unique(np.stack([T.ravel(),k],1),axis=0,return_inverse=True); c=c.reshape(-1,3); lab=np.arange(c.max()+1)
    while True:
        m=lab[c].min(1); l=lab.copy(); [np.minimum.at(l,c[:,i],m) for i in range(3)]
        if (l==lab).all(): return lab[c[:,0]]
        lab=l
if __name__=='__main__' and STAGE in('all','lo'): stage_lo()
# ---------- painting ----------
def h3(i,j,k,s): h=(i*374761393+j*668265263+k*2147483647%4294967291+s*1274126177).astype(np.uint32); h^=h>>np.uint32(13); h=h*np.uint32(1274126177); h^=h>>np.uint32(16); return h.astype(np.float32)/4294967296.
def n3(p,f,s=0):
    q=p*f+100.; i=np.floor(q); w=(q-i).astype(np.float32); w=w*w*(3-2*w); i=i.astype(np.int64); o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): o=o+h3(i[:,0]+a,i[:,1]+b,i[:,2]+c,s)*(w[:,0] if a else 1-w[:,0])*(w[:,1] if b else 1-w[:,1])*(w[:,2] if c else 1-w[:,2])
    return o
def fb(p,f,s=0,o=4,g=.5): return sum(g**i*n3(p,f*2.03**i,s+i*7) for i in range(o))/sum(g**i for i in range(o))
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
srgb=lambda c:np.array(c,float)**2.2
# material: colour (as seen), roughness, metal, colour where the edge is rubbed, how rubbed, cloth grain
MAT=dict(cordura=((.41,.34,.24),.88,0,(.60,.53,.42),.35,1),web=((.43,.36,.255),.82,0,(.62,.55,.43),.4,2),coyote=((.40,.33,.235),.88,0,(.58,.5,.4),.35,1),velcro=((.37,.35,.26),.96,0,(.45,.43,.34),.2,3),loopgrey=((.52,.51,.47),.9,0,(.6,.6,.55),.2,3),
 polymer=((.135,.13,.118),.72,0,(.30,.29,.26),.5,4),gunpoly=((.085,.085,.087),.62,0,(.19,.19,.19),.5,4),gunmetal=((.105,.107,.112),.43,.75,(.42,.42,.43),.55,5),gunsteel=((.16,.163,.17),.36,.9,(.5,.5,.5),.5,5),metal=((.12,.12,.12),.45,.6,(.4,.4,.4),.5,5),steel=((.33,.32,.30),.42,.9,(.55,.55,.55),.5,5),tan=((.52,.43,.31),.6,0,(.35,.3,.22),.45,4),
 rubber=((.085,.085,.085),.78,0,(.16,.16,.16),.3,4),black=((.09,.09,.09),.85,0,(.2,.2,.2),.3,1),foam=((.05,.05,.05),1,0,(.08,.08,.08),.1,3),cup=((.26,.255,.185),.6,0,(.45,.43,.34),.5,4),magazine=((.20,.205,.215),.48,.55,(.46,.46,.46),.6,5),hose=((.27,.27,.2),.55,0,(.35,.34,.27),.3,0),
 boot=((.47,.375,.255),.9,0,(.60,.51,.38),.5,6),sole=((.27,.215,.155),.85,0,(.4,.34,.26),.4,4),lace=((.45,.37,.25),.9,0,(.5,.42,.3),.2,0),glove=((.135,.130,.118),.84,0,(.25,.235,.205),.45,6),lens=((.30,.05,.02),.05,.3,(.3,.05,.02),0,0),brass=((.70,.50,.22),.32,1,(.8,.62,.35),.3,0),copper=((.62,.34,.19),.35,1,(.7,.45,.3),.3,0),jute=(None,.96,0,(.6,.55,.42),.0,7),scrim=((.345,.33,.215),.95,0,(.52,.48,.36),.25,7),hair=(None,.9,0,(.2,.2,.2),.0,0),foammat=((.235,.25,.185),.9,0,(.42,.43,.33),.35,4),chassis=((.43,.375,.275),.58,0,(.22,.20,.17),.5,4),chassis2=((.345,.30,.225),.66,0,(.24,.22,.18),.4,4),boltsteel=((.50,.51,.52),.30,.95,(.66,.66,.66),.4,5),glass=((.045,.075,.095),.06,.5,(.05,.08,.1),0,0),camo=(None,.92,0,(.62,.58,.47),.22,1),cover=(None,.93,0,(.62,.58,.47),.25,1),m4=(None,.5,.8,(.40,.40,.41),.5,5))
def bump(kind,q,uvm,E,nm):
    "height in metres of the small relief; q: place on the piece, uvm: cloth coordinates, E: stitch data"
    h=0*q[:,0]
    if kind in(1,2): h=h+.00016*fb(q,45,3,2)+.00013*n3(q,620,5)
    if kind==2 and E is not None: h=h+.00012*np.sin(E[:,1]*2*np.pi/.0028)
    if kind==3: h=h+.0009*n3(q,330,2)+.0004*n3(q,700,9)
    if kind==4: h=h+.00010*n3(q,700,2)+.00018*fb(q,60,4,2)
    if kind==5: h=h+.00004*n3(q,500,2)
    if kind==7 and uvm is not None: h=h+.00010*np.sin(uvm[:,0]*2*np.pi/.0032)*np.sin(uvm[:,1]*2*np.pi/.0040)+.00022*fb(q,260,4,2)
    if kind==6: h=h+.00028*fb(q,70,3,3)+.0002*n3(q,350,5)
    if uvm is not None and nm in('shirt','pants','pocket','pocketflap','helmet','collar','hat','brim','scarf'): g=lambda x:np.maximum(0,np.cos(x*2*np.pi/.0075))**24; h=h+.00022*np.maximum(g(uvm[:,0]),g(uvm[:,1]))+.0011*fb(q,42,8,3)
    if E is not None:
        k=E[:,2]>1.5; a=np.abs(E[:,0]-.0042); st=np.exp(-(a/.0008)**2)*(.35+.65*(np.sin(E[:,1]*2*np.pi/.0042)>-.3)); h=h+k*(-.0010*np.exp(-(a/.0019)**2)+.0011*st)
        w=(E[:,2]>.5)&(E[:,2]<1.5); a=np.abs(E[:,0]-.0028); h=h+w*(-.0003*np.exp(-(a/.0009)**2))
    return h
def texels(ps,S):
    "every texel of the sheet: which triangle, where on it"
    V=np.concatenate([q['U'].reshape(-1,2) for q in ps]); n=len(V)//3; T=np.arange(n*3).reshape(-1,3); P=np.column_stack([V[:,0]*S,(1-V[:,1])*S,np.ones(len(V))]); B=np.tile(np.eye(3)[:,:2],(n,1)); Z=np.full(S*S,1e9,np.float32);O=np.zeros((S*S,2),np.float32);I=np.full(S*S,-1,np.int32)
    import view; a=[np.ascontiguousarray(x,t) for x,t in((T,np.int32),(P,np.float32),(np.ones(len(V)),np.float32),(B,np.float32))]; view.L.rast(S,S,n,ptr(a[0]),ptr(a[1]),ptr(a[2]),2,ptr(a[3]),ptr(Z),ptr(O),ptr(I)); return I,O
def vn(V,T): return vnormals(V,T)
def convex(V,T):
    N=vn(V,T); n=len(V); S=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); S=np.concatenate([S,S[:,::-1]]); d=np.maximum(np.bincount(S[:,0],minlength=n),1); A=np.stack([np.bincount(S[:,0],V[S[:,1],c],n) for c in range(3)],1)/d[:,None]; L=np.bincount(S[:,0],np.linalg.norm(V[S[:,1]]-V[S[:,0]],axis=1),n)/d; c=((V-A)*N).sum(1)/np.maximum(L,1e-6)
    for _ in range(1): c=(c+np.bincount(S[:,0],c[S[:,1]],n)/d)/2
    return c,N
def fill(img,hit,it=6):
    "spread colours a little past the cut edges"
    img=img.copy();h=hit.copy()
    for _ in range(it):
        w=np.zeros(h.shape);a=np.zeros_like(img)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)): m=np.roll(np.roll(h,dy,0),dx,1); a+=np.roll(np.roll(img,dy,0),dx,1)*m[...,None]; w+=m
        g=(~h)&(w>0); img[g]=a[g]/w[g][:,None]; h|=g
    mean=img[hit].mean(0); img[~h]=mean; return img
def grads(V,T,U):
    "surface gradient of u and v per triangle, as three.js builds its tangent frame"
    e1=V[T[:,1]]-V[T[:,0]];e2=V[T[:,2]]-V[T[:,0]];n=np.cross(e1,e2);A=np.maximum((n*n).sum(1),1e-20)[:,None]; d1=U[:,1]-U[:,0];d2=U[:,2]-U[:,0]; a=np.cross(e2,n)/A; b=np.cross(n,e1)/A; return a*d1[:,0:1]+b*d2[:,0:1],a*d1[:,1:2]+b*d2[:,1:2]
def stage_paint(S):
    import camo as CM; from PIL import Image; t0=time.time(); every=pickle.load(open(f'lo_{KIT}.pkl','rb')); ps=[q for q in every if not LOOSE(q)]; head=pickle.load(open(f'head_{KIT}.pkl','rb')) if os.path.exists(f'head_{KIT}.pkl') else None
    man=pickle.load(open(f'man_{KIT}.pkl','rb'))['pose']; HP,HR=man['P']['head'],man['R']['head']; I,O=texels(ps,S); ti=np.where(I>=0)[0]; tr=I[ti]; ca,cb=O[ti,0],O[ti,1]; w=np.stack([ca,cb,1-ca-cb],1); w=np.clip(w,0,1);w/=w.sum(1,keepdims=True); cnt=np.cumsum([0]+[len(q['T']) for q in ps]); pi=np.searchsorted(cnt,tr,'right')-1; M=len(ti); print('texels',M/S/S)
    P=np.zeros((M,3));N=np.zeros((M,3));Nl=np.zeros((M,3));C=np.zeros(M);col=np.zeros((M,3));rough=np.zeros(M);met=np.zeros(M);H=np.zeros((M,3));Tu=np.zeros((M,3));Tv=np.zeros((M,3)); rub=np.zeros((M,3)); rk=np.zeros(M); cloth=np.zeros(M,bool)
    HV=[];HT=[];o=0
    for q in every: HV.append(q['hV']);HT.append(q['hT']+o);o+=len(q['hV'])
    if head is not None: HV.append(head['V']);HT.append(head['T']+o)
    world=Tree(np.concatenate(HV),np.concatenate(HT)); order=np.argsort(pi,kind='stable'); bd=np.searchsorted(pi[order],np.arange(len(ps)+1)); tile=CM.tile(); m4t=None
    for i,q in enumerate(ps):
        ix=order[bd[i]:bd[i+1]]
        if not len(ix): continue
        t=tr[ix]-cnt[i]; V,T=q['V'],q['T']; ww=w[ix]; pl=(V[T[t]]*ww[...,None]).sum(1); nl=nrm((vn(V,T)[T[t]]*ww[...,None]).sum(1)) if q.get('N') is None else None
        if q.get('N') is not None: # the carbine keeps its own shading
            from scipy_free import nearest; nn=q['N'][nearest(q['hV'],V)]; fn=nrm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])); nc=q['N'][q['hT']] ; q['loN']=None; nl=nrm((vn(V,T)[T[t]]*ww[...,None]).sum(1))
        hV,hT=q['hV'],q['hT']; c,hN=convex(hV,hT); tree=Tree(hV,hT); R=.012 if q['name'] in('shirt','pants') else .006; a,ta,ua=tree.cast(pl+nl*.0002,nl,R); b,tb,ub=tree.cast(pl-nl*-.0002,-nl,R); use=(ta<=tb); hit=np.where(use,a,b); uv=np.where(use[:,None],ua,ub); miss=hit<0
        if miss.any():
            from scipy_free import nearest;
        hit=np.where(miss,0,hit); bw=np.stack([1-uv.sum(1),uv[:,0],uv[:,1]],1)[...,None]; ph=(hV[hT[hit]]*bw).sum(1); nh=nrm((hN[hT[hit]]*bw).sum(1)); ch=(c[hT[hit]]*bw[...,0]).sum(1); ph[miss]=pl[miss];nh[miss]=nl[miss];ch[miss]=0; fl=(nh*nl).sum(1)<0; nh[fl]=nl[fl]
        E=None
        if q.get('hE') is not None: E=(q['hE'][hT[hit]]*bw).sum(1); E[miss]=[1,0,0]
        gu,gv=grads(V,T,q['U']); gu,gv=gu[t],gv[t]; sc=np.maximum(np.linalg.norm(gu,axis=1),np.linalg.norm(gv,axis=1))[:,None]; Tu[ix]=gu/sc;Tv[ix]=gv/sc
        mt=MAT[q['mat']]; nm=q['name']; uvm=None; Q=ph
        if q['hU'] is not None and q['mat'] in(('camo','cover','jute','hair','scrim') if KIT=='sniper' else('camo',)):
            hu=q['hU']; s=np.sqrt(np.linalg.norm(np.cross(hV[hT[:,1]]-hV[hT[:,0]],hV[hT[:,2]]-hV[hT[:,0]]),axis=1).sum()/max(1e-9,np.abs((hu[:,1]-hu[:,0])[:,0]*(hu[:,2]-hu[:,0])[:,1]-(hu[:,1]-hu[:,0])[:,1]*(hu[:,2]-hu[:,0])[:,0]).sum())); uvm=(hu[hit]*bw).sum(1)*s; uvm[miss]=0
        elif q.get('proj'): a_,b_,c_,m_=q['proj']; d=ph-m_; uvm=np.stack([d@c_,d@b_],1)+[.31 if 'flap' in nm else .52 if nm=='kneepatch' else .07,.5]
        elif nm=='helmet': d=(ph-head['rest']['P'])@head['rest']['R']-[0,.075,.0] if 0 else (ph-HP)@HR-[0,.06,.01]; r_=np.linalg.norm(d,axis=1); th=np.arccos(np.clip(d[:,1]/r_,-1,1)); fi=np.arctan2(d[:,0],d[:,2]); uvm=np.stack([np.sin(fi),np.cos(fi)],1)*(th*.135)[:,None]+[2,.9]
        # relief: the same formula a hair's breadth further along u and v, so it never breaks at a cut
        nh0=nh; k=mt[5]; x=nrm(np.cross(nh,np.where(np.abs(nh[:,1:2])<.9,[[0,1,0]],[[1,0,0]]))); y=np.cross(nh,x); e=.0006
        def du(v): # cloth coordinates move with the surface
            if uvm is None: return None
            return uvm
        h0=bump(k,Q,uvm,E,nm); hx=bump(k,Q+x*e,None if uvm is None else uvm+[e,0],E,nm);hy=bump(k,Q+y*e,None if uvm is None else uvm+[0,e],E,nm)
        if E is not None and len(hV)>3: # stitching follows the piece's own sewing lines
            lk=(q['hE'][:,0]); Gt=nrm(np.cross(hV[hT[:,1]]-hV[hT[:,0]],hV[hT[:,2]]-hV[hT[:,0]])); e1=hV[hT[:,1]]-hV[hT[:,0]];e2=hV[hT[:,2]]-hV[hT[:,0]];nn=np.cross(e1,e2);A=np.maximum((nn*nn).sum(1),1e-20)[:,None]
            def g(f): return np.cross(e2,nn)/A*(f[hT[:,1]]-f[hT[:,0]])[:,None]+np.cross(nn,e1)/A*(f[hT[:,2]]-f[hT[:,0]])[:,None]
            gE=[g(q['hE'][:,c_])[hit] for c_ in(0,1)]; Ex=E.copy();Ey=E.copy();
            for c_ in(0,1): cl=np.clip(gE[c_],-1.5,1.5); Ex[:,c_]+=(cl*x).sum(1)*e;Ey[:,c_]+=(cl*y).sum(1)*e
            hx=bump(k,Q+x*e,uvm,Ex,nm);hy=bump(k,Q+y*e,uvm,Ey,nm)
        nh=nrm(nh-x*np.clip((hx-h0)/e,-1.2,1.2)[:,None]-y*np.clip((hy-h0)/e,-1.2,1.2)[:,None]); P[ix]=ph+nh0*.0004;N[ix]=nh;Nl[ix]=nl;C[ix]=ch;H[ix]=nh0
        # colour
        if mt[0] is not None: cl=np.broadcast_to(srgb(mt[0]),(len(ix),3)).copy()
        elif 'tint' in q: cl=np.broadcast_to(q['tint'],(len(ix),3))*((.72+.56*fb(ph*[1,.16,1],420,i,2))*(.86+.28*n3(ph,75,i)))[:,None]; cl=cl*(1+.05*np.sin(uvm[:,0]*2*np.pi/.0026)*(q['mat']=='jute'))[:,None]
        elif q['mat'] in('camo','cover'):
            u=(uvm/.0036); n_=len(tile); j=np.floor(u).astype(int)%n_; cl=srgb(CM.COL[tile[j[:,1],j[:,0]]]); cl*=(.92+.16*((np.floor(uvm[:,0]/.0011)+np.floor(uvm[:,1]/.0011))%2))[:,None] if S>=4096 else 1
        else:
            if m4t is None: D_=SRC+'/M4A1/M4A1_'; m4t=[np.asarray(Image.open(D_+f+'.png').convert(md))/255. for f,md in(('Base_Color','RGB'),('Roughness','L'),('Metallic','L'),('Normal','RGB'))]
            u=(q['hU'][hit]*bw).sum(1); f=lambda a:a[np.clip(((1-u[:,1])*a.shape[0]).astype(int),0,a.shape[0]-1),np.clip((u[:,0]*a.shape[1]).astype(int),0,a.shape[1]-1)]; cl=srgb(np.clip(f(m4t[0])*.9+.02,0,1)); rough[ix]=f(m4t[1]); met[ix]=f(m4t[2])
            nn=f(m4t[3])*2-1; hu,hv=grads(hV,hT,q['hU']); hu,hv=hu[hit],hv[hit]; s_=np.maximum(np.linalg.norm(hu,axis=1),np.linalg.norm(hv,axis=1))[:,None]+1e-9; N[ix]=nrm(hu/s_*nn[:,0:1]+hv/s_*nn[:,1:2]+nh*nn[:,2:3])
        if q['mat']!='m4': rough[ix]=mt[1];met[ix]=mt[2]
        if E is not None: # thread and the shaded edge of webbing
            s_=(E[:,2]>1.5)&(np.abs(E[:,0]-.0042)<.0007)&(np.sin(E[:,1]*2*np.pi/.0042)>-.3); cl[s_]*=1.18; cl*=np.where((E[:,2]>.5)&(E[:,2]<1.5)&(E[:,0]<.0035),.86,1)[:,None]
        r_=np.random.default_rng(i); cl*=(1+r_.uniform(-.07,.07))*(1+r_.uniform(-.025,.025,3)); col[ix]=cl; rub[ix]=srgb(mt[3]); rk[ix]=mt[4]; cloth[ix]=k in(1,2,3,6)
    print('projected',time.time()-t0); h2=S//2; cell=(ti//S//2)*h2+(ti%S)//2; cu,ci,cv=np.unique(cell,return_index=True,return_inverse=True); cv=cv.ravel(); m_=np.zeros(h2*h2); m_[cu]=1
    def ao(rays,dist): # one sample for four texels, then evened out a little
        im=np.zeros(h2*h2); im[cu]=world.ao(P[ci],H[ci],rays,dist); im=im.reshape(h2,h2); mm=m_.reshape(h2,h2); num,den=im*3*mm,mm*3.
        for d in((0,1),(0,-1),(1,0),(-1,0)): num=num+np.roll(im*mm,d,(0,1)); den=den+np.roll(mm,d,(0,1))
        return (num/np.maximum(den,1)).ravel()[cell]
    A1=ao(40,.22); A2=ao(20,.035); print('closed in',time.time()-t0)
    n1=fb(P,9,1,4); n2=fb(P,38,2,4); n3_=fb(P,150,3,2)
    # rubbed edges, faded high places, grime in the corners, dust from the ground up and on what faces the sky
    ed=ss(C+.10*(n2-.5),.055,.17)*rk*ss(n2,.30,.62); col=col*(1-ed[:,None])+rub*ed[:,None]; met=np.clip(met+ed*.1*(met>.3),0,1); rough=rough-ed*.08*(met>.3)
    col*=(.86+.30*n1)[:,None]*(.93+.14*n2)[:,None]; fade=np.where(cloth,ss(A1,.45,.95)*.10,0)[:,None]; g=(col@[.3,.59,.11])[:,None]; col=col*(1-fade)+(g*1.25*np.array([1.06,1.0,.88]))*fade
    grime=ss(1-A2,.25,.85)*.5*np.where(cloth,1,.55); col*=(1-grime*.55)[:,None]
    dust=srgb((.60,.52,.40)); low=ss(P[:,1],.55,.02); up=np.clip(H[:,1],0,1); dk=np.clip(.05+.15*up*ss(n1,.35,.7)+low*(.28+.35*ss(n1,.3,.65))+.16*ss(1-A2,.15,.6)*ss(n2,.4,.65),0,.72)*np.where(met>.4,.45,1)*np.where(cloth,1,.75); spl=ss(n3_*.6+n2*.4,.60,.68)*ss(P[:,1],.9,.1)*.35; dk=np.clip(dk+spl,0,.78); lens=np.array([ps[j]['mat'] in('lens','glass','hair') for j in range(len(ps))])[pi]; dk=np.where(lens,.04,dk); gl=np.array([ps[j]['mat']=='glove' for j in range(len(ps))])[pi]; dk=np.where(gl,dk*.45,dk)
    col=col*(1-dk[:,None])+dust*dk[:,None]; rough=np.clip(rough+(.97-rough)*dk*.8+(n2-.5)*.14,.05,1); met=met*(1-dk*.9); col*=(1+.0*n3_)[:,None]
    ao=np.clip(.12+.88*A1**.85,0,1)*(.45+.55*A2); ao=np.clip(ao,0,1)
    # normals into the frame three.js will rebuild
    n_=N; z=(n_*Nl).sum(1); pl=n_-Nl*z[:,None]; a=(Tu*Tu).sum(1);b=(Tu*Tv).sum(1);c=(Tv*Tv).sum(1);d1=(pl*Tu).sum(1);d2=(pl*Tv).sum(1);de=np.maximum(a*c-b*b,1e-4); X=np.stack([(c*d1-b*d2)/de,(a*d2-b*d1)/de,np.maximum(z,.08)],1); X=nrm(np.clip(X,-3,3))
    hit=(I>=0).reshape(S,S); put=lambda v,d:(lambda a:(a.__setitem__(ti,v),a.reshape(S,S,-1))[1])(np.tile(np.array(d,float),(S*S,1)))
    save=lambda n,a:Image.fromarray((np.clip(fill(a,hit),0,1)*255+.5).astype(np.uint8)).save(f't_{KIT}_{n}.png'); save('c',put(np.clip(col,0,1)**(1/2.2),[.3,.3,.3])); save('n',put(X*.5+.5,[.5,.5,1])); save('r',put(np.stack([ao,rough,met],1),[1,.8,0])); print('painted',time.time()-t0)
if __name__=='__main__' and STAGE in('all','paint'): stage_paint(SIZE)
