# Six men's faces. usage: heads.py preview <out.png> | used as a module by build.py
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,mh,clo
S=mh.SRC+'a/'; M='macrodetails/'
lr=lambda f,w:[(f.replace('@','l'),w),(f.replace('@','r'),w)]
yo=lambda k:[(M+'caucasian-male-young.target',-k)]
HEADS={ # shape, skin picture, tint of the skin, brows, colour of the hair
 'med': dict(s=[('nose/nose-hump-incr.target',.55),('head/head-oval.target',.5),('chin/chin-width-decr.target',.2),*lr('eyes/@-eye-height2-decr.target',.35),('eyebrows/eyebrows-trans-down.target',.5),*lr('cheek/@-cheek-volume-decr.target',.35)],skin='young_caucasian_male2',tint=(.86,.74,.64),hair=(.05,.033,.024)),
 'vet': dict(s=[*yo(.62),(M+'caucasian-male-old.target',.62),('nose/nose-width2-incr.target',.35),('head/head-square.target',.6),*lr('cheek/@-cheek-bones-incr.target',.5),('eyebrows/eyebrows-trans-down.target',.8),('chin/chin-cleft-incr.target',.6)],skin='middleage_caucasian_male',tint=(.86,.73,.64),hair=(.13,.085,.055)),
 'old': dict(s=[*yo(.95),(M+'caucasian-male-old.target',.95),('nose/nose-hump-incr.target',.7),('nose/nose-point-down.target',.5),('head/head-rectangular.target',.5),*lr('cheek/@-cheek-volume-decr.target',.7),*lr('eyes/@-eye-bag-incr.target',.8)],skin='old_caucasian_male',tint=(.80,.66,.56),hair=(.33,.30,.27)),
 'east':dict(s=[('nose/nose-hump-incr.target',1.),('nose/nose-point-down.target',.6),('nose/nose-scale-vert-incr.target',.4),('eyebrows/eyebrows-trans-down.target',.7),('head/head-rectangular.target',.3),*lr('eyes/@-eye-scale-incr.target',.25),*lr('cheek/@-cheek-bones-incr.target',.4)],skin='onlytheghosts_old_eurasian_male',tint=(.74,.63,.55),hair=(.026,.019,.016)),
 'afr': dict(s=[*yo(.75),(M+'african-male-young.target',.75),('head/head-oval.target',.4)],skin='middleage_african_male',tint=(1.25,1.2,1.15),hair=(.018,.014,.012)),
 'north':dict(s=[*yo(.3),(M+'caucasian-male-old.target',.3),('head/head-square.target',.8),('chin/chin-width-incr.target',.6),('chin/chin-prominent-incr.target',.4),('nose/nose-scale-depth-decr.target',.2),('nose/nose-width1-incr.target',.3),('forehead/forehead-temple-incr.target',.3)],skin='toigo_light_skin_male_freckles',tint=(.95,.84,.78),hair=(.27,.15,.075)),
}
skull=np.where((mh.reg==0)&(mh.base[:,1]>1.66)&(mh.base[:,2]<.09))[0]; skull=np.array([i for i in skull if i<13380])
def shape(k):
    V=mh.face([(f,w) for f,w in HEADS[k]['s'] if os.path.exists(mh.T+f) or print('missing',f)]); A,B=V[skull],mh.base[skull]; ca,cb=A.mean(0),B.mean(0); s=np.array([(B[:,j]-cb[j]).std()/(A[:,j]-ca[j]).std() for j in range(3)]); s=.5+.5*s
    w=mh.headw[:,None]; Q=(V-ca)*s+cb; return V*(1-w)+Q*w if False else np.where(w>0,mh.base+(Q-mh.base)*w,mh.base)
def eye(V,g):
    idx=sorted({i for f,q in zip(mh.F,mh.FG) if q==f'helper-{g}-eye' for i in f}); P=V[idx]; c=(P.max(0)+P.min(0))/2; r=(P.max(0)-P.min(0)).max()/2; return c,r
