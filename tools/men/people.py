# The men themselves: twelve heads with hair and beards, and the limbs in the three poses. One sheet of skin for all armies.
import numpy as np,pickle,os,hashlib,mh,forge as G,mats
from heads import HEADS,S,LIN,shape,skinpic,sample,eye,eyeball,iris,mesh
from wear import decim_uv
from forge import st,mix,nrm,Part,noise
MY=-.002
REF=np.array([.40,.235,.155]) # every skin is brought to this mean; the game tints it
#            face   scalp beard length moustache sideburn stubble grey  colour (linear)
MEN={'sp1':('med', .008, .016,.060, 0.,   1,.25,(.040,.026,.018)),'sp2':('vet',.008,.015,.048,0.,1,.3,(.085,.05,.03)),
 'gk1':('med', .010, 0,0,0,1,.10,(.055,.034,.022)),'rm1':('vet',.006,.004,.004,.003,1,.55,(.060,.042,.030)),'rm2':('old',.005,0,0,0,0,.22,(.30,.28,.26)),
 'ce1':('north',.013,0,0,.010,1,.18,(.34,.19,.085)),'ce2':('med',.013,.005,.006,.011,1,.35,(.22,.085,.035)),
 'pe1':('east',.011,.016,.040,.006,1,.5,(.022,.016,.013)),'pe2':('old',.011,.014,.050,.006,1,.5,(.10,.09,.083)),
 'af1':('afr',.006,.005,.005,.003,1,.4,(.012,.010,.009)),
 'no1':('north',.009,0,0,0,1.6,.10,(.17,.095,.045)),'gd1':('east',.009,0,0,.0105,1.8,.25,(.040,.027,.020))}
ss=lambda a,b,v:st(a,b,v)
def strands(P,f,a): return noise(P*np.array(f),1.,3,.55,a)
def paintman(name):
    face,hc=MEN[name][0],MEN[name][7]
    A=LIN(skinpic(face)); V=shape(face); M=mesh(V,mh.UV,[mh.F[i] for i in mh.bodyF],[mh.FT[i] for i in mh.bodyF],0); P=M.V; x=np.abs(P[:,0]); uvc=(P[:,2]>.13)&(x>.02)&(x<.045)&(P[:,1]>1.61)&(P[:,1]<1.64); mean=sample(A,M.U[uvc]).mean(0); A=np.clip(A*(REF/mean),0,1); hc=np.array(hc)
    def look(q):
        a=sample(A,q.U); m_,s_,t_=q.col[:,0],q.col[:,1],q.col[:,2]; a=a*(.94+.12*q.n(40,3))[:,None]; a=a*mix(np.array([1,1,1.]),np.array([.62,.60,.62]),t_[:,None]*(.6+.6*q.n(900,1,.5,3.))[:,None]); hh=hc*(.35+1.25*s_)[:,None]*(.8+.4*q.n(60,2,.5,7.))[:,None]; a=mix(a,hh,np.clip(m_,0,1)[:,None]); oil=st(.13,.17,q.P[:,2])*(np.abs(q.P[:,0])<.03); return a,mix(.56-.12*oil+.1*(q.n(300,2)-.5),.62+.2*(1-s_),m_),np.zeros(len(a))
    def bump(p,u,q): g=sample(A,u)@np.array([.3,.59,.11]); return .0016*g+.00022*noise(p,520,2)
    return mats.reg('man_'+name,look,bump)
