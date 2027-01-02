# Weapons, where the game holds them: same lengths, angles and muzzles as gear.js.
from kit_a import *
X1,X2=-.294,-.09
def pole(name,x,ln,y,t,butt=False,wings=False,head=.24,w=.03,r=.0155,form='leaf',rust='blade'):
    p=part(name,bone=11,cage=.006); d=np.array([0,cos(t),sin(t)]); A=lambda s:np.array([x,y,.3])+np.multiply.outer(np.asarray(s,float),d); k=ln/2; n=40; q=A(np.linspace(-k,k,n)); q[:,0]+=.003*sin(np.arange(n)*.9)*sin(np.arange(n)/(n-1)*pi); q[:,1]+=.002*sin(np.arange(n)*.6)
    sweep(p,q,r,I['ash'],nv=int(ln/.02),mv=6 if ln<4 else 10,mu=8,nu=20,scale=lambda s:1.08-.25*s,av=.28,caps=False); H=A(np.linspace(-.1,.1,60)); sweep(p,H,r*1.13,I['leather'],nv=80,mv=1,mu=8,caps=False); a=np.linspace(0,1,120); hx=A(mix(-.1,.1,a))+np.stack([cos(a*2*pi*7)*r*1.17,sin(a*2*pi*7)*r*1.17*d[2]*-1,sin(a*2*pi*7)*r*1.17*d[1]],1); sweep(p,hx,.0022,I['leather'],lo=False,nv=240,nu=6)
    c=np.cross([1.,0,0],d); so=A(k-.09)
    pr=[(r*.93,0),(r*.98,.004),(r*.9,.012),(r*.8,.06),(r*.62,.115),(.0075,.15)]; f,L=G.line(pr); p.both(lambda u,v:so+np.outer(cos(u*2*pi)*f(v)[:,0],[1,0,0])+np.outer(sin(u*2*pi)*f(v)[:,0],c)+np.outer(f(v)[:,1],d),24,30,8,3,(.1,.15),I['iron'],out=None if 0 else so+d*.07)
    for z in(.02,.045): dome(p,so+d*z+np.array([-1,0,0])*r*.9,[-1,0,0],.003,I['iron'])
    B=k+.03; F={'leaf':lambda v:sin(np.minimum(1,.12+v*.88)*pi)**.75*(1.2-.5*v),'tri':lambda v:sm(0,.12,v)*(1-v)**.8*1.15,'long':lambda v:sm(-.05,.14,v)*(1-v**3.5)**.9*(1-.35*v)}[form]
    def bl(u,v): # diamond section round the edge, u round it
        a=u*4; sx=np.interp(a,[0,1,2,3,4],[0,1,0,-1,0]); th=np.interp(a,[0,1,2,3,4],[1,0,-1,0,1]); W_=np.maximum(F(v),.0)*w; rb=.0058*(1-.75*v)*(.35+.65*np.abs(th)**1.5)*np.sign(th); return A(B+head*v)+np.outer(sx*np.maximum(W_,.0008),c)+np.outer(rb,[1,0,0])
    p.both(bl,64,70,8,8,(.13,head),I[rust],cu=[0,.13,.25,.37,.5,.63,.75,.87,1],out=A(B+head*.5),dens=1.3)
    if butt: 
        pr=[(r*1.02,0),(r*1.12,.006),(r*1.12,.014),(r*1.0,.02),(r*1.0,.05),(r*.8,.075),(r*.72,.08),(r*.5,.14),(.0006,.24)]; f2,_=G.line(pr); so2=A(-k+.05); p.both(lambda u,v:so2+np.outer(cos(u*2*pi)*f2(v)[:,0],[1,0,0])+np.outer(sin(u*2*pi)*f2(v)[:,0],c)-np.outer(f2(v)[:,1],d),20,50,6,4,(.1,.24),I['bronze'],out=so2-d*.1)
    if wings:
        for g in(1,-1): sweep(p,[A(k-.03),A(k-.03)+c*g*.03,A(k-.02)+c*g*.055],[(-.009,-.0025),(.009,-.0025),(.009,.0025),(-.009,.0025)],I['iron'],mv=2,scale=lambda s:1-.35*s,up=[1,0,0])
    return p
