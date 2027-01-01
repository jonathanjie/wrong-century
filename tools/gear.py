# The sheet that shields, wood, leather, linen and hair are cut from: 4 x 4 tiles, colour plus a second picture holding
# surface direction (red, green) and roughness (blue). Emblems are drawn here, then chipped, scratched and dirtied.
# usage: gear.py <folder of Poly Haven 1k textures: weathered_brown_planks, rough_linen, brown_leather, wood_table_worn, thatch_roof_angled>
import sys,os,math,numpy as np; from PIL import Image,ImageDraw,ImageFilter
P=sys.argv[1]; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); N=512; rng=np.random.default_rng(7)
def load(n,mode='RGB',rot=0,crop=None):
    im=Image.open(f'{P}/{n}.jpg').convert(mode)
    if rot: im=im.rotate(rot,expand=True)
    if crop: im=im.crop(crop)
    return np.asarray(im.resize((N,N),Image.LANCZOS)).astype(float)/255
def noise(f,oct=4,sx=1,sy=1):
    o=np.zeros((N,N)); a=1; t=0
    for k in range(oct):
        w,h=max(2,int(f*sx*2**k)),max(2,int(f*sy*2**k)); im=Image.fromarray(rng.random((h,w)).astype('f4')).resize((N,N),Image.BICUBIC); o+=a*np.asarray(im); t+=a; a*=.55
    o/=t; return (o-o.min())/(o.max()-o.min())
