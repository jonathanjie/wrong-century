# Workbench for hard-surface models: shapes in game axes (x left, y up, z forward), built twice, once plain for the game and once fine for baking.
import bpy,bmesh,math,random
import numpy as np
from mathutils import Vector,Matrix,noise
HI=False
MATS=['paint','grip','cast','steel','rubber','canvas','strap','glass','dark','green','tarp','soot','tan','wood','lens','worn']
def G(x,y,z): return Vector((x,-z,y))
AX={'x':Matrix.Rotation(math.pi/2,4,'Y'),'y':Matrix.Identity(4),'z':Matrix.Rotation(math.pi/2,4,'X')} # a shape standing along Blender's z, laid along a game axis
def R(rx=0,ry=0,rz=0): # turns about game axes, x first
    return Matrix.Rotation(rz,4,Vector((0,-1,0)))@Matrix.Rotation(ry,4,Vector((0,0,1)))@Matrix.Rotation(rx,4,Vector((1,0,0)))
class Part:
    def __init__(s,name,bone,d,drop,inst,skip): s.name,s.bone,s.d,s.drop,s.inst,s.skip=name,bone,d,drop,inst,skip; s.bm=bmesh.new(); s.mat=0
parts=[]; cur=None; stack=[Matrix.Identity(4)]
def part(name,bone='hull',mat='paint',d=1.,drop=9,inst=None,skip=None):
    """drop: coarsest level that still has it (9 = all, 0 = finest only). inst: places (game-axis matrices) that share one unwrapped piece."""
    global cur; cur=Part(name,bone,d,drop,inst or [Matrix.Identity(4)],skip); parts.append(cur); m(mat); return cur
def m(name): cur.mat=MATS.index(name)
def at(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=None): M=Matrix.Translation(G(x,y,z))@R(rx,ry,rz); return M@Matrix.Diagonal((s[0],s[2],s[1],1)) if s else M
MIR=Matrix.Diagonal((-1,1,1,1))
class local: # everything inside is placed by this frame
    def __init__(s,*a,**k): s.M=at(*a,**k)
    def __enter__(s): stack.append(stack[-1]@s.M)
    def __exit__(s,*a): stack.pop()
class face(local): # a frame lying on a slanted plate: x along u, y out of it, z = x cross y
    def __init__(s,o,u,n): u=Vector(u).normalized(); n=Vector(n); n=(n-u*n.dot(u)).normalized(); w=u.cross(n); M=Matrix.Identity(4); M.col[0][:3]=G(*u); M.col[1][:3]=-G(*w); M.col[2][:3]=G(*n); M.col[3][:3]=G(*o); s.M=M
def put(bm,M=None,b=0,seg=None,lo=True,clamp=True,ang=.5):
    """bevel, place, add to the current part. lo=False: only in the fine version"""
    if not(HI or lo): bm.free(); return
    if b:
        ed=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>ang]
        if ed: bmesh.ops.bevel(bm,geom=ed,offset=b,offset_type='OFFSET',segments=seg or (3 if HI else 1),profile=.5,affect='EDGES',clamp_overlap=clamp)
    T=stack[-1]@(M or Matrix.Identity(4)); bm.transform(T)
    if T.determinant()<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    for f in bm.faces: f.material_index=cur.mat
    me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); cur.bm.from_mesh(me); bpy.data.meshes.remove(me)
def box(sx,sy,sz,x=0,y=0,z=0,b=.008,rx=0,ry=0,rz=0,lo=True,M=None,loB=True):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bm.transform(Matrix.Diagonal((sx,sz,sy,1))); put(bm,at(x,y,z,rx,ry,rz) if M is None else M,b if HI or loB else 0,lo=lo)
def hul(pts,b=.012,lo=True,loB=True):
    bm=bmesh.new(); [bm.verts.new(G(*p)) for p in pts]; r=bmesh.ops.convex_hull(bm,input=bm.verts); junk=[e for e in r['geom_interior']+r['geom_unused'] if isinstance(e,bmesh.types.BMVert) and e.is_valid]
    if junk: bmesh.ops.delete(bm,geom=list(set(junk)),context='VERTS')
    bmesh.ops.dissolve_limit(bm,angle_limit=.02,verts=bm.verts,edges=bm.edges); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm,None,b if HI or loB else 0,lo=lo)
def sym(pts): return [p for q in pts for p in ((q[0],q[1],q[2]),(-q[0],q[1],q[2]))]
def cyl(r,h,x=0,y=0,z=0,ax='y',seg=(16,32),b=.005,r2=None,rx=0,ry=0,rz=0,lo=True,cap=True,loB=True,M=None):
    n=seg[1] if HI else seg[0]; bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=cap,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h); put(bm,(at(x,y,z,rx,ry,rz) if M is None else M)@AX[ax],b if (HI or loB) and cap else 0,lo=lo,ang=.9)
