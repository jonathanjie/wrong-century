# Dresses him: loose MakeHuman garments follow him from the rest pose into the stance as real cloth, so the folds come from the movement.
import sys,pickle; from pose import *; import bpy
def sub2(P,ff,uv,lv=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); u=np.unique([x[0] for f in ff for x in f]); rm=-np.ones(len(P),int);rm[u]=range(len(u)); return u,[[int(rm[x[0]]) for x in f] for f in ff],[[x[1] for x in f] for f in ff]
def run(kit,part,frames=46):
    p=globals()[kit]()[0]; P,ff,uv,R,Wc=garment('clothes/male_casualsuit02',V); P=fit(P,K,Y0); wg=np.zeros((len(P),len(BN)))
    for c in range(3): wg+=W0[R[:,c]]*Wc[:,c:c+1]
    bad=wg.sum(1)<.3; bi=np.where(W0.sum(1)>.5)[0]
    for j in np.where(bad)[0]: wg[j]=W0[bi[np.argmin(((B0[bi]-P[j])**2).sum(1))]]
    wg/=wg.sum(1,keepdims=True); pants=np.zeros(len(P),bool)
    # two pieces: split by connectivity
    lab=np.arange(len(P)); E=np.array([(f[i][0],f[(i+1)%len(f)][0]) for f in ff for i in range(len(f))])
    while True:
        m=np.minimum(lab[E[:,0]],lab[E[:,1]]); l2=lab.copy(); np.minimum.at(l2,E[:,0],m); np.minimum.at(l2,E[:,1],m)
        if (l2==lab).all(): break
        lab=l2
    ids=[i for i in np.unique(lab)]; comp=[(i,(lab==i).sum(),P[lab==i][:,1].mean()) for i in ids]; print(comp)
    want=[i for i,n,y in comp if (y>1.05)==(part=='shirt')]; keep=np.isin(lab,want); fs=[f for f in ff if keep[f[0][0]]]
    u,F2,FU=sub2(P,fs,uv); C=P[u]; wc=wg[u]
    steps=7; rest=Pose();
    def mid(t): # the pose a part of the way there
        q=Pose(); q.solve()
        for b in BN:
            Rm=p.R[b]; a=np.arccos(np.clip((np.trace(Rm)-1)/2,-1,1)); ax=np.array([Rm[2,1]-Rm[1,2],Rm[0,2]-Rm[2,0],Rm[1,0]-Rm[0,1]]); q.abs[b]=rot(ax,a*t) if np.linalg.norm(ax)>1e-6 else np.eye(3)
        q.off={k:v*t for k,v in p.off.items()}; return q.solve()
    ps=[mid(i/(steps-1)) for i in range(steps)]; ps[-1]=p
    def obj(n,V_,F_,shapes):
        me=bpy.data.meshes.new(n); me.from_pydata(V_.tolist(),[],F_); o=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(o); o.shape_key_add(name='b'); o.data.shape_keys.use_relative=True
        for i,X in enumerate(shapes):
            k=o.shape_key_add(name=str(i)); k.data.foreach_set('co',X.ravel().astype(np.float32)); k.value=0
            f0=1+i*move/(steps-1)
            for f,v in((f0-move/(steps-1),0),(f0,1),(f0+move/(steps-1),0 if i<steps-1 else 1)):
                if f>=-50: k.value=v; k.keyframe_insert('value',frame=f)
        for layer in o.data.shape_keys.animation_data.action.layers:
            for st in layer.strips:
                for cb in st.channelbags:
                    for c in cb.fcurves:
                        for kp in c.keyframe_points: kp.interpolation='LINEAR'
        return o
    move=frames*.55; bf=[f for f in F['body']]; ub=np.unique([x[0] for f in bf for x in f]); rm=-np.ones(NB,int);rm[ub]=range(len(ub)); BFc=[[int(rm[x[0]]) for x in f] for f in bf]
    N=vnormals(B0,BT); hand=sum(W0[:,BI[b]] for S in 'LR' for b in sub('wrist.'+S))>.5
    shp=[q.skin(B0,W0)[ub] for q in ps]; col=obj('body',B0[ub],BFc,shp); cm=col.modifiers.new('c','COLLISION'); col.collision.thickness_outer=.004; col.collision.thickness_inner=.01; col.collision.cloth_friction=12
    # slack: a little fuller than the base garment in the leg and sleeve
    so=obj('cloth',C,F2,[q.skin(C,wc) for q in ps]); me=so.data; l=me.uv_layers.new(name='u'); l.data.foreach_set('uv',np.array([uv[x] for f in FU for x in f]).ravel())
    ss=so.modifiers.new('s','SUBSURF'); ss.levels=ss.render_levels=1; ss.boundary_smooth='PRESERVE_CORNERS'
    y=C[:,1]; fore=sum(wc[:,BI[b]] for S in 'LR' for b in sub('wrist.'+S));
    if part=='shirt':
        d_=np.array([np.linalg.norm(C-rest.H['wrist.'+S],axis=1) for S in'LR']).min(0); elb=np.array([np.linalg.norm(C-rest.H['lowerarm01.'+S],axis=1) for S in'LR']).min(0); pin=np.where(d_<.05,1,0)+np.where((np.abs(C[:,0])<.10)&(y>1.47),1,0)*1.+np.where(y<1.06,1,0)
    else: pin=np.where(y<.17,1,0)+np.where(y>.99,1,0)
    pin=np.clip(pin,0,1).astype(float); g=so.vertex_groups.new(name='pin'); [g.add([i],float(w),'REPLACE') for i,w in enumerate(pin) if w>0]; print('pinned',pin.sum(),len(pin))
    cl=so.modifiers.new('c','CLOTH'); s=cl.settings; s.quality=7; s.mass=.25; s.tension_stiffness=18; s.compression_stiffness=14; s.shear_stiffness=6; s.bending_stiffness=4.5; s.tension_damping=s.compression_damping=8; s.shear_damping=6; s.bending_damping=.6; s.air_damping=3; s.vertex_group_mass='pin'; s.pin_stiffness=5; s.shrink_min=-.04 if part=='shirt' else -.04
    c=cl.collision_settings; c.distance_min=.003; c.collision_quality=3; c.use_self_collision=True; c.self_distance_min=.0035; c.self_friction=5
    s2=so.modifiers.new('s2','SUBSURF'); s2.levels=s2.render_levels=1; s2.boundary_smooth='PRESERVE_CORNERS' # settled on the coarser net, then rounded: broad folds, no crinkles
    sc=bpy.context.scene; sc.gravity=(0,-9.81,0); sc.frame_start=-3; sc.frame_end=frames; cl.point_cache.frame_start=-3; cl.point_cache.frame_end=frames; import time; t0=time.time()
    for f in range(-3,frames+1): sc.frame_set(f); so.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;
    print('sim',time.time()-t0)
    e=so.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n=len(e.vertices); co=np.empty(n*3); e.vertices.foreach_get('co',co); co=co.reshape(-1,3); e.calc_loop_triangles(); L=len(e.loops); vi=np.empty(L,int); e.loops.foreach_get('vertex_index',vi); U=np.empty(L*2); e.uv_layers[0].data.foreach_get('uv',U); T=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('loops',T)
    # rest-shape of the same mesh, to know where on the garment each point is
    cl.show_viewport=False; sc.frame_set(-40);
    for k in so.data.shape_keys.key_blocks: k.value=0
    so.data.shape_keys.animation_data_clear(); [setattr(k,'value',0) for k in so.data.shape_keys.key_blocks]; bpy.context.view_layer.update(); e2=so.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); r=np.empty(len(e2.vertices)*3); e2.vertices.foreach_get('co',r); np.savez(f'cl_{kit}_{part}.npz',V=co,vi=vi,U=U.reshape(-1,2),T=T.reshape(-1,3),R=r.reshape(-1,3)); print('saved',n,np.isnan(co).any(),np.abs(co).max(0))
if __name__=='__main__': run(sys.argv[1],sys.argv[2])