def man(name):
    face,sc,bt,bl,mo,sb,stub,hc=MEN[name]; V=shape(face); F=[i for i in mh.bodyF if V[mh.F[i]][:,1].min()>1.480 and np.abs(V[mh.F[i]][:,0]).max()<.105]; M=mesh(V,mh.UV,[mh.F[i] for i in F],[mh.FT[i] for i in F],0); c,_=eye(V,'l'); ey=c[1]
    import cloth as K
    X,F4,U=M.V,M.F,M.U
    # quads are gone: split triangles four ways, three times; seams are joined through the normals
    for _ in range(3):
        E=np.sort(np.concatenate([F4[:,[0,1]],F4[:,[1,2]],F4[:,[2,0]]]),1); e,i=np.unique(E,axis=0,return_inverse=True); n=len(F4); a,b,d=i[:n]+len(X),i[n:2*n]+len(X),i[2*n:]+len(X); X=np.concatenate([X,X[e].mean(1)]); U=np.concatenate([U,U[e].mean(1)]); F4=np.concatenate([np.stack([F4[:,0],a,d],1),np.stack([a,F4[:,1],b],1),np.stack([d,b,F4[:,2]],1),np.stack([a,b,d],1)])
    H=G.Mesh(X,F4,U,0); 
    for _ in range(3): # soften the facets
        w,inv=np.unique(np.round(H.V,6),axis=0,return_inverse=True); inv=inv.ravel(); e=np.concatenate([H.F[:,[0,1]],H.F[:,[1,2]],H.F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); q=inv[e]; A=np.zeros((len(w),3)); k=np.zeros(len(w)); np.add.at(A,q[:,0],w[q[:,1]]); np.add.at(k,q[:,0],1); w2=w*.5+.5*A/k[:,None]; w2=np.where((np.linalg.norm(w2-w,axis=1)>.0012)[:,None],w,w2); H.V=w2[inv]
    H.N=None; H.normals(); P,N=H.V.copy(),H.N.copy(); x,y,z=np.abs(P[:,0]),P[:,1]-(ey-1.659),P[:,2]; ph=np.arctan2(x,z-.06); my=(mh.jp(V,mh.B['oris03.L']['head'])[1]-mh.H['oris03.L'][1]-(ey-1.659))+MY; y_=y-my*ss(.9,.45,ph)*ss(1.66,1.62,y); j=noise(P,130,3)-.5
    ear=(x>.0755)&(z>.008)&(z<.103)&(y>1.610)&(y<1.714)
    line=np.interp(ph,[0,.45,.75,1.0,1.2,1.36,1.55,1.85,2.3,np.pi],[1.741,1.737,1.748,1.722,1.700,1.668,1.712,1.640,1.600,1.588]); hair=ss(-.004,.007,y-line+j*.012)*(~ear)*(sc>0)
    side=ss(.10,.02,np.abs(ph-1.30))*ss(1.640-.030*sb,1.655-.030*sb,y+j*.01)*(y<1.72)*(~ear)*(sb>0)*(x>.05)
    y0_=y; y=y_; cheek=np.interp(ph,[0,.22,.42,.8,1.1,1.33,1.5],[1.612,1.612,1.606,1.598,1.620,1.668,1.668]); neck=np.interp(z,[.03,.085,.13,.17],[1.590,1.556,1.540,1.530]); lips=((x/.0275)**2+((y-1.5895)/.0115)**2)<1
    zone=ss(.006,-.006,y-cheek+j*.010)*ss(-.006,.008,y-neck+j*.008)*(~ear)*(z>.03)*(ph<1.55)*(~lips); mus=(x<.036)*ss(1.5955,1.5985,y+.010*(x/.036)**2)*ss(1.6135,1.6095,y+.007*(x/.036)**2+j*.003)*(z>.135)
    yl=y; y=y0_; nolip=zone*(1-np.clip(ss(1.592,1.598,yl)*(x<.034),0,1)); beard=(nolip if mo==0 and bt>0 else np.maximum(zone,mus)) if bt>0 else mus*(mo>0)
    brow=ss(.0052,.0022,np.abs(y-(1.6745+.0045*np.sin(np.clip((x-.010)/.046,0,1)*2.6)))*(1+.9*np.clip((x-.03)/.025,0,1)))*ss(.009,.014,x+j*.006)*ss(.058,.050,x+j*.006)*(z>.08)
    curly=face in('afr',) or name in('pe1','pe2','gk1'); cr=np.array([0,1.77,.02]); d=P-cr; fl=nrm(np.stack([d[:,0],d[:,1]-.5*np.abs(d[:,1])-.05,d[:,2]],1)); 
    if curly: p_,q_=G.cells(P,135 if name!='af1' else 190); s1=np.clip((q_-p_)*1.6,0,1)
    else: T=nrm(np.cross(fl,N)); w_=noise(P,16,2)*.02; s1=noise(np.stack([((P+w_[:,None])*T).sum(1)*0+np.arctan2(d[:,0],d[:,2]+.02)*.085+w_*.5,y*.05,0*y],1),330,3,.6)
    s2=strands(P+noise(P,22,2)[:,None]*.014,(330,34,330),4.) if not curly else s1
    chin=ss(.085,.150,z)*ss(1.600,1.560,yl)*ss(.055,.005,x); hm=np.maximum(hair,side*.55); H.V=P+N*(hm*sc*(.55+.75*s1))[:,None]
    if bt>0: dr=nrm(N*.55+np.array([0,-.9,.25])); H.V=H.V+N*(beard*bt*(.45+.8*s2))[:,None]*(1-.55*mus[:,None])+dr*(beard*bl*chin*(.75+.5*s2)*(1-mus))[:,None]*np.array([.55,1,1])
    if mo>0: H.V=H.V+(N+np.array([0,-.45,0]))*(mus*mo*(.45+.9*s2)*(1-.25*x/.036))[:,None]
    H.V=H.V+N*(brow*.0016*(.4+s1))[:,None]
    m=np.clip(np.maximum(np.maximum(hair,side*.92),beard),0,1); st_=np.clip(stub*zone+stub*.5*mus,0,1)*(1-m); sn=np.where(beard>hair,s2,s1); H.X={'c':np.stack([np.maximum(m,brow*.86),sn,st_],1)}; H.N=None; H.normals()
    i=paintman(name); H.m[:]=i; p=Part(name,cage=.012,bone='head'); b0=G.Bvh(H.V,H.F); hid=b0.ao(M.V+M.N*.001,M.N,48,.25)
    # islands of the flat layout, each with its own place
    lo=decim_uv(G.Mesh(H.V,H.F),H.U,2500); lo1=decim_uv(G.Mesh(lo.V,lo.F),lo.uv,760); k,_,w=b0.near(lo.V,.02); lo.N=nrm(G.at(H.N,H.F,k,w)); k,_,w=b0.near(lo1.V,.02); lo1.N=nrm(G.at(H.N,H.F,k,w)); p.hi=[H]
    boxes=[('m',(.638,.15,.997,.82),1.),('n',(.10,.86,.66,.98),.45)]
    for nm,(u0,v0,u1,v1),dn in boxes:
        def cut_(L,o):
            c_=L.uv[L.F].mean(1); f=(c_[:,0]>u0)&(c_[:,0]<u1)&(c_[:,1]>v0)&(c_[:,1]<v1); f&=b0.ao(L.V[L.F].mean(1)+nrm(L.N[L.F].mean(1))*.002,nrm(L.N[L.F].mean(1)),24,.1)>.02; u,inv=np.unique(L.F[f],return_inverse=True); R=G.Mesh(L.V[u],inv.reshape(-1,3),N=L.N[u]); R.uv=(L.uv[u]-[u0,v0])/[u1-u0,v1-v0]; return R
        R=cut_(lo,0); R.l1=cut_(lo1,1); R.key=None; 
        if len(R.F): p.lo.append((R,(u1-u0)*.9,(v1-v0)*.9,dn,'head',9))
    ie=mats.reg('iris',iris)
    for g in'lr':
        E=eyeball(V,g,ie); E.X={'c':np.ones((len(E.V),3))}; p.hi.append(E); c,r=eye(V,g); a,b=np.meshgrid(np.linspace(0,1,9),np.linspace(0,1,4)); a,b=a.ravel()*2*np.pi,b.ravel(); D=np.stack([np.cos(a)*np.sin(b*1.25),np.sin(a)*np.sin(b*1.25),np.cos(b*1.25)],1); i=np.arange(27).reshape(3,9)[:,:-1].ravel(); L=G.Mesh(c+D*r*.985,np.stack([i,i+9,i+10,i+1],1)); 
        if ((L.N*D).sum())<0: L.flip()
        L.N=D; L.uv=np.stack([np.cos(a),np.sin(a)],1)*b[:,None]*.5+.5; L.key='eye'; L.l1=L.copy(); L.l1.uv=L.uv; p.lo.append((L,.034,.034,1.6,'head',0))
    print(name,len(H.F),[len(l[0].F) for l in p.lo],[len(l[0].l1.F) for l in p.lo],flush=True); return p
def paintlimb():
    B=mh.base; F=[i for i in mh.bodyF if B[mh.F[i]][:,1].max()<1.515]; A=LIN(skinpic('med')); M0=mesh(B,mh.UV,[mh.F[i] for i in F],[mh.FT[i] for i in F],0); q=(M0.V[:,1]>1.1)&(M0.V[:,1]<1.3)&(M0.V[:,2]>.05); A=np.clip(A*(REF/sample(A,M0.U[q]).mean(0)),0,1)
    look=lambda q:(sample(A,q.U)*(.93+.14*q.n(30,3))[:,None]*(1-.18*st(.55,.8,q.n(11,3,.5,3.)))[:,None],np.full(len(q.P),.58),np.zeros(len(q.P))); bump=lambda p,u,q:.0022*(sample(A,u)@np.array([.3,.59,.11]))+.00025*noise(p,420,2); 
    return mats.reg('limb',look,bump)
def limbs():
    """skin below the neck: fine in the shield pose for the sheet; light meshes for each pose"""
    B=mh.base; F=[i for i in mh.bodyF if B[mh.F[i]][:,1].max()<1.515]; A=LIN(skinpic('med')); M0=mesh(B,mh.UV,[mh.F[i] for i in F],[mh.FT[i] for i in F],0); q=(M0.V[:,1]>1.1)&(M0.V[:,1]<1.3)&(M0.V[:,2]>.05); A=np.clip(A*(REF/sample(A,M0.U[q]).mean(0)),0,1)
    i=paintlimb();  out={}
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); w=np.unique(np.round(M0.V,6),axis=0,return_index=True,return_inverse=True); V=M0.V[w[1]]; inv=w[2].ravel(); f=inv[M0.F]; me=bpy.data.meshes.new('g'); me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,a)) for a in f]); L=me.uv_layers.new(name='u'); L.data.foreach_set('uv',M0.U[M0.F.ravel()].astype('f4').ravel()); o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o)
    hand=np.isin(mh.reg[M0.vi[w[1]]],[5]).astype(float); foot=(V[:,1]<.09).astype(float); knee=np.exp(-((V[:,1]-.5)/.09)**2); g=o.vertex_groups.new(name='w'); wt_=np.clip(.10+.75*hand+.55*foot+.2*knee+.12*(mh.armW[M0.vi[w[1]]]>.5),0,1)
    for k in range(len(V)): g.add([k],float(1-wt_[k]),'REPLACE')
    def dec(r):
        o.modifiers.clear(); m=o.modifiers.new('d','DECIMATE'); m.ratio=r; m.use_collapse_triangulate=True; m.vertex_group='w'; m.vertex_group_factor=1.; e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n=len(e.loops); vi=np.empty(n,int); e.loops.foreach_get('vertex_index',vi); u=np.empty(n*2); e.uv_layers.active.data.foreach_get('uv',u); u=u.reshape(-1,2); co=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',co); co=co.reshape(-1,3); T=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('loops',T); k=np.round(np.c_[vi,u*8192]).astype(int); _,ii,v=np.unique(k,axis=0,return_index=True,return_inverse=True); R=G.Mesh(co[vi[ii]],v.ravel()[T].reshape(-1,3)); R.uv=u[ii]; return R
    l0,l1=dec(.24),dec(.085); b=G.Bvh(M0.V,M0.F); Bi=[(b.near(l.V,.05)) for l in(l0,l1)]
    for pose in('shield','rifle','ride'):
        X=mh.grip(mh.posed(pose),pose); H=M0.copy(); H.V=X[M0.vi]; H.N=None; H.normals(); H.m[:]=i; H.X={}; p=Part('limbs_'+pose,cage=.006,bone='body'); p.hi=[H]
        for nm,(u0,v0,u1,v1),dn in(('t',(0,.135,.76,.975),.42),('f',(.02,.0,.37,.172),.9),('h',(.355,.0,.77,.2),1.)):
            def cut_(L,j):
                k,_,ww=Bi[j]; VV=G.at(H.V,H.F,k,ww); NN=nrm(G.at(H.N,H.F,k,ww)); c_=L.uv[L.F].mean(1); inb=lambda a,b_,c0,d0:(c_[:,0]>a)&(c_[:,0]<c0)&(c_[:,1]>b_)&(c_[:,1]<d0); hd=inb(.355,0,.77,.2); ft=inb(.02,0,.37,.172)&~hd; f_={'h':hd,'f':ft,'t':~hd&~ft&(c_[:,1]>.135)}[nm]; u,iv=np.unique(L.F[f_],return_inverse=True); R=G.Mesh(VV[u],iv.reshape(-1,3),N=NN[u]); R.uv=(L.uv[u]-[u0,v0])/[u1-u0,v1-v0]; R.rest=L.V[u]; return R
            R=cut_(l0,0); R.l1=cut_(l1,1); R.key='limb_'+nm; p.lo.append((R,(u1-u0)*1.,(v1-v0)*1.,dn,'body',9))
        out[p.name]=p; print(p.name,[len(l[0].F) for l in p.lo],[len(l[0].l1.F) for l in p.lo],flush=True)
    return out
