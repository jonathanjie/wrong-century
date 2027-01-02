# M1 Abrams for the game: builds the model, unwraps it, bakes the fine version onto the plain one, paints it, writes assets/abrams_*.
# usage: python3 tools/abrams.py <work folder> model | bake | paint | export     (in this order; bake needs gcc and is the slow one, a minute)
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,math,json
from mathutils import Matrix,Vector
from shop import tris,pick,fix
W,step=sys.argv[1],sys.argv[2]; SZ=int(os.environ.get('SZ',2048)); J=lambda f:os.path.join(W,f)
def unseen(P): # take away triangles that nobody can ever look at: covered by other parts, or open only towards the ground
    import bmesh; from mathutils.bvhtree import BVHTree; from abrams_model import POS; rng=np.random.default_rng(3); D=rng.normal(size=(400,3)); D/=np.linalg.norm(D,axis=1)[:,None]; D=D[D[:,2]>-.12]; gone=0
    for key in('hull','tur'):
        G=[p for p in P if (p.bone in('tur','mant','gun','mg','mgb','lmg'))==(key=='tur') and not p.skip]; V=[]; F=[]
        for p in G:
            M=POS[p.bone][0]
            for I in p.inst: Q=M@I; b=len(V); V+=[Q@v.co for v in p.o.data.vertices]; F+=[[b+i for i in f.vertices] for f in p.o.data.polygons]
        tree=BVHTree.FromPolygons(V,F)
        for p in G:
            if len(p.inst)>2 or p.name=='sponson' or p.bone in('flap','mg','mgb','lmg','gun'): continue
            Q=POS[p.bone][0]@p.inst[0]; R3=Q.to_3x3(); bm=bmesh.new(); bm.from_mesh(p.o.data); bad=[]
            for f in bm.faces:
                n=(R3@f.normal).normalized(); c=f.calc_center_median(); see=False
                for q in [c]+[c.lerp(v.co,.85) for v in f.verts]:
                    o=Q@q+n*.0015
                    for d in D[(D@np.array(n))>.05][:26]:
                        if tree.ray_cast(o,Vector(d),6)[0] is None: see=True; break
                    if see: break
                if not see: bad.append(f)
            gone+=len(bad)*len(p.inst); nm=None
            if bad and len(bad)<len(bm.faces): p.cut=[f.index for f in bad]
            bm.free()
    print('never seen',gone)
def model():
    import shop,abrams_model as A; bpy.ops.wm.read_factory_settings(use_empty=True); P=shop.build(A.tank,False); obs=[p.o for p in P]
    for p in P: fix(p.o)
    unseen(P)
    for p in P: # a deleted face must not change how its neighbours are shaded
        if getattr(p,'cut',None): pick(p.o); o=p.o; o.data.polygons.foreach_set('select',np.isin(np.arange(len(o.data.polygons)),p.cut)); o.data.vertices.foreach_set('select',np.zeros(len(o.data.vertices),bool)); o.data.edges.foreach_set('select',np.zeros(len(o.data.edges),bool)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
    for p in P:
        o=p.o; pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=0,area_weight=.3,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        V,N,U,T,_=tris(o); a=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1).sum(); q=U[T]; e1=q[:,1]-q[:,0]; e2=q[:,2]-q[:,0]; b=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum(); k=math.sqrt(a/max(b,1e-12))*p.d*.04; u=(U*k).ravel(); o.data.uv_layers.active.data.foreach_set('uv',u); o['k']=k
    pick(*obs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM',rotate=True,rotate_method='CARDINAL',scale=True,merge_overlap=False,margin_method='FRACTION',margin=.0008,pin=False,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    use=0; dens=0
    for i,p in enumerate(P):
        V,N,U,T,_=tris(p.o); q=U[T]; e1=q[:,1]-q[:,0]; e2=q[:,2]-q[:,0]; b=.5*np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum(); a=.5*np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1).sum(); use+=b; dens=max(dens,math.sqrt(b/a)/p.d*SZ); p.o['bone']=p.bone; p.o['drop']=p.drop; p.o['i']=i; p.o['inst']=json.dumps([[list(r) for r in (M)] for M in p.inst]); p.o['solo']=1 if p.skip else 0
    print('parts',len(P),'triangles',sum(len(p.o.data.polygons) for p in P),'sheet used %.2f, pixels per metre %.0f'%(use,dens)); bpy.ops.wm.save_as_mainfile(filepath=J('lo.blend'))