def sword(name,x,K,len_,w,pf,guard,metal_='brass',grip='leather',pommel='ball',rot_=.3,bow=False,curve=0.,fuller=True):
    p=part(name,bone=11,cage=.006); d=np.array([0,cos(rot_),sin(rot_)]); c=np.cross([1.,0,0],d); H=lambda s,o=0.:np.array([x,1.085,.3])+np.multiply.outer(np.asarray(s,float),d)+np.multiply.outer(np.asarray(o,float),c)
    off=lambda v:curve*(v*v-.0)
    def bl(u,v):
        a=u*4; sx=np.interp(a,[0,1,2,3,4],[0,1,0,-1,0]); th=np.sign(np.interp(a,[0,1,2,3,4],[1,0,-1,0,1])+1e-9)*np.abs(np.interp(a,[0,1,2,3,4],[1,0,-1,0,1]))**.7; t=.0032*(1-.45*v)*(1-(.45*Ga(sx/.28)*sm(.78,.7,v) if fuller else 0)); return H(.095+len_*v,off(v)+sx*np.maximum(pf(v)*w,.0006))+np.outer(th*t,[1,0,0])
    p.both(bl,64,90,8,10,(.1,len_),I['blade'],cu=[0,.14,.25,.36,.5,.64,.75,.86,1],out=H(.1+len_*.4,off(.4)),av=.7,dens=1.2)
    s_=np.linspace(-.045,.088,60); sweep(p,H(s_),[(.0155,0),(.012,.008),(0,.0115),(-.012,.008),(-.0155,0),(-.012,-.008),(0,-.0115),(.012,-.008)],I[grip],nv=90,mv=4,mu=8,up=[1,0,0],scale=lambda v:.92+.12*np.abs(sin(v*pi*(2.5 if grip!='leather' else 2)))+(.03*np.abs(sin(v*pi*16)) if grip!='bone' else 0))
    g=np.linspace(-1,1,21); G_=H(.09+0*g+(.010*g*g if guard>.07 else 0),g*guard); sweep(p,G_,[(-.0075,-.006),(.0075,-.006),(.0095,0),(.0075,.006),(-.0075,.006),(-.0095,0)],I[metal_],nv=40,mv=4,mu=6,up=[1,0,0],scale=lambda v:.85+.35*np.abs(v*2-1)**2)
    if pommel=='ball': P0=H(-.064); r=np.array([.021,.018,.021]); p.both(lambda u,v:P0+np.stack([sin(v*pi)*cos(u*2*pi)*.021,0*u,0*u],1)+np.outer(-cos(v*pi)*.019,d)+np.outer(sin(v*pi)*sin(u*2*pi)*.021,c),24,20,8,5,(.13,.06),I['walnut' if grip=='bone' else metal_],out=P0)
    elif pommel=='disc': P0=H(-.064); p.both(lambda u,v:P0+np.outer(np.interp(v,[0,.1,.3,.5,.7,.9,1],[.013,.013,.009,.0,-.009,-.013,-.013]),[1,0,0])+np.outer(cos(u*2*pi)*.024*np.interp(v,[0,.1,.3,.5,.7,.9,1],[0,.55,.92,1,.92,.55,0]),d)+np.outer(sin(u*2*pi)*.024*np.interp(v,[0,.1,.3,.5,.7,.9,1],[0,.55,.92,1,.92,.55,0]),c),28,20,10,6,(.15,.05),I[metal_],out=P0)
    elif pommel=='lobe': P0=H(-.062); g=np.linspace(-1,1,15); sweep(p,H(-.047-.012*(1-g*g)**.5,g*.03),.0085,I[metal_],nv=30,mv=4,mu=6,scale=lambda v:.6+.6*sin(v*pi))
    if bow: q=cat([H(.088,.05),H(.06,.062),H(0,.058),H(-.045,.03),H(-.058,.004)],6); [sweep(p,q+np.array([dx,0,0])*sin(np.linspace(0,1,len(q))*pi)[:,None],.0034,I[metal_],nv=60,mv=6,mu=4) for dx in((0,-.022) if bow>1 else (0,))]
    return p