def blur(a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(float)/255
step=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
Y,X=np.mgrid[0:N,0:N]/(N-1)*2-1; Y=-Y; RAD=np.hypot(X,Y)
planks=load('weathered_brown_planks_Diffuse',rot=90,crop=(0,0,620,1024)); plankH=load('weathered_brown_planks_Displacement','L',90,(0,0,620,1024))
wood=load('wood_table_worn_Diffuse',rot=90); leather=load('brown_leather_Diffuse'); leatherH=load('brown_leather_Displacement','L'); linenH=load('rough_linen_Displacement','L'); thatch=load('thatch_roof_angled_Diffuse','L',0,(0,0,700,1024)); thatchH=load('thatch_roof_angled_Displacement','L',0,(0,0,700,1024))
hexc=lambda h:np.array([(h>>16&255),(h>>8&255),h&255])/255.
def draw(fn):
    """fn(d,T) paints in white on black at 4x; T maps -1..1 to pixels"""
    k=N*3; im=Image.new('L',(k,k),0); fn(ImageDraw.Draw(im),lambda x,y:((x+1)/2*k,(1-y)/2*k)); return np.asarray(im.resize((N,N),Image.LANCZOS)).astype(float)/255
def poly(*p): return lambda d,T:d.polygon([T(*q) for q in p],fill=255)
def ring(r0,r1,x=0,y=0):
    def f(d,T): d.ellipse([*T(x-r1,y+r1),*T(x+r1,y-r1)],fill=255); d.ellipse([*T(x-r0,y+r0),*T(x+r0,y-r0)],fill=0)
    return f
def normal(h,s):
    gy,gx=np.gradient(h); return np.clip(.5-gx*s*.5,0,1),np.clip(.5+gy*s*.5,0,1)
tiles={}
def put(i,c,h,r,s=14): tiles[i]=(np.clip(c,0,1),h,np.clip(r,0,1)*np.ones((N,N)),s)
def shield(i,base,layers,wear=.5,edge=None,boss=0,glued=False):
    """painted boards (or hide over boards): layers are (mask, colour)"""
    c=np.ones((N,N,3))*hexc(base); brush=noise(5,5,8,1)
    thick=np.zeros((N,N))
    for m,col in layers: m=m*(.86+.14*noise(40,2)); c=c*(1-m[...,None])+hexc(col)*m[...,None]; thick+=m*.12
    c*=(.78+.34*brush)[...,None]
    e=edge if edge is not None else RAD; n=noise(9,5); fine=noise(36,4); seam=1-step(.18,.42,plankH)
    chip=step(.0,.05,n*.42+fine*.4-(.66-.13*wear)+.13*step(.62,1.0,e)+(.02 if glued else .07)*seam)
    scr=np.zeros((N,N)); k=N*2; im=Image.new('L',(k,k),0); d=ImageDraw.Draw(im)
    for _ in range(int(34*wear+10)):
        x,y=rng.random(2)*k; a=rng.normal(1.1,.7); L=rng.random()**2*k*.32+14; d.line([x,y,x+math.cos(a)*L,y+math.sin(a)*L],fill=int(110+rng.random()*145),width=int(rng.integers(1,4)))
    scr=np.asarray(im.resize((N,N),Image.LANCZOS)).astype(float)/255; chip=np.maximum(chip,scr*.8)
    bare=planks*1.25 if not glued else leather*np.array([1.7,1.9,2.3]); halo=blur(chip,3)*(1-chip); c*=(1-.4*halo)[...,None]; c=c*(1-chip[...,None])+bare*chip[...,None]
    lum=c.mean(-1,keepdims=True); c=lum+(c-lum)*.82
    grime=.55*step(.45,.9,noise(3,5))+.5*step(.72,1.02,e)+(.35*step(boss+.2,boss,RAD) if boss else 0); c=c*(1-.55*np.clip(grime,0,1)[...,None])+hexc(0x2a2118)*.3*np.clip(grime,0,1)[...,None]
    drip=step(.6,.9,noise(3,4,10,1)); c*=(1-.2*drip)[...,None]
    h=plankH*(.25 if glued else .55)+.16*(1-chip)+thick*.5-.15*scr+.07*fine; put(i,c,h,.62+.25*chip+.12*grime-.1*(1-chip)*brush,11)
star=lambda n,r0,r1,w,x=0,y=0,a0=0:lambda d,T:[d.polygon([T(x+r0*math.cos(a-w),y+r0*math.sin(a-w)),T(x+r1*math.cos(a),y+r1*math.sin(a)),T(x+r0*math.cos(a+w),y+r0*math.sin(a+w))],fill=255) for a in(a0+k/n*2*math.pi for k in range(n))] and None
both=lambda *F:lambda d,T:[f(d,T) for f in F] and None
def curve(pts,w0,w1):
    """tapering stroke through points (Catmull-Rom)"""
    def f(d,T):
        q=[pts[0],*pts,pts[-1]]; out=[]
        for i in range(1,len(q)-2):
            for s in range(24):
                t=s/24; out.append([.5*(2*q[i][j]+(q[i+1][j]-q[i-1][j])*t+(2*q[i-1][j]-5*q[i][j]+4*q[i+1][j]-q[i+2][j])*t*t+(3*q[i][j]-q[i-1][j]-3*q[i+1][j]+q[i+2][j])*t**3) for j in(0,1)])
        for k,(x,y) in enumerate(out):
            w=w0+(w1-w0)*k/len(out); d.ellipse([*T(x-w,y+w),*T(x+w,y-w)],fill=255)
    return f
mir=lambda P:[(-x,y) for x,y in P]
# 0 Spartan lambda on bronze-red
shield(0,0x8e1f1a,[(draw(poly((-.06,.66),(.1,.66),(.62,-.55),(.40,-.55),(.02,.38),(-.37,-.55),(-.6,-.55))),0xe2d3ac),(draw(ring(.80,.845)),0xd9c69a)],.45)
# 1 Carthage: crescent over disc, palm-green border
shield(1,0xd8c9a2,[(draw(ring(.76,.97)),0x4d2b63),(draw(both(lambda d,T:d.ellipse([*T(-.44,.42),*T(.44,-.46)],fill=255),lambda d,T:d.ellipse([*T(-.38,.62),*T(.38,-.14)],fill=0))),0x4d2b63),(draw(lambda d,T:d.ellipse([*T(-.19,.42),*T(.19,.04)],fill=255)),0x9c3a24)],.5)
# 2 Macedonian star
shield(2,0x274a7e,[(draw(star(16,.14,.66,.16)),0xd8b65e),(draw(ring(0,.13)),0xd8b65e),(draw(ring(.74,.79)),0xd8b65e),(draw(lambda d,T:[d.pieslice([*T(.87*math.cos(a)-.1,.87*math.sin(a)+.1),*T(.87*math.cos(a)+.1,.87*math.sin(a)-.1)],0,360,fill=255) for a in(k/8*2*math.pi for k in range(8))] and None),0xc9a24e)],.4)
# 3 huscarl: four curving arms
def arms(d,T):
    for k in range(4):
        p=[]; 
        for s in range(40): a=k*math.pi/2+s/39*1.0; r=.1+s/39*.9; p.append((r*math.cos(a),r*math.sin(a)))
        for s in range(39,-1,-1): a=k*math.pi/2+.78+s/39*1.0; r=.1+s/39*.9; p.append((r*math.cos(a),r*math.sin(a)))
        d.polygon([T(*q) for q in p],fill=255)
shield(3,0xb98a35,[(draw(arms),0x7d2a20)],.72,boss=.22)
# 4 scutum: wings and thunderbolt
W=[]
for s in(1,-1):
    for k in range(5): W.append(curve([(s*.12,.16+k*.05),(s*(.42+.05*k),.26+k*.1),(s*(.74-.03*k),.5+k*.085)],.035,.008)); W.append(curve([(s*.12,-.16-k*.05),(s*(.42+.05*k),-.26-k*.1),(s*(.74-.03*k),-.5-k*.085)],.035,.008))
    W+=[curve([(s*.3,0),(s*.5,.07),(s*.62,-.06),(s*.86,.0)],.03,.012),poly((s*.82,.06),(s*.95,0),(s*.82,-.06))]
border=np.maximum(np.abs(X)**1,np.abs(Y)*1.0)
shield(4,0x8a211a,[(draw(both(*W)),0xd8b152),(step(.87,.885,border)*(1-step(.915,.93,border)),0xd8b152)],.5,edge=np.maximum(np.abs(X),np.abs(Y)),glued=True)
# 5 Celtic: whirling trumpets
C=[]
for s in(1,-1): C+=[curve([(0,s*.3),(s*.5,s*.36),(s*.62,s*.62),(s*.2,s*.78),(-s*.14,s*.64),(s*.06,s*.5)],.075,.03),curve([(0,s*.3),(-s*.55,s*.3),(-s*.68,s*.62),(-s*.45,s*.74)],.06,.02)]
shield(5,0x3d6650,[(draw(both(*C)),0xd9c48b),(draw(ring(.9,.95)),0xa23a28)],.66)
# 6 Norman wavy cross and roundels
def wavy(d,T):
    for k in range(4):
        a=k*math.pi/2+math.pi/4; q=[(r*math.cos(a+.13*math.sin(r*9)),r*math.sin(a+.13*math.sin(r*9))) for r in np.linspace(.1,.95,30)]
        for x,y in q: d.ellipse([*T(x-.055,y*.72+.25+.035),*T(x+.055,y*.72+.25-.035)],fill=255)
shield(6,0x2c4c77,[(draw(wavy),0xdcd0ac),(draw(both(*[ring(0,.085,x,y) for x,y in((0,.72),(0,-.25),(.6,.25),(-.6,.25),(0,-.62))])),0xb0402c)],.6,edge=np.maximum(np.abs(X),np.abs(Y)))
# 7 knight: pale cross on red
shield(7,0x8f2a1f,[(draw(both(poly((-.1,.98),(.1,.98),(.1,-.98),(-.1,-.98)),poly((-.98,.42),(.98,.42),(.98,.26),(-.98,.26)),*[poly((x-.17,y-.1),(x+.17,y-.1),(x+.17,y+.1),(x-.17,y+.1)) for x,y in((0,.85),(.85,.34),(-.85,.34))])),0xe0d5b8)],.5,edge=np.maximum(np.abs(X),np.abs(Y)))
# 15 medieval commander: gold lion-less bend with lozenges
shield(15,0xb98f2f,[(draw(poly((-.98,.98),(-.5,.98),(.98,-.5),(.98,-.98),(.6,-.98),(-.98,.5))),0x8f211c),(draw(both(*[poly((x,y+.14),(x+.09,y),(x,y-.14),(x-.09,y)) for x,y in((.5,.55),(-.5,-.3),(.72,.2),(-.2,-.62))])),0x8f211c)],.3,edge=np.maximum(np.abs(X),np.abs(Y)))
# 8, 9 wicker: osiers threaded through upright rods sewn into hide
def wicker(i,a,bcol,band,bandc):
    nu,nv=17,46; u=(X+1)/2*nu; v=(Y+1)/2*nv; row=np.floor(v); col=u+.5*(row%2); over=np.cos(col*math.pi*2)*.5+.5; rod=np.sqrt(np.clip(1-((v%1)*2-1)**2,0,1)); stake=np.sqrt(np.clip(1-(((u+.25)%.5)*4-1)**2,0,1))*.35
    h=rod*(.35+.65*over); low=h<stake; h=np.maximum(h,stake); tone=.68+.5*np.asarray(Image.fromarray(rng.random((nv,7)).astype('f4')).resize((N,N),Image.NEAREST))[::-1]; fib=noise(30,3,1,3)
    c=hexc(a)*(tone*(.75+.4*fib)*(.25+.85*h))[...,None]; c[low]=(hexc(bcol)*(.35+.6*h[...,None]*fib[...,None]))[low]
    B=np.zeros((N,N)); 
    for y in band: B=np.maximum(B,step(.05,.04,np.abs(Y-y)))
    st=step(.3,.6,np.sin(X*90))*B*step(.022,.016,np.abs(np.abs(Y[...,None]-np.array(band)).min(-1)-.028)); c=c*(1-B[...,None])+hexc(bandc)*(.6+.5*leatherH)[...,None]*B[...,None]; c=c*(1-st[...,None])+hexc(0xcbb98c)*st[...,None]; h=h*(1-B)+(.85+.1*st+.15*leatherH)*B
    c*=(1-.45*step(.5,.95,noise(3,5)))[...,None]; c*=(1-.35*step(.75,1,np.maximum(np.abs(X),np.abs(Y))))[...,None]; put(i,c,h,.72-.12*h,9)
wicker(8,0xb08d54,0x6a4a2a,(-.93,-.35,.35,.93),0x5c3a22); wicker(9,0x8c2f3c,0xb8923f,(-.93,-.62,-.31,0,.31,.62,.93),0xc19a3e)
# 10 back of a shield; 11 oiled wood; 12 leather, 13 linen, 14 hair: these four are pale so the part's own colour tints them
put(10,planks*.95*(1-.4*step(.5,1,noise(4,4)))[...,None],plankH+.1*noise(40,2),.85,10)
g=wood.mean(-1); g=(g-g.mean())/g.std(); fib=noise(4,6,14,1); put(11,(wood/wood.mean((0,1))*.35+.65)*np.clip(.72+.1*g+.38*(fib-.5)+.06*noise(70,1,1,.1),.1,1.2)[...,None]*np.array([1,.97,.92]),fib*.7+.3*noise(60,2,4,.3),.5+.3*fib,6)
l=leather.mean(-1); l=l/l.mean(); w=noise(4,5); put(12,(np.clip(l,.5,1.5)*(.62+.34*w))[...,None]*np.array([1,.98,.95]),leatherH*.5+.4*blur(l*.5,1)+.2*w,.5+.3*w,7)
s=noise(3,5); q=np.abs(((X*8)%2)-1)**.3; put(13,((.74+.26*linenH)*(.8+.22*s)*(1-.14*step(.45,1.05,noise(4,5))))[...,None]*np.array([1,.975,.92]),linenH*.5+.2*s,.93,9)
t=.5*thatch/thatch.mean()+.5*noise(3,5,40,1)*1.6; put(14,(np.clip(.12+.55*t*(.45+1.1*thatchH),.06,1.1))[...,None]*np.ones(3),.6*thatchH+.6*noise(4,4,40,1),.62,12)
C=np.zeros((N*4,N*4,3)); M=np.zeros((N*4,N*4,3))
for i,(c,h,r,s) in tiles.items():
    y,x=i//4*N,i%4*N; C[y:y+N,x:x+N]=c; a,b=normal(h,s); M[y:y+N,x:x+N]=np.stack([a,b,r],-1)
sv=lambda a,f,z=None,**k:(lambda im:(im.resize((z,z),Image.LANCZOS) if z else im).save(O+f,**k))(Image.fromarray((np.clip(a,0,1)*255).round().astype('u1')))
sv(C,'gear_c.webp',quality=82,method=6); sv(M,'gear_n.jpg',1536,quality=82,subsampling=0)
