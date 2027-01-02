# Which pieces belong to which age, and how each soldier is put together from them.
from kit_d import *
SHOULD=lambda V:np.abs(V[:,0])
ARMOURED=[lambda V:np.where((V[:,1]>.985)&(np.abs(V[:,0])<.19),.007,9.)]
def barrel(): # the horse's back under a rider, in his own measures
    t=np.linspace(0,2*pi,33)[:-1]; z=np.linspace(-1.1,.55,18); rows=[np.stack([sin(t)*.30,.51+cos(t)*.34,0*t+q],1) for q in z]; V,F=K.tube_grid(rows,32); M=G.Mesh(V,F); 
    if ((M.N*(M.V-[0,.51,-.3])).sum())<0: M.flip()
    return [M]
def trunkof(p): C=p.cloth; return C.keep((np.abs(C.V[C.F][:,:,0]).max(1)<.2)&(C.V[C.F][:,:,1].min(1)>1.0))
def wk(o=.007): W=Wear('shield'); W.R=W.R+o; return W
def ride_(names):
    for n in names: P[n+'_d']=seated(copy_(P[n],n+'_d'))
def recolour(a,b,m):
    import copy as c; q=c.deepcopy(P[a]); q.name=b; P[b]=q
    for h in q.hi:
        for x,y in m.items(): h.m=np.where(h.m==I[x],I[y],h.m)
def A():
    T=dict(hem=.63,sleeve=.36,ease=.07,flare=.13,sease=.030); k=dict(bend=.03,steps=520)
    P['tunic_s']=garb('tunic_s','shield',T,ARMOURED,lm='ARM',**k); P['tunic_r']=garb('tunic_r','rifle',T,ARMOURED,lm='ARM',**k); P['tunic_d']=garb('tunic_d','ride',T,ARMOURED,lm='ARM',under=barrel(),**k)
    W=wk(); tr=trunkof(P['tunic_s']); armour(W,tr); helmets(); recolour('montef','montef_iron',{'bronze':'iron'}); greave(); sandal(); shields()
    for n in('moon','aspis','scutum','thureos','pelta'): pass
    Br=dict(legs=.13,ease=.030,flare=.1,sleeve=0,top=1.03); P['trousers']=garb('trousers','shield',Br,[band(.145,.02,.006),band(1.01,.02,.004)],lm='TR',mat='checks',tris=2200,bend=.03,steps=420,bone='body')
    mirror(shoe('turnshoe',top=.125,infl=.0045,m='leather')); W0=Wear('shield'); belt(part('belt_celt',bone='trunk',cage=.01),W0,1.0,.042,I['leather'],off=.012,buckle=I['bronze'])
    c=part('torc',bone='soft',cage=.01); t=np.linspace(-2.75,2.75,60); q=V3(sin(t)*.075,1.497+.022*cos(t),.016-cos(t)*.089); cords(c,q,.0085,'gold',0,mv=14); [dome(c,q[i],[0,0,1],.013,I['gold'],lo=True,h=1,sides=12) for i in(0,-1)]
    L=1.02; cp=lambda u,v:(lambda t,r:V3(sin(t)*r*1.30,1.475-L*v*.96-.02*np.abs(sin(t)),-.035+cos(t)*r+.00))(mix(1.62,2*pi-1.62,u),mix(.150,.34,v**.7)*(1+.10*sin(u*2*pi*7)*v**.5)); P['cape']=cloak('cape','shield',cp,n=(56,56),tris=1700,bend=.03,fric=1.5,extra=[W_shell(W)]); cl=lambda u,v:(lambda t,r:V3(sin(t)*r*1.25,1.49-.62*v-.01*np.abs(sin(t)),-.02+cos(t)*r))(mix(1.3,2*pi-1.3,u),mix(.120,.27,v**.7)*(1+.12*sin(u*2*pi*6)*v**.5)); P['cloak']=cloak('cloak','shield',cl,n=(50,40),tris=1300,mat='plaid',bend=.03,fric=1.5); cd=lambda u,v:(lambda t,r:V3(sin(t)*r*1.30,1.475-.72*v-.02*np.abs(sin(t)),-.035+cos(t)*r))(mix(1.62,2*pi-1.62,u),mix(.150,.40,v**.7)*(1+.10*sin(u*2*pi*7)*v**.5)); P['cape_d']=cloak('cape_d','ride',cd,n=(56,44),tris=1500,bend=.03,fric=1.5,extra=[W_shell(W)]+barrel())
    br=part('brooches',bone='trunk',cage=.01); bb=G.Bvh(*(lambda m:(m.V,m.F))(G.join(W_shell(W),tr)))
    for g in(1,-1): k_,t_,_=bb.ray(np.array([[g*.125,1.455,.5]]),[0,0,-1],.6); z=.5-t_[0] if k_[0]>=0 else .09; c=np.array([g*.125,1.455,z+.014]); cords(br,cat([[g*.165,1.478,-.03],[g*.150,1.492,.03],[g*.125,1.455,z+.008]],6),.011,'wool',1,mv=5); dome(br,c,[g*.2,.3,1],.020,I['gold'],lo=True,h=.4,sides=18)
    pole('spear_dory',X1,2.35,1.25,.62,butt=True); pole('sarissa',X2,4.75,1.35,1.2,butt=True,head=.3,r=.0175,w=.024); pole('lance_xyston',X1,2.9,1.15,1.38,butt=True,w=.026); SW(); W1=wk(.021)
    scabbard('scab_xiphos',W1,1,.66,'red'); scabbard('scab_gladius',W1,-1,.56,'leather'); scabbard('scab_celt',W1,-1,.70,'iron',fit='iron'); belt(part('belt_a',bone='trunk',cage=.01),W1,1.0,.040,I['leather'],off=.006,buckle=I['bronze'])
    ride_(['linoth','pterug','muscle','pteryx','sandal','belt_a']); flag()
