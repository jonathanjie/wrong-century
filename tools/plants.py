# The plants of the field on one sheet, assets/nature/plants.webp: eight grasses above (brightness is used, colour comes from the field), eight herbs below in their own colours.
# Most are photographed plants from Poly Haven, set together and rendered by Blender; reed and thistle are put together from leaves.
# usage: plants.py <folder with ph/ and al/> ; needs bpy
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import bpy,numpy as np; from PIL import Image,ImageFilter; from scipy import ndimage as nd
S=sys.argv[1]+'/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/nature/'); W=512
def scene(): bpy.ops.wm.read_factory_settings(use_empty=True)
def load(k):
    a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=S+f'ph/{k}/{k}.gltf'); N=[o for o in bpy.data.objects if o not in a and o.type=='MESH']
    for m in {m for o in N for m in o.data.materials}:
        t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(S+f'al/{k}_Alpha.png'); i.image.colorspace_settings.name='Non-Color'; t.links.new(i.outputs['Color'],b.inputs['Alpha']); b.inputs['Roughness'].default_value=1
        for l in list(b.inputs['Normal'].links)+list(b.inputs['Roughness'].links): t.links.remove(l)
    for o in N: o.hide_render=True
    return N
def place(src,x,y,s,rz,tilt=(0,0)):
    o=src.copy(); bpy.context.scene.collection.objects.link(o); o.hide_render=False; o.rotation_mode='XYZ'; o.location=(x,y,0); o.scale=(s,)*3; o.rotation_euler=(np.pi/2*0+tilt[0],tilt[1],rz); return o
def shot(w,h):
    sc=bpy.context.scene; c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); c.data.type='ORTHO'; c.data.ortho_scale=max(w,h); c.location=(0,-20,h/2); c.rotation_euler=(np.pi/2,0,0); sc.camera=c; wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=1.
    sc.render.engine='CYCLES'; sc.cycles.samples=20; sc.cycles.use_denoising=False; sc.cycles.transparent_max_bounces=32; sc.cycles.max_bounces=3; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.resolution_x=sc.render.resolution_y=W; sc.render.threads_mode='FIXED'; sc.render.threads=1; f='/tmp/_plant.png' if not os.environ.get('TMPDIR') else os.environ['TMPDIR']+'/_plant.png'; sc.render.filepath=f; bpy.ops.render.render(write_still=True); return Image.open(f).convert('RGBA').copy()
def many(k,pick,n,w,h,s,sx=.7,tilt=.15,seed=1):
    scene(); N=load(k); N=[o for o in N if any(p in o.name for p in pick)]; r=np.random.default_rng(seed)
    for i in range(n): place(N[i%len(N)],r.uniform(-1,1)*w/2*sx,r.uniform(-.3,.3)*w*.3,s*r.uniform(.75,1.15),r.uniform(0,6.3),(r.normal()*tilt,r.normal()*tilt))
    return shot(w,h)
C=[]
C.append(many('grass_medium_01',['large','mid'],9,.62,.62,1.5,.45))
C.append(many('grass_medium_01',['tall'],26,.55,.55,1.6,.5,.2))
C.append(many('grass_medium_02',['_c','_d'],6,.62,.62,1.35,.35))
C.append(many('grass_medium_02',['_e','_d'],7,.8,.8,1.55,.35,.1))
C.append(many('grass_bermuda_01',['medium','tall','long'],60,.3,.3,1.6,.6,.2))
C.append(many('grass_medium_02',['_a','_b'],9,.5,.5,1.3,.6,.9,3)) # trodden
def stubble():
    import twigs as tw; c=tw.Card(5)
    for i in range(60): x=c.r.uniform(70,950); h=c.r.uniform(150,330); c.stem([(x,0),(x+c.r.normal()*25,h)],c.r.uniform(9,14),8,np.array([205,176,118])*c.r.uniform(.7,1.1))
    for i in range(25): x=c.r.uniform(100,900); y=c.r.uniform(8,60); a=c.r.normal()*.25; L=c.r.uniform(90,260); c.stem([(x,y),(x+L*np.cos(a),max(4,y+L*np.sin(a)))],9,6,np.array([196,168,112])*c.r.uniform(.7,1.05))
    return c
def seeds():
    import twigs as tw; c=tw.Card(6); r=c.r
    for i in range(34):
        x=Q=r.uniform(330,690); h=r.uniform(520,960); l=(x-512)*.9+r.normal()*60; P=[(x+l*u*u,h*u) for u in np.linspace(0,1,9)]; c.stem(P,6,3.5,np.array([188,168,112])*r.uniform(.7,1.1))
        for j in range(16): u=.72+.28*j/16; p=(x+l*u*u,h*u); a=r.normal()*.6; c.stem([p,(p[0]+np.sin(a)*34*(1.3-u),p[1]+26)],9,3,np.array([206,180,124])*r.uniform(.7,1.1))
    for i in range(50): x=r.uniform(300,720); h=r.uniform(180,520); l=(x-512)*.9+r.normal()*120; c.stem([(x+l*u*u,h*u*(1-.15*u*u)) for u in np.linspace(0,1,7)],9,2.5,np.array([150,150,84])*r.uniform(.6,1.2))
    return c
