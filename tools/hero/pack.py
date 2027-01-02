# Writes the finished man for the game: assets/hero_<kit>.js (mesh) and three sheets for the kit, three for the head.
import sys,pickle,base64,json; KIT=sys.argv[1]; OUT=sys.argv[2]
from pose import *; from view import *; from scipy_free import nearest; from PIL import Image
BONES=['feet','hips','chest','head','gun']
CAT={}
for i,n in enumerate(BN): CAT[i]=np.array([0,0,1,0,0.])
def setc(n,v):
    for i,b in enumerate(BN):
        if b.startswith(n): CAT[i]=np.array(v,float)
setc('root',[0,1,0,0,0]);setc('pelvis',[0,1,0,0,0]);setc('spine05',[0,1,0,0,0]);setc('spine04',[0,.7,.3,0,0]);setc('spine03',[0,.35,.65,0,0]);setc('upperleg',[0,1,0,0,0]);setc('lowerleg',[.5,.5,0,0,0]);setc('foot',[1,0,0,0,0]);setc('toe',[1,0,0,0,0]);setc('neck01',[0,0,.8,.2,0]);setc('neck02',[0,0,.45,.55,0]);setc('neck03',[0,0,.15,.85,0]);setc('head',[0,0,0,1,0])
for h in('jaw','tongue','eye','oris','levator','orbicularis','risorius','temporalis','oculi','special'): setc(h,[0,0,0,1,0])
setc('upperarm01',[0,0,.95,0,.05]);setc('upperarm02',[0,0,.75,0,.25]);setc('lowerarm01',[0,0,.35,0,.65]);setc('lowerarm02',[0,0,.1,0,.9]);setc('wrist',[0,0,0,0,1]);setc('finger',[0,0,0,0,1]);setc('metacarpal',[0,0,0,0,1])
M=np.array([CAT[i] for i in range(len(BN))])
def main():
    d=pickle.load(open(f'man_{KIT}.pkl','rb')); X=d['man']; WB=W0@M; WB/=np.maximum(WB.sum(1,keepdims=True),1e-6); bi=np.unique([x[0] for f in F['body'] for x in f]); P=d['pose']['P']; gun=np.concatenate([q['V'] for q in d['parts'] if q['bone']=='gun'])[::7]
    def legs(V,w): # the hips may sway over planted feet
        t=np.clip((V[:,1]-.08)/.86,0,1); t=t*t*(3-2*t); l=w[:,0]+w[:,1]; w=w.copy(); w[:,0]=l*(1-t);w[:,1]=l*t; return w
    def weights(q):
        V,b=q['V'],q['bone']; w=np.zeros((len(V),5))
        if b=='gun': w[:,4]=1
        elif b=='head': w[:,3]=1
        elif b=='chest': w[:,2]=1
        elif b=='neck': t=np.clip((1.66-V[:,1])/.14,0,1); w[:,3]=1-t;w[:,2]=t
        elif b=='sling': g=gun[nearest(gun,V)]; t=np.clip(1-np.linalg.norm(V-g,axis=1)/.16,0,1); w[:,4]=t; w[:,2]=1-t
        elif b in('hips','thighR','shinL','shinR'): w[:,1]=1
        else: w=WB[bi[nearest(X[bi],V)]]
        if q['name']=='shirt': # the shirt is tied to the hips under the belt, and its weights are evened out
            T=q['T']; S=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); n=len(V); dd=np.maximum(np.bincount(S[:,0],minlength=n),1)
            for _ in range(5): w=(w+np.stack([np.bincount(S[:,0],w[S[:,1],c],n) for c in range(5)],1)/dd[:,None])/2
        return legs(V,w/np.maximum(w.sum(1,keepdims=True),1e-6))
    def flat(V,T,U,N,w,extra=()): # one vertex per place and place on the sheet
        key=np.column_stack([T.ravel(),np.round(U.reshape(-1,2)*65535).astype(int)]); k,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); v=k[:,0]; return [V[v],N[v],k[:,1:],w[v],inv.reshape(-1,3)]+[e[v] for e in extra]
    def joinp(L): o=0;T=[]; out=[[] for _ in L[0]]; [ (out[4].append(l[4]+sum(len(x) for x in out[0])),[out[j].append(l[j]) for j in range(len(l)) if j!=4]) for l in L ]; return [np.concatenate(x) for x in out]
    ls=pickle.load(open(f'lo_{KIT}.pkl','rb')); every=lambda loose:joinp([flat(q['V'],q['T'],q['U'],q['Nv'] if 'st' in q else vnormals(q['V'],q['T']),weights(q)) for q in ls if q['name']!='sample' and ('st' in q)==loose]); body=every(0); veil=every(1) if any('st' in q for q in ls) else None # strips, threads and hairs are a mesh of their own, so that both can be counted in 16 bits
    h=pickle.load(open(f'head_{KIT}.pkl','rb'))['head']; l=h['lash']; hw=WB[bi[nearest(X[bi],h['V'])]]; lw=np.tile([0,0,0,1.,0],(len(l['V']),1)); NV=vnormals(h['V'],h['T']); ln=np.tile(nrm(P['head']*0+d['pose']['R']['head']@np.array([0,.2,1.])),(len(l['V']),1)); head=joinp([flat(h['V'],h['T'],h['U'],NV,hw,(h['C'],)),flat(l['V'],l['T'],l['U'],ln,lw,(l['C'],))]); nskin=len(h['T'])*3
    b64=lambda a,t:base64.b64encode(np.ascontiguousarray(a,t).tobytes()).decode()
    bx=[g[0] for g in(body,head,veil) if g]; lo_=np.min([v.min(0) for v in bx],0)-.01; hi=np.max([v.max(0) for v in bx],0)+.01; sc=float((hi-lo_).max())/65535
    def order(T): # keep neighbours together for the vertex cache
        return T
    def two(w): # the two bones that matter most, in one byte, and the share of the first in another
        i=np.argsort(-w,axis=1); a=np.take_along_axis(w,i,1); return b64(np.stack([i[:,0]*8+i[:,1],np.round(a[:,0]/np.maximum(a[:,0]+a[:,1],1e-9)*255)],1),np.uint8)
    def pk(g): idx=g[4]; w=np.round(g[3]*255); return dict(n=len(g[0]),p=b64(np.round((g[0]-lo_)/sc),np.uint16),q=b64(np.round(np.clip(g[1],-1,1)*127),np.int8),u=b64(g[2],np.uint16),w=two(w),i=b64(idx,np.uint16 if len(g[0])<65536 else np.uint32),wide=len(g[0])>65535)
    o=dict(o=[round(float(x),5) for x in lo_],s=sc,body=pk(body),head=pk(head),**(dict(veil=pk(veil)) if veil else {})); m=head[5]; im=np.where(np.abs(m).max(1)>2e-5)[0]; o['head'].update(skin=nskin,mi=b64(im,np.uint16),md=b64(np.round(m[im]*1e5),np.int16))
    o['eyes']=[]
    for e in h['eyes']: N=nrm(e['V']-e['c']+(d['pose']['R']['head']@np.array([0,0,1.]))*-.0); g=flat(e['V']-e['c'],e['T'],e['U'],N,np.zeros((len(e['V']),5))); o['eyes'].append(dict(c=[round(float(x),5) for x in e['c']],p=b64(np.round(g[0]*1e6),np.int16),q=b64(np.round(g[1]*127),np.int8),u=b64(g[2],np.uint16),i=b64(g[4],np.uint16)))
    R=d['pose']['R']; o['at']=dict(hips=[round(float(x),4) for x in P['root']],chest=[round(float(x),4) for x in P['spine01']],head=[round(float(x),4) for x in P['head']],gun=[round(float(x),4) for x in d['gun'][1]]); o['face']=[round(float(x),4) for x in R['head']@np.array([0,0,1.])]
    s='(window.HEROES=window.HEROES||{}).%s=%s;\n'%(KIT,json.dumps(o,separators=(',',':'))); open(f'{OUT}/hero_{KIT}.js','w').write(s); print('mesh',len(s),'body tris',len(body[4]),'veil',(len(veil[4]),len(veil[0])) if veil else 0,'head',len(head[4]),'verts',len(body[0]),len(head[0]),'morph',len(im))
    import os
    for n,o_,q in(('c','c',88),('n','n',88),('r','r',80),('hc','hc',92),('hn','hn',88),('hr','hr',80)):
        im=Image.open(f't_{KIT}_{n}.png'); f=f'{OUT}/hero_{KIT}_{o_}.webp'; im.save(f,quality=q,method=6,alpha_quality=80); print(f.split('/')[-1],os.path.getsize(f))
main()