def ext(poly,plane,a,c,b=.008,lo=True,loB=True):
    """outline pushed from a to c along the third axis. plane 'zy': points are (z,y), pushed along x; 'xz': along y; 'xy': along z"""
    f={'zy':lambda p,t:G(t,p[1],p[0]),'xz':lambda p,t:G(p[0],t,p[1]),'xy':lambda p,t:G(p[0],p[1],t)}[plane]; bm=bmesh.new(); A=[bm.verts.new(f(p,a)) for p in poly]; B=[bm.verts.new(f(p,c)) for p in poly]; n=len(poly)
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(n): j=(i+1)%n; bm.faces.new((A[j],A[i],B[i],B[j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm,None,b if HI or loB else 0,lo=lo)
def lathe(pr,x=0,y=0,z=0,ax='y',seg=(24,64),lo=True,mats=None,rx=0,ry=0,rz=0):
    """pr: (radius, height) from bottom to top"""
    n=seg[1] if HI else seg[0]; bm=bmesh.new(); rows=[]
    for r,h in pr: rows.append([bm.verts.new((0,0,h))] if r<1e-6 else [bm.verts.new((r*math.cos(i/n*2*math.pi),r*math.sin(i/n*2*math.pi),h)) for i in range(n)])
    tag=[]
    for k in range(len(rows)-1):
        A,B=rows[k],rows[k+1]
        for i in range(n):
            j=(i+1)%n
            if len(A)==1 and len(B)==1: continue
            f=bm.faces.new((A[0],B[j],B[i]) if len(A)==1 else (A[i],A[j],B[0]) if len(B)==1 else (A[i],A[j],B[j],B[i])); tag.append((f,k))
    if not(HI or lo): bm.free(); return
    T=stack[-1]@at(x,y,z,rx,ry,rz)@AX[ax]; bm.transform(T)
    if T.determinant()<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    for f,k in tag: f.material_index=MATS.index(mats[k]) if mats and mats[k] else cur.mat
    me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); cur.bm.from_mesh(me); bpy.data.meshes.remove(me)
def smooth(P,k): # Catmull-Rom through the points, k steps between two
    P=[Vector(p) for p in P]; out=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(len(P)-1,i+2)]
        for j in range(k): t=j/k; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return out+[P[-1]]
def tube(path,r,seg=(6,14),lo=True,cap=True,closed=False,jig=0,k=None,twist=None):
    """pipe along points; k: smooth steps (coarse, fine); twist: rope strands per metre in the fine version"""
    n=seg[1] if HI else seg[0]; P=smooth(path,k[1] if HI else k[0]) if k else [Vector(p) for p in path]
    if not(HI or lo): return
    if twist and HI: # closer rings so that the strands show
        Q=[P[0]]
        for a,b in zip(P,P[1:]):
            s=max(1,int((b-a).length/.006)); Q+=[a.lerp(b,(i+1)/s) for i in range(s)]
        P=Q; n=18
    P=[G(*p) for p in P]; bm=bmesh.new(); rows=[]; N=len(P); up=None; L=0
    for i,p in enumerate(P):
        d=((P[(i+1)%N]-P[i-1]) if closed else (P[min(N-1,i+1)]-P[max(0,i-1)])).normalized()
        if up is None: up=Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))
        s=d.cross(up).normalized(); up=s.cross(d).normalized(); c=1/max(.5,math.cos(.5*((p-P[i-1]).angle(P[(i+1)%N]-p,0) if 0<i<N-1 or closed else 0)))
        if i: L+=(P[i]-P[i-1]).length
        rr=r+(random.uniform(-jig,jig) if jig and HI else 0); row=[]
        for q in range(n):
            a=q/n*2*math.pi; e=rr*(1+.16*abs(math.sin(3*(a+L*twist*6.283)))-.1) if twist and HI else rr; row.append(bm.verts.new(p+(s*math.cos(a)+up*math.sin(a))*e*c))
        rows.append(row)
    for i in range(N if closed else N-1):
        A,B=rows[i],rows[(i+1)%N]
        for q in range(n): bm.faces.new((A[q],A[(q+1)%n],B[(q+1)%n],B[q]))
    if cap and not closed: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm)
def bolt(x,y,z,n='y',r=.014,h=.008,lo=False,s=1):
    """hexagon head on a washer, standing along axis n (s = which way)"""
    M=at(x,y,z); d={'x':(s*h*.5,0,0),'y':(0,s*h*.5,0),'z':(0,0,s*h*.5)}[n]; cyl(r,h,x+d[0],y+d[1],z+d[2],n,(6,6),.0015,lo=lo,loB=False); cyl(r*1.35,h*.5,x+d[0]*.4,y+d[1]*.4,z+d[2]*.4,n,(8,18),.001,lo=False)