def W_shell(W): q=Part('x'); shell(q,W,(TOP(),lambda t:.96+0*t),.001,.02,0,0,nu=60,nv=30); return q.hi[0]
def SW():
    sword('gladius',X1,0,.60,.027,lambda v:np.where(v<.78,1-.14*sin(v/.78*pi),np.maximum(0,(1-v)/.22)**.85),.036,'brass','bone','ball',fuller=False); sword('la_tene',X1,0,.76,.0255,lambda v:np.where(v<.9,1,np.maximum(0,(1-v)/.1)**.6),.032,'iron','leather','lobe'); sword('kopis',X1,0,.62,.030,lambda v:np.maximum(.02,(.72+.5*sin(v*4.2-1.3))*np.where(v<.85,1,np.maximum(0,(1-v)/.15)**.7)),.032,'brass','bone','lobe',curve=.06,fuller=False)
def ARMING(): sword('arming',X1,0,.80,.0245,lambda v:np.where(v<.93,1-.42*v,.61*np.maximum(0,(1-v)/.07)**.7),.095,'iron','leather','disc')
def flag():
    p=part('flag',bone=14,cage=.02); X=.3; Z=-.15; sweep(p,[[X,.5+i*.8,Z] for i in range(5)],.019,I['ash'],mu=6,mv=2,nv=60,av=.25,caps=False); f=lambda u,v:V3(X+.09*u**.8*sin(u*8+(1-v)*1.6)+.035*u**.8*sin(u*17-(1-v)*3),3.66-.9*(1-v)-.16*u*u*(.5+.5*(1-v)),Z-.02-1.25*u*(1-.07*sin(u*8)))
    for fl in(0,1): p.both(f,120,60,18,6,(1.3,.9),I['wool'],flip=bool(fl),tint=1,key='flagc')
    e=np.linspace(0,1,40); sweep(p,np.concatenate([f(e,0*e+1),f(0*e+1,1-e),f(1-e,0*e)]),.011,I['gold'],mu=4,mv=18,nv=300); p.both(lambda u,v:np.stack([X+sin(u*2*pi)*np.interp(v,[0,.2,.4,1],[.022,.014,.034,.001]),3.68+.2*v,Z+cos(u*2*pi)*np.interp(v,[0,.2,.4,1],[.014,.012,.012,.001])],1),24,24,6,4,(.14,.22),I['gold'],out=(X,3.75,Z))
