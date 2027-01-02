# AH-64 attack helicopter, modelled from scratch for this game: no outside model or picture is used.
# usage: python3 tools/apache.py model <hi|lo> <work folder>      shapes and texture layout, kept as a .blend
#        python3 tools/apache_paint.py <hi|lo> <work folder>      contact shade, paint, panel lines, rivets, dirt; writes the pictures into assets/
#        python3 tools/apache.py pack  <work folder>              writes assets/apache.js
# Everything is written in real metres around the rotor mast: x to the left, y up from the ground, z forward. apache.py scales it to the game at the end.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,bmesh,numpy as np,math,json
from common import arrays,b64
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
STEP,LV,WORK=(sys.argv[1],*(['-',sys.argv[2]] if sys.argv[1]=='pack' else sys.argv[2:4])); HI=LV=='hi'
S=.88; HUB=(0,3.84,0); TAIL=(.42,3.36,-9.02); GUN=(0,.51,2.95); TADS=(0,1.19,5.0); STAB=(0,1.70,-8.72)
# surfaces
PAINT,DARK,STEEL,INSIDE,HOT,BLADE,RUBBER,CLOTH,HELM,VISOR,BRASSY,LENS,MISSILE,LIGHT,STRAP,WHITE,RED=range(17)
def q(h,l): return h if HI else l
parts=[] # node, mirrored, object
NODE='body'; MIR=False; FRAME=Matrix.Identity(4)
def node(n,mir=False,at=None): global NODE,MIR,FRAME; NODE,MIR=n,mir; FRAME=Matrix.Translation(at) if at else Matrix.Identity(4)
LINES=[]; KIT={'iter_frames','<genexpr>','add','box','beam','lathe','cyl','tube','extrude','skin','loft','wing','rivet'}
def iter_frames():
    f=sys._getframe(1)
    while f: yield f; f=f.f_back
TOB=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def add(V,F,mat,bev=0,seg=2,ang=48,M=None,lim=32):
    e=np.array([tuple(M@Vector(v)) if M else tuple(v) for v in V],float); c=e.mean(0); e=np.sort(np.ptp(e,axis=0))
    if not HI and(e[2]<.17 or e[1]<.035) and NODE not in('glass','rocket','barrel') and not(c[2]<-8.2 and .3<c[1]<1.5): return # too small for the light version
    me=bpy.data.meshes.new('p'); me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(f) for f in F]); bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bev and (HI or bev>=.05):
        E=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(lim)]
        bmesh.ops.bevel(bm,geom=E,offset=bev,segments=q(seg,1) if bev>=.015 else 1,profile=.5,affect='EDGES',clamp_overlap=True,harden_normals=False)
    X=TOB@(FRAME@M if M else FRAME); bm.transform(X); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True; p.material_index=mat
    me.set_sharp_from_angle(angle=math.radians(ang)); o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o)
    for i in range(17): me.materials.append(MATS[i])
    for p in me.polygons: p.material_index=mat
    LINES.append(next(f.f_lineno for f in iter_frames() if f.f_code.co_name not in KIT)); parts.append((NODE,MIR,o)); return
def rot(ax,deg): return Matrix.Rotation(math.radians(deg),4,ax)
def at(x,y,z): return Matrix.Translation((x,y,z))
def box(c,s,mat=PAINT,bev=.01,M=None,taper=None,seg=2):
    """taper: (kx,ky) size of the front (+z) end"""
    V=[]; kx,ky=taper or (1,1)
    for z in(-1,1):
        for x,y in((-1,-1),(1,-1),(1,1),(-1,1)): V.append((c[0]+x*s[0]/2*(kx if z>0 else 1),c[1]+y*s[1]/2*(ky if z>0 else 1),c[2]+z*s[2]/2))
    return add(V,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat,bev,seg,M=M)
def basis(p,r,up=(0,1,0)):
    d=(Vector(r)-Vector(p)); L=d.length; d.normalize(); u=Vector(up)
    if abs(d.dot(u))>.97: u=Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))
    a=u.cross(d).normalized(); b=d.cross(a); return Matrix(((a.x,b.x,d.x,p[0]),(a.y,b.y,d.y,p[1]),(a.z,b.z,d.z,p[2]),(0,0,0,1))),L
def beam(p,r,w,h,mat=PAINT,bev=.006,up=(0,1,0)): M,L=basis(p,r,up); return box((0,0,L/2),(w,h,L),mat,bev,M=M)
def lathe(P,mat=PAINT,n=24,o=(0,0,0),d=(0,0,1),ang=38,close=True):
    """P: [radius, distance along d]"""
    if not HI: n=min(n,12 if max(p[0] for p in P)>.18 else 7)
    M,_=basis(o,Vector(o)+Vector(d)); V=[];F=[]
    for r,t in P:
        for i in range(n): a=i/n*2*math.pi; V.append((r*math.cos(a),r*math.sin(a),t))
    for j in range(len(P)-1):
        for i in range(n): a=j*n+i; b=j*n+(i+1)%n; F.append((a,b,b+n,a+n))
    if close:
        if P[0][0]>1e-4: F.append(tuple(range(n))[::-1])
        if P[-1][0]>1e-4: F.append(tuple((len(P)-1)*n+i for i in range(n)))
    return add(V,F,mat,ang=ang,M=M)
