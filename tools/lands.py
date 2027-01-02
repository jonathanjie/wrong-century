# Pictures for lands.js: walls, roofs and boards, and the four extra skies.
# python3 -I tools/lands.py <folder with the Poly Haven downloads>
import sys,os,json,base64; import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS=None
S=sys.argv[1]+'/'; A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/')
def hdr(f): # Radiance picture to floats
    b=open(f,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); _,h,_,w=b[i:j].split(); h,w=int(h),int(w); p=j+1; out=np.zeros((h,w,4),np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                n=b[p]; p+=1
                if n>128: out[y,x:x+n-128,c]=b[p]; p+=1; x+=n-128
                else: out[y,x:x+n,c]=np.frombuffer(b,np.uint8,n,p); p+=n; x+=n
    e=out[...,3].astype(float); return out[...,:3]*np.where(e>0,2.**(e-136),0)[...,None]
R={}
for k,n in dict(june='kloofendal_43d_clear',winter='quarry_04',predawn='rosendal_park_sunset',mist='qwantani_dawn').items():
    n+='_puresky'; im=Image.open(S+n+'_sky.jpg').convert('RGB').resize((4096,2048),Image.LANCZOS); im.crop((0,0,4096,1152)).save(A+f'sky_{k}.jpg',quality=80,optimize=True)
    H=hdr(S+n+'.hdr'); h,w,_=H.shape; L=H@[.3,.59,.11]; y,x=np.unravel_index(L[:h//2].argmax(),(h//2,w)); el=(.5-(y+.5)/h)*180
    hz=np.asarray(im)[930:1000].mean((0,1)); a=np.minimum(H,60); s=a.reshape(64,h//64,128,w//128,3).mean((1,3)); m=s.max(-1); e=np.ceil(np.log2(np.maximum(m,1e-9))); rg=np.concatenate([np.clip(s/2.**e[...,None]*256,0,255),np.clip(e+128,0,255)[...,None]],-1).astype(np.uint8)
    R[k]=dict(u=round((x+.5)/w,4),el=round(el,2),mean=round(float(L[:h//2].mean()),3),max=round(float(L.max()),1),hz=[int(v) for v in hz],env=base64.b64encode(rg.tobytes()).decode()); print(k,{a:b for a,b in R[k].items() if a!='env'})
open(A+'skies2.js','w').write('Object.assign(window.SKYDATA,'+json.dumps(R,separators=(',',':'))+');\n')
def pic(n,t): return np.asarray(Image.open(S+n+t).convert('RGB'),float)
def save(k,c,n):
    Image.fromarray(np.clip(c,0,255).astype(np.uint8)).save(A+f't_{k}.webp',quality=74,method=6); Image.fromarray(np.clip(n,0,255).astype(np.uint8)).resize((768,768),Image.LANCZOS).save(A+f't_{k}_n.jpg',quality=80,optimize=True)
# Relative pictures: average grey, so the colour comes from the thing that wears them
for k,n in dict(stone='stacked_stone_wall',ashlar='japanese_stone_wall',brick='red_brick_03',board='weathered_plank_siding',plank='weathered_planks',tile='clay_roof_tiles_02',slate='grey_roof_tiles',plaster='white_plaster_rough_01',straw='thatch_roof_angled').items():
    c=pic(n,'_Diffuse.jpg'); l=c@[.3,.59,.11]; c=l[...,None]+(c-c.mean((0,1))-(l-l.mean())[...,None])*.8; save(k,c*128/l.mean(),pic(n,'_nor_gl.jpg'))
# The land walls of Constantinople: limestone blocks with a band of thin red brick, four metres to a tile
c,n=pic('japanese_stone_wall','_Diffuse.jpg'),pic('japanese_stone_wall','_nor_gl.jpg'); l=(c@[.3,.59,.11])[...,None]; l=l/l.mean(); c=(l**.8)*np.array([176,164,140])*.94+(c-c@np.array([[.3]*3,[.59]*3,[.11]*3]))*.5
bc=np.asarray(Image.open(S+'castle_brick_07_Diffuse.jpg').convert('RGB').crop((0,0,1024,330)).resize((1024,200),Image.LANCZOS),float); bn=np.asarray(Image.open(S+'castle_brick_07_nor_gl.jpg').convert('RGB').crop((0,0,1024,330)).resize((1024,200),Image.LANCZOS),float)
bl=(bc@[.3,.59,.11])[...,None]; bc=bl+(bc-bl)*.75; bc=bc*1.25+12; g=np.random.default_rng(4); e=np.cumsum(g.normal(0,1.2,1024)); e-=np.linspace(e[0],e[-1],1024); e=np.clip(e,-9,9); yy=np.arange(1024)[:,None]
m=np.clip((yy-(412+e))/5,0,1)*np.clip(((588-e[::-1])-yy)/5,0,1); B,N=np.zeros((1024,1024,3)),np.full((1024,1024,3),[128,128,255.]); B[400:600],N[400:600]=bc,bn; m=m[...,None]; save('wall',c*(1-m)+B*m,n*(1-m)+N*m)