def checks(U,x):
    a=np.floor(U[:,0]/.035)%4; b=np.floor(U[:,1]/.035)%4; c=np.where((a==0)[:,None],[.36,.30,.16],np.array([[.56,.54,.46]])); c=np.where((b==1)[:,None],c*[.62,.72,.62],c); return np.where((b==3)[:,None],c*[1.1,.8,.6],c)
def plaid(U,x): a=(U[:,0]/.11)%1; b=(U[:,1]/.11)%1; s=(a<.3).astype(float)+(b<.3); t=((a>.55)&(a<.62))|((b>.55)&(b<.62)); return np.where(t[:,None],[.75,.60,.30],np.array([.52,.5,.5])*(1-.28*s)[:,None])
mats.cloth('checks',(.5,.5,.5),.0026,.35,.3,.4,1.,.96,1,pattern=checks); mats.cloth('plaid',(.5,.5,.5),.0026,.35,.3,.4,1.,.96,1,pattern=plaid)
def rosettes(U,x):
    q=U/.062; i=np.floor(q); f=q-i-.5; r=np.hypot(f[:,0],f[:,1]); a=np.arctan2(f[:,1],f[:,0]); k=r<.30*(.78+.22*np.abs(cos(a*4))); o=(i.sum(1)%2)<1; return np.where((k&o)[:,None],[.86,.74,.42],np.where((r<.09)[:,None],[.8,.7,.45],np.array([[.44,.43,.42]])))
mats.cloth('rosettes',(.5,.5,.5),.0022,.35,.25,.4,.7,pattern=rosettes)
mats.cloth('zigzag',(.5,.5,.5),.0022,.35,.25,.4,.7,pattern=lambda U,x:(lambda z:np.where((z<.33)[:,None],[.80,.72,.50],np.where((z<.5)[:,None],[.30,.18,.20],np.array([[.55,.50,.44]]))))(((np.abs(((U[:,0]/.05)%1)-.5)*.8+U[:,1]/.05)%1)))
def scale_(U,x): return None
def B():
    P['trousers_b']=garb('trousers_b','shield',dict(legs=.12,ease=.028,flare=.1,sleeve=0,top=1.03),[band(.135,.02,.006),band(1.01,.02,.004)],lm='TR',mat='zigzag',tris=2000,bend=.03,steps=420,bone='body')
    for s,ps in(('s','shield'),('r','rifle')):
        n='robe_'+s; P[n]=garb(n,ps,dict(hem=.50,sleeve=.97,ease=.065,flare=.17,sease=.030,sflare=.5),[band(1.02,.02,.010)],lm='RB',under=[P['trousers_b'].cloth],mat='rosettes',bend=.03,steps=520,tris=3000); trimband(P[n],.034,'zigzag',3)
        q=part('sash_'+s,bone='trunk',cage=.014,tint=4); C=P[n].cloth; Wr=Wear('shield',C.keep((np.abs(C.V[:,0])<.21)[C.F].all(1))); belt(q,Wr,1.02,.052,I['wool'],off=.003); q.lo=[(*l[:5],4) for l in q.lo]; strips(q,lambda i,Wr=Wr:(Wr.on(np.array([-.5+.14*i]),np.array([1.02]),.008)[0],-.5+.14*i),lambda a:[sin(a)*.25,-1,cos(a)*.2],2,.27,.040,.003,I['wool'],'sashend',fr=.03,frm=I['cord'],mv=4)
    mirror(shoe('softboot',top=.17,infl=.005,m='hide'))
    sc=part('scales',bone='trunk',cage=.014); W=Wear('shield',trunkof(P['robe_s'])); n_=40; rows=15
    def sh_(u,v): return W.on(wr(u),mix(1.0,1.43,v),.006)
    sc.both(sh_,120,70,28,9,(1.1,.45),I['leather'],out=(0,1.2,0))
    for j in range(rows):
        y=1.0+.43*(j+.1)/rows; 
        def sf(u,v,y=y,j=j): # one row of overlapping scales as a fluted strip
            a=u*n_+.5*(j%2); f=a-np.floor(a)-.5; th=wr(u); lowr=y-.012*np.sqrt(np.maximum(0,1-(2*f)**2)); yy=mix(lowr,y+.030,v); return W.on(th,yy,.0065+.006*(1-v)+.0025*cos(f*pi))
        sc.both(sf,n_*8,6,4,1,(1.1,.04),I['bronze' if j%3 else 'gold'],lo=False,out=(0,1.2,0))
    board_=shields_c(); [P.pop(k) for k in('kite_norman','kite_cross','kite_bend','round_huscarl')]
    Bm=K.body('shield')[0]; helmets_persian(G.join(Bm,trunkof(P['robe_s'])))
    pole('spear_persian',X1,2.35,1.25,.62,form='leaf',w=.026,head=.2); bows(); [P.pop(k) for k in list(P) if k.endswith('_long')]