def scabbard(name,W,g,L,m,w=.024,fit='brass',bands=3):
    p=part(name,bone='skirt',cage=.006); A=W.on(g*1.45,1.0,.045); q=cat([A+[-g*.004,.05,.02],A,A+[g*.012,-L*.5,-L*.22],A+[g*.02,-L,-L*.46]],8); sec=lambda w_,t:[(w_*cos(a),t*sin(a)) for a in np.linspace(0,2*pi,17)[:-1]]; sweep(p,q,sec(w,.009),I[m],nv=90,mv=6,mu=6,up=[1,0,0],scale=lambda v:1.05-.3*v,cu=None if 0 else [0,1/6,2/6,.5,4/6,5/6,1]); f,_=G.line(q)
    for a,b in [(.03,.10),(.30,.34),(.55,.58)][:bands]+[(.90,1.0)]: sweep(p,f(np.linspace(a,b,6)),sec(w*1.06*(1.05-.3*a),.0108),I[fit],nv=12,mv=1,mu=6,up=[1,0,0],cu=[0,1/6,2/6,.5,4/6,5/6,1])
    return p
def axes():
    for name,poll in(('axe_dane',0),('axe_poll',1)):
        p=part(name,bone=11,cage=.006); x=X2+.005; d=np.array([0,cos(.35),sin(.35)]); e=np.array([0,-d[2],d[1]]); A=lambda s,w=0.,o=0.:np.array([x,1.4,.42])+np.multiply.outer(np.asarray(s,float),d)+np.multiply.outer(np.asarray(w,float),e)+np.multiply.outer(np.asarray(o,float),[1.,0,0]); L=.78 if poll else .66; s=np.linspace(-L,L,40); sweep(p,A(s,.004*sin(s*6)),[(cos(a)*.0135,sin(a)*.0175) for a in np.linspace(0,2*pi,13)[:-1]],I['ash'],nv=90,mv=8,mu=8,up=[1,0,0],scale=lambda v:1.05-.12*v,cu=list(np.linspace(0,1,9)),av=.35)
        h=L-.06; bl,ht=(.085,.055) if poll else(.15,.125)
        def face(u,v,g): # u along the edge, v from the eye to the edge
            a=u*2-1; r=v; yy=mix(.028*a,ht*a-(0 if poll else .014),r**(1.5 if not poll else 1.1)); ww=mix(.008,bl*(1.1-.22*a*a),r); t=np.interp(r,[0,.12,.3,.8,.97,1],[.017,.010,.0055,.0035,.0018,.0002]); return A(h+yy,ww,g*t)
        for g in(1,-1): p.both(lambda u,v:face(u,v,g),50,60,8,6,(ht*2,bl),I['steel'] if 0 else I['blade'],cv=[0,.12,.3,.6,.9,1],out=A(h,bl*.5),dens=1.2)
        for E in(0,1): p.both(lambda u,v:face(np.full_like(u,E),v,1)*(1-u)[:,None]+face(np.full_like(u,E),v,-1)*u[:,None],4,40,1,5,(.02,bl),I['iron'],cv=[0,.12,.3,.6,1],out=A(h,bl*.4))
        sweep(p,A(np.linspace(h-.034,h+.034,10)),[(cos(a)*.0185,sin(a)*.0235) for a in np.linspace(0,2*pi,13)[:-1]],I['iron'],nv=20,mv=1,mu=8,up=[1,0,0],cu=list(np.linspace(0,1,9)))
        if poll:
            sweep(p,A(h,np.array([-.012,-.05,-.052,-.085])),[(-.014,-.014),(.014,-.014),(.014,.014),(-.014,.014)],I['steel'],mv=3,mu=4,nv=40,up=[1,0,0],scale=lambda v:np.where(v<.5,.85,1.35))
            for i in(-1,1):
                for j in(-1,1): dome(p,A(h+i*.008,-.086,j*.008),-e,.006,I['steel'],h=1.3)
            p.both(lambda u,v:A(h+.03+.24*v,cos(u*2*pi)*.0105*(1-.93*v),sin(u*2*pi)*.0085*(1-.93*v)),16,40,4,3,(.05,.24),I['blade'],out=A(h+.15))
            for g in(1,-1): sweep(p,A(np.linspace(h-.04,h-.38,20),0*np.linspace(0,1,20),g*.0165),[(-.009,-.0015),(.009,-.0015),(.009,.0015),(-.009,.0015)],I['steel'],mv=2,mu=4,up=[1,0,0]); [dome(p,A(h-z,0,g*.018),[g,0,0],.004,I['steel']) for z in(.08,.2,.34)]
        else: sweep(p,A(np.linspace(-.42,-.22,20)),.0185,I['leather'],nv=40,mv=1,mu=8,caps=False)