def cyl(p,r,ra,rb=None,mat=PAINT,n=14,bev=0):
    rb=ra if rb is None else rb; d=Vector(r)-Vector(p); L=d.length; e=bev if HI else 0
    P=[(ra-e,0),(ra,e),(rb,L-e),(rb-e,L)] if e else [(ra,0),(rb,L)]; return lathe(P,mat,q(n,max(5,n//2)),p,d/L)
def tube(path,r,mat=DARK,n=8):
    P=[Vector(p) for p in path]; n=q(n,4); V=[];F=[]; a=None
    for i,p in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized()
        if a is None: a=t.cross(Vector((0,1,0)) if abs(t.y)<.9 else Vector((1,0,0))).normalized()
        a=(a-t*a.dot(t)).normalized(); b=t.cross(a)
        for k in range(n): c=k/n*2*math.pi; V.append(p+(a*math.cos(c)+b*math.sin(c))*r)
    for i in range(len(P)-1):
        for k in range(n): x=i*n+k; y=i*n+(k+1)%n; F.append((x,y,y+n,x+n))
    F+=[tuple(range(n))[::-1],tuple((len(P)-1)*n+k for k in range(n))]; return add(V,F,mat)
def arc(pts,n=8):
    """smooth curve through points"""
    n=q(n,3); P=[np.array(p,float) for p in pts]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; out=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,n,endpoint=False): a,b,c,d=P[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return out+[P[-2]]
def extrude(poly,w,axis='x',at0=0,mat=PAINT,bev=.008,seg=2):
    """outline in the other two axes (x: z,y / y: x,z / z: x,y), thickness w centred on at0"""
    n=len(poly); f={'x':lambda a,b,t:(t,b,a),'y':lambda a,b,t:(a,t,b),'z':lambda a,b,t:(a,b,t)}[axis]; V=[f(a,b,at0+s*w/2) for s in(-1,1) for a,b in poly]
    return add(V,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat,bev,seg)
def pchip(x,y,X):
    x=np.array(x,float); y=np.array(y,float); h=np.diff(x); d=np.diff(y)/h; m=np.zeros(len(x)); m[0],m[-1]=d[0],d[-1]
    for i in range(1,len(x)-1):
        if d[i-1]*d[i]>0: a,b=2*h[i]+h[i-1],h[i]+2*h[i-1]; m[i]=(a+b)/(a/d[i-1]+b/d[i])
    i=np.clip(np.searchsorted(x,X)-1,0,len(h)-1); t=(X-x[i])/h[i]; return (1+2*t)*(1-t)**2*y[i]+t*(1-t)**2*h[i]*m[i]+t*t*(3-2*t)*y[i+1]+t*t*(t-1)*h[i]*m[i+1]
def ring(pts,k):
    """closed outline with each corner rounded: pts [x,y,radius]"""
    out=[]; n=len(pts)
    for i in range(n):
        p=np.array(pts[i][:2],float); a=np.array(pts[i-1][:2],float)-p; b=np.array(pts[(i+1)%n][:2],float)-p; la,lb=np.linalg.norm(a),np.linalg.norm(b); r=min(pts[i][2],la*.49,lb*.49)
        A=p+a/max(la,1e-9)*r; B=p+b/max(lb,1e-9)*r
        for t in np.linspace(0,1,k+1): out.append((1-t)**2*A+2*t*(1-t)*p+t*t*B)
    return out
def skin(rows,mat=PAINT,ang=38,cap=(True,True),bev=0):
    """rows: list of rings of 3D points, all the same length"""
    n=len(rows[0]); V=[p for r in rows for p in r]; F=[]
    for j in range(len(rows)-1):
        for i in range(n): a=j*n+i; b=j*n+(i+1)%n; F.append((a,b,b+n,a+n))
    if cap[0]: F.append(tuple(range(n)))
    if cap[1]: F.append(tuple((len(rows)-1)*n+i for i in range(n))[::-1])
    return add(V,F,mat,bev,ang=ang)
def loft(st,mat=PAINT,step=.28,x0=0,k=3,cap=(True,True),ang=38,tip=(0,0)):
    """st: [z, [x,y,r]...] right half or whole outline as given by sym; stations are joined by smooth curves. tip: rounds the two ends off over this length"""
    st=sorted(st,key=lambda s:s[0]); z=[s[0] for s in st]; A=np.array([[c for p in s[1] for c in p] for s in st]); Z=[]
    for a,b in zip(z,z[1:]): Z+=list(np.linspace(a,b,max(1,round((b-a)/(step if HI else step*2.5))),endpoint=False))
    Z.append(z[-1]); Z=np.array(Z); C=np.stack([pchip(z,A[:,j],Z) for j in range(A.shape[1])],1); rows=[]
    R=[[ (x+x0,y,zz) for x,y in ring(c.reshape(-1,3),q(k,1))] for zz,c in zip(Z,C)]
    def end(r,dz,L):
        r=np.array(r); c=r.mean(0); out=[]; m=q(3,1)
        for i in range(1,m+1): a=i/m*math.pi/2; f=max(.02,math.cos(a)); w=r.copy(); s=np.maximum(0,1-L*(1-math.cos(a))/np.maximum(np.linalg.norm(r-c,axis=1),1e-6)); w=c+(r-c)*s[:,None]; w[:,2]=r[0][2]+dz*L*math.sin(a); out.append([tuple(p) for p in w])
        return out
    if tip[0]: R=end(R[0],-1,tip[0])[::-1]+R
    if tip[1]: R=R+end(R[-1],1,tip[1])
    return skin(R,mat,ang,cap)
def sym(*h): return [(x,y,r) for x,y,r in h]+[(-x,y,r) for x,y,r in h[::-1]] # right half, top to bottom
def rbox(cx,cy,w,h,r): return [(cx+w,cy+h,r),(cx+w,cy-h,r),(cx-w,cy-h,r),(cx-w,cy+h,r)]
def foil(n,t=.12):
    """aerofoil outline: chord 0..1 from the nose, thickness share t"""
    a=np.linspace(0,math.pi,n); x=(1-np.cos(a))/2; y=5*t*(.2969*np.sqrt(x)-.126*x-.3516*x**2+.2843*x**3-.1015*x**4); return [(u,v) for u,v in zip(x,y)]+[(u,-v) for u,v in zip(x[-2:0:-1],y[-2:0:-1])]
def wing(secs,mat=PAINT,n=10,ang=50,tip=True):
    """secs: [nose point, chord vector, thickness direction, thickness share]"""
    f0=foil(q(n,5)); rows=[]
    if tip:
        o,c,t,k=secs[-1]; o0=np.array(secs[-2][0],float); d=np.array(o,float)-o0; d/=np.linalg.norm(d); c=np.array(c,float); L=np.linalg.norm(c); secs=secs+[(np.array(o)+d*k*L*.35+c*.02,c*.96,t,k*.72),(np.array(o)+d*k*L*.5+c*.05,c*.88,t,k*.25)]
    for o,c,t,k in secs: o,c,t=(np.array(v,float) for v in(o,c,t)); L=np.linalg.norm(c); rows.append([tuple(o+c*u+t*v*L) for u,v in foil(q(n,5),k)])
    return skin(rows,mat,ang)
def rivet(p,d,r=.012,mat=PAINT):
    if HI: lathe([(r,0),(r*.8,r*.5),(r*.3,r*.7)],mat,6,p,d)

def build():
    global FRAME
    # ---- main body: slab sides with soft corners, thinning into the boom
    node('body')
    st=[(4.86,sym((.20,1.52,.10),(.27,1.40,.08),(.27,1.00,.08),(.20,.90,.08))),
        (4.5,sym((.30,1.72,.10),(.40,1.52,.10),(.40,.94,.10),(.28,.83,.10))),
        (4.0,sym((.36,1.88,.10),(.49,1.62,.12),(.50,.92,.12),(.34,.78,.12))),
        (3.2,sym((.50,1.93,.10),(.58,1.72,.12),(.59,.92,.14),(.40,.74,.12))),
        (2.3,sym((.55,2.02,.10),(.62,1.80,.12),(.63,.92,.14),(.42,.72,.12))),
        (1.4,sym((.56,2.16,.10),(.63,1.92,.12),(.64,.94,.14),(.44,.72,.12))),
        (.5,sym((.56,2.34,.10),(.64,2.05,.14),(.65,.96,.14),(.45,.74,.12))),
        (-.8,sym((.50,2.42,.12),(.62,2.10,.16),(.62,1.0,.16),(.42,.78,.14))),
        (-2.0,sym((.40,2.36,.14),(.54,2.06,.18),(.54,1.08,.18),(.34,.88,.14))),
        (-3.0,sym((.26,2.22,.14),(.43,1.98,.18),(.43,1.20,.18),(.25,1.02,.14))),
        (-4.0,sym((.18,2.12,.12),(.345,1.92,.16),(.345,1.30,.16),(.20,1.14,.12))),
        (-6.0,sym((.15,2.07,.11),(.285,1.90,.14),(.285,1.42,.14),(.17,1.28,.11))),
        (-7.9,sym((.12,2.04,.09),(.225,1.90,.11),(.225,1.54,.11),(.13,1.43,.09))),
        (-8.9,sym((.07,2.02,.06),(.14,1.92,.08),(.14,1.64,.08),(.08,1.56,.06)))]
    loft(st,PAINT,.30,k=4,tip=(.08,.10))
    # ---- transmission and engine-deck fairing
    st=[(.66,sym((.30,2.99,.10),(.44,2.86,.10),(.50,2.3,.05),(.50,2.0,.02))),
        (.2,sym((.36,3.05,.10),(.48,2.90,.12),(.55,2.35,.05),(.55,2.0,.02))),
        (-.7,sym((.34,3.05,.12),(.46,2.88,.14),(.55,2.4,.08),(.55,2.0,.02))),
        (-1.7,sym((.28,2.92,.12),(.40,2.76,.14),(.50,2.36,.08),(.46,2.0,.02))),
        (-2.7,sym((.20,2.66,.10),(.31,2.54,.12),(.38,2.26,.08),(.36,1.95,.02))),
        (-3.9,sym((.10,2.22,.05),(.16,2.16,.06),(.2,2.05,.05),(.2,1.85,.02)))]
    loft(st,PAINT,.28,k=4,tip=(.05,.02))
    loft([(-.56,sym((.14,3.14,.06),(.22,3.10,.06),(.30,2.96,.05),(.30,2.8,.02))),(-.1,sym((.2,3.24,.06),(.27,3.19,.06),(.36,3.0,.05),(.36,2.8,.02))),(.36,sym((.14,3.18,.06),(.22,3.12,.06),(.32,2.98,.05),(.32,2.8,.02)))],PAINT,.2,tip=(.12,.12)) # collar round the mast
    # drive shaft cover along the boom, in sections
    for a,b in((-3.72,-5.0),(-5.03,-6.4),(-6.43,-7.75)): loft([(b,sym((.05,2.17,.04),(.085,2.13,.04),(.10,2.0,.01),(.10,1.95,.01))),(a,sym((.055,2.20,.04),(.09,2.16,.04),(.11,2.0,.01),(.11,1.95,.01)))],PAINT,.7,k=2)
    # ---- cheeks: the electronics bays on both sides
    node('body',True)
    loft([(4.52,rbox(.44,1.14,.05,.20,.05)),(4.15,rbox(.53,1.14,.16,.27,.09)),(3.5,rbox(.62,1.13,.26,.315,.10)),(2.4,rbox(.66,1.12,.29,.33,.10)),(1.5,rbox(.66,1.12,.28,.33,.10)),(1.12,rbox(.64,1.12,.24,.30,.10)),(.86,rbox(.58,1.12,.10,.22,.06))],PAINT,.2,tip=(.06,.03))
    # ---- engines
    X=1.02; Y=2.40
    def nac(z,w,h,r=.17,dy=0,dx=0): return (z,rbox(X+dx,Y+dy,w,h,r))
    loft([nac(.60,.315,.335,.24),nac(.45,.355,.385,.2),nac(.1,.37,.415,.17),nac(-.7,.37,.42,.16),nac(-1.25,.35,.40,.15),nac(-1.62,.30,.36,.12,0,.02)],PAINT,.14,cap=(True,False),tip=(0,0))
    # intake: lip, dark throat, and the gearbox bullet that stands in front of it
    def sq(w,h,r,z,dx=0): return [(x,y,z) for x,y in ring(rbox(X+dx,Y,w,h,r),q(4,2))]
    skin([sq(.315,.335,.24,.60),sq(.305,.325,.23,.64),sq(.285,.305,.22,.655),sq(.265,.285,.20,.63),sq(.25,.27,.19,.4),sq(.24,.26,.19,.15)],PAINT,60,(False,False))
    add([(X-.3,Y-.3,.2),(X+.3,Y-.3,.2),(X+.3,Y+.3,.2),(X-.3,Y+.3,.2),(X-.3,Y-.3,.17),(X+.3,Y-.3,.17),(X+.3,Y+.3,.17),(X-.3,Y+.3,.17)],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],INSIDE)
    lathe([(.17,0),(.175,.45),(.165,.62),(.13,.74),(.08,.81),(.03,.84),(0,.845)],PAINT,q(20,10),(X-.02,Y-.06,.15));
    beam((X-.15,Y-.1,.52),(.52,Y-.12,.42),.13,.20,PAINT,.03)
    if HI:
        for i in range(6): a=i*math.pi/3+.5; cyl((X-.02+.168*math.cos(a),Y-.06+.168*math.sin(a),.78),(X-.02+.15*math.cos(a),Y-.06+.15*math.sin(a),.80),.012,.012,STEEL,6)
    box((.62,2.36,-.55),(.5,.40,1.9),PAINT,.05); box((.66,2.62,-.5),(.5,.05,1.35),PAINT,.015) # shoulder between engine and fairing, with its walkway
    # exhaust: three flat ducts that spread the hot air, dark and finned inside
    for j,(dy,a,h) in enumerate(((.25,10,.105),(0,15,.105),(-.25,10,.105))):
        M=at(X+.01,Y+dy*.9,-1.45)@rot('Y',180+(-a))@rot('X',-dy*26); W=.255; L=.86+(.06 if j==1 else 0)
        def R(w,hh,z,r): return [tuple(M@Vector((x,y,z))) for x,y in ring(rbox(0,0,w,hh,r),2)]
        skin([R(W*.92,h*.95,0,.03),R(W,h,.25,.035),R(W*1.03,h*1.06,L,.035),R(W*1.0,h*.99,L+.012,.03),R(W*.93,h*.86,L+.004,.028),R(W*.9,h*.8,L-.3,.02)],HOT,50,(True,True))
        for i in range(q(7,4)):
            x=(i+.5-q(7,4)/2)*W*1.8/q(7,4); add([tuple(M@Vector(v)) for v in((x-.006,-h*.9,L-.28),(x+.006,-h*.9,L-.28),(x+.006,h*.9,L-.28),(x-.006,h*.9,L-.28),(x-.006,-h*.9,L-.02),(x+.006,-h*.9,L-.02),(x+.006,h*.9,L-.02),(x-.006,h*.9,L-.02))],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],STEEL)
    loft([(-2.12,rbox(X+.10,Y,.17,.30,.05)),(-1.55,rbox(X+.03,Y,.24,.33,.08))],HOT,.3,k=2)
    skin([[(x,y,-1.62) for x,y in ring(rbox(X+.02,Y,.30,.36,.12),q(4,2))],[(x,y,-1.66) for x,y in ring(rbox(X+.03,Y,.28,.345,.1),q(4,2))]],HOT,50,(True,True))
    lathe([(.025,0),(.03,.05),(.055,.07),(.07,.1)],DARK,8,(X-.16,Y+.37,-.9),(0,1,0)) # drain and vent
    # ---- stub wings with their flap line and tip lights
    wing([[(.55,1.50,1.10),(0,-.01,-1.12),(0,1,0),.19],[(1.7,1.50,1.07),(0,-.01,-1.07),(0,1,0),.18],[(2.66,1.50,1.02),(0,-.01,-1.00),(0,1,0),.17]],PAINT,12)
    box((2.74,1.515,.80),(.05,.07,.16),LIGHT,.02); box((2.73,1.50,.2),(.04,.05,.28),PAINT,.01)
    for x in(1.05,2.15): box((x,1.455,.08),(.05,.09,.16),PAINT,.012)
    # four pylons
    for x,w in((1.70,.12),(2.61,.12)):
        extrude([(1.42,1.45),(.12,1.45),(.22,1.32),(.38,1.25),(1.2,1.25),(1.36,1.31)],w,'x',x,PAINT,.02,3)
        for z in(.55,1.05):
            for s in(-1,1): beam((x+s*.03,1.30,z),(x+s*.12,1.20,z),.03,.05,STEEL,.005)
    # ---- landing gear: arm trailing from the belly, shock strut, brake, tyre
    cyl((.35,.92,2.10),(.74,.92,2.10),.075,None,DARK,14,.01); tube([(.62,.92,2.10),(.74,.78,1.96),(.80,.50,1.64),(.80,.36,1.50)],.062,PAINT,12); beam((.80,.52,1.66),(.80,.33,1.47),.11,.15,PAINT,.03)
    cyl((.70,1.24,1.36),(.77,.80,1.43),.062,None,PAINT,14,.008); cyl((.77,.80,1.43),(.80,.44,1.49),.038,None,STEEL,12); cyl((.765,.84,1.425),(.772,.78,1.433),.07,None,DARK,12,.008)
    cyl((.78,.33,1.50),(1.12,.33,1.50),.035,None,STEEL,10)
    if HI:
        for s in(-1,1): tube(arc([(.74,1.1,1.40+s*.03),(.84,.9,1.46+s*.05),(.86,.6,1.54),(.84,.42,1.52+s*.02)],5),.009,DARK,6)
        for y in(.62,.50): tube([(.80,y,1.44),(.80,y-.06,1.36),(.80,y-.12,1.45)],.014,STEEL,6)
    tyre((1.0,.33,1.50),.33,.20)
    # steps and grab handles
    for z,y in((1.95,.98),(2.3,1.48)): tube([(.90,y,z-.1),(.985,y,z-.1),(.985,y,z+.1),(.90,y,z+.1)],.013,DARK,6)
    tube([(.60,2.46,.75),(.66,2.58,.72),(.66,2.58,.48),(.60,2.50,.45)],.012,DARK,6)
    # cooling louvres on the rear deck, each a tilted slat
    if HI:
        for i in range(7): z=-1.95-i*.085; x=.385-.0095*i*1.0; beam((x-.02,2.60-.027*i,z),(x+.045,2.40-.013*i,z-.015),.012,.06,DARK,.003,(0,0,1))
        for i in range(9): z=-.05-i*.10; beam((.735,2.648,z),(.545,2.648,z-.0),.05,.012,DARK,.003) # slatted walkway beside the engine
    lathe([(.05,0),(.05,.03),(.035,.035),(0,.036)],STEEL,12,(1.02,2.81,.12),(0,1,0)); tube([(1.14,2.80,-.15),(1.14,2.85,-.17),(1.14,2.85,-.33),(1.14,2.80,-.35)],.011,DARK,5)
    extrude([(.30,2.20),(-.5,2.20),(-.45,2.17),(.25,2.17)],.05,'x',1.405,PAINT,.006); extrude([(-.1,2.58),(-1.0,2.56),(-1.0,2.52),(-.1,2.54)],.03,'x',1.395,LIGHT,.004)
    for z in(.15,-.35,-.85): box((1.395,2.64,z),(.03,.035,.10),DARK,.005)
    box((.52,1.88,-1.3),(.05,.06,.5),PAINT,.01); tube([(.60,1.55,-.55),(.66,1.55,-.57),(.66,1.55,-.83),(.60,1.55,-.85)],.012,DARK,5); tube([(.50,1.70,-2.3),(.56,1.70,-2.32),(.55,1.70,-2.58),(.48,1.70,-2.6)],.012,DARK,5)
    # low-light formation strips in their frames: on the shoulders of the boom, above the exhaust deck, on the fin and along the cheeks
    for z0,z1 in((-3.55,-4.45),(-6.55,-7.35)):
        f=lambda z:float(np.interp(z,[-7.9,-6,-4,-3],[.165,.205,.255,.335])); h=lambda z:float(np.interp(z,[-7.9,-6,-4,-3],[2.005,2.025,2.055,2.14])); beam((f(z0),h(z0),z0),(f(z1),h(z1),z1),.105,.028,DARK,.005,(.6,.8,0)); beam((f(z0)+.005,h(z0)+.007,z0-.035),(f(z1)+.005,h(z1)+.007,z1+.035),.066,.030,LIGHT,.004,(.6,.8,0))
    beam((.962,1.30,3.30),(.966,1.30,2.62),.03,.085,DARK,.004); beam((.967,1.30,3.27),(.971,1.30,2.65),.03,.050,LIGHT,.003)
    # cheek bays: a framed cooling grille, hinges, latches and a pull handle on every door
    box((.945,1.13,2.28),(.03,.34,.40),DARK,.008)
    for i in range(q(8,5)): z=2.28+(i+.5)*(.36/q(8,5))-.18; beam((.962,.985,z),(.962,1.275,z),.030 if HI else .045,.014,PAINT,.003,(.6,0,.8))
    for y in(.965,1.295): beam((.958,y,2.07),(.958,y,2.49),.04,.026,PAINT,.005)
    for z in(2.07,2.49): beam((.958,.96,z),(.958,1.30,z),.026,.04,PAINT,.005,(1,0,0))
    if HI:
        for a,b in((1.42,1.84),(2.75,3.80)):
            for k_ in(.2,.8): z=a+(b-a)*k_; x=float(np.interp(z,[1.12,1.5,2.4,3.5,4.15],[.88,.94,.95,.88,.69])); box((x,1.385,z),(.022,.035,.10),DARK,.005); box((x+.004,.90,z),(.022,.055,.045),STEEL,.006)
        for z in(1.63,): tube([(.935,1.10,z-.08),(.985,1.10,z-.08),(.985,1.10,z+.08),(.935,1.10,z+.08)],.011,DARK,6)
    for z in(-3.4,-4.3,-5.2,-6.1,-7.0): box((.30-.028*(-z-4.3),1.40+.05*(-z-3.4)/1.0*.9,z),(.05,.02,.07),DARK,.004)
    box((.245,1.78,-6.9),(.02,.05,.8),LIGHT,.004)
    # ---- one-sided fittings
    node('body')
    # aft avionics bay vents, chaff box, antennas
    extrude([(-5.3,2.16),(-5.62,2.14),(-5.60,2.50),(-5.50,2.52)],.022,'x',0,PAINT,.006)
    box((0,2.10,-5.45),(.10,.05,.46),DARK,.012); extrude([(-4.02,2.16),(-4.34,2.15),(-4.42,2.42),(-4.30,2.44)],.03,'x',0,DARK,.006); box((0,2.15,-4.18),(.11,.05,.40),DARK,.012)
    extrude([(-3.25,.99),(-3.62,1.06),(-3.58,.74),(-3.46,.73)],.022,'x',0,PAINT,.006)
    extrude([(1.9,.74),(1.55,.74),(1.58,.47),(1.70,.46)],.022,'x',.0,PAINT,.006)
    lathe([(.15,0),(.15,.03),(.135,.07),(.08,.105),(0,.115)],HELM,18,(0,2.14,-4.78),(0,1,0)) # satellite dome
    tube([(-.30,1.86,-4.5),(-.40,1.88,-4.52),(-.42,1.885,-4.7),(-.375,1.875,-7.4),(-.36,1.87,-7.5),(-.22,1.86,-7.52)],.016,DARK,8) # long rail antenna
    for z in(-5.4,-6.4): cyl((-.24,1.86,z),(-.39+.018*(-z-5.4),1.877,z),.012,None,DARK,6)
    box((.265,1.68,-7.35),(.10,.24,.34),DARK,.012)
    if HI:
        for i in range(5):
            for j in range(6): cyl((.313,1.60+i*.042,-7.48+j*.052),(.318,1.60+i*.042,-7.48+j*.052),.016,None,INSIDE,6)
    # infrared jammer behind the mast: a straight drum of dark faceted glass between metal bars, flat cap, square foot
    J=(0,2.80,-1.62); up=(0,1,0); box((0,2.875,-1.62),(.30,.11,.32),DARK,.02)
    lathe([(.155,.12),(.165,.13),(.165,.165),(.150,.17)],DARK,16,J,up); lathe([(.140,.165),(.134,.365)],LENS,8,J,up,ang=12)
    for i in range(8): a=i*math.pi/4+(0 if HI else 9); cyl((.146*math.cos(a),J[1]+.165,J[2]+.146*math.sin(a)),(.140*math.cos(a),J[1]+.365,J[2]+.140*math.sin(a)),.0075,None,STEEL,5)
    lathe([(.145,.36),(.158,.365),(.158,.395),(.150,.402),(.06,.404),(.055,.418),(0,.42)],STEEL,16,J,up)
    # small exhaust of the auxiliary power unit, and air scoops on the deck
    lathe([(.085,0),(.085,.22),(.07,.225),(.065,.05)],HOT,14,(-.30,2.60,-2.45),(-.55,.62,-.55),60)
    for s in(-1,1): loft([(-1.28,sym((.05,3.04,.02),(.09,3.02,.03),(.1,2.9,.01),(.1,2.80,.01))),(-.98,sym((.07,3.11,.03),(.11,3.08,.03),(.12,2.95,.01),(.12,2.80,.01)))],PAINT,.3,x0=s*.2,k=2,tip=(.03,0))
    tube([(.10,2.10,-5.9),(.12,2.9,-6.05)],.008,DARK,5); cyl((.10,2.08,-5.9),(.102,2.16,-5.91),.02,None,DARK,8)
    box((0,2.335,-3.30),(.16,.05,.22),PAINT,.015); box((0,3.01,-1.05),(.12,.04,.16),PAINT,.012)
    for s in(-1,1): tube([(s*.16,3.03,-.75),(s*.16,3.09,-.77),(s*.15,3.06,-1.02),(s*.15,3.0,-1.04)],.011,DARK,5); tube([(s*.14,2.76,-2.15),(s*.14,2.82,-2.18),(s*.12,2.75,-2.42),(s*.12,2.69,-2.43)],.011,DARK,5)
    # missile warning eyes and threat antennas: nose, tail
    for s in(-1,1):
        lathe([(.055,0),(.055,.05),(.04,.075),(0,.085)],DARK,12,(s*.385,1.60,4.40),(s*.8,.1,.6)); lathe([(.05,0),(.05,.05),(.035,.07),(0,.08)],DARK,12,(s*.18,1.88,-8.5),(s*.9,.1,-.35)); lathe([(.06,0),(.06,.05),(.045,.07),(0,.075)],LENS,14,(s*.30,1.78,-7.95+.3),(s,.2,-.2))
    tail_end(); cockpit()
    # ---- nose fitting for the sensors
    node('body'); loft([(4.80,rbox(0,1.20,.20,.24,.08)),(4.98,rbox(0,1.19,.14,.14,.08))],DARK,.1,tip=(0,.02))
    lathe([(.15,0),(.15,.04),(.12,.06)],DARK,18,(0,1.55,4.72),(0,1,.18))
    # belly: gun bay, lights
    loft([(3.45,rbox(0,.74,.20,.06,.04)),(3.0,rbox(0,.73,.27,.08,.05)),(2.3,rbox(0,.74,.22,.05,.04))],PAINT,.3,tip=(.05,.05)); lathe([(.24,0),(.24,-.05),(.20,-.08)],DARK,24,(0,.68,2.95),(0,1,0))
    lathe([(.07,0),(.07,.05),(.05,.08),(0,.09)],LENS,14,(.0,.75,1.15),(0,-1,0)); lathe([(.05,0),(.05,.04),(.03,.06),(0,.065)],RED,12,(0,2.15,-3.45),(0,1,0))
    sensors(); gun(); hub(); blades(); tailrotor(); stab(); stores()

def tyre(c,r,w,n=40):
    x,y,z=c; k=w/.2; o=(x-w/2,y,z); R=r
    P=[(R*.55,.012*k),(R*.62,0),(R*.84,-.004*k),(R*.95,.02*k)]
    for a in(.055,.085,.115): P+= [(R*.995,a*k-.014*k),(R*.965,a*k-.010*k),(R*.965,a*k+.006*k),(R,a*k+.010*k)] if HI else [(R,a*k)]
    P+=[(R*.995,.150*k),(R*.95,.18*k),(R*.84,.204*k),(R*.62,.2*k),(R*.55,.188*k)]
    lathe(P,RUBBER,q(n,16),o,(1,0,0),50,True)
    for s in(-1,1):
        e=(x+s*w*.43,y,z); lathe([(R*.56,0),(R*.56,.012),(R*.50,.014),(R*.44,-.02),(R*.22,-.012),(R*.20,.03),(R*.12,.035),(0,.036)] if HI else [(R*.56,.01),(R*.44,-.02),(R*.2,.03),(0,.036)],PAINT,q(24,12),e,(s,0,0))
        if HI:
            for i in range(8): a=i*math.pi/4; p=(e[0]+s*.0,y+R*.36*math.cos(a),z+R*.36*math.sin(a)); cyl((p[0]-s*.02,p[1],p[2]),(p[0]-s*.002,p[1],p[2]),.012*r/.33,None,STEEL,6)

def tail_end():
    node('body')
    # the fin: swept, thick at the root
    wing([[(0,1.80,-7.62),(0,0,-1.72),(1,0,0),.13],[(0,2.15,-8.00),(0,0,-1.36),(1,0,0),.135],[(0,2.55,-8.32),(0,0,-1.10),(1,0,0),.14],[(0,3.10,-8.62),(0,0,-.90),(1,0,0),.15],[(0,3.62,-8.86),(0,0,-.76),(1,0,0),.15]],PAINT,12)
    # trailing edge plate, gearboxes, tail rotor post
    extrude([(-9.34,2.2),(-9.44,2.25),(-9.56,3.5),(-9.50,3.55)],.03,'x',0,PAINT,.008)
    loft([(-9.34,rbox(.02,3.36,.07,.09,.05)),(-9.02,rbox(.03,3.36,.13,.15,.08)),(-8.66,rbox(.02,3.34,.07,.09,.05))],PAINT,.09,tip=(.08,.10))
    cyl((.1,3.36,-9.02),(.30,3.36,-9.02),.075,.055,DARK,16,.008); loft([(-8.5,rbox(0,2.10,.12,.10,.06)),(-8.1,rbox(0,2.10,.17,.14,.08)),(-7.75,rbox(0,2.08,.12,.09,.06))],PAINT,.1,tip=(.08,.06))
    for i in range(3): box((.125,2.6+i*.2,-8.62-i*.11),(.03,.06,.05),DARK,.006) # steps
    lathe([(.03,0),(.035,.05),(.02,.08),(0,.085)],LIGHT,10,(0,3.72,-9.35),(0,1,-.2)); box((0,3.69,-9.2),(.05,.04,.3),DARK,.01)
    # tail wheel on its trailing fork
    cyl((-.13,1.58,-8.35),(.13,1.58,-8.35),.05,None,DARK,12); tube([(0,1.56,-8.38),(0,1.20,-8.72),(0,.92,-8.95)],.05,PAINT,12); cyl((0,1.52,-8.95),(0,1.12,-8.82),.045,None,PAINT,12,.006); cyl((0,1.14,-8.83),(0,.95,-8.93),.028,None,STEEL,10)
    cyl((0,.98,-8.93),(0,.84,-8.99),.055,None,DARK,12,.006)
    for s in(-1,1): beam((s*.0,.86,-8.98),(s*.085,.82,-9.0),.05,.05,PAINT,.01); beam((s*.085,.84,-8.99),(s*.085,.56,-9.12),.03,.06,PAINT,.008)
    cyl((-.10,.57,-9.115),(.10,.57,-9.115),.02,None,STEEL,8); tyre((0,.57,-9.115),.20,.12,28)

def stab():
    node('stab',at=STAB)
    for s in(-1,1): wing([[(s*.0,0,.22),(0,0,-.92),(0,1,0),.15],[(s*1.0,0,.20),(0,0,-.88),(0,1,0),.14],[(s*1.66,0,.16),(0,0,-.80),(0,1,0),.13]],PAINT,11)
    for s in(-1,1): box((s*.19,.0,-.02),(.05,.17,.42),PAINT,.015)
    for s in(-1,1):
        for x in(.55,1.1,1.5): tube([(s*x,0,-.60),(s*x,0,-.78)],.005,DARK,5)

def cockpit():
    node('body')
    A,B,C,D,E,F=(4.05,1.86,.40,.42),(3.22,2.44,.36,.55),(2.34,2.54,.41,.60),(1.72,2.98,.40,.615),(.95,3.02,.41,.61),(.60,2.96,.43,.58) # z, roof height, roof half width, sill half width
    def sill(z): return float(np.interp(z,[.5,1.4,2.3,3.2,4.1],[2.33,2.16,2.03,1.94,1.88]))
    W=.045
    T=lambda p,s:(s*p[2],p[1],p[0]); L=lambda z,w,s:(s*w,sill(z),z)
    for s in(-1,1):
        for a,b in((A,B),(B,C),(C,D),(D,E),(E,F)): beam(T(a,s),T(b,s),W,W*1.15,PAINT,.012)
        beam(L(4.05,.42,s),L(3.2,.55,s),W,.06,PAINT,.012); beam(L(3.2,.55,s),L(2.34,.60,s),W,.06,PAINT,.012); beam(L(2.34,.60,s),L(1.4,.62,s),W,.06,PAINT,.012); beam(L(1.4,.62,s),L(.60,.58,s),W,.06,PAINT,.012)
        beam(L(2.34,.60,s),T(C,s),W*1.35,W*1.2,PAINT,.012); beam(L(3.28,.54,s),T(B,s),W*.8,W*.8,PAINT,.01); beam(L(1.05,.615,s),T(E,s),W*1.1,W,PAINT,.012); beam(L(.62,.58,s),T(F,s),W*1.3,W*1.3,PAINT,.012)
        beam(L(1.78,.615,s),T(D,s),W*.7,W*.7,PAINT,.01)
        for p in(A,B,C,D,E,F): x,y,z=T(p,s); box((x,y,z),(W*1.1,W*1.1,W*1.1),PAINT,.018)
        # handles and hinges of the two doors
        if s<0:
            for z in(3.0,2.55,2.1,1.25): box((s*.33,float(np.interp(z,[.95,1.72,2.34,3.22],[3.05,3.01,2.57,2.47])),z),(.10,.02,.05),DARK,.006)
        else: box((.63,1.99,2.75),(.03,.04,.12),DARK,.008); box((.65,2.14,1.55),(.03,.04,.12),DARK,.008)
    for p in(A,B,C,D,E): beam(T(p,-1),T(p,1),W*1.1,W*1.1,PAINT,.012)
    beam(T(F,-1),T(F,1),.08,.06,PAINT,.01); beam((0,2.03,2.40),(0,2.55,2.345),.95,.03,INSIDE,.004) # blast wall between the seats
    beam(L(4.06,.42,-1),L(4.06,.42,1),.06,.05,PAINT,.012)
    # window wipers, wire cutters, outside sight
    tube([(.05,1.90,4.02),(.16,2.14,3.70)],.008,DARK,5); tube([(.05,2.57,2.33),(.17,2.80,2.02)],.008,DARK,5)
    extrude([(2.02,2.98),(1.62,3.0),(1.66,3.16),(1.84,3.34),(1.95,3.30),(1.80,3.10)],.02,'x',0,DARK,.004); extrude([(3.78,.76),(3.50,.74),(3.62,.52),(3.84,.40),(3.92,.46),(3.74,.60)],.02,'x',0,DARK,.004)
    # glass: one pane per bay, a touch inside the frames
    node('glass')
    def pane(*P): add(list(P),[tuple(range(len(P)))],0)
    k=lambda p,d=0:(p[0],p[1]-d,p[2])
    for a,b in((A,B),(B,C),(C,D),(D,E),(E,F)): pane(k(T(a,-1)),k(T(a,1)),k(T(b,1)),k(T(b,-1)))
    for s in(-1,1):
        pane(L(4.05,.42,s),L(3.28,.54,s),T(B,s),T(A,s)); pane(L(3.28,.54,s),L(2.34,.60,s),T(C,s),T(B,s)); pane(L(2.34,.60,s),L(1.78,.615,s),T(D,s),T(C,s)); pane(L(1.78,.615,s),L(1.05,.615,s),T(E,s),T(D,s)); pane(L(1.05,.615,s),L(.62,.58,s),T(F,s),T(E,s))
    # inside: tubs, panels, seats, two people
    node('body')
    box((0,1.99,3.0),(.86,.06,1.8),INSIDE,.01,M=None); box((0,2.12,1.55),(1.02,.10,1.4),INSIDE,.01); box((0,2.55,.66),(.80,.72,.05),INSIDE,.01)
    for z,y,w in((3.62,2.02,.62),(2.12,2.30,.86)):
        box((0,y,z),(w,.20,.14),INSIDE,.02); extrude([(z+.26,y+.07),(z-.10,y+.13),(z-.12,y+.11),(z+.26,y+.03)],w+.06,'x',0,INSIDE,.006)
        if HI:
            for s in(-1,1): box((s*.16,y,z-.075),(.17,.15,.012),LENS,.006)
    for z,y in((2.72,2.16),(1.20,2.56)): crew(z,y)

def crew(z,y):
    """a helmeted flyer from the belt up, strapped in; y is the height of the chin"""
    box((0,y-.22,z-.20),(.44,.56,.07),DARK,.03); box((0,y+.06,z-.19),(.26,.20,.06),DARK,.025)
    for s in(-1,1): box((s*.25,y-.20,z-.10),(.035,.46,.22),DARK,.012)
    k=5
    loft([(y-.50,[(p[0],p[1],.08) for p in((.17,.10),(.17,-.12),(-.17,-.12),(-.17,.10))]),(y-.25,[(p[0],p[1],.09) for p in((.19,.12),(.20,-.12),(-.20,-.12),(-.19,.12))]),(y-.10,[(p[0],p[1],.08) for p in((.16,.09),(.21,-.10),(-.21,-.10),(-.16,.09))]),(y-.03,[(p[0],p[1],.04) for p in((.07,.05),(.08,-.06),(-.08,-.06),(-.07,.05))])],CLOTH,.07) if False else None
    R=[]
    for h,w,d,f in((-.50,.17,.12,.0),(-.34,.18,.135,.0),(-.20,.20,.14,.01),(-.11,.205,.12,.0),(-.06,.15,.09,-.01),(-.02,.075,.07,0),(.04,.06,.06,.01)): R.append([(w*math.copysign(abs(math.cos(a))**.8,math.cos(a)),y+h,z-.03+f+d*math.sin(a)) for a in np.linspace(0,2*math.pi,q(18,8),endpoint=False)])
    skin(R,CLOTH,60)
    box((0,y-.27,z+.10),(.26,.24,.07),STRAP,.03) # survival vest
    for s in(-1,1):
        tube(arc([(s*.19,y-.11,z-.04),(s*.27,y-.22,z-.02),(s*.29,y-.36,z+.08),(s*.22,y-.40,z+.26),(s*.14,y-.38,z+.36)],4),.052,CLOTH,10); tube([(s*.09,y-.06,z+.03),(s*.10,y-.2,z+.125),(s*.07,y-.44,z+.13)],.018,STRAP,5)
        lathe([(0,-.05),(.04,-.03),(.05,0),(.04,.04),(0,.06)],STRAP,8,(s*.13,y-.375,z+.38))
    def ball(c,r,mat,a0=0,a1=1): # squashed globe
        V=[];n=q(14,6);m=q(8,4)
        rows=[[(c[0]+r[0]*math.sin(math.pi*t)*math.cos(a),c[1]+r[1]*math.cos(math.pi*t),c[2]+r[2]*math.sin(math.pi*t)*math.sin(a)) for a in np.linspace(0,2*math.pi,n,endpoint=False)] for t in np.linspace(max(a0,.02),min(a1,.98),m)]; skin(rows,mat,60)
    ball((0,y+.13,z),(.128,.145,.15),HELM,0,.72); ball((0,y+.06,z+.015),(.085,.10,.10),CLOTH,.3,1)
    ball((0,y+.115,z+.035),(.118,.085,.128),VISOR,.1,.9)
    for s in(-1,1): lathe([(.05,0),(.055,.02),(.045,.04),(0,.045)],HELM,12,(s*.112,y+.07,z-.01),(s,0,0))
    tube([(-.11,y+.04,z+.05),(-.07,y-.01,z+.13),(-.02,y+.0,z+.145)],.008,DARK,5); box((-.055,y+.11,z+.17),(.03,.04,.05),DARK,.01) # mouthpiece and eyepiece
    box((0,y+.23,z+.02),(.05,.02,.16),DARK,.006)

def sensors():
    # day and night sights: two drums side by side on one yoke
    node('tads',at=TADS)
    lathe([(.10,-.10),(.12,-.06),(.12,.06),(.10,.10)],DARK,16,(0,0,-.02),(1,0,0)); cyl((0,0,-.14),(0,0,.0),.10,None,DARK,14)
    for s,w in((1,.235),(-1,.235)):
        x=s*(.075+w/2); lathe([(.20,-w/2),(.245,-w/2+.035),(.255,-w/2+.07),(.255,w/2-.05),(.235,w/2-.012),(.16,w/2)],PAINT,q(30,14),(x,0,.06),(1,0,0))
        # face: windows of coated glass set deep behind a screwed frame, a brow above
        box((x,0,.225),(w*.86,.38,.10),PAINT,.022,seg=3); hw=w*.43; fr=lambda p,r_,a_=.024,b_=.085: beam(p,r_,a_,b_,DARK,.006,(0,0,1))
        def window(x0,x1,y0,y1,d=.030):
            X0,X1=x+x0,x+x1; zf=.30
            fr((X0,y0,zf),(X1,y0,zf)); fr((X0,y1,zf),(X1,y1,zf)); fr((X0,y0,zf),(X0,y1,zf)); fr((X1,y0,zf),(X1,y1,zf)); t=.02; z=.338-d-.02
            add([(X0,y0,z),(X1,y0,z),(X1,y1,z+t),(X0,y1,z+t)],[(0,1,2,3)],LENS)
        box((x,.185,.315),(w*.92,.020,.13),PAINT,.007)
        if s>0: window(-hw+.018,hw-.018,-.045,.150); window(-hw+.018,-.012,-.158,-.075); window(.012,hw-.018,-.158,-.075)
        else: window(-hw+.018,hw-.018,-.105,.150); box((x,-.150,.285),(w*.55,.045,.03),STEEL,.008)
        if s>0 and HI: lathe([(.078,-.012),(.070,.010),(.066,.0)],STEEL,24,(x,.052,.300),(0,0,1),50,False)
        if HI:
            for i in range(4): rivet((x+hw-.012 if i%2 else x-hw+.012,(-.172,.172)[i//2],.276),(0,0,1),.008,STEEL)
    if HI:
        for s in(-1,1):
            for a in range(0,360,45): rivet((s*.311,.11*math.cos(math.radians(a)),.06+.11*math.sin(math.radians(a))),(s,0,0),.011,STEEL)
    # pilot's night eye on top
    node('pnvs',at=(0,1.66,4.74))
    lathe([(.115,-.10),(.125,-.07),(.125,.06),(.10,.12),(.05,.145),(0,.15)],PAINT,q(24,12),(0,0,0),(0,1,0)); box((0,.01,.10),(.15,.16,.09),PAINT,.025,seg=3); lathe([(.055,0),(.055,.014),(.047,.015),(.045,.0)],DARK,16,(0,.02,.143)); lathe([(.046,.004),(0,.010)],LENS,16,(0,.02,.143))

def gun():
    # the 30 mm: a yoke that turns, a cradle that tips, a barrel that kicks back
    node('yoke',at=GUN)
    lathe([(.19,.10),(.20,.14),(.20,.20)],DARK,q(28,14),(0,0,0),(0,1,0))
    for s in(-1,1): extrude([(-.14,.13),(.15,.13),(.10,-.06),(.05,-.11),(-.04,-.11),(-.09,-.05)],.045,'x',s*.17,PAINT,.012); cyl((s*.14,-.04,0),(s*.215,-.04,0),.05,None,STEEL,14,.006)
    node('cradle',at=GUN)
    box((0,-.05,-.12),(.23,.22,.62),DARK,.02,seg=3); box((0,.075,-.20),(.15,.05,.40),DARK,.01); box((0,-.17,-.16),(.15,.05,.36),STEEL,.01); cyl((-.15,-.03,-.30),(-.15,-.03,.02),.055,None,DARK,14,.008); cyl((.14,-.1,-.34),(.14,-.1,-.05),.04,None,STEEL,12,.006)
    for s in(-1,1): cyl((s*.075,-.12,.16),(s*.075,-.12,.52),.022,None,STEEL,10); cyl((s*.075,-.12,.20),(s*.075,-.12,.44),.030,None,DARK,10)
    box((0,-.08,.34),(.20,.13,.05),DARK,.012); box((0,-.08,.52),(.20,.12,.04),DARK,.012)
    # belt chute, ribbed, up into the belly
    P=arc([(-.12,-.02,-.30),(-.30,-.02,-.34),(-.36,.08,-.36),(-.30,.20,-.38),(-.20,.26,-.38)],4)
    for a,b in zip(P,P[1:]): beam(tuple(a),tuple(np.array(a)+(np.array(b)-np.array(a))*.78),.12,.075,DARK,.008,(0,0,1))
    tube([(-.13,-.02,-.33),(-.30,-.01,-.35),(-.33,.1,-.37),(-.2,.24,-.38)],.03,STEEL,5)
    node('barrel',at=GUN)
    lathe([(.055,.15),(.055,.30),(.042,.32),(.042,.60),(.034,.62),(.030,1.50),(.036,1.52),(.040,1.54),(.040,1.72),(.034,1.74),(.018,1.74),(.016,1.60)],STEEL,q(18,8),(0,-.05,0))
    if HI:
        for i in range(4):
            for z in(1.585,1.655): a=i*math.pi/2+math.pi/4; lathe([(.012,0),(.010,.004)],INSIDE,6,(.039*math.cos(a),-.05+.039*math.sin(a),z),(math.cos(a),math.sin(a),0))

def hub():
    # fixed mast and slider stay with the body
    node('body'); lathe([(.17,3.10),(.15,3.20),(.135,3.28),(.135,3.36)],DARK,q(22,10),(0,0,0),(0,1,0)); lathe([(.20,3.26),(.30,3.27),(.31,3.30),(.30,3.33),(.20,3.335)],DARK,q(26,12),(0,0,0),(0,1,0))
    for a in(20,140,260): a=math.radians(a); cyl((.34*math.sin(a),3.05,.30*math.cos(a)),(.28*math.sin(a),3.29,.28*math.cos(a)),.022,None,STEEL,8)
    node('hub',at=HUB)
    lathe([(.20,-.50),(.32,-.49),(.335,-.46),(.33,-.42),(.22,-.41)],STEEL,q(26,12),(0,0,0),(0,1,0)) # turning half of the swashplate
    lathe([(.105,-.52),(.105,-.14),(.15,-.12),(.26,-.10),(.30,-.085),(.30,-.055),(.24,-.04),(.22,.04),(.30,.055),(.30,.085),(.24,.10),(.14,.12),(.13,.17),(.16,.18),(.16,.235),(.14,.25),(.06,.26),(0,.262)],DARK,q(28,14),(0,0,0),(0,1,0))
    if HI:
        for i in range(12): a=i*math.pi/6; cyl((.265*math.cos(a),.085,.265*math.sin(a)),(.265*math.cos(a),.102,.265*math.sin(a)),.016,None,STEEL,6)
    for i in range(4):
        node('arms'); globals()['FRAME']=Matrix.Translation(HUB)@rot('Y',i*90)
        # strap pack between the plates, pitch case, two dampers, link and horn
        box((0,0,.34),(.22,.075,.34),STEEL,.012); box((0,0,.66),(.24,.15,.52),DARK,.035,taper=(.82,.9),seg=3); lathe([(.085,0),(.10,.02),(.10,.10),(.085,.12)],STEEL,14,(0,0,.38))
        for s in(-1,1): cyl((s*.13,.012,.42),(s*.165,.012,.80),.038,None,DARK,12,.006); cyl((s*.165,.012,.80),(s*.15,.012,.97),.020,None,STEEL,8); cyl((s*.12,.012,.36),(s*.13,.012,.42),.02,None,STEEL,8)
        beam((.10,-.02,.52),(.30,-.045,.46),.06,.06,DARK,.012); cyl((.285,-.06,.465),(.262,-.44,.19),.016,None,STEEL,8); cyl((.285,-.10,.455),(.280,-.18,.40),.026,None,DARK,8); cyl((.268,-.33,.27),(.264,-.40,.215),.026,None,DARK,8)
        box((0,0,.965),(.17,.12,.14),STEEL,.015);
        for s in(-1,1): cyl((s*.055,-.085,.985),(s*.055,.085,.985),.028,None,STEEL,10,.004)
        cyl((0,.07,.6),(0,.11,.6),.03,None,STEEL,10,.006); tube([(.02,.20,.13),(.05,.19,.28),(.05,.11,.44),(.05,.08,.72)],.010,RUBBER,5)
        node('hub',at=HUB)
    beam((.30,-.45,0),(.24,-.36,.1),.05,.03,STEEL,.006); beam((.24,-.36,.1),(.12,-.22,0),.05,.03,STEEL,.006)

def blades():
    node('blade',at=HUB); R=7.315; secs=[]
    def sec(r,c,t,lead,tw): a=math.radians(tw); return [(lead*math.cos(a),lead*math.sin(a)-.16*(max(0,r-1)/6.3)**2,r),(-c*math.cos(a),-c*math.sin(a),0),(-math.sin(a),math.cos(a),0),t]
    S=[(.98,.20,.50,.085,4),(1.16,.26,.36,.10,5),(1.40,.48,.14,.135,5.2),(1.6,.533,.10,.135,5)]+[(r,.533,.095,.135,5-9*(r-1.6)/5.7) for r in np.linspace(2.4,6.75,q(7,3))]+[(6.80,.533,.095,.135,-3.1),(7.05,.49,.085,.05,-3.5),(7.315,.40,.07,-.07,-4)]
    wing([sec(*s) for s in S],BLADE,11,60)
    box((-.02,0,1.04),(.16,.11,.20),STEEL,.015)
    if HI:
        for r in np.arange(1.9,6.9,1.25): box((-.36,.0-.16*((r-1)/6.3)**2,r),(.10,.006,.12),STEEL,0) # trim tabs

def tailrotor():
    node('tail',at=TAIL)
    for k,(x,a) in enumerate(((.0,0),(.12,55))):
        F0=globals()['FRAME']; globals()['FRAME']=F0@at(x,0,0)@rot('X',a)
        for s in(0,180):
            F1=globals()['FRAME']; globals()['FRAME']=F1@rot('X',s); t=lambda r,c,th,l,tw:[(math.sin(math.radians(tw))*l,r,l*math.cos(math.radians(tw))),(-c*math.sin(math.radians(tw)),0,-c*math.cos(math.radians(tw))),(math.cos(math.radians(tw)),0,-math.sin(math.radians(tw))),th]
            wing([t(.24,.13,.34,.06,8),t(.36,.25,.14,.08,8),t(.9,.25,.12,.08,6),t(1.30,.25,.11,.08,4),t(1.38,.24,.10,.07,4)],BLADE,8,60); box((0,.17,0),(.06,.24,.11),DARK,.012)
            tube([(.10 if k else -.07,.05,.11),(.02,.20,.10)],.011,STEEL,6); globals()['FRAME']=F1
        box((0,0,0),(.075,.20,.15),STEEL,.015); globals()['FRAME']=F0
    lathe([(.05,-.13),(.05,.02),(.06,.05),(.06,.19),(.045,.22),(.0,.235)],DARK,16,(0,0,0),(1,0,0)); lathe([(.085,-.085),(.095,-.07),(.085,-.055)],STEEL,16,(0,0,0),(1,0,0))

TUBES=[(0,0)]+[(.078*math.sin(a),.078*math.cos(a)) for a in np.arange(6)*math.pi/3]+[(.153*math.sin(a),.153*math.cos(a)) for a in np.arange(12)*math.pi/6]
def stores():
    # rocket pod: nineteen tubes, open at both ends
    node('pod'); L=1.60; R=.205; z=L/2
    lathe([(.192,-z+.012),(R*.985,-z),(R,-z+.03),(R,-z+.22),(R*1.02,-z+.225),(R*1.02,-z+.26),(R,-z+.265),(R,z-.265),(R*1.02,z-.26),(R*1.02,z-.225),(R,z-.22),(R,z-.03),(R*.985,z),(.192,z-.012)],PAINT,q(36,16),(0,0,0),(0,0,1),38,True)
    for x,y in TUBES:
        for s in(-1,1):
            lathe([(.0365,0),(.0365,.024),(.031,.024),(.030,-.0)] if HI else [(.034,0),(.034,.02)],STEEL if HI else INSIDE,q(10,6),(x,y,s*(z-.012)),(0,0,s),50,not HI)
            if HI: lathe([(.0305,0),(0,.0005)],INSIDE,10,(x,y,s*(z-.012+.004)),(0,0,s))
    for zz in(-.30,.20): box((0,.215,zz),(.05,.05,.09),STEEL,.008)
    box((0,.21,-.05),(.07,.025,1.0),PAINT,.008)
    node('rocket') # nose in front, nozzle and folded fins behind
    lathe([(.0285,.0),(.026,.035),(.018,.07),(0,.10)] if HI else [(.0285,0),(.018,.06),(0,.1)],MISSILE,q(8,4),(0,0,z-.012),close=False); lathe([(.028,.0),(.028,.018),(.020,.020),(.014,.004)] if HI else [(.028,0),(.026,.018)],STEEL,q(8,4),(0,0,-z+.012),(0,0,-1))
    # missile rack: four rails on a frame
    node('rack')
    box((0,.05,0),(.14,.16,1.30),PAINT,.02); box((0,-.12,-.02),(.075,.24,1.05),PAINT,.015); box((0,q(.15,.185),0),(.10,q(.08,.15),.90),PAINT,.015)
    for y,w in((.145,.30),(-.19,.30)):
        for zz in(-.42,.35): box((0,y-.02,zz),(w,.05,.12),DARK,.012)
        for s in(-1,1): box((s*.20,y+.0,.0),(.075,.055,1.55),DARK,.010); box((s*.20,y-.022,-.0),(.045,.03,1.50),STEEL,.004); box((s*.20,y+.01,-.80),(.085,.085,.10),PAINT,.014)
    if HI:
        for s in(-1,1): tube(arc([(s*.06,.02,-.60),(s*.12,-.03,-.70),(s*.19,.09,-.80)],4),.012,RUBBER,5); tube(arc([(s*.04,-.16,-.5),(s*.10,-.22,-.66),(s*.19,-.22,-.80)],4),.012,RUBBER,5)
    node('hellfire'); r=.089; L=1.63; z=L/2
    lathe([(.060,-z-.0),(.062,-z+.02),(r,-z+.05),(r,-z+.34),(r*1.02,-z+.345),(r*1.02,-z+.375),(r,-z+.38),(r,z-.42),(r*1.01,z-.415),(r*1.01,z-.39),(r,z-.385),(r,z-.18),(r*.93,z-.11),(.066,z-.06)],MISSILE,q(16,8),(0,0,0)); lathe([(.066,z-.06),(.055,z-.03),(.035,z-.008),(0,z)],LENS,q(16,8),(0,0,0)); lathe([(.052,0),(.045,-.06),(0,-.065)],INSIDE,12,(0,0,-z-.001),(0,0,-1))
    for a in(45,135,225,315):
        F0=globals()['FRAME']; globals()['FRAME']=F0@rot('Z',a); extrude([(-z+.06,r-.005),(-z+.10,.165),(-z+.30,.165),(-z+.42,r-.005)],.010,'x',0,MISSILE,0); extrude([(z-.62,r-.005),(z-.60,.125),(z-.53,.125),(z-.42,r-.005)],.008,'x',0,MISSILE,0); globals()['FRAME']=F0

# where the loose pieces hang while contact shade is worked out
REST={'pod':(1.70,1.02,.92),'rocket':(1.70,1.02,.92),'rack':(2.61,1.02,.95),'hellfire':(2.61+.20,1.02+.03,1.0)}
RAILS=[(s*.20,y) for y in(.03,-.305) for s in(1,-1)]
def reset():
    global MATS; bpy.ops.wm.read_factory_settings(use_empty=True); MATS=[bpy.data.materials.new('m%d'%i) for i in range(17)]
def islands(me):
    """number of the texture island each face belongs to"""
    L=len(me.loops); vi=np.empty(L,int); me.loops.foreach_get('vertex_index',vi); uv=np.empty(L*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    key=np.round(np.concatenate([vi[:,None],uv*1e5],1)).astype(np.int64); _,c=np.unique(key,axis=0,return_inverse=True); c=c.ravel(); fa=list(range(c.max()+1))
    def f(a):
        while fa[a]!=a: fa[a]=fa[fa[a]]; a=fa[a]
        return a
    for p in me.polygons:
        r=f(c[p.loop_start])
        for l in range(p.loop_start+1,p.loop_start+p.loop_total): fa[f(c[l])]=r
    return np.array([f(c[p.loop_start]) for p in me.polygons]),uv
def drop_hidden(o,names):
    """throws away faces nobody can ever see: looks out from each in many directions"""
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); g=bm.faces.layers.int['grp']; rng=np.random.default_rng(3); rest=[n for n in names if n not in('glass','blade','rocket')]; verts=[];tris=[]
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    for mir in(0,1):
        b=len(verts); verts+=[(-v.co.x if mir else v.co.x,v.co.y,v.co.z) for v in bm.verts]
        for f in bm.faces:
            n=names[f[g]]
            if n in rest and (not mir or n[-1]=='*' or n in('pod','rack')): tris.append([v.index+b for v in f.verts])
    bvh=BVHTree.FromPolygons(verts,tris); D=rng.normal(size=(90,3)); D/=np.linalg.norm(D,axis=1)[:,None]; D=[Vector(d) for d in D]; out=[]
    for f in bm.faces:
        if names[f[g]] in('glass','blade','rocket','tail','hub','arms'): continue
        c=f.calc_center_median(); n=f.normal; P=[c]+[c.lerp(v.co,.8) for v in f.verts]; seen=False
        for p in P:
            p=p+n*.0015
            for d in D:
                if d.dot(n)>.05 and bvh.ray_cast(p,d,40)[0] is None: seen=True; break
            if seen: break
        if not seen: out.append(f)
    print('hidden faces dropped',len(out),'of',len(bm.faces)); bmesh.ops.delete(bm,geom=out,context='FACES'); bm.to_mesh(me); bm.free()
def model():
    reset(); build(); names=[]
    if os.environ.get('STAT'):
        import collections; c=collections.Counter()
        for (n,m,o),ln in zip(parts,LINES): c[(n,ln)]+=sum(len(p.vertices)-2 for p in o.data.polygons)
        src=open(__file__).read().split('\n')
        for (n,ln),v in c.most_common(45): print(v,n,ln,src[ln-1].strip()[:110])
    for n,m,o in parts:
        k=n+('*' if m else '');
        if k not in names: names.append(k)
        a=o.data.attributes.new('grp','INT','FACE'); a.data.foreach_set('value',[names.index(k)]*len(o.data.polygons))
        if n in REST: o.data.transform(TOB@Matrix.Translation(REST[n])@TOB.inverted())
    for _,_,o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0][2]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bm.to_mesh(o.data); bm.free(); me=o.data
    drop_hidden(o,names); me=o.data
    w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True; w.weight=60; bpy.ops.object.modifier_apply(modifier='w')
    me.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(64),island_margin=0,area_weight=.3,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    # people and the cockpit get fewer pixels, hidden faces fewer still, what hangs near the eye more
    isl,uv=islands(me); nrm=np.array([p.normal for p in me.polygons]); print('islands',len(np.unique(isl))); mat=np.array([p.material_index for p in me.polygons]); grp=np.array([d.value for d in me.attributes['grp'].data]); ls=np.array([p.loop_start for p in me.polygons]); lt=np.array([p.loop_total for p in me.polygons]); lf=np.repeat(np.arange(len(ls)),lt); k=np.ones(len(isl)); K={INSIDE:.35,CLOTH:.7,BRASSY:.7,LENS:.8}
    for i in np.unique(isl): s=isl==i; k[s]=K.get(np.bincount(mat[s]).argmax(),1)*(.6 if nrm[s].mean(0)[2]<-.75 else 1); k[s]*=.02 if names[grp[s][0]]=='glass' else 1.25 if names[grp[s][0]] in('pod','rack','hub','arms','stab','hellfire') else 1
    me.uv_layers.active.data.foreach_set('uv',(uv*k[lf][:,None]).ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=float(os.environ.get('MG',.001)),margin_method='FRACTION',rotate=True,shape_method='CONCAVE' if HI else 'CONVEX'); bpy.ops.object.mode_set(mode='OBJECT')
    V,N,U,T,_=arrays(o); me.calc_loop_triangles(); P=np.array([t.polygon_index for t in me.loop_triangles]); V=np.array(V)
    a=U[T]; e,f=a[:,1]-a[:,0],a[:,2]-a[:,0]; fill=abs(e[:,0]*f[:,1]-e[:,1]*f[:,0]).sum()/2; b=V[T]; area=np.linalg.norm(np.cross(b[:,1]-b[:,0],b[:,2]-b[:,0]),axis=1).sum()/2
    np.savez(f'{WORK}/{LV}.npz',V=V,N=N,U=U,T=T,mat=mat[P],grp=grp[P],names=np.array(names)); bpy.ops.wm.save_as_mainfile(filepath=f'{WORK}/{LV}.blend')
    c={n:int((grp[P]==i).sum()) for i,n in enumerate(names)}; times={'blade':4,'pod':2,'rack':2,'rocket':38,'hellfire':8}; tot=sum(v*(2 if n.endswith('*') else times.get(n,1)) for n,v in c.items()); print(LV,c,'drawn',tot,'vertices',len(V),'filled %.2f area %.1f'%(fill,area))

def scene_for_rays():
    """the joined model plus mirrored and repeated pieces that only cast shade"""
    bpy.ops.wm.open_mainfile(filepath=f'{WORK}/{LV}.blend'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data; grp=np.array([d.value for d in me.attributes['grp'].data]); names=list(np.load(f'{WORK}/{LV}.npz')['names'])
    def part(keep,M,name):
        bm=bmesh.new(); bm.from_mesh(me); g=bm.faces.layers.int['grp']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if names[f[g]] not in keep],context='FACES'); bm.transform(M)
        if M.determinant()<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
        m=bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); x=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(x)
        for s in me.materials: m.materials.append(s)
        return x
    X=Matrix.Diagonal((-1,1,1,1)); G=lambda M:TOB@M@TOB.inverted(); part([n for n in names if n.endswith('*')]+['pod','rack','rocket'],X,'mirror')
    for s in(1,-1):
        for i,(x,y) in enumerate(RAILS):
            if s==1 and i==0: continue
            part(['hellfire'],G(Matrix.Translation((s*(2.61+x)-REST['hellfire'][0],1.02+y-REST['hellfire'][1],0))),'shot')
    for i in range(1,len(TUBES)): part(['rocket'],G(Matrix.Translation((*TUBES[i],0))),'r')
    for x in list(bpy.data.objects):
        if x.type=='MESH' and x is not o: x.visible_camera=True
    return o,names,part
def look():
    """a quick clay picture, to check shapes: look <lv> <work> <out> and for each picture angle,height,distance[,x,y,z]"""
    o,names,part=scene_for_rays(); G=lambda M:TOB@M@TOB.inverted()
    for i in range(1,4): part(['blade'],G(Matrix.Translation(HUB)@rot('Y',90*i)@Matrix.Translation([-c for c in HUB])),'b')
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=4; sc.render.resolution_x,sc.render.resolution_y=1000,640
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.65,.8,1)
    cols={PAINT:(.14,.15,.09),DARK:(.03,.03,.03),STEEL:(.35,.35,.36),INSIDE:(.02,.02,.02),HOT:(.1,.07,.05),BLADE:(.05,.05,.05),RUBBER:(.02,.02,.02),CLOTH:(.25,.27,.18),HELM:(.3,.3,.25),VISOR:(.01,.01,.01),LENS:(.2,.1,.3),MISSILE:(.1,.1,.06),WHITE:(.7,.7,.7),RED:(.6,.02,.02),STRAP:(.1,.1,.07)}
    for i,m in enumerate(o.data.materials): m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*cols.get(i,(.5,.5,.4)),1); b.inputs['Roughness'].default_value=.5
    gi=names.index('glass'); gm=bpy.data.materials.new('g'); gm.use_nodes=True; b=gm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.03,.03,1); b.inputs['Roughness'].default_value=.05; b.inputs['Alpha'].default_value=.35; o.data.materials.append(gm); k=len(o.data.materials)-1
    for p,d_ in zip(o.data.polygons,o.data.attributes['grp'].data):
        if d_.value==gi: p.material_index=k
    L=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); L.data.energy=4; L.data.angle=.02; L.rotation_euler=(math.radians(40),math.radians(15),math.radians(160)); sc.collection.objects.link(L)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); cam.data.lens=50; sc.collection.objects.link(cam); sc.camera=cam;
    for i,v in enumerate(sys.argv[5:]):
        a,h,d,*t=map(float,v.split(',')); c=TOB@Vector(t or (0,2,-1.5)); A=math.radians(a); p=c+TOB.to_3x3()@Vector((math.sin(A)*d,h,-math.cos(A)*d)); cam.location=p; cam.rotation_euler=(c-p).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=sys.argv[4]+str(i)+'.png'; bpy.ops.render.render(write_still=True)