def helmets_persian(M): helmets_c(M,M); [P.pop(k) for k in('nasal','kettle','basc','basc_open','coif_mail','aventail','hood')]
def C():
    M_=dict(hem=.50,sleeve=.68,ease=.055,flare=.10,sease=.026); kk=dict(mat='mail',bend=.012,stretch=1.,grav=14.,steps=480,tris=2600)
    for s,ps in(('s','shield'),('d','ride')):
        P['hauberk_'+s]=garb('hauberk_'+s,ps,M_,[band(1.01,.018,.010)],lm='HB',under=barrel() if s=='d' else None,**kk); P['hauberk_'+s].mail=True
    for s,ps in(('s','shield'),('d','ride')): P['under_'+s]=garb('under_'+s,ps,dict(hem=.44,sleeve=.97,ease=.045,flare=.12,sease=.012),[band(1.01,.03,.006),lambda V:np.where((np.abs(V[:,0])<.19)&(V[:,1]>.8),.012,9.)],lm='UN',under=barrel() if s=='d' else None,tris=1900,bend=.03,steps=420,mat='wool')
    P['tunic_mr']=garb('tunic_mr','rifle',dict(hem=.50,sleeve=.97,ease=.06,flare=.14,sease=.022),[band(1.02,.02,.010)],lm='MR',bend=.03,steps=520,tris=2600,mat='wool')
    P['gamb_r']=garb('gamb_r','rifle',dict(hem=.66,sleeve=.95,ease=.045,flare=.08,sease=.024),[band(1.02,.02,.013)],lm='GB',bend=.2,steps=460,tris=2600,mat='quilt')
    P['arming_r']=garb('arming_r','rifle',dict(hem=.80,sleeve=.97,ease=.02,flare=.04,sease=.014),[lambda V:np.where((np.abs(V[:,0])<.2),.008,9.)],lm='AR',bend=.05,steps=300,tris=1500,mat='linen')
    P['arming_d']=garb('arming_d','ride',dict(hem=.84,sleeve=.97,ease=.02,flare=.04,sease=.014),[lambda V:np.where((np.abs(V[:,0])<.2),.008,9.)],lm='AR',bend=.05,steps=300,tris=1500,mat='linen')
    P['hose']=garb('hose','shield',dict(legs=.075,ease=.006,flare=0,sleeve=0,top=1.0,vox=.0095),[lambda V:np.full(len(V),.012)],lm='HO',mat='wool',tris=1500,stretch=.99,bend=.05,steps=260,grav=7.,bone='body')
    boots(); [P.pop(k) for k in('softboot','ammo','sandal','jackboot','jackshaft','ridingshaft','gaiter','gaiter_long')]
    HB=P['hauberk_s']; Bm=K.body('shield')[0]; helmets_c(G.join(Bm,trunkof(HB)),G.join(Bm,trunkof(P['tunic_mr']))); P.pop('tiara'); shields_c(); P.pop('gerrhon'); P.pop('gerrhon_gilt')
    for n,cl in(('belt_h',HB),('belt_m',P['tunic_mr']),('belt_g',P['gamb_r'])): Wb=Wear('shield',cl.cloth.keep((np.abs(cl.cloth.V[:,0])<.21)[cl.cloth.F].all(1))); belt(part(n,bone='trunk',cage=.012),Wb,1.02,.036,I['leather'],off=.003,buckle=I['brass'])
    Wb=wk(.03); scabbard('scab_arming',Wb,1,.72,'leather',fit='iron'); W=wk(.010); tr=trunkof(P['arming_r']); plate(W,tr); harness('rifle'); harness('shield'); legs_plate()
    for s,ps,h_ in(('r','rifle',.66),('d','ride',.70)):
        ext=[P['breast'].H(),P['fauld'].H() if s=='r' else None]; ext=[e for e in ext if e is not None]; P['jupon_'+s]=garb('jupon_'+s,ps,dict(hem=h_,sleeve=.17,ease=.075,flare=.12,sease=.050),[band(1.0,.016,.042)],lm='JU',under=ext+(barrel() if s=='d' else []),mat='linen',tris=2200,bend=.03,steps=460); trimband(P['jupon_'+s],.014,'wool',3)
    Wj=Wear('shield',P['jupon_r'].cloth.keep((np.abs(P['jupon_r'].cloth.V[:,0])<.22)[P['jupon_r'].cloth.F].all(1))); q=part('belt_j',bone='trunk',cage=.012); belt(q,Wj,.965,.036,I['leather'],off=.004,buckle=I['brass']); [dome(q,Wj.on(np.array([a]),np.array([.965]),.008)[0],[sin(a),0,cos(a)],.008,I['gold'],sides=12) for a in np.arange(18)/18*2*pi]
    pole('spear_winged',X1,2.35,1.25,.62,wings=True,form='long',head=.28,w=.027); pole('lance_norman',X1,2.9,1.15,1.38,wings=True,form='long',w=.025); ARMING(); axes(); bows(); [P.pop(k) for k in list(P) if k.endswith('_recurve')]
    cd=lambda u,v:(lambda t,r:V3(sin(t)*r*1.30,1.475-.72*v-.02*np.abs(sin(t)),-.035+cos(t)*r))(mix(1.62,2*pi-1.62,u),mix(.160,.40,v**.7)*(1+.10*sin(u*2*pi*7)*v**.5)); P['cape_d']=cloak('cape_dc','ride',cd,n=(56,44),tris=1500,bend=.03,fric=1.5,extra=[P['breast'].H()]+barrel()); P['cape_d'].name='cape_d'
    ride_(['hose','turnshoe','bindings','breast','cuisse','poleyn','greave_full','sabaton','belt_h']); flag()