def arrow_(name,x,z):
    p=part(name,bone=15,cage=.004,tint=0); sweep(p,[[x,1.12,z],[x,1.12,z+.37],[x,1.12,z+.74]],.0042,I['ash'],nv=60,mv=2,mu=5,nu=10,av=.25,tint=4); p.both(lambda u,v:np.stack([x+.0105*cos(u*2*pi)*np.interp(v,[0,.25,.3,.5,1],[.45,.45,.45,1,0]),1.12+.0042*sin(u*2*pi)*np.interp(v,[0,.25,.3,.5,1],[1,1,1,1,0]),z+.72+.075*v],1),16,30,5,4,(.05,.07),I['iron'],out=(x,1.12,z+.75),cv=[0,.28,.5,.75,1])
    for f in range(3):
        a=f*2.094+.5; c=np.array([cos(a),sin(a),0]); fn=lambda u,v,c=c:np.array([x,1.12,z])+np.outer(.0035+.013*u*np.interp(v,[0,.15,.8,1],[.25,.5,1,.35]),c)+np.outer(mix(.15,.03,v),[0,0,1.]); 
        for fl in(0,1): p.both(fn,10,40,1,3,(.016,.12),I['feather'],flip=bool(fl),key='fletch')
    for q in(.03,.15): sweep(p,[[x,1.12,z+q-.006],[x,1.12,z+q+.006]],.0049,I['cord'],lo=False,nv=4,nu=10)
    return p
def bows():
    for name,lg in(('bow_long',1),('bow_recurve',0)):
        p=part(name,bone=11,cage=.005); x=-.08; L=.9 if lg else .66
        def C(t):
            t=np.asarray(t,float); a=np.abs(t); return np.stack([x+0*t,1.12+L*t*(1-.06*a*a),.485-.4*a**2.1],-1) if lg else np.stack([x+0*t,1.12+L*t*(1-.12*a),.485-.46*a**1.5+.2*sm(.72,1,a)*(a-.72)*2],-1)
        E=C(1.); t=np.linspace(-1,1,61); rr=lambda s:mix(.0165,.0062,np.abs(s*2-1)**1.3)/.0165; sec=[(cos(a)*.0165,(sin(a)*.0165 if sin(a)<0 or not lg else sin(a)*.0115)*(1 if lg else .62)) for a in np.linspace(0,2*pi,13)[:-1]]; sweep(p,C(t),sec,I['yew' if lg else 'walnut'],nv=160,mv=14,mu=8,up=[1,0,0,0],scale=rr,cu=list(np.linspace(0,1,9)),av=.45); sweep(p,C(np.linspace(-.07,.07,9)),.0182,I['leather'],nv=40,mv=1,mu=8,caps=False)
        for g in(1,-1): sweep(p,np.array([C(g*.955),C(g*1.),C(g*1.)+[0,g*.016,-.006]]),.0085,I['bone'],mu=6,mv=2,nv=20,scale=lambda s:1-.55*s)
        if not lg:
            for g in(1,-1):
                for c_ in(.3,.5,.7): sweep(p,C(g*np.linspace(c_-.015,c_+.015,5)),.0165*mix(1,.42,c_**1.3),I['cord'],lo=False,nv=8,nu=12)
        q=part('string_'+name[4:],bone='string',cage=.004); sweep(q,[[x,1.12-(E[1]-1.12)*.985,E[2]-.006],[x,1.12,E[2]-.014],[x,1.12+(E[1]-1.12)*.985,E[2]-.006]],.0018,I['cord'],nv=40,mv=2,mu=3,nu=6,av=.1); P['_str_'+name]=E[2]-.014; arrow_('arrow_'+name[4:],x,E[2]-.014)
        # quiver, or the sheaf in the belt
        r=part('quiver_'+name[4:],bone='skirt' if lg else 'trunk',cage=.01); A,B=(np.array([-.205,.72,-.09]),np.array([-.21,1.05,-.02])) if lg else(np.array([-.09,1.12,-.155]),np.array([-.2,1.5,-.185])); u_=nrm(B-A); ln=np.linalg.norm(B-A)
        if lg: sweep(r,[mix(A,B,.38),mix(A,B,.8)],[(cos(a)*.046,sin(a)*.034) for a in np.linspace(0,2*pi,17)[:-1]],I['hemp'],mu=8,mv=2,cu=list(np.linspace(0,1,9)),nv=40)
        else: sweep(r,[A,mix(A,B,.5),B],[(cos(a)*.046,sin(a)*.036) for a in np.linspace(0,2*pi,17)[:-1]],I['leather'],mu=9,mv=3,cu=list(np.linspace(0,1,10)),nv=60,scale=lambda s:.85+.2*s); [sweep(r,[mix(A,B,z-.012),mix(A,B,z+.012)],[(cos(a)*.048*(.85+.2*z),sin(a)*.038*(.85+.2*z)) for a in np.linspace(0,2*pi,17)[:-1]],I['red'],lo=False,nv=8) for z in(.1,.55,.97)]
        for i in range(12):
            a=i*2.4; rd=.006+.0026*i; b0=B+[cos(a)*rd,0,sin(a)*rd*.8]; b1=b0+u_*(.16+.03*hs(i,2))+[(hs(i)-.5)*.02,0,(hs(i,1)-.5)*.02]; ax=nrm(b1-b0); base=b0-u_*(ln*.75 if lg else .05); sweep(r,[base,b1],.0036,I['ash'],nu=8,nv=12,mv=1,mu=3,av=.3,key='qsh'+name); s1=nrm(np.cross(ax,[0,0,1.])); s2=np.cross(ax,s1)
            for f in range(3):
                g=a+f*2.1; c=s1*cos(g)+s2*sin(g); fn=lambda u,v,c=c,b0=b0,b1=b1:mix(b0,b1,1)*0+b0+np.outer(mix(.36,.95,v),b1-b0)+np.outer(.003+.0125*u*np.interp(v,[0,.15,.8,1],[.25,.5,1,.35]),c)
                for fl in(0,1): r.both(fn,8,24,1,2,(.015,.1),I['feather'],flip=bool(fl),key='fletch',tint=2 if i%4==1 else 0)
