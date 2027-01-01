# Pictures for the trees: one sheet per kind, 1024 wide. Lower left quarter = bark that repeats both ways, the other three quarters = twigs
# put together leaf by leaf from photographed leaves. <kind>_c.webp: colour and cover. <kind>_n.webp: slope in red and green, light let in (or bark depth) in blue.
# usage: twigs.py <folder with ph/, al/, tx/ from Poly Haven> [kinds]
import sys,os,numpy as np; from PIL import Image,ImageDraw,ImageFilter; from scipy import ndimage as nd
S=sys.argv[1]+'/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/nature/'); Q=1024
im=lambda p,m='RGB':Image.open(S+p).convert(m)
def leaves(diff,nor,alpha,pts,size=(200,300)):
    """cut single leaves, tip upwards: pts = (x,y) inside each leaf in a 1024 picture, with an optional turn in degrees, and an optional box to stay inside"""
    c=np.array(im(diff)); n=np.array(im(nor)); a=np.array(im(alpha,'L').resize(c.shape[1::-1])); out=[]; M=alpha.replace('Alpha','Mask')
    if M!=alpha and os.path.exists(S+M): a=np.minimum(a,np.array(im(M,'L').resize(c.shape[1::-1])))
    ND='twig' in alpha; L,_=nd.label(nd.binary_closing(a>90,iterations=4) if ND else nd.binary_opening(a>128,iterations=3)); near=nd.distance_transform_edt(L==0,return_distances=False,return_indices=True)
    for p in pts:
        x,y=p[:2]; l=L[near[0][y,x],near[1][y,x]]
        m=nd.binary_dilation(L==l,iterations=3)&(a>90)
        if len(p)>3: b=np.zeros(a.shape,bool); b[p[3][1]:p[3][3],p[3][0]:p[3][2]]=1; m=b&(a>90); w,_=nd.label(nd.binary_closing(m,iterations=3)); z=np.bincount(w.ravel()); z[0]=0; m&=w==z.argmax()
        q=Image.fromarray(np.dstack([c,np.where(m,255,0).astype('u1')])); r=Image.fromarray(n)
        if len(p)>2: q=q.rotate(p[2],resample=3,center=(x,y)); r=r.rotate(p[2],resample=3,center=(x,y))
        b=q.getchannel('A').getbbox(); out.append((q.crop(b),r.crop(b)))
    return out
def oak(src):
    """the lobed leaf of an oak, cut out of a plain one"""
    out=[]
    for k,(q,r) in enumerate(src):
        w,h=190,300; q=q.resize((w,h)); r=r.resize((w,h)); t=np.linspace(0,1,200); env=np.sin(np.pi*np.clip(t,0,1)**.72)**.8*(.3+.7*np.clip(t*1.25,0,1)); lob=.72+.28*np.cos(t*2*np.pi*(3.6+.3*(k%3))+.4*k); e=env*lob; e[t<.06]=.04
        P=[(w/2-w*.47*a,h-h*u) for u,a in zip(t,e)]+[(w/2+w*.47*a*.96,h-h*u) for u,a in zip(t[::-1],np.roll(e,4)[::-1])]
        m=Image.new('L',(w*3,h*3)); ImageDraw.Draw(m).polygon([(x*3,y*3) for x,y in P],fill=255); m=np.array(m.resize((w,h),3)).astype(float)
        c=np.array(q.convert('RGB')).astype(float); A=np.array(q.getchannel('A'))>200; i=nd.distance_transform_edt(~A,return_distances=False,return_indices=True); c=c[i[0],i[1]]
        X,Y=np.meshgrid(np.arange(w)-w/2,h-np.arange(h)); v=np.abs(((Y-np.abs(X)*.95)/h*7.2)%1-.5); c*=(1-.13*np.exp(-(v/.05)**2)+.3*np.exp(-(X/2.2)**2))[...,None]
        out.append((Image.fromarray(np.dstack([np.clip(c,0,255),m]).astype('u1')),r))
    return out