def card(c):
    f=lambda x:np.asarray(Image.fromarray(x.astype('f4')).resize((W,W),Image.BOX)); a=f(c.a); q=np.dstack([f(c.c[...,k]*c.a) for k in range(3)])/np.maximum(a,1e-3)[...,None]; return Image.fromarray(np.clip(np.dstack([q,a*255]),0,255).astype('u1'))
sys.argv=[sys.argv[0],sys.argv[1]]
C.append(card(stubble())); C.append(card(seeds()))
C.append(many('fern_02',['_a','_b','_c','_d'],4,.8,.8,1.2,.3,.05))
C.append(many('nettle_plant',['tall','medium'],9,.3,.3,1.35,.55,.06))
C.append(many('weed_plant_02',['_a','_b','_c'],3,.42,.42,1.3,.25,.1))
C.append(many('dandelion_01',['_a','_b','_d'],3,.4,.4,1.25,.35,.05))
def thistle():
    import twigs as tw; c=tw.Card(7); r=c.r
    def blade(p,a,L): # a lobed leaf with spines, as short strokes on both sides of a rib
        p=np.array(p,float); d=np.array([np.sin(a),np.cos(a)]); n=np.array([d[1],-d[0]]); g=np.array([104,124,92])*r.uniform(.6,1.15); rib=lambda u:p+d*L*u-np.array([0,L*.35*u*u]);
        for j in range(13):
            u=(j+.6)/13; w=L*.27*np.sin(np.pi*min(1,u*.85+.1))*(1 if j%2 else .5)
            for q in (1,-1): e=rib(u)+n*q*w+d*w*.5; c.stem([rib(u),(rib(u)+e)/2,e],L*.085,2,g*r.uniform(.85,1.1)); c.stem([e,e+n*q*7+d*6],2.5,1,(190,186,140))
        c.stem([rib(u) for u in np.linspace(0,1,7)],7,2,(168,176,136))
    for k in range(4):
        x=512+(k-1.5)*95; h=r.uniform(600,880); l=(k-1.5)*70; P=[(x+l*u,h*u) for u in np.linspace(0,1,10)]; c.stem(P,15,8,(98,108,70)); heads=[P[-1]]
        for s in (.55,.72,.84): p=np.array(P[int(s*9)]); q=p+np.array([r.choice([-1,1])*r.uniform(60,120),r.uniform(90,170)]); c.stem([p,(p+q)/2+[0,-10],q],9,6,(98,108,70)); heads.append(q)
        for j in range(11): u=(j+.3)/12; blade((x+l*u,h*u),(1 if j%2 else -1)*r.uniform(.9,1.5),250*(1-.6*u))
        for q in heads:
            c.stem([q-np.array([0,16]),q+np.array([0,20])],34,30,(92,104,62))
            for a in np.linspace(-1.1,1.1,26): L=r.uniform(38,56); c.stem([q+np.array([np.sin(a)*12,18]),q+np.array([np.sin(a)*L*.85,18+np.cos(a*.8)*L])],5,3,np.array([128,74,120])*r.uniform(.75,1.2))
    return c
def reed():
    import twigs as tw; L=tw.S2(); c=tw.Card(8); r=c.r
    for k in range(13):
        x=512+r.normal()*120; h=r.uniform(640,930); l=r.normal()*80; P=[(x+l*u*u,h*u) for u in np.linspace(0,1,10)]; c.stem(P,10,5,(140,130,76))
        for j in range(8): u=.12+.7*j/8; c.leaf(L[j%4],x+l*u*u,h*u,(1 if j%2 else -1)*r.uniform(.35,.95),r.uniform(260,360),r.normal()*.2,1.05,np.array([1.02,1.05,.62])*r.uniform(.75,1.15),r.uniform(.5,1))
        for j in range(46): u=j/46; p=(x+l+r.normal()*13*(1-u),h-20+u*110); a=.5+r.normal()*.5; c.stem([p,(p[0]+np.sin(a)*34*(1.1-u),p[1]-np.cos(a)*16)],6,3,np.array([128,98,78])*r.uniform(.7,1.3))
    return c
C.append(card(thistle())); C.append(card(reed())); C.append(many('celandine_01',['_c','_d','_a'],9,.5,.5,1.5,.55,.1)); C.append(many('wild_rooibos_bush',['_a','_b','_c','_d'],5,1.,1.,1.1,.35,.1))
im=Image.new('RGBA',(8*256,512));
for i,c in enumerate(C):
    q=np.array(c).astype(float); a=q[...,3]; b=np.array(Image.fromarray(q.astype('u1')).resize((256,256),Image.BOX)).astype(float); ix=nd.distance_transform_edt(b[...,3]<90,return_distances=False,return_indices=True); m=(b[...,3]<90)[...,None]; b[...,:3]=np.where(m,b[ix[0],ix[1],:3],b[...,:3]); b[:,:3,3]=0; b[:,-3:,3]=0; b[:2,:,3]=0; im.paste(Image.fromarray(b.astype('u1')),(i%8*256,i//8*256)); print(i,round(a.mean()/255,2))
im.save(O+'plants.webp',quality=84,alpha_quality=90,method=6,exact=True); print(os.path.getsize(O+'plants.webp')//1000)
