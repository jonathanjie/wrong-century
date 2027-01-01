"""python3 tools/horse_scan.py scan.glb out.npz : a scan of a life-size horse turned into a clean distance grid for horse_shape.py
Scan: "Hunt Museum - Horse Outside", The Hunt Museum, CC0, https://sketchfab.com/3d-models/1cd8a30ce7594f369fbf7f68fc336f02 (a painted fibreglass horse on a base).
Base and tail are cut off, both sides made one, lumps smoothed; lower legs, hooves, ears, eyes, nostrils and mouth are modelled in horse_shape.py."""
import numpy as np,sys,json,struct
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
def glb(path):
    b=open(path,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); D=b[28+n:]; V=[];T=[];c=0
    def acc(i): a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; k={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(D,{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    for m in J['meshes']:
        for p in m['primitives']: q=acc(p['attributes']['POSITION']); V.append(q); T.append(acc(p['indices']).reshape(-1,3).astype(int)+c); c+=len(q)
    return np.concatenate(V).astype(float),np.concatenate(T)
if __name__=='__main__':
    if sys.argv[1].endswith('.npz'): d=np.load(sys.argv[1]); V,T=d['V'],d['T']
    else: V,T=glb(sys.argv[1]); raise SystemExit('turn the scan upright first: see PLACE')
    V=V.copy(); V[:,0]-=-.165+.026*V[:,2]; V=V*.2334+np.array([0,3.27*.2334,-.33])
    fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); ar=np.linalg.norm(fn,axis=1); fn/=ar[:,None]+1e-12; C=V[T].mean(1)
    # tail: what lies behind the buttocks near the middle
    tail=(np.abs(C[:,0])<.11)&(C[:,2]<-1.33)&(C[:,1]<1.50)&(C[:,1]>.55); keep=(C[:,1]>.03)&~tail&(ar>1e-12); C,fn,T=C[keep],fn[keep],T[keep]; P=np.concatenate([C,V[T[:,0]]*.5+C*.5,V[T[:,1]]*.5+C*.5]); N=np.concatenate([fn]*3); tr=cKDTree(P); print(len(P))
    h=.008; lo=np.array([-.016,0,-1.75]); n=np.array([54,290,358]); G=np.stack(np.meshgrid(*[lo[k]+np.arange(n[k])*h for k in range(3)],indexing='ij'),-1).reshape(-1,3).astype(np.float32); D=[]
    for s in(1,-1):
        g=G*np.array([s,1,1]); d,i=tr.query(g,k=6,distance_upper_bound=.07,workers=1); m=np.isfinite(d[:,0]); o=np.full(len(g),np.nan); q=g[m]; w=np.zeros(len(q)); a=np.zeros(len(q))
        for k in range(6):
            j=np.minimum(i[m][:,k],len(P)-1); ok=np.isfinite(d[m][:,k]); dd=((q-P[j])*N[j]).sum(1); ww=np.where(ok,1/(d[m][:,k]+.002)**2,0); w+=ww; a+=ww*dd
        o[m]=np.sign(a)*np.minimum(d[m][:,0],np.abs(a/w)*1.0+.002); D.append(o.reshape(n))
    np.savez(sys.argv[2],L=D[0].astype('f4'),R=D[1].astype('f4'),lo=lo,h=h)
