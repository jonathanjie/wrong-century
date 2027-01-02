import ctypes,numpy as np,os
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'bvh.so')); L.mk.restype=ctypes.c_void_p; p=lambda a:a.ctypes.data_as(ctypes.c_void_p); f4=lambda a:np.ascontiguousarray(a,np.float32)
class Tree:
    def __init__(s,V,T): V=f4(V);T=np.ascontiguousarray(T,np.int32); s.h=ctypes.c_void_p(L.mk(p(V),len(V),p(T),len(T)))
    def ao(s,P,N,rays=32,dist=.3): P=f4(P);N=f4(N);o=np.empty(len(P),np.float32); L.ao(s.h,len(P),p(P),p(N),rays,ctypes.c_float(dist),p(o)); return o
    def cast(s,P,D,mx): P=f4(P);D=f4(D);n=len(P);i=np.empty(n,np.int32);t=np.empty(n,np.float32);u=np.empty((n,2),np.float32); L.cast(s.h,n,p(P),p(D),ctypes.c_float(mx),p(i),p(t),p(u)); return i,t,u