class Card:
    def __init__(s,seed): s.r=np.random.default_rng(seed); s.c=np.zeros((Q,Q,3)); s.a=np.zeros((Q,Q)); s.n=np.zeros((Q,Q,3)); s.n[...,2]=1; s.d=np.zeros((Q,Q)) # d = how many layers lie on top
    def over(s,x0,y0,c,a,n,dark=.0):
        h,w=a.shape; X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(Q,x0+w),min(Q,y0+h)
        if X1<=X0 or Y1<=Y0: return
        g=(slice(Y0,Y1),slice(X0,X1)); f=(slice(Y0-y0,Y1-y0),slice(X0-x0,X1-x0)); A=a[f][...,None]
        s.d[g]=s.d[g]*(1-a[f]); s.c[g]=s.c[g]*(1-A)+c[f]*A; s.n[g]=s.n[g]*(1-A)+n[f]*A; s.a[g]=np.maximum(s.a[g],a[f])
        # what lies beneath is shaded at the edge of the leaf on top of it
        return
    def leaf(s,L,x,y,ang,ln,tilt,fold,tint,shade):
        """ang: where the tip points, 0 = up the card, in radians; tilt: turned away from you (shorter); fold: turned about its rib (narrower)"""
        q,r=L; sc=ln/q.height; w=max(3,int(q.width*sc*abs(np.cos(fold)))); h=max(4,int(ln*abs(np.cos(tilt)))); q=q.resize((w,h),Image.LANCZOS); r=r.resize((w,h),Image.LANCZOS); D=int(np.hypot(w,h))*2+4
        b=Image.new('RGBA',(D,D)); b.paste(q,((D-w)//2,D//2-h)); e=Image.new('RGB',(D,D),(128,128,255)); e.paste(r,((D-w)//2,D//2-h)); dg=-np.degrees(ang); b=np.array(b.rotate(dg,resample=3)).astype(float); e=np.array(e.rotate(dg,resample=3)).astype(float)/127.5-1
        ca,sa=np.cos(ang),np.sin(ang); nx,ny=e[...,0]*.8,e[...,1]*.8; N=np.dstack([nx*ca+ny*sa,-nx*sa+ny*ca,np.ones_like(nx)]); T=np.array([np.sin(fold)*ca+np.sin(tilt)*sa,-np.sin(fold)*sa+np.sin(tilt)*ca,0]); N=N+T; N/=np.linalg.norm(N,axis=2,keepdims=True)
        A=b[...,3]/255; x0,y0=int(x-D/2),int(Q-y-D/2)
        sh=nd.gaussian_filter(A,max(1,ln*.035)); s.shade(int(x0+ln*.03),int(y0+ln*.05),sh*.5)
        s.over(x0,y0,np.clip(b[...,:3]*tint*(.82+.18*shade),0,255),A,np.dstack([N[...,0],N[...,1],np.full(A.shape,shade)]))
    def shade(s,x0,y0,a):
        h,w=a.shape; X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(Q,x0+w),min(Q,y0+h)
        if X1>X0 and Y1>Y0: g=(slice(Y0,Y1),slice(X0,X1)); f=a[Y0-y0:Y1-y0,X0-x0:X1-x0]; s.c[g]*=(1-f*.45)[...,None]; s.n[g+(2,)]*=1-f*.6
    def stem(s,P,w0,w1,col):
        """a twig drawn as a round rod"""
        P=np.array(P,float); n=int(np.linalg.norm(np.diff(P,axis=0),axis=1).sum()/2)+2; t=np.linspace(0,len(P)-1,n); i=np.minimum(t.astype(int),len(P)-2); f=(t-i)[:,None]; X=P[i]*(1-f)+P[i+1]*f
        for k,(x,y) in enumerate(X):
            r=(w0+(w1-w0)*k/n)/2; R=int(r+2); g=np.mgrid[-R:R+1,-R:R+1]; d=np.hypot(g[0],g[1]); A=np.clip(r-d+.5,0,1); d0=P[min(i[k]+1,len(P)-1)]-P[i[k]]; d0/=np.linalg.norm(d0)+1e-6; off=(g[1]*d0[1]+g[0]*d0[0])/max(r,.5)
            c=np.array(col)*(.75+.5*(.5-off*.5))[...,None]*s.r.uniform(.9,1.1); s.over(int(x)-R,int(Q-y)-R,c,A,np.dstack([off*d0[1]*.8,off*-d0[0]*.8,np.full(A.shape,.75)]))
def leafy(seed,L,o):
    """a twig with side twigs; o: n leaves, ln leaf length, sp spread of side twigs, side how many, droop, tints"""
    C=Card(seed); r=C.r; col=o.get('wood',(96,78,58)); wob=r.uniform(-60,60); main=[(Q/2+np.sin(t*2.2)*wob*t,t*Q*o.get('top',.74)) for t in np.linspace(0,1,12)]; tw=[(main,o.get('w',11))]
    for k in range(o['side']):
        t=.12+.78*(k+.5)/o['side']; i=int(t*11); b=main[i]; sg=1 if k%2 else -1; a=sg*o['sp']*r.uniform(.75,1.2); l=Q*o.get('len',.42)*(1-.55*abs(t-.38))*r.uniform(.75,1.1); P=[]
        for u in np.linspace(0,1,8): P.append((b[0]+np.sin(a*(1-.25*u))*l*u,b[1]+np.cos(a*(1-.25*u))*l*u-o.get('droop',0)*l*u*u))
        tw.append((P,o.get('w',11)*.6))
    J=[]
    for P,w in tw:
        P=np.array(P); ln=np.linalg.norm(P[-1]-P[0]); m=max(3,int(ln/Q*o['n']))
        for j in range(m):
            t=(j+.6)/m; f=t*(len(P)-1); i=min(int(f),len(P)-2); q=P[i]+(P[i+1]-P[i])*(f-i); d=P[i+1]-P[i]; a=np.arctan2(d[0],d[1]); J.append((q,a,t,1 if j%2 else -1,j==m-1))
    for P,w in tw: C.stem(P,w,w*.35,col)
    order=r.permutation(len(J)); N=len(J)
    for rank,k in enumerate(order):
        q,a,t,sg,end=J[k]; z=rank/N; an=a+(0 if end else sg*o.get('la',.9))*r.uniform(.6,1.25)+r.normal()*.18; an+= o.get('grav',0)*np.sin(an)*(.5+.5*r.random())
        ln=Q*o['ln']*r.uniform(.72,1.12)*(.78 if end else 1); tint=np.array(o.get('tint',(1,1,1)))*r.uniform(.8,1.18)*np.array([r.uniform(.9,1.12),1,r.uniform(.85,1.1)])
        if r.random()<o.get('old',.06): tint=tint*np.array(o.get('oldc',(1.5,1.05,.5)))
        C.leaf(L[r.integers(len(L))],q[0],q[1],an,ln,r.normal()*.5,r.normal()*.55,tint,.45+.55*z)
    return C
def stamp(seed,L,o):
    """needle twigs: small photographed sprays along a stem"""
    return leafy(seed,L,o)
def done(C):
    """to half size, with colour carried out past the edges so that no dark rim shows far away"""
    f=lambda x:np.asarray(Image.fromarray(x.astype('f4')).resize((Q//2,Q//2),Image.BOX)); a=f(C.a); c=np.dstack([f(C.c[...,k]*C.a) for k in range(3)])/np.maximum(a,1e-3)[...,None]; n=np.dstack([f(C.n[...,k]*C.a) for k in range(3)])/np.maximum(a,1e-3)[...,None]
    i=nd.distance_transform_edt(a<.3,return_distances=False,return_indices=True); m=(a<.3)[...,None]; c=np.where(m,c[i[0],i[1]],c); n=np.where(m,n[i[0],i[1]],n); return c,a,n
def bark(name,tone=1,sat=1,f=None):
    if os.path.exists(S+f'tx/{name}_d.jpg'): c,n=im(f'tx/{name}_d.jpg'),im(f'tx/{name}_n.jpg'); h=im(f'tx/{name}_h.jpg','L') if os.path.exists(S+f'tx/{name}_h.jpg') else c.convert('L')
    else: d=name.split(':'); c,n=im(f'ph/{d[0]}/textures/{d[1]}_diff_1k.jpg'),im(f'ph/{d[0]}/textures/{d[1]}_nor_gl_1k.jpg'); h=c.convert('L')
    R=lambda q:np.array(q.resize((512,512),Image.LANCZOS)).astype(float); c,n,h=R(c),R(n),R(h); l=c.mean(2,keepdims=True); c=np.clip((l+(c-l)*sat)*tone,0,255); lo,hi=np.percentile(h,[1,99]); h=np.clip((h-lo)/(hi-lo),0,1)
    if f: c=f(c,h)
    return c,np.dstack([n[...,0]/127.5-1,n[...,1]/127.5-1,.35+.65*h])
def birch(c,h):
    r=np.random.default_rng(4); w=np.ones((512,512)); X,Y=np.meshgrid(np.arange(512),np.arange(512)); l=c.mean(2); l=(l-l.mean())/l.std(); b=np.array([214,207,194.])*(1+.06*l)[...,None]; m=np.zeros((512,512))
    for _ in range(95):
        x,y,a,t=r.integers(512),r.integers(512),r.uniform(12,70),r.uniform(1.2,4.5); dx=(X-x+256)%512-256; dy=(Y-y+256)%512-256; m=np.maximum(m,np.clip(1.6-np.hypot(dx/a,dy/t)*1.5,0,1))
    for _ in range(5):
        x,y,a=r.integers(512),r.integers(512),r.uniform(45,90); dx=(X-x+256)%512-256; dy=(Y-y+256)%512-256; m=np.maximum(m,np.clip(1.5-(np.hypot(dx/a,(dy-np.abs(dx)*.45+a*.1)/(a*.2)))*1.4+.35*l,0,1))
    return b*(1-m[...,None])+np.array([38,33,30.])*m[...,None]
def sheet(k,B,cards):
    c=np.zeros((1024,1024,4)); n=np.zeros((1024,1024,3)); n[...,2]=1; bc,bn=B; c[512:,:512,:3]=bc; c[512:,:512,3]=255; n[512:,:512]=bn
    for (x,y),C in zip(((0,0),(512,0),(512,512)),cards): q,a,m=done(C); c[y:y+512,x:x+512,:3]=q; c[y:y+512,x:x+512,3]=a*255; n[y:y+512,x:x+512]=m
    # cover keeps its amount when the picture is shrunk: see nature.js
    Image.fromarray(np.clip(c,0,255).astype('u1')).save(O+k+'_c.webp',quality=82,alpha_quality=88,method=6,exact=True)
    n[...,:2]=n[...,:2]*.5+.5; Image.fromarray(np.clip(n*255,0,255).astype('u1')).save(O+k+'_n.webp',quality=74,method=6); print(k,[round(C.a.mean(),2) for C in cards],os.path.getsize(O+k+'_c.webp')//1000,os.path.getsize(O+k+'_n.webp')//1000)
p=lambda d,t,a,pts:leaves(f'ph/{d}/textures/{t}_diff_1k.jpg',f'ph/{d}/textures/{t}_nor_gl_1k.jpg',f'al/{a}.png',pts)
def S1(): return p('shrub_01','shrub_01','shrub_01_Alpha',[(580,200),(345,560,0,(190,400,520,815)),(855,560,0,(700,390,970,775)),(840,250),(140,780,0,(0,590,290,915)),(130,210,0,(40,70,220,300))])
def S2(): return p('shrub_02','shrub_02','shrub_02_Alpha',[(250,620),(585,580),(765,600),(910,600),(790,230)])
def S3(): return p('shrub_03','shrub_03','shrub_03_Alpha',[(135,490),(415,220),(580,490),(620,800),(145,810)])
def IS(): return p('island_tree_01','island_tree_01_leaves','island_tree_01_leaves_alpha',[(80,220),(260,220),(600,220),(85,820),(290,820)])
def FIR(): return p('fir_tree_01','fir_tree_01_twig','fir_tree_01_twig_alpha',[(490,640),(845,700,-12),(830,220),(310,230),(565,350)])
def PIN(): return p('pine_tree_01','pine_tree_01_twig','pine_tree_01_twig_alpha',[(125,220,0,(30,40,248,458)),(820,420,-68,(672,340,960,530))])
K=dict(
 olive=lambda:sheet('olive',bark('island_tree_01:island_tree_01_branches',.95,.55),[leafy(i,S2(),dict(n=26+i*3,ln=.16,side=7,sp=.75,la=.75,tint=(.95,1,.82),wood=(120,110,96),old=.05)) for i in(1,2,3)]),
 holm=lambda:sheet('holm',bark('jolcham_oak_bark_01',.95,.5),[leafy(i,IS(),dict(n=36,ln=.145,side=9,sp=.85,la=.95,tint=(.62,.72,.62),old=.04,oldc=(1.3,1.1,.7),wood=(84,74,62))) for i in(4,5,6)]),
 oak=lambda:sheet('oak',bark('bark_brown_02',1.05,.55),[leafy(i,oak(IS()),dict(n=25,ln=.2,side=7,sp=.9,la=.85,tint=(.92,.98,.8),old=.12,oldc=(1.35,1,.6))) for i in(7,8,9)]),
 hazel=lambda:sheet('hazel',bark('knotted_pine_bark',1.2,.8),[leafy(i,S3(),dict(n=17,ln=.2,side=6,sp=.85,la=1.1,tint=(.78,.84,.66),old=.1,oldc=(1.25,1.,.6),wood=(110,88,62))) for i in(10,11,12)]),
 birch=lambda:sheet('birch',bark('knotted_pine_bark',1,1,birch),[leafy(i,S1(),dict(n=23,ln=.115,side=8,sp=.7,droop=.18,la=1.05,tint=(.92,.92,.72),w=7,old=.14,wood=(70,48,38))) for i in(13,14,15)]),
 willow=lambda:sheet('willow',bark('bark_willow',1,.8),[leafy(i,S2(),dict(n=30,ln=.19,side=6,sp=.42,len=.55,la=.5,tint=(.95,1.06,.66),old=.07,w=7,wood=(122,112,66))) for i in(16,17,18)]),
 spruce=lambda:sheet('spruce',bark('tree_bark_03',.62,.35),[leafy(i,FIR(),dict(n=13,ln=.3,side=7,sp=.95,len=.45,la=.55,tint=(.95,1.02,.95),w=9,old=.02,wood=(80,62,46))) for i in(19,20,21)]),
 pine=lambda:sheet('pine',bark('pine_bark',1,.9),[leafy(i,PIN(),dict(n=8,ln=.34,side=5,sp=.7,len=.42,la=.45,tint=(1.,1.2,.85),w=12,old=.04,wood=(104,80,58))) for i in(22,23,24)]))
if __name__=='__main__':
    for k in sys.argv[2:] or K: K[k]()