def musket():
    p=part('musket',bone=11,cage=.005); x=-.085; a=-.06; ca,sa=cos(a),sin(a); Q=lambda y,z,X=0.:np.stack(np.broadcast_arrays(x+np.asarray(X,float),1.125+np.asarray(y,float)*ca-(np.asarray(z,float)-.5)*sa,.5+np.asarray(y,float)*sa+(np.asarray(z,float)-.5)*ca),-1); SW=lambda pts,pr,m,**k:sweep(p,Q([q[0] for q in pts],[q[1] for q in pts],[q[2] if len(q)>2 else 0. for q in pts]),pr,I[m],**k)
    St=np.array([[-.30,-.135,.0195,.062],[-.285,-.133,.022,.064],[-.18,-.108,.021,.054],[-.11,-.088,.0195,.047],[-.06,-.071,.0175,.034],[-.02,-.053,.017,.0285],[.03,-.034,.0185,.0265],[.07,-.02,.0215,.0295],[.1,-.012,.0222,.031],[.2,-.006,.021,.029],[.3,-.002,.018,.0235],[.55,.004,.0165,.019],[.8,.008,.0155,.017],[1.04,.01,.014,.015]]); vs=(St[:,0]+.3)/1.34; I_=lambda j,v:np.interp(v,vs,St[:,j]) 
    def st_(u,v):
        A=u*2*pi; c,s=cos(A),sin(A); z=-.3+v*1.34; cheek=.0035*Ga((z+.16)/.07)*sm(-.2,.5,c); return Q(I_(1,v)+np.sign(s)*np.abs(s)**.75*I_(3,v),z,np.sign(c)*np.abs(c)**.75*(I_(2,v)+cheek))
    p.both(st_,48,220,10,13,(.19,1.34),I['walnut'],cv=list(vs),out=Q(0,.3),av=.62)
    P_=lambda z0,z1,r0,r1,m,y=.0285,n=12,X=0.,mu=8,**k:sweep(p,Q(y,np.linspace(z0,z1,n),X),r0,I[m],mu=mu,scale=lambda s:mix(1,r1/r0,s),**k)
    P_(.115,1.2,.0132,.0098,'gunsteel',mv=4,nv=90,nu=24,av=.3); P_(1.1985,1.2008,.0074,.0074,'dark',mv=1); pl=Q(-.135,np.array([-.298,-.305])); sweep(p,pl,[(.0205*np.sign(cos(t))*np.abs(cos(t))**.7,.064*sin(t)) for t in np.linspace(0,2*pi,21)[:-1]],I['brass'],up=[1,0,0,0],mu=10,mv=1,nv=6,cu=list(np.linspace(0,1,11)))
    for z,w in((.42,.018),(.74,.014),(1.0,.022)): # bands over barrel and stock
        v=(z+.3)/1.34; r=.0132-.0034*(z-.115)/1.085; sec=[(I_(2,v)+.0012)*np.array([-1,0]),(0,0)]; t=np.linspace(0,2*pi,25)[:-1]; X=np.sign(cos(t))*np.abs(cos(t))**.62*(I_(2,v)+.0022); Y=np.where(sin(t)>0,np.abs(sin(t))**.8*(.0285+r+.0018-I_(1,v)),-np.abs(sin(t))**.8*(I_(3,v)+.0018)); sweep(p,Q(I_(1,v),np.array([z-w/2,z+w/2])),list(zip(X,Y)),I['brass'],up=[1,0,0,0],mu=12,mv=1,nv=6,cu=list(np.linspace(0,1,13)))
        dome(p,Q(I_(1,v)-.004,z,-I_(2,v)-.002),[-1,0,0],.0035,I['gunsteel'])
    P_(.3,1.19,.0031,.0031,'gunsteel',y=-.0125,mv=2,mu=4,nu=8,nv=20,av=.2); sweep(p,Q(np.array([.038,.0445]),np.array([1.0,.998])),[(-.0008,-.006),(.0008,-.006),(.0008,.006),(-.0008,.006)],I['brass'],mu=4,mv=1)
    # lock on the right side
    lk=lambda y,z,o=0.:Q(y,z,-.0218-np.asarray(o,float)); zz=np.linspace(.035,.20,40); hw=lambda v:np.interp(v,[0,.06,.3,.6,.85,.97,1],[.002,.007,.0145,.014,.0105,.005,.0005])
    p.both(lambda u,v:lk(-.006+.012*(v-.5)*.5+(u-.5)*2*hw(v),.035+.165*v,.0028*np.minimum(1,np.minimum(u,1-u)*12)*np.minimum(1,np.minimum(v,1-v)*40)),24,60,3,6,(.029,.165),I['gunsteel'],out=Q(0,.1,.1),dens=1.3)
    ck=cat([lk(.000,.083,.006),lk(.013,.071,.007),lk(.03,.070,.007),lk(.041,.081,.007),lk(.046,.097,.007)],5); sweep(p,ck,[(-.0032,-.0075),(.0032,-.0075),(.0032,.0075),(-.0032,.0075)],I['gunsteel'],up=[1,0,0,0],mv=5,mu=4,scale=lambda s:1.1-.45*s+.25*Ga((s-.9)/.1)); sweep(p,cat([lk(.041,.081,.007),lk(.056,.078,.007),lk(.063,.085,.007)],4),.0028,I['gunsteel'],mu=4,mv=3); [sweep(p,[lk(y,.092,.007),lk(y+.001,.110,.007)],[(-.006,-.002),(.006,-.002),(.006,.002),(-.006,.002)],I['gunsteel'],up=[1,0,0,0],mu=4,mv=1) for y in(.0415,.0535)]; sweep(p,[lk(.0475,.098,.007),lk(.046,.118,.007)],[(-.0055,-.003),(.0055,-.003),(.0055,.003),(-.0055,.003)],I['bone'],up=[1,0,0,0],mu=4,mv=1)
    fz=cat([lk(.014,.150,.005),lk(.030,.143,.005),lk(.048,.139,.005),lk(.058,.144,.005)],5); sweep(p,fz,[(-.0095,-.0022),(.0095,-.0022),(.0095,.0022),(-.0095,.0022)],I['gunsteel'],up=[1,0,0,0],mu=4,mv=4); sweep(p,[lk(.012,.118,.004),lk(.012,.150,.004)],[(-.008,-.005),(.008,-.005),(.008,.004),(-.008,.004)],I['brass'],up=[1,0,0,0],mu=4,mv=1); sweep(p,cat([lk(.006,.150,.003),lk(.002,.170,.003),lk(.010,.186,.003)],5),.0028,I['gunsteel'],mu=4,mv=3)
    for y,z,r in((.0,.083,.0062),(-.004,.055,.004),(.001,.178,.004)): dome(p,lk(y,z,.003 if r<.005 else .009),[-1,0,0],r,I['gunsteel'],h=.45,sides=14)
    sweep(p,cat([Q(-.045,-.035),Q(-.050,.0),Q(-.073,.02),Q(-.077,.05),Q(-.072,.085),Q(-.045,.112),Q(-.038,.15)],5),[(-.0065,-.0018),(.0065,-.0018),(.0065,.0018),(-.0065,.0018)],I['brass'],up=[1,0,0,0],mu=4,mv=9); sweep(p,cat([Q(-.04,.056),Q(-.055,.050),Q(-.067,.056)],4),.0024,I['gunsteel'],mu=4,mv=3)
    for z,y in((.42,-.023),(.02,-.085)): a_=np.linspace(0,2*pi,17); sweep(p,Q(y-.008+.009*cos(a_),z+0*a_,.013*sin(a_)),.0016,I['gunsteel'],loop=True,nv=40,mv=6,mu=3,nu=6)
    sw=part('sling',bone=11,cage=.006); q=cat([Q(-.045,.42),Q(-.10,.34),Q(-.145,.18),Q(-.15,.06),Q(-.11,.02)],6); strap(sw,q,.030,.0025,I['buff'],up=[1,0,0,0],mv=8); [sweep(sw,[q[i]-[0,.0,0],q[i+1]],[(-.017,-.0035),(.017,-.0035),(.017,.0035),(-.017,.0035)],I['brass'],up=[1,0,0,0],mu=4,mv=1) for i in(8,)]
    b=part('bayonet',bone=11,cage=.004); sweep(b,Q(.0285,np.linspace(1.115,1.187,8)),.0135,I['gunsteel'],nv=20,mv=1,mu=8); [sweep(b,Q(.0285,np.linspace(z,z+.006,3)),.0152,I['gunsteel'],nv=6,mv=1,mu=8,lo=False) for z in(1.115,1.18)]; sweep(b,cat([Q(.0285,1.165,-.012),Q(.029,1.172,-.028),Q(.031,1.192,-.0355),Q(.032,1.215,-.036)],5),.0052,I['gunsteel'],nv=30,mv=4,mu=5)
    def tri_(u,v): t=u*3; k=np.floor(np.minimum(t,2.999)); f=t-k; rr=.0102*np.interp(v,[0,.04,.1,1],[.5,1,.98,.05]); A0=k*2*pi/3+pi/2; A1=A0+2*pi/3; px=mix(cos(A0),cos(A1),f)*(1-.38*sin(f*pi)); py=mix(sin(A0),sin(A1),f)*(1-.38*sin(f*pi)); return Q(.032+py*rr,1.205+.395*v,-.036+px*rr)
    b.both(tri_,36,80,6,5,(.05,.395),I['blade'],cu=[0,1/6,1/3,.5,2/3,5/6,1],cv=[0,.04,.1,.4,.75,1],out=Q(.032,1.4,-.036),av=.6)
