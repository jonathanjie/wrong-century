# Sky photos (tonemapped) plus tiny HDR versions for lighting, and ground and material textures.
import sys,os,json,base64,math; import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS=None
S=sys.argv[1]+'/ph/'; A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/')
def hdr(f):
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
M=dict(dawn='qwantani_sunrise_puresky',noon='kloofendal_48d_partly_cloudy_puresky',dust='wasteland_clouds_puresky',rain='overcast_soil_puresky',overcast='mud_road_puresky',smoke='belfast_sunset_puresky',snow='snow_field_puresky'); R={}
for k,n in M.items():
    im=Image.open(S+n+'_sky.jpg').convert('RGB').resize((4096,2048),Image.LANCZOS); im.crop((0,0,4096,1152)).save(A+f'sky_{k}.jpg',quality=80,optimize=True)
    H=hdr(S+n+'.hdr'); h,w,_=H.shape; L=H@[.3,.59,.11]; y,x=np.unravel_index(L[:h//2].argmax(),(h//2,w)); el=(.5-(y+.5)/h)*180
    hz=np.asarray(im)[930:1000].mean((0,1)); a=np.minimum(H,60); s=a.reshape(64,h//64,128,w//128,3).mean((1,3)); m=s.max(-1); e=np.ceil(np.log2(np.maximum(m,1e-9))); rg=np.concatenate([np.clip(s/2.**e[...,None]*256,0,255),np.clip(e+128,0,255)[...,None]],-1).astype(np.uint8)
    R[k]=dict(u=round((x+.5)/w,4),el=round(el,2),mean=round(float(L[:h//2].mean()),3),max=round(float(L.max()),1),hz=[int(v) for v in hz],env=base64.b64encode(rg.tobytes()).decode()); print(k,{a:b for a,b in R[k].items() if a!='env'})
open(A+'skies.js','w').write('window.SKYDATA='+json.dumps(R,separators=(',',':'))+';\n')
for k,n in dict(grass='forrest_ground_01',mud='brown_mud_02',dirt='grass_path_2',cliff='rock_face_03',snow='snow_02').items():
    c=Image.open(S+n+'_Diffuse.jpg').convert('RGB'); c.save(A+f'g_{k}.jpg',quality=82); N=Image.open(S+n+'_nor_gl.jpg').convert('RGB'); N.save(A+f'g_{k}_n.jpg',quality=84)
def det(n,s=1024): # detail relative to its own average
    a=np.asarray(Image.open(S+n+'_Diffuse.jpg').convert('L').resize((s,s)),float); return np.clip(128*a/a.mean(),0,255).astype(np.uint8)
Image.fromarray(np.stack([det('rough_linen'),det('brown_leather'),det('metal_plate_02')],-1)).save(A+'detail.jpg',quality=85)