import glob
from PIL import Image
LIN=lambda a:np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
def pic(f,mode='RGBA',size=None): im=Image.open(f).convert(mode); im=im.resize(size,Image.LANCZOS) if size else im; return np.asarray(im).astype('f4')/255
def sample(A,uv): h,w=A.shape[:2]; x=np.clip(uv[:,0]*w-.5,0,w-1.01); y=np.clip((1-uv[:,1])*h-.5,0,h-1.01); i,j=x.astype(int),y.astype(int); a,b=(x-i)[:,None],(y-j)[:,None]; return (A[j,i]*(1-a)+A[j,i+1]*a)*(1-b)+(A[j+1,i]*(1-a)+A[j+1,i+1]*a)*b
def textured(name,A,tint=(1,1,1),rough=.55,bump=None,hair=False):
    """a surface that shows a picture; alpha cuts holes (forge.view peels them)"""
    import mats
    def look(x): c=sample(A,x.U); col=LIN(c[:,:3])*np.array(tint); return col,np.full(len(col),rough),np.zeros(len(col))
    i=mats.reg(name,look,bump); mats.M[i].alpha=(lambda U:sample(A,U)[:,3]) if A.shape[2]==4 and A[:,:,3].min()<.5 else None; return i
def mesh(V,U,F,FT,m): # one vertex per corner pair
    import forge as G
    T=[(a[0],a[i+1],a[i+2],b[0],b[i+1],b[i+2]) for a,b in zip(F,FT) for i in range(len(a)-2)]; T=np.array(T); k,inv=np.unique(np.stack([T[:,:3].ravel(),T[:,3:].ravel()],1),axis=0,return_inverse=True); M=G.Mesh(V[k[:,0]],inv.reshape(-1,3),U[k[:,1]],m); M.vi=k[:,0]; return M
def headmesh(k,low=1.44):
    V=shape(k); ff=[j for j in mh.bodyF if V[mh.F[j]][:,1].min()>low and abs(V[mh.F[j]][:,0]).max()<.16]; return V,mesh(V,mh.UV,[mh.F[j] for j in ff],[mh.FT[j] for j in ff],0)
def skinpic(k): d=HEADS[k]['skin']; return pic([f for f in glob.glob(S+'skins/'+d+'/*.png') if not any(q in f.upper() for q in('NRM','SPEC'))][0],'RGB')
def asset(q,V,m): P,U,F,FT=clo.fit(S+q,V); return mesh(P,U,F,FT,m)
def apic(q): im=[f for f in glob.glob(S+q+'/*.png') if not any(z in f for z in('_hn','_s.','_h.','normal','SMUDGE2x'))]; return pic(im[0])
def eyeball(V,g,m):
    import forge as G
    c,r=eye(V,g); u,v=np.meshgrid(np.linspace(0,1,25),np.linspace(0,1,13)); u,v=u.ravel()*2*np.pi,v.ravel()*np.pi; P=np.stack([np.sin(v)*np.cos(u),np.sin(v)*np.sin(u),np.cos(v)],1); w=25; i=np.arange(12*w).reshape(12,w)[:,:-1].ravel(); M=G.Mesh(c+P*r*.985,np.stack([i,i+w,i+w+1,i+1],1),P[:,:2]*.5+.5,m); 
    if ((M.N*(M.V-c)).sum())<0: M.flip()
    return M
def iris(x):
    q=(x.U-.5)*2; r=np.hypot(q[:,0],q[:,1]); a=np.arctan2(q[:,1],q[:,0]); f=x.N[:,2]; ir=np.array([.085,.045,.02])*(.6+.9*x.n(900,2))[:,None]; c=np.where((r<.44)[:,None],ir,np.array([.52,.45,.41])*(1-.35*r)[:,None]); c=np.where((r<.17)[:,None],.004,c); return np.where(((r>.40)&(r<.46))[:,None],c*.35,c),np.full(len(c),.12),np.zeros(len(c))