def bolts(a,c,n,ax='y',**k):
    for i in range(n): t=i/(n-1) if n>1 else .5; bolt(*[a[q]+(c[q]-a[q])*t for q in range(3)],n=ax,**k)
def frame(x0,z0,x1,z1,y,step=.14,**k): # bolts round a flat panel
    nx=max(2,round(abs(x1-x0)/step)+1); nz=max(2,round(abs(z1-z0)/step)+1); bolts((x0,y,z0),(x1,y,z0),nx,**k); bolts((x0,y,z1),(x1,y,z1),nx,**k)
    if nz>2: dz=(z1-z0)/(nz-1); bolts((x0,y,z0+dz),(x0,y,z1-dz),nz-2,**k); bolts((x1,y,z0+dz),(x1,y,z1-dz),nz-2,**k)
def weld(path,r=.011):
    """a hand-laid bead: ripples along the seam. Fine version only"""
    if not HI: return
    P=[Vector(p) for p in path]; Q=[]
    for a,b in zip(P,P[1:]):
        n=max(2,int((b-a).length/.008)); Q+=[a.lerp(b,i/n) for i in range(n)]
    Q.append(P[-1]); rows=[G(*(q+Vector(noise.noise_vector(q*9))*.003)) for q in Q]; bm=bmesh.new(); n=10; prev=None
    for i,p in enumerate(rows):
        d=(rows[min(i+1,len(rows)-1)]-rows[max(i-1,0)]).normalized(); up=Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0)); s=d.cross(up).normalized(); up=s.cross(d); e=r*(1+.3*((i%3)/2-.5)+.25*noise.noise(Vector(Q[i])*30)); row=[bm.verts.new(p+(s*math.cos(a)+up*math.sin(a))*e) for a in (q/n*6.2832 for q in range(n))]
        if prev: [bm.faces.new((prev[q],prev[(q+1)%n],row[(q+1)%n],row[q])) for q in range(n)]
        prev=row
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm)
# ---- soft things ----
def _sack(u,v,w,S,k,seed,sag,fine): # cube surface point -> soft sack
    p=Vector((u,v,w)); l=max(abs(u),abs(v),abs(w)); q=p.normalized()*l*1.22 if p.length>0 else p; p=p.lerp(q,k); o=Vector((seed*7.1,seed*3.3,0)); P=Vector((p.x*S[0],p.y*S[2],p.z*S[1]))/2
    d=noise.noise(P*5+o)*.03+noise.noise(P*11+o)*.014; 
    if fine: d+=abs(noise.noise(Vector((P.x*9,P.y*9,P.z*30))+o))*.014+abs(noise.noise(P*26+o))*.007+noise.noise(P*60+o)*.0015
    n=Vector((p.x/S[0],p.y/S[2],p.z/S[1])).normalized(); P+=n*d; P.z-=sag*(1-abs(u))*(1-abs(v))*S[1]*.5 if w>0 else 0
    return P