def quilt(U): return None
def _q(x): 
    a,r,m=mats.M[I['linen']].look(x); return a,r,m
mats.reg('quilt',lambda x:(lambda a,r,m,k:(a*(.62+.38*k)[:,None],r,m))(*mats.M[I['linen']].look(x),np.minimum(1,np.abs(sin(x.U[:,0]/.030*pi))*1.8)),lambda Pq,U,x:.0045*np.abs(sin(U[:,0]/.030*pi))**.6+.0016*mats.NZ(Pq,45,2))
def D():
    CT=dict(hem=.945,sleeve=1.,ease=.022,flare=.02,sease=.014,neck=.078); kk=dict(mat='broad',bend=.10,steps=420,tris=2600,fric=1.5)
    for s,ps in(('r','rifle'),('d','ride')): P['coat_'+s]=garb('coat_'+s,ps,CT,[lambda V:np.where((np.abs(V[:,0])<.17),.022,9.),band(.965,.03,.010)],lm='CT',**kk)
    P['great_d']=garb('great_d','ride',dict(hem=.42,sleeve=1.,ease=.045,flare=.16,sease=.024,neck=.08),[band(1.03,.02,.018)],lm='GR',under=barrel(),mat='broad',bend=.05,steps=520,tris=3200)
    P['breeches']=garb('breeches','shield',dict(legs=.42,ease=.016,flare=0,sleeve=0,top=1.04),[lambda V:np.where(V[:,1]<.50,.008,.03)],lm='BR',mat='broad',tris=1400,bend=.06,steps=320,bone='body'); P['trousers_w']=garb('trousers_w','shield',dict(legs=.07,ease=.016,flare=.1,sleeve=0,top=1.04),[lambda V:np.where(V[:,1]<.13,.014,.045)],lm='TW',mat='linen',tris=1900,bend=.05,steps=360,bone='body')
    boots(); [P.pop(k) for k in('softboot','turnshoe','sandal','sabaton','bindings')]; hats()
    for s,ps in(('r','rifle'),('d','ride')):
        C_=P['coat_'+s].cloth; W=Wear('shield',C_.keep((np.abs(C_.V[:,0])<.20)[C_.F].all(1)))
        if s=='r':
            facings(W,C_,ps,'_fr','closed'); facings(W,C_,ps,'_ru',None); facings(W,C_,ps,'_gd','open'); tails(W,'_s'); tails(W,'_l',long_=True); belts(W,C_,''); packs(C_,'')
            wc=part('waistcoat',bone='trunk',cage=.012,tint=5); thick(wc,lambda u,v:W.on((u-.5)*1.3,mix(1.0,1.42,v),.0035+.002*Ga((u-.5)/.02)),.002,50,60,6,6,(.22,.42),I['broad'],out=(0,1.2,0),inner=.1); [dome(wc,W.on(np.array([.02]),np.array([1.04+i*.045]),.006)[0],[0,0,1],.006,I['brass']) for i in range(8)]
        else: facings(W,C_,ps,'_cu',None); cuirass(W,C_); tails(W,'_cu'); 
    G_=P['great_d'].cloth; Wg=Wear('shield',G_.keep((np.abs(G_.V[:,0])<.21)[G_.F].all(1))); facings(Wg,G_,'ride','_em',None,straps=False); cp=lambda u,v:(lambda t,r:V3(sin(t)*r*1.32,1.492-.30*v-.035*np.abs(sin(t))**2,-.015+cos(t)*r*1.05))(mix(.35,2*pi-.35,u),mix(.105,.235,v**.75)); P['capelet']=cloak('capelet','ride',cp,n=(64,22),tris=900,mat='broad',bend=.08,fric=1.5,extra=[G_])
    sl=part('sabrebelt',bone='trunk',cage=.01,tint=5); W2=wk(.045); belt(sl,W2,1.02,.030,I['buff'],off=.0,buckle=I['brass']); scabbard('scab_sabre',W2,1,.82,'gunsteel',fit='brass',bands=2)
    sword('sabre',X1,0,.92,.0165,lambda v:np.where(v<.95,1-.15*v,.86*np.maximum(0,(1-v)/.05)**.6),.045,'brass','leather','lobe',bow=2,curve=-.035); musket(); ride_(['breeches','jackboot','jackshaft','ridingshaft','tails_cu','turnbacks_cuL','turnbacks_cuR']); flag()