def pack_all():
    from common import pack
    out={}
    for lv in('hi','lo'):
        d=np.load(f'{WORK}/{lv}.npz'); V,N,U,T,grp=[d[k] for k in('V','N','U','T','grp')]; names=list(d['names']); at_={'hub':HUB,'arms':HUB,'blade':HUB,'tail':TAIL,'tads':TADS,'yoke':GUN,'cradle':GUN,'barrel':GUN,'stab':STAB,'pnvs':(0,1.66,4.74),**REST}
        for n in names:
            if n[-1]=='*': continue
            k=grp==names.index(n); t=T[k]; u,i=np.unique(t,return_inverse=True); v,m,w,t=V[u],N[u],U[u],i.reshape(-1,3)
            if n+'*' in names: # both halves share one piece of the texture
                u2,i2=np.unique(T[grp==names.index(n+'*')],return_inverse=True); i2=i2.reshape(-1,3); a,b,c=V[u2],N[u2],U[u2]; t=np.concatenate([t,i2+len(v),i2[:,::-1]+len(v)+len(a)]); v=np.concatenate([v,a,a*(-1,1,1)]); m=np.concatenate([m,b,b*(-1,1,1)]); w=np.concatenate([w,c,c])
            o=at_.get(n); v=(v-o)*S if o else (v-HUB)*S+(0,1.98,-.4); out[f'ah_{lv}_{n}']=pack(v,m,w,t)
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/apache.js'),'w').write('Object.assign(window.MODELS=window.MODELS||{},'+json.dumps(out,separators=(',',':'))+');\n'); print({k:(v['n'],len(v['i'])*3//4//v['w']//3) for k,v in out.items()})
if __name__=='__main__': {'model':model,'look':look,'pack':lambda:pack_all()}[STEP]()