def sack(S,x,y,z,seed=1,k=.55,sag=.1,rx=0,ry=0,rz=0,n=(6,40),straps=(),lo=True,stm='strap'):
    """soft bag of size S (x,y,z). straps: (axis, place -1..1, width) bands pulled round it"""
    N=n[1] if HI else n[0]; bm=bmesh.new(); bmesh.ops.create_cube(bm,size=2); bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=N-1,use_grid_fill=True)
    def pull(u,v,w): # the cloth narrows under a strap
        e=0
        for a,c,wd in straps:
            t=abs({'x':u,'z':v}[a]-c)*S[0 if a=='x' else 2]/2; e=max(e,math.exp(-(t/.05)**2))
        return e
    for vt in bm.verts: u,v,w=vt.co; e=pull(u,v,w); vt.co=_sack(u,v,w,S,k,seed,sag,HI)*(1-.07*e)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm,at(x,y,z,rx,ry,rz),lo=lo); keep=cur.mat; m(stm); K=7 if not HI else 48
    for a,c,wd in straps:
        bm=bmesh.new(); rows=[]
        for i in range(4*K):
            s,t=divmod(i,K); t=t/K*2-1; q=[(t,1),(1,-t),(-t,-1),(-1,t)][s]; row=[]
            for e in (-1,1):
                off=c+e*wd/S[0 if a=='x' else 2]; u,v,w=(off,q[0],q[1]) if a=='x' else (q[0],off,q[1]); p=_sack(u,v,w,S,k,seed,sag,False)*.945; nn=Vector((p.x/S[0]**2,p.y/S[2]**2,p.z/S[1]**2)).normalized(); row+=[bm.verts.new(p+nn*.004),bm.verts.new(p+nn*.014)]
            rows.append(row)
        for i in range(len(rows)):
            A,B=rows[i],rows[(i+1)%len(rows)]
            for f in ((0,1),(1,3),(3,2)): bm.faces.new((A[f[0]],A[f[1]],B[f[1]],B[f[0]]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm,at(x,y,z,rx,ry,rz),lo=lo)
    cur.mat=keep
def roll(r,L,x,y,z,ax='x',seed=1,straps=(),seg=(12,64),rx=0,ry=0,rz=0,stm='strap'):
    """a rolled tarpaulin with its spiral end, tied round"""
    n=seg[1] if HI else seg[0]; M=80 if HI else 11; bm=bmesh.new(); rows=[]; o=Vector((seed*5.7,0,0)); th=lambda h:sum(math.exp(-((h-s)/.05)**2) for s in straps)
    def rad(a,h,f=HI): d=.16*noise.noise(Vector((math.cos(a),math.sin(a),h*4))+o)+.10*noise.noise(Vector((math.cos(a)*2,math.sin(a)*2,h*9))+o)+.1*(a/6.2832-.5)*.5; d+=.09*abs(noise.noise(Vector((math.cos(a)*3,math.sin(a)*3,h*7))+o)) if f else 0; return r*(1+d-.13*th(h))
    for i in range(M+1): h=(i/M-.5)*L; rows.append([bm.verts.new((rad(q/n*6.2832,h)*math.cos(q/n*6.2832),rad(q/n*6.2832,h)*math.sin(q/n*6.2832),h)) for q in range(n)])
    for A,B in zip(rows,rows[1:]): [bm.faces.new((A[q],A[(q+1)%n],B[(q+1)%n],B[q])) for q in range(n)]
    for row,s in ((rows[0],-1),(rows[-1],1)):
        prev=row
        for j in range(1,(14 if HI else 2)):
            t=1-j/(14 if HI else 2); dz=(-.02+.02*math.sin(t*26)) if HI else -.012; ring=[bm.verts.new((v.co.x*t,v.co.y*t,v.co.z+s*dz)) for v in row]; [bm.faces.new((prev[q],prev[(q+1)%n],ring[(q+1)%n],ring[q])) for q in range(n)]; prev=ring
        bm.faces.new(prev)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); MM=at(x,y,z,rx,ry,rz)@AX[ax]; put(bm,MM); keep=cur.mat; m(stm)
    for s in straps:
        w=.017; bm=bmesh.new(); R4=[]; 
        for q in range(n): a=q/n*6.2832; R4.append([bm.verts.new((e*math.cos(a),e*math.sin(a),s+h)) for e,h in ((rad(a,s,False)*1.0-.004,-w),(rad(a,s,False)*1.0+.009,-w),(rad(a,s,False)*1.0+.009,w),(rad(a,s,False)*1.0-.004,w))])
        for q in range(n):
            A,B=R4[q],R4[(q+1)%n]; [bm.faces.new((A[f],A[f+1],B[f+1],B[f])) for f in range(3)]
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); put(bm,MM)
    cur.mat=keep
def build(fn,hi):
    """runs the model script, returns finished objects: {part name: object}"""
    global HI,parts,cur; HI=hi; parts=[]; random.seed(5); fn(); out=[]
    for p in parts:
        bm=p.bm; bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); me=bpy.data.meshes.new(p.name+('_hi' if hi else '')); bm.to_mesh(me); bm.free(); p.bm=None
        for n in MATS: me.materials.append(bpy.data.materials.get(n) or bpy.data.materials.new(n))
        for f in me.polygons: f.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(50 if hi else 58)); o=bpy.data.objects.new(me.name,me); bpy.context.scene.collection.objects.link(o)
        w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True; w.weight=100; w.mode='FACE_AREA_WITH_ANGLE'; p.o=o; out.append(p)
    return out
def tris(o,ev=True):
    me=o.data; me.calc_loop_triangles(); L=len(me.loops); nt=len(me.loop_triangles); vi=np.empty(L,int); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); nr=np.empty(L*3); me.corner_normals.foreach_get('vector',nr); uv=np.empty(L*2); me.uv_layers.active.data.foreach_get('uv',uv); T=np.empty(nt*3,int); me.loop_triangles.foreach_get('loops',T); mi=np.empty(nt,int); me.loop_triangles.foreach_get('material_index',mi)
    return co.reshape(-1,3)[vi],nr.reshape(-1,3),uv.reshape(-1,2),T.reshape(-1,3),mi
def pick(*O):
    for o in bpy.data.objects: o.select_set(False)
    for o in O: o.select_set(True)
    bpy.context.view_layer.objects.active=O[0]
def fix(o): # apply modifiers, turn into triangles, keep the normals
    pick(o); [bpy.ops.object.modifier_apply(modifier=m.name) for m in list(o.modifiers)]; t=o.modifiers.new('t','TRIANGULATE'); t.keep_custom_normals=True; bpy.ops.object.modifier_apply(modifier='t')
