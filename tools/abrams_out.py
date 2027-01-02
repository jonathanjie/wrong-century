# Second half of abrams.py: paint and weather from the baked maps, and the files the game loads.
import bpy,numpy as np,json,os,math,base64
from PIL import Image
from mathutils import Matrix
import shop; from abrams_model import POS
from shop import tris,fix,pick
M=shop.MATS
def sheet(O,SZ): # position, direction, surface and piece number for every pixel of the sheet
    P=np.zeros((SZ,SZ,3),'f4'); N=np.zeros((SZ,SZ,3),'f4'); I=np.full((SZ,SZ),-1,'i2'); K=np.zeros((SZ,SZ),'i2')
    for o in O:
        V,Nr,U,T,mi=tris(o); Q=np.array(POS[o['bone']][0]@Matrix(json.loads(o['inst'])[0])); V=V@Q[:3,:3].T+Q[:3,3]; Nr=Nr@np.linalg.inv(Q[:3,:3]); V=np.stack([V[:,0],V[:,2],-V[:,1]],1); Nr=np.stack([Nr[:,0],Nr[:,2],-Nr[:,1]],1); U=np.stack([U[:,0]*SZ,(1-U[:,1])*SZ],1)
        for t,k in zip(T,mi):
            a,b,c=U[t]; A=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
            if abs(A)<1e-9: continue
            x0,y0=np.maximum(0,np.floor(np.minimum(np.minimum(a,b),c)).astype(int)); x1,y1=np.minimum(SZ-1,np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)); X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); v=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/A; w=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/A; u=1-v-w; e=.75/max(1,math.sqrt(abs(A))); g=(u>=-e)&(v>=-e)&(w>=-e)
            if not g.any(): continue
            yy,xx=np.nonzero(g); s=np.stack([u[g],v[g],w[g]],1).clip(0,1); yy+=y0; xx+=x0; P[yy,xx]=s@V[t]; N[yy,xx]=s@Nr[t]; I[yy,xx]=k; K[yy,xx]=o['i']
    for _ in range(7): # spread into the gaps
        for d in((0,1),(0,-1),(1,1),(1,-1)):
            e=np.roll(I,d[1],d[0]); g=(I<0)&(e>=0); I[g]=e[g]
            for A in(P,N,K): A[g]=np.roll(A,d[1],d[0])[g]
    N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9; return P,N,I,K
_L=np.random.default_rng(7).random((64,64,64)).astype('f4')
def n3(P,f,s=0): # smooth noise in space, 0..1
    p=P*np.asarray(f,'f4')+s*17.31; i=np.floor(p).astype('i4'); t=p-i; t=t*t*(3-2*t); i&=63; j=(i+1)&63; x,y,z=t[...,0],t[...,1],t[...,2]; L=_L
    a=L[i[...,0],i[...,1],i[...,2]]*(1-x)+L[j[...,0],i[...,1],i[...,2]]*x; b=L[i[...,0],j[...,1],i[...,2]]*(1-x)+L[j[...,0],j[...,1],i[...,2]]*x; c=L[i[...,0],i[...,1],j[...,2]]*(1-x)+L[j[...,0],i[...,1],j[...,2]]*x; d=L[i[...,0],j[...,1],j[...,2]]*(1-x)+L[j[...,0],j[...,1],j[...,2]]*x
    return (a*(1-y)+b*y)*(1-z)+(c*(1-y)+d*y)*z

