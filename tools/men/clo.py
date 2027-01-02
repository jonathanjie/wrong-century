# Reads MakeHuman clothes, hair and beards (.mhclo + .obj) and fits them to any body made by mh.py.
import numpy as np,os,re
def obj(f):
    V=[];U=[];F=[];FT=[]
    for l in open(f,errors='ignore'):
        a=l.split()
        if not a: continue
        if a[0]=='v': V.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': U.append([float(x) for x in a[1:3]])
        elif a[0]=='f': F.append([int(x.split('/')[0])-1 for x in a[1:]]); FT.append([int(x.split('/')[1])-1 for x in a[1:]] if '/' in a[1] and a[1].split('/')[1] else [0]*len(a[1:]))
    return np.array(V),np.array(U) if U else np.zeros((1,2)),F,FT
def fit(d,Vb):
    """d: folder; Vb: body vertices in metres. Returns V,U,F,FT"""
    m=[f for f in os.listdir(d) if f.endswith('.mhclo')][0]; o=[f for f in os.listdir(d) if f.endswith('.obj')][0]; V,U,F,FT=obj(d+'/'+o); R=[];sc=[1,1,1]; on=False
    for l in open(d+'/'+m,errors='ignore'):
        a=l.split()
        if not a: 
            continue
        if a[0] in('x_scale','y_scale','z_scale'): k='xyz'.index(a[0][0]); sc[k]=abs(Vb[int(a[1])][k]-Vb[int(a[2])][k])/float(a[3]); continue
        if a[0]=='verts': on=True; continue
        if on:
            if re.match(r'^-?[\d.]',a[0]): R.append([float(x) for x in a])
            elif R: on=False
    P=np.zeros((len(V),3))
    for i,r in enumerate(R[:len(V)]):
        if len(r)==1: P[i]=Vb[int(r[0])]
        else: P[i]=Vb[int(r[0])]*r[3]+Vb[int(r[1])]*r[4]+Vb[int(r[2])]*r[5]+np.array(r[6:9])*sc
    return P,U,F,FT
