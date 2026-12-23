"""Story check on the real crashes: force 'A was stopped' / 'B was stopped' / 'both moving' and see which can reproduce the evidence."""
import sys,time,numpy as np,infer
from infer import *
k,story=sys.argv[1],sys.argv[2];t=T[k];base=infer.run
def forced(X,t,c):
    if story=='Astop':X[:,0]=0
    if story=='Bstop':X[:,1]=0
    if story=='both':X[:,:2]=np.maximum(X[:,:2],3)
    return base(X,t,c)
infer.run=forced;t0=time.time();b=[]
for s in(0,1):
    X,e,w=solve(t,CR[k],seed=s,n=4000,rounds=12);b.append(np.sort(e)[:20].mean())
print(f"test {k} true {t['v']} story {story:5}: misfit {min(b):.2f}  (runs {b[0]:.2f} {b[1]:.2f})")
