import numpy as np,bpy
from mathutils.kdtree import KDTree
def nearest(A,Q):
    t=KDTree(len(A)); [t.insert(a,i) for i,a in enumerate(A.tolist())]; t.balance(); return np.array([t.find(q)[1] for q in np.asarray(Q).tolist()])