def load(): bpy.ops.wm.open_mainfile(filepath=J('lo.blend')); return sorted([o for o in bpy.data.objects if 'bone' in o],key=lambda o:o['i'])
def soup(f,L): # [(object, matrix, group)] -> triangles for bake.c, in game axes
    out=[]
    for o,Q,g in L:
        V,N,U,T,mi=tris(o); Q=np.array(Q); R=Q[:3,:3]; V=V@R.T+Q[:3,3]; N=N@np.linalg.inv(R)
        if np.linalg.det(R)<0: T=T[:,::-1]
        t=T.ravel(); A=np.zeros((len(t),8),'f4'); A[:,0]=V[t,0]; A[:,1]=V[t,2]; A[:,2]=-V[t,1]; A[:,3]=N[t,0]; A[:,4]=N[t,2]; A[:,5]=-N[t,1]; A[:,6:]=U[t]; B=np.zeros((len(T),26),'f4'); B[:,:24]=A.reshape(-1,24); B[:,24]=g; B[:,25]=mi; out.append(B)
    A=np.concatenate(out); open(J(f),'wb').write(np.int32(len(A)).tobytes()+A.tobytes()); return len(A)
def bake():
    import shop,abrams_model as A,subprocess; from abrams_model import POS; I1=Matrix.Identity(4); O=load(); H=os.path.dirname(os.path.abspath(__file__)); exe=J('bake'); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-o',exe,os.path.join(H,'bake.c'),'-lm'])
    run=lambda *a:print(subprocess.check_output([exe,*a],text=True).strip())
    # 1. fine shapes and surface grain, each part only against its own fine version
    soup('lo.bin',[(o,I1,o['i']) for o in O]); P=shop.build(A.tank,True)
    for p in P: fix(p.o); p.o.data.uv_layers.new(name='u')
    print('fine triangles',soup('hi.bin',[(p.o,I1,i) for i,p in enumerate(P)])); run('n',J('lo.bin'),J('hi.bin'),str(SZ),J('n.raw'))
    # 2. worn edges, crevices, shade. Hull and turret apart because one turns on the other
    S=np.zeros((SZ,SZ,3),'f4'); O=load(); key=lambda o:'tur' if o['bone'] in('tur','mant','gun','mg','mgb','lmg') else o['bone'] if o['bone'] in('link','sprocket') or o['bone'][:3]=='ant' else 'hull'
    for k in sorted({key(o) for o in O}):
        G=[o for o in O if key(o)==k]; one=k not in('hull','tur'); pl=[(o,B@Matrix(M)) for o in G for B in POS[o['bone']][:1 if one else None] for M in json.loads(o['inst'])]; first=[(o,POS[o['bone']][4 if o['bone'] in('wheel','arm') else 0]@Matrix(json.loads(o['inst'])[0])) for o in G]
        soup('a.bin',[(o,M,0) for o,M in first]); soup('b.bin',[(o,M,0) for o,M in pl]); run('m',J('a.bin'),J('b.bin'),str(SZ),J('m.raw')); m=np.fromfile(J('m.raw'),'f4').reshape(SZ,SZ,3); g=m.any(2); S[g]=m[g]
    S.tofile(J('m.raw')); [os.remove(J(f)) for f in('a.bin','b.bin','lo.bin','hi.bin')]
dict(model=model,bake=bake).get(step,lambda:None)()
if step in('paint','export'):
    import abrams_out; getattr(abrams_out,step)(load(),W,SZ)