def fbm(P,f,s=0,o=3):
    r=0; a=1.; t=0; f=np.asarray(f,'f4')*np.ones(3,'f4')
    for k in range(o): r=r+a*n3(P,f*2**k,s+k); t+=a; a*=.55
    return r/t
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
#        colour (as seen, 0-255), roughness, metal, how much it chips
BASE=dict(paint=((140,119,87),.60,0,1),grip=((128,110,82),.86,0,.5),cast=((133,114,85),.70,0,.6),steel=((62,59,56),.5,.75,.4),rubber=((46,43,41),.88,0,0),canvas=((150,131,94),.95,0,0),strap=((70,68,52),.9,0,0),glass=((26,34,40),.1,0,0),dark=((22,21,20),.8,0,0),green=((82,84,58),.78,0,.55),tarp=((90,92,70),.9,0,0),soot=((88,79,66),.85,0,.3),tan=((124,106,78),.72,0,.4),wood=((146,118,80),.85,0,0),lens=((205,205,200),.14,0,0),worn=((120,110,98),.45,.7,0))
CLOTH={'ruck1':'green','ruck3':'green','hung':'green'}
def paint(O,W,SZ):
    P,N,I,K=sheet(O,SZ); nm=np.fromfile(W+'/n.raw','f4').reshape(SZ,SZ,3)*.5+.5; mk=np.fromfile(W+'/m.raw','f4').reshape(SZ,SZ,3)
    name={o['i']:o.name for o in O}; g=I>=0; idx=np.nonzero(g); P,N,I,K=P[idx],N[idx],I[idx],K[idx]; nm_=nm[idx]; mk=mk[idx]; is_=lambda *n:np.isin(I,[M.index(x) for x in n]); part=lambda *n:np.isin(K,[i for i,x in name.items() if x in n])
    C=np.zeros((len(I),3),'f4'); ro=np.zeros(len(I),'f4'); me=np.zeros(len(I),'f4'); chip=np.zeros(len(I),'f4')
    for k,(c,r,m,h) in BASE.items(): q=is_(k); C[q]=np.array(c)/255; ro[q]=r; me[q]=m; chip[q]=h
    cloth=is_('canvas','tarp')|(is_('green')&part('ruck1','ruck3','hung','mat1'))|(is_('tan')&part('hung')); chip[cloth]=0; ro[cloth]=.95
    y=P[:,1]; up=N[:,1]; edge=mk[:,0]; edge=.6*edge*(1-.55*S(.62,.95,edge)); ao1=mk[:,1]; ao=mk[:,2]; hsh=np.random.default_rng(4).random(200)[K]; cav=np.clip((1-ao1)*1.15,0,1); bump=np.clip((nm_[:,2]-.5)*2,0,1)
    big=fbm(P,.9,1,3); mid=fbm(P,4.5,2,3); fine=fbm(P,26,3,2); grit=fbm(P,80,4,2); vert=S(.75,.35,np.abs(up))
    run=n3(P,(34,.9,34),5)*.6+n3(P,(85,2.2,85),6)*.4 # streaks that run down
    body=is_('paint','grip','cast','tan','soot')&~cloth
    def mix(a,c,col,t): a[c]+=(np.asarray(col,'f4')/255-a[c])*t[c][:,None]
    ev=np.ones(len(I),bool)
    # paint: panels resprayed at different times, sun-bleached on top, hand-rubbed
    C*=(1+.10*(big-.5)*2*np.where(body,1,.5)+.07*(mid-.5)*2+.05*(grit-.5)*2)[:,None]; C[body]*=(1+.07*(hsh[body]-.5))[:,None]; mix(C,body,(176,157,122),.30*S(.4,1,up)*S(.35,.7,big))
    tt=S(.52,.66,fbm(P,1.7,9,3)); mix(C,body,(118,100,74),.34*tt) # patches where it is thinner
    # the anti-slip coat: coarse grains, darker between, polished where boots go
    gr=is_('grip'); C[gr]*=(.86+.28*grit[gr]+.10*(fine[gr]-.5))[:,None]; walk=gr*S(.5,.72,fbm(P,2.2,12,3))*S(.0,.5,up); mix(C,gr,(128,112,88),.34*walk); ro-=.14*walk
    # wood crate slats and cloth fade
    C[cloth]*=(.80+.42*fine[cloth]*.5+.30*big[cloth])[:,None]; mix(C,cloth,(176,160,126),.30*S(.45,1,up)*S(.3,.7,mid)); C[cloth]*=(.72+.28*S(.35,1,ao1[cloth]))[:,None]
    # edges: paint worn to primer, then to steel
    wear=edge*(1-.75*cav)*(.12+1.75*S(.30,.72,fbm(P,11,21,3))); c1=S(.16,.27,wear)*np.minimum(1,chip*1.0); c2=S(.27,.40,wear)*np.minimum(1,chip); sp=S(.735,.77,fbm(P,(19,19,19),22,3))*(.35+.65*S(.4,.8,mid))*(chip>0)*.9*S(.5,.66,fbm(P,2.9,23,2)) # and loose chips on the flats
    c1=np.maximum(c1,sp*chip); c2=np.maximum(c2,S(.77,.80,fbm(P,19,22,3))*sp*chip); mix(C,ev,(112,92,70),.62*c1); mix(C,ev,(70,62,55),.68*c2); ro-=.16*c2; me=np.maximum(me,.55*c2)
    light=np.maximum(0,edge-.02)*(chip>0)*(1-c1); mix(C,ev,(203,185,150),np.clip(light*2.2,0,.62)); ro-=.14*np.clip(light*2.2,0,1) # rubbed pale before it breaks
    # rust weeping from chips, bolts and seams
    rs=vert*S(.60,.82,run)*S(.45,.7,mid)*(chip>0)*body; mix(C,ev,(112,76,48),.40*rs)
    # dark grime in corners and under ledges, rain streaks on the sides
    mix(C,ev,(74,63,49),np.clip(.72*S(.25,.95,cav),0,1)*np.where(is_('glass','lens'),.2,1)); st=vert*S(.46,.72,run)*(.35+.65*S(.15,.6,cav+.35*mid)); mix(C,ev,(74,60,44),.78*st*np.where(body,1,.5)); ls=vert*S(.62,.8,n3(P,(52,1.3,52),8))*S(.4,.7,mid); mix(C,ev,(194,175,140),.34*ls*body)
    gm=vert*S(.47,.66,fbm(P,(2.6,1.3,2.6),14,4)); mix(C,ev,(96,78,56),.50*gm*body); ro+=.16*gm*body
    # soot round the exhaust, oil and fuel on the engine deck, powder at the muzzle
    hullp=np.isin(K,[i for i,o in enumerate(O) if o['bone'] in('hull','flap')]); ex=np.exp(-((P[:,0]/1.05)**2)**2)*S(-3.45,-3.72,P[:,2])*np.exp(-((y-1.50)/.34)**2)*hullp*(.55+.6*mid); mix(C,ev,(34,30,27),np.clip(1.15*ex,0,.92)); ro+=.1*ex
    oil=np.zeros(len(I),'f4')
    for ox,oz,r in((1.36,-3.48,.30),(-1.36,-3.48,.26),(.3,-2.9,.22),(-.6,-1.95,.2)): oil=np.maximum(oil,S(1.15,.5,np.hypot(P[:,0]-ox,P[:,2]-oz)/r+.9*(fbm(P,7,31,3)-.45)))
    oil*=hullp*S(.3,.8,up); mix(C,ev,(70,58,44),.55*oil); ro-=.30*oil; brl=part('barrel'); mix(C,brl,(40,36,33),.75*S(6.0,6.14,P[:,2]+.1*(mid-.5))); mix(C,brl,(120,104,80),.35*S(.45,.7,fbm(P,(6,6,2.2),33,3)))
    # dust: on everything flat, thick in corners, rising from the tracks; dried mud low down
    dust=(190,168,128); flat=S(.35,.95,up); mix(C,ev,dust,np.clip(flat*(.10+.50*S(.42,.72,fbm(P,3.1,41,4)))+flat*.45*S(.15,.7,cav),0,.72)*np.where(is_('glass','lens'),.35,1)); ro+=.12*flat
    low=S(1.65,.35,y+.35*(mid-.5))*~part('link'); mix(C,ev,dust,np.clip(low*(.22+.50*S(.35,.7,fbm(P,5.2,42,4))),0,.72)); mud=S(1.45,.30,y); sl=S(.56,.63,fbm(P,7.5,43,4)+.22*mud-.08*(up<-.3))*S(.05,.4,mud); mix(C,ev,(112,88,60),.82*sl); mix(C,ev,(98,78,55),.5*sl*S(.45,.6,fine)); ro+=.2*(low+sl)*.6; me*=1-.8*np.clip(low*.5+sl,0,1)
    sd=S(.63,.69,fbm(P,38,44,2))*S(1.9,.6,y)*(1-sl); mix(C,ev,(132,108,78),.6*sd) # thrown spots
    lk=part('link'); wr=lk*S(.02,.09,edge); mix(C,lk,(150,128,94),.25+.45*S(.4,.7,fbm(P,14,51,3))*(1-wr)+.25*cav); mix(C,lk,(150,144,136),.55*wr*is_('steel','worn')); spk=part('sprocket'); mix(C,spk,(150,128,94),.35*S(.35,.7,mid))
    whl=part('wheel')&is_('rubber'); mix(C,whl,(138,118,88),.35+.35*S(.4,.7,mid))
    # bolts and welds from the fine version catch grime round them
    rel=S(.99,.90,bump)*body; C*=(1-.16*rel)[:,None]
    fl=part('flap_r','flap_f')&is_('rubber'); mix(C,fl,(112,92,67),.10+.55*S(.35,.65,fbm(P,3.4,61,4))); ro[fl]=.95
    # brake lamp and sight glass
    tl=part('tail')&is_('lens'); C[tl]=np.array((120,20,14))/255; ro[is_('glass','lens')]=np.clip(.10+.25*S(.5,.8,mid)[is_('glass','lens')],0,1)
    C=np.clip(C,.02,.97); ro=np.clip(ro,.08,1); occ=np.clip(ao*.85+.15,0,1)*np.clip(.35+.65*ao1,0,1)
    def out(v,bg,f,sz,**k): A=np.zeros((SZ,SZ,3),'f4')+np.array(bg); A[idx]=v; im=Image.fromarray((np.clip(A,0,1)*255+.5).astype('u1')); im=im if sz==SZ else im.resize((sz,sz),Image.BOX); im.save(f,**k); return os.path.getsize(f)
    A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); nn=nm_*2-1; nn[:,:2]*=1.0; nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; orm=np.stack([occ,ro,np.clip(me,0,1)],1)
    for suf,sz in(('',SZ),('_s',SZ//2)):
        if os.environ.get('RAW') and suf: break
        print(suf,sz,[out(C,(.6,.52,.4),A+'abrams_c%s.webp'%suf,sz,quality=90 if not suf else 86,method=6),out(nn*.5+.5,(.5,.5,1),A+'abrams_n%s.webp'%suf,sz,quality=92 if not suf else 88,method=6),out(orm,(1,.8,0),A+'abrams_o%s.webp'%suf,sz,quality=82,method=6)])
    for v,bg,f in((C,(.6,.52,.4),'c'),(nn*.5+.5,(.5,.5,1),'n'),(orm,(1,.8,0),'o')): Z=np.zeros((SZ,SZ,3),'f4')+np.array(bg); Z[idx]=v; (np.clip(Z,0,1)[::-1]*255+.5).astype('u1').tofile(W+'/t_%s.raw'%f)
# ---- geometry ----
BONES=['hull','tur','mant','gun','mg','mgb','lmg','flap','ant0','ant1','ant2']
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def piece(L): # [(object, game matrix, bone)] -> one packed mesh
    from common import arrays
    VV=[];NN=[];UU=[];TT=[];BB=[]; n=0
    for o,Q,b in L:
        V,N,U,T,_=arrays(o); G=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]]); q=G@np.array(Q)@np.linalg.inv(G); V=V@q[:3,:3].T+q[:3,3]; N=N@np.linalg.inv(q[:3,:3]); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        if np.linalg.det(q[:3,:3])<0: T=T[:,::-1]
        VV.append(V);NN.append(N);UU.append(U);TT.append(T+n);BB.append(np.full(len(V),BONES.index(b) if b in BONES else 0)); n+=len(V)
    V,N,U,T,B=map(np.concatenate,(VV,NN,UU,TT,BB)); 
    # neighbours in the list are neighbours on the tank: better for the graphics card and for packing
    s=float(np.abs(V).max()); return dict(s=round(s,5),n=len(V),t=len(T),p=b64(np.round(V/s*32767).astype('<i2')),q=b64(np.round(N*127).astype('i1')),u=b64(np.round(np.clip(U,0,1)*65535).astype('<u2')),i=b64(T.astype('<u2' if n<65536 else '<u4').ravel()),w=2 if n<65536 else 4,b=b64(B.astype('u1')))
