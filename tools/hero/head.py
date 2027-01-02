# The face: skin, eyes and lashes in one small sheet of their own, with the lids able to close.
import sys,pickle; KIT=sys.argv[1]
from pose import *; from view import *; from build import submesh; from ray import Tree; import bake as BK; from PIL import Image
from bake import fb,n3,ss,srgb,fill,grads
from veil import beard,scalp
S=1024; BROW={'sniper':'12'}.get(KIT,'01')
def tex(f,md='RGB'): return np.asarray(Image.open(SK+f).convert(md))/255.
def samp(im,uv): # bilinear
    uv=np.nan_to_num(uv)
    h,w=im.shape[:2]; x=np.clip(uv[:,0]*w-.5,0,w-1.001);y=np.clip((1-uv[:,1])*h-.5,0,h-1.001); i=x.astype(int);j=y.astype(int);a=(x-i)[:,None];b=(y-j)[:,None]; im=im.reshape(h,w,-1); return (im[j,i]*(1-a)+im[j,i+1]*a)*(1-b)+(im[j+1,i]*(1-a)+im[j+1,i+1]*a)*b
def run():
    p=globals()[KIT]()[0]; X=p.skin(B0,W0); d=pickle.load(open(f'man_{KIT}.pkl','rb')); ps=d['parts']
    cl=shape({'expression/units/caucasian/eye-left-closure':1,'expression/units/caucasian/eye-right-closure':1},V); BC=fit(cl,K,Y0)-B0; XC=X+BC@p.R['head'].T
    fs=[f for f in F['body'] if min(B0[x[0],1] for x in f)>1.455 and max(abs(B0[x[0],0]) for x in f)<.15 and not(min(UV[x[1],0] for x in f)<.632 and max(UV[x[1],1] for x in f)<.80)]
    lo=1 ; V1,T1,U1=submesh(X,fs,UV,lo); C1,_,_=submesh(XC,fs,UV,lo); R1,_,_=submesh(B0,fs,UV,lo); V3,T3,U3=submesh(X,fs,UV,3); R3,_,_=submesh(B0,fs,UV,3)
    # only what shows between helmet, cups and collar
    parts=ps+[dict(name='skin',V=V1,T=T1)]; al,fr=BK.visible(parts); m=al[-len(T1):]>0; sv=np.zeros(len(V1),bool); sv[T1[m].ravel()]=1; m=sv[T1].any(1); m=sv[T1].any(1)&~(R1[T1][:,:,1].min(1)<1.46)&(R1[T1][:,:,1].max(1)<1.785)&~((R1[T1][:,:,1].min(1)<1.55)&(np.abs(R1[T1][:,:,0]).max(1)>.088)); print('skin tris',len(T1),'->',m.sum()); T1,U1=T1[m],U1[m]
    parts=dict(V=V1,T=T1,C=C1-V1,rest=R1)
    # sheet: face layout from MakeHuman, cropped to what shows; eyes and lashes along the edge
    nk=U1[:,:,0].mean(1)<.632; print('neck tris',nk.sum()); H1=U1[~nk]; lo_=H1.reshape(-1,2).min(0);hi_=H1.reshape(-1,2).max(0); sc=.80/max(hi_[0]-lo_[0],(hi_[1]-lo_[1])*.8) ; print('uv box',lo_,hi_);
    def f(u): # the face gets most of the sheet
        a=(u[...,0]-lo_[0])/(hi_[0]-lo_[0]); b=(u[...,1]-lo_[1])/(hi_[1]-lo_[1])*2-1; b=np.sign(b)*(1.75*np.abs(b)-1.05*np.abs(b)**2+.30*np.abs(b)**3); return np.stack([a*.84+.004,(b*.5+.5)*.992+.004],-1)
    Ua=f(U1); nl,nh=U1[nk].reshape(-1,2).min(0),U1[nk].reshape(-1,2).max(0); print('neck box',nl,nh); g_=(U1[nk]-nl)/(nh-nl); Ua[nk]=np.stack([.856+.14*g_[...,1],.006+.50*g_[...,0]],-1) # the neck lies in the strip beside the face
    N3=vnormals(V3,T3); tree=Tree(V3,T3); I,O=BK.texels([dict(U=Ua,T=T1)],S); ti=np.where(I>=0)[0]; t=I[ti]; w=np.column_stack([O[ti],1-O[ti].sum(1)]); w=np.clip(w,0,1);w/=w.sum(1,keepdims=True)
    N1=vnormals(V1,T1); P=(V1[T1[t]]*w[...,None]).sum(1); Nl=nrm((N1[T1[t]]*w[...,None]).sum(1)); R=(R1[T1[t]]*w[...,None]).sum(1); uv=(U1[t]*w[...,None]).sum(1)
    a,ta,ua=tree.cast(P+Nl*.0001,Nl,.004); b,tb,ub=tree.cast(P+Nl*.0001,-Nl,.004); use=ta<=tb; h=np.where(use,a,b);u=np.where(use[:,None],ua,ub); ms=h<0; h[ms]=0; bw=np.stack([1-u.sum(1),u[:,0],u[:,1]],1)[...,None]; Nh=nrm((N3[T3[h]]*bw).sum(1)); Nh[ms]=Nl[ms]; fl=(Nh*Nl).sum(1)<.1; Nh[fl]=Nl[fl]
    skin={'marine':'skin_young_caucasian_male2_bare.jpg','gunner':'skin_young_african_male_bare.jpg','sniper':'skin_middleage_asian_male_bare.jpg'}[KIT]; dark=KIT=='gunner'; c=srgb(samp(tex(skin),uv)); old=srgb(samp(tex({'marine':'skin_middleage_caucasian_male_bare.jpg','gunner':'skin_middleage_african_male_bare.jpg','sniper':'skin_middleage_caucasian_male_bare.jpg'}[KIT]),uv)); c=c*.55+old*.45; g=c@[.3,.59,.11]
    x,y,z=R.T; E=p.H['eye.L']; ax=np.abs(x); el=np.hypot((ax-E[0])/.019,(y-E[1])/.011)
    # landmarks from the rest head
    mouth=p.H['oris05'] if 'oris05' in p.H else None; my=V3[0,1]; F_=lambda x0,y0,rx,ry_:np.exp(-(((ax-x0)/rx)**2+((y-y0)/ry_)**2))
    ny=E[1]-.040; my=E[1]-.068; chin=E[1]-.105
    c=c*((np.array([.86,.79,.73]) if KIT!='sniper' else np.array([.80,.715,.64])) if not dark else np.array([1.0,.95,.9])); red=F_(0,ny,.014,.012)*.55+F_(.040,ny+.004,.018,.014)*.38+ss(np.hypot(z-.045,(y-1.70)/1.4),.05,.02)*.45*(ax>.072)+F_(0,chin,.016,.010)*.18; rc=np.array([1.16,.84,.80]) if not dark else np.array([1.12,.9,.86]); c=c*(1+(rc-1)*red[:,None])
    under=F_(E[0],E[1]-.014,.016,.007)*.30; c=c*(1-under[:,None]*np.array([.28,.38,.30])); q=R; mot=fb(q,70,11,3); fine=fb(q,420,12,2); c=c*(.90+.20*mot)[:,None]*(.95+.10*fine)[:,None]; c=c*(1+.05*(fb(q,160,14,2)-.5)[:,None]*np.array([1.5,-.6,-.6]))
    fre=ss(n3(q,520,21),.80,.90)*ss(fb(q,45,22,2),.5,.7)*(0 if dark else .16); c=c*(1-fre[:,None]*np.array([.35,.55,.7]))
    # beard shadow: upper lip, chin, jaw and down the neck, as short dark hairs
    jaw=ss(y,E[1]-.046,E[1]-.066); cheek=ss(ax*1.0+(y-(E[1]-.065))*-.0,.036,.052)*0; line=E[1]-.050-.30*np.clip(ax-.02,0,.05)+.55*np.clip(.072-ax,-1,.0)*0; side=ss(ax,.030,.062); edge=E[1]-.052-.010*(1-side)*ss(ax,.016,.034)+.030*side; br=ss(y+.010*(fb(R,60,33,2)-.5),edge+.007,edge-.013)*ss(y,1.535,1.565); lips=np.exp(-(((ax)/.026)**4+((y-my+.001)/.0085)**4)); br*=1-ss(lips,.15,.5); br*=1-.65*F_(0.0,my-.013,.006,.004); br*=ss(z,.0,.05)*.9+.1; br=beard(R,E) if KIT=='sniper' else br
    hair=ss(n3(np.column_stack([x,y*.45,z]),2000,31),.50,.80)*.6+ss(n3(np.column_stack([x,y*.5,z]),1300,32),.5,.8)*.4; st=(KIT!='sniper')*br*((.27+.46*hair) if not dark else (.17+.34*hair))*(.75+.5*(mot-.3))*(.95 if not dark else .8); c=c*(1-st[:,None])+np.array([.050,.038,.030] if not dark else [.012,.010,.009])*st[:,None]
    if KIT=='sniper': jit=R+np.stack([fb(R,420,71,2)-.5,fb(R,420,72,2)-.5,R[:,2]*0],1)*.010; st=np.clip(beard(jit,E)*1.15,0,1)**1.2*(.60+.34*hair); c=c*(1-st[:,None])+np.array([.030,.026,.024])*st[:,None] # his beard has hairs of its own (veil.py); this is the skin under them
    # brows: drawn from the CC0 brow picture, laid on the skin
    G,gf,gu,_,_=garment('eyebrows/eyebrow0'+BROW,V); G=fit(G,K,Y0); Gt,Gu=tris(gf,True); bt=Tree(G,Gt); Nr=nrm((vnormals(R1,T1)[T1[t]]*w[...,None]).sum(1)); nb=np.zeros(len(t))
    b1,_,u1=bt.cast(R-Nr*.003,Nr,.016); ok=b1>=0; bb=np.stack([1-u1.sum(1),u1[:,0],u1[:,1]],1)[...,None]; im=tex('eyebrows_eyebrow0'+BROW+'.png','RGBA'); s_=samp(im,(gu[Gu[np.maximum(b1,0)]]*bb).sum(1)); nb=np.clip(np.where(ok,s_[:,3],0)*{'marine':1.0,'sniper':1.15}.get(KIT,1.5),0,.93); bc=np.array([.045,.032,.022]) if not dark else np.array([.010,.008,.007]); c=c*(1-nb[:,None])+bc*(.7+.6*fine[:,None])*nb[:,None]; print('brow texels',(nb>.3).sum())
    # shaven sides, lids, lips, dirt and sweat
    hl=ss(y,1.735,1.765)*0+ss(z,.055,.03)*ss(y,1.655,1.68)*(ax>.060); sk=hl*(KIT!='sniper')*.82*(.55+.45*hair); c=c*(1-sk[:,None])+np.array([.05,.04,.03])*sk[:,None]*(.4 if dark else 1)
    if KIT=='sniper':
        sk=scalp(R)*(.80+.15*hair); c=c*(1-sk[:,None])+np.array([.030,.026,.024])*sk[:,None]
        # what is left of yesterday's face paint, rubbed in by hand: cheekbones, nose, forehead and under the jaw
        sl=(y-E[1])+.55*(ax-.045); g1=np.exp(-((sl+.030)/.011)**2)*ss(ax,.022,.040); g2=np.exp(-((sl-.052)/.012)**2)*ss(x,-.045,.0); g3=F_(0,ny+.018,.010,.010)*.8; wv=fb(R,55,71,3); a_=np.clip((g1+g2+g3)*ss(wv,.34,.60),0,1)*.50*(1-ss(el,1.5,1.0)); pc=np.where((x+.02*np.sin(y*60)>.0)[:,None],srgb((.25,.28,.17)),srgb((.24,.19,.13))); c=c*(1-a_[:,None])+pc*a_[:,None]
    c=c*(1-.30*lips[:,None]*np.array([.1,.45,.35])*(1 if not dark else .6)); lid=ss(el,1.25,.9)*.28; c=c*(1-lid[:,None]*np.array([.25,.42,.40]))
    dirt=ss(fb(q,26,41,4),.50,.72)*.24+F_(.05,ny-.012,.018,.012)*ss(mot,.4,.6)*.20+ss(y,1.60,1.52)*.14; dirt*=(1-ss(el,1.9,1.1)); dc=srgb((.40,.31,.22)) if not dark else srgb((.42,.34,.26)); c=c*(1-dirt[:,None])+dc*dirt[:,None]
    def bmp(Q): return -.00013*ss(n3(Q,1000,51),.35,.05)-.00006*ss(n3(Q,1700,52),.4,.05)+.00011*fb(Q,300,53,2)
    k0=np.array([1,0,0.]); xx=nrm(np.cross(Nr,[[0,1,0]]));yy=np.cross(Nr,xx); e=.0003; am=(1-ss(el,1.5,1.))*(1-lips*.5); h0=bmp(R);gx=(bmp(R+xx*e)-h0)/e*am;gy=(bmp(R+yy*e)-h0)/e*am; gy+=lips*.25*np.sin(x*2*np.pi/.0016+n3(R,300,54)*5)*0; gx+=lips*.16*np.sin(x*2*np.pi/.0017+n3(R,260,54)*6)
    wr=ss(y,E[1]+.022,E[1]+.032)*(1-ss(ax,.035,.05)); gy+=wr*.16*np.sin((y+.0015*np.sin(x*90))*2*np.pi/.0085); gy+=hair*0
    gx+=br*.35*(hair-.4)*np.sign(np.sin(x*9000)); Nr_=p.R['head'] ; xp,yp=xx@Nr_.T,yy@Nr_.T; Nh=nrm(Nh-xp*np.clip(gx,-.5,.5)[:,None]-yp*np.clip(gy,-.5,.5)[:,None])
    rough=.52-.10*F_(0,ny,.012,.02)-.10*F_(0,E[1]+.03,.035,.012)-.14*lips+.14*br+.10*(mot-.5)+dirt*.5-.06*F_(.040,E[1]-.022,.014,.010);
    HV=[q_['V'] for q_ in ps]+[V3];o=0;HT=[]
    for q_ in ps: HT.append(q_['T']+o);o+=len(q_['V'])
    HT.append(T3+o); world=Tree(np.concatenate(HV),np.concatenate(HT)); A1=world.ao(P+Nl*.0005,Nh,48,.16);A2=world.ao(P+Nl*.0005,Nh,24,.02); ao=np.clip(.15+.85*A1**.8,0,1)*(.5+.5*A2)
    A3=Tree(V3,T3).ao(P+Nl*.0005,Nh,24,.02); c=c*(1-(1-A3)[:,None]*np.array([.20,.42,.46])); # light that bleeds through skin leaves creases warm
    gu_,gv_=grads(V1,T1,Ua);gu_,gv_=gu_[t],gv_[t];s2=np.maximum(np.linalg.norm(gu_,axis=1),np.linalg.norm(gv_,axis=1))[:,None];Tu,Tv=gu_/s2,gv_/s2; z_=(Nh*Nl).sum(1);pl=Nh-Nl*z_[:,None];a=(Tu*Tu).sum(1);b=(Tu*Tv).sum(1);cc=(Tv*Tv).sum(1);d1=(pl*Tu).sum(1);d2=(pl*Tv).sum(1);de=np.maximum(a*cc-b*b,1e-3);X_=nrm(np.clip(np.stack([(cc*d1-b*d2)/de,(a*d2-b*d1)/de,np.maximum(z_,.1)],1),-2,2))
    Cc=np.zeros((S*S,3));Cn=np.tile([.5,.5,1.],(S*S,1));Cr=np.tile([1,.6,0.],(S*S,1));Ca=np.ones((S*S,1)); hit=np.zeros(S*S,bool); Cc[ti]=np.clip(c,0,1)**(1/2.2);Cn[ti]=X_*.5+.5;Cr[ti]=np.stack([ao,np.clip(rough,.2,1),0*ao],1);hit[ti]=1
    # eyes: one shared picture at the right edge; lashes under it
    Ev,ef,eu,_,_=garment('eyes/HighPolyEyes',V); Ev=fit(Ev,K,Y0); Et,Eu=tris(ef,True); ei=tex('eyes_'+('bluegreen' if KIT=='marine' else 'darkbrown')+'.png','RGBA'); cu=eu[Eu].mean(1); keep=samp(ei,cu)[:,3]>.9;
    L=lambda P,q:(P-q.H['head'])@q.R['head'].T+q.P['head']; eyes=[]
    for s,nm in((1,'eye.L'),(-1,'eye.R')):
        mm=keep&(Ev[Et].mean(1)[:,0]*s>0); tt,uu=Et[mm],eu[Eu[mm]]; c0=(Ev[np.unique(tt)].min(0)+Ev[np.unique(tt)].max(0))/2; fz=(Ev[tt].mean(1)[:,2]>c0[2]+.002); tt,uu=tt[fz],uu[fz]; u_=np.unique(tt); rm=np.zeros(len(Ev),int);rm[u_]=np.arange(len(u_)); r_=Ev[u_]-c0; rr=np.linalg.norm(r_[:,:2],axis=1); uvE=r_[:,:2]/.0135*.5+.5; eyes.append(dict(V=L(Ev[u_],p),T=rm[tt],rest=Ev[u_],U=np.clip(uvE,0,1)[rm[tt]],c=L(c0[None],p)[0],name=nm,src=uu,sT=rm[tt]))
        print(nm,len(tt),'radius',np.ptp(Ev[u_],axis=0).round(4),c0.round(4))
    n=150; x0=S-n-3; gy_,gx_=np.mgrid[0:n,0:n]; r=np.hypot(gx_-n/2+.5,gy_-n/2+.5)/(n/2)*.0135; th=np.arctan2(gy_-n/2,gx_-n/2); iris=.0059; pup=.0021 if KIT=='marine' else .0024
    rn=np.random.default_rng(5); pq=np.stack([np.cos(th)*3,np.sin(th)*3,r*60],-1).reshape(-1,3); fibre=(fb(pq,6,61,3)*.6+n3(pq,26,62)*.4).reshape(n,n); ic=np.array([[.03,.045,.05],[.105,.135,.125]]) if KIT=='marine' else np.array([[.018,.009,.005],[.060,.027,.011]]); col=ic[0]*(1-fibre[...,None])+ic[1]*fibre[...,None]; am_=ss(r,.0036,.0023)[...,None]*.5; col=col*(1-am_)+np.array([.26,.17,.07])*am_*(1 if KIT=='marine' else .4); col=col*(1-.82*ss(r,.0047,iris)[...,None]); col=col*ss(r,pup-.0002,pup+.0003)[...,None]
    wh=np.array([.27,.24,.22])*(1 if KIT=='marine' else .92); vein=ss(np.abs(fb(np.stack([gx_,gy_,0*gx_],-1).reshape(-1,3)/n*np.array([1.,2.6,1]),7,71,3).reshape(n,n)-.5),.018,.0)*ss(r,.0075,.012); wh=wh*(1-vein[...,None]*np.array([.10,.42,.42]))*(1-ss(r,.008,.0135)[...,None]*np.array([.18,.34,.36])); k_=ss(r,iris-.0003,iris+.0006)[...,None]; col=col*(1-k_)+wh*k_; col*=(1-.68*ss((n/2-gy_)/(n/2),.05,.55))[...,None] # lid shade on the upper half
    im=Cc.reshape(S,S,3); im[3:3+n,x0:x0+n]=np.clip(col,0,1)**(1/2.2); Cr.reshape(S,S,3)[3:3+n,x0:x0+n]=[.85,.06,0]; hit.reshape(S,S)[0:n+6,x0-3:]=1
    for e_ in eyes: e_['U']=(e_['U']*n*.995+[x0,0])/S+[0,1-(3+n)/S]
    Lv,lf,lu,_,_=garment('eyelashes/eyelashes0'+'2',V); Lc=fit(garment('eyelashes/eyelashes02',cl)[0],K,Y0); Lv=fit(Lv,K,Y0); Lt,Lu=tris(lf,True)
    upl=np.array([Lv[t_].mean(0)[1]>1.7135 for t_ in Lt]); Lt,Lu=Lt[upl],Lu[upl]; eb=Tree(R1,T1);
    from scipy_free import nearest
    for s_ in(1,-1): # shorter than the source: pull the tips back towards the lid
        i_=np.unique(Lt); i_=i_[Lv[i_,0]*s_>0]; root=R1[nearest(R1,Lv[i_])]; rc_=C1[nearest(R1,Lv[i_])]; Lc[i_]=(Lc[i_]-Lv[i_]); Lv[i_]=root+(Lv[i_]-root)*.55; Lc[i_]+=Lv[i_]
    li=tex('eyelashes_eyelashes02.png','RGBA'); lbox=lu.min(0),lu.max(0); ln=(150,300); ly=n+12; yy_,xx_=np.mgrid[0:ln[1],0:ln[0]]; uq=np.stack([(xx_.ravel()+.5)/ln[0],1-(yy_.ravel()+.5)/ln[1]],1)*(lbox[1]-lbox[0])+lbox[0]; al=samp(li,uq)[:,3].reshape(ln[1],ln[0]); print('lash box',lbox,'alpha',al.mean())
    im[ly:ly+ln[1],x0:x0+ln[0]]=np.array([.10,.075,.06]) if KIT=='marine' else [.05,.04,.04]; Ca.reshape(S,S)[ly:ly+ln[1],x0:x0+ln[0]]=np.clip(al*1.7,0,1); hit.reshape(S,S)[ly-3:ly+ln[1]+3,x0-3:]=1; Uu=((lu-lbox[0])/(lbox[1]-lbox[0])*[ln[0],ln[1]]+[x0,0])/S+[0,1-(ly+ln[1])/S]
    lash=dict(V=L(Lv,p),T=Lt,U=Uu[Lu],C=(Lc-Lv)@p.R['head'].T,rest=Lv)
    hh=hit.reshape(S,S); fi=lambda a:np.clip(fill(a.reshape(S,S,-1),hh,8),0,1); rgba=np.concatenate([fi(Cc),Ca.reshape(S,S,1)],-1); Image.fromarray((rgba*255+.5).astype(np.uint8)).save(f't_{KIT}_hc.png'); Image.fromarray((fi(Cn)*255+.5).astype(np.uint8)).save(f't_{KIT}_hn.png'); Image.fromarray((fi(Cr)*255+.5).astype(np.uint8)).save(f't_{KIT}_hr.png')
    parts.update(U=Ua,eyes=eyes,lash=lash); parts['hV'],parts['hT']=V3,T3; pickle.dump(dict(head=parts,V=V3,T=T3),open(f'head_{KIT}.pkl','wb'))
if __name__=='__main__': run()