def weapons():
    pole('spear_dory',X1,2.35,1.25,.62,butt=True); pole('spear_persian',X1,2.35,1.25,.62,form='leaf',w=.026,head=.2); pole('spear_winged',X1,2.35,1.25,.62,wings=True,form='long',head=.28,w=.027); pole('sarissa',X2,4.75,1.35,1.2,butt=True,head=.3,r=.0175,w=.024); pole('lance_xyston',X1,2.9,1.15,1.38,butt=True,w=.026); pole('lance_norman',X1,2.9,1.15,1.38,wings=True,form='long',w=.025)
    sword('gladius',X1,0,.60,.027,lambda v:np.where(v<.78,1-.14*sin(v/.78*pi),np.maximum(0,(1-v)/.22)**.85),.036,'brass','bone','ball',fuller=False); sword('la_tene',X1,0,.76,.0255,lambda v:np.where(v<.9,1,np.maximum(0,(1-v)/.1)**.6),.032,'iron','leather','lobe'); sword('arming',X1,0,.80,.0245,lambda v:np.where(v<.93,1-.42*v,.61*np.maximum(0,(1-v)/.07)**.7),.095,'iron','leather','disc'); sword('sabre',X1,0,.92,.0165,lambda v:np.where(v<.95,1-.15*v,.86*np.maximum(0,(1-v)/.05)**.6),.045,'brass','leather','lobe',bow=2,curve=-.035); sword('kopis',X1,0,.62,.030,lambda v:np.maximum(.02,(.72+.5*sin(v*4.2-1.3))*np.where(v<.85,1,np.maximum(0,(1-v)/.15)**.7)),.032,'brass','bone','lobe',curve=.06,fuller=False)
    axes(); bows(); musket()