def export(O,W,SZ):
    A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/')
    for lod,nm,keep,small in((0,'hi',1,0),(1,'mid',.42,.35),(2,'lo',.16,.9)):
        L=[]; solo={}; tot=0
        for o in O:
            if o['drop']<lod: continue
            q=o.copy(); q.data=o.data.copy(); bpy.context.scene.collection.objects.link(q); n0=len(q.data.polygons); k=keep
            if lod:
                n=max(int(n0*k),{'wheel':(260,110),'link':(70,26),'sprocket':(420,150),'arm':(40,16),'barrel':(700,220),'roof':(60,24),'glacis':(40,24),'can':(110,48),'ration':(100,48),'rack':(600,400),'cmd':(560,330),'load':(600,330),'egrille2':(260,110),'egrille':(200,90),'panel':(90,40),'rear':(460,200),'hmg':(500,230),'lmg':(420,200),'tarp':(260,110),'net':(200,90),'mat1':(300,140),'gps':(250,110),'citv':(250,110),'sbox':(200,90)}.get(o.name,(24,10))[lod-1]); 
                if o.name not in('link','arm'): crumbs(q,(0,.055,.11)[lod])
                if n<len(q.data.polygons): thin(q,n,lod)
            tot_=len(q.data.polygons)
            if o['solo']: solo[o['bone']]=piece([(q,Matrix.Identity(4),'hull')]); tot+=tot_*dict(wheel=16,sprocket=2,arm=14,link=148).get(o['bone'],2)
            else:
                for m in json.loads(o['inst']): L.append((q,Matrix(m),o['bone'])); tot+=tot_
        d=dict(body=piece(L),**solo); f=A+'abrams_%s.js'%nm; open(f,'w').write('(window.ABRAMS_M=window.ABRAMS_M||{}).%s='%nm+json.dumps(d,separators=(',',':'))+';\n'); print(nm,'triangles drawn',tot,'body',d['body']['t'],{k:v['t'] for k,v in solo.items()},'file',os.path.getsize(f))
def thin(q,n,lod):
    pick(q); m=q.modifiers.new('d','DECIMATE'); m.ratio=n/len(q.data.polygons); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    q.data.normals_split_custom_set([(0,0,0)]*len(q.data.loops)); q.data.set_sharp_from_angle(angle=math.radians(52)); w=q.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True; w.weight=100; w.mode='FACE_AREA_WITH_ANGLE'; bpy.ops.object.modifier_apply(modifier='w')

def crumbs(q,size): # bolts and the like, which the normal map shows anyway
    import bmesh; bm=bmesh.new(); bm.from_mesh(q.data); seen=set(); bad=[]
    for f in bm.faces:
        if f.index in seen: continue
        st=[f]; seen.add(f.index); isl=[]
        while st:
            a=st.pop(); isl.append(a)
            for e in a.edges:
                for b in e.link_faces:
                    if b.index not in seen: seen.add(b.index); st.append(b)
        c=np.array([v.co for a in isl for v in a.verts])
        if np.linalg.norm(c.max(0)-c.min(0))<size: bad+=[a.index for a in isl]
    n=len(bm.faces); bm.free()
    if bad and len(bad)<n: pick(q); q.data.polygons.foreach_set('select',np.isin(np.arange(n),bad)); q.data.vertices.foreach_set('select',np.zeros(len(q.data.vertices),bool)); q.data.edges.foreach_set('select',np.zeros(len(q.data.edges),bool)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
