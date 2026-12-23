"""Sequential Monte Carlo search: find crashes that end the way the real one did. Uses dents (place + depth) and stopping positions only."""
import numpy as np,time,sys
from sim import *
from real import T,real_obs,wrap,mph,D
# dent depth, average metres, and width engaged, read off the published damage figures (test 9: none published -> None)
CR={'8':((.13,1.9),(.22,2.6)),'4':((.35,1.5),(.40,1.7)),'12':((.50,1.1),(.50,1.1)),'9':None}
AB={'front':(61e3,413e3),'side':(25e3,460e3),'rear':(64e3,262e3)}  # generic crush stiffness, N/m and N/m^2 (CRASH3-style)
def face(a,L): return 'front' if a[0]>.4*L else 'rear' if a[0]<-.4*L else 'side'
def fang(a,L): return {'front':0.,'rear':np.pi}.get(face(a,L), np.pi/2 if a[1]>0 else -np.pi/2)
def energy(a,L,c,w): A,B=AB[face(a,L)]; return w*(A*c+B*c*c/2+A*A/(2*B))
NAMES=['va','vb','rel','e','muc','mu','steerA','steerB','nmix']+[f'dA{i}' for i in range(4)]+[f'dB{i}' for i in range(4)]+['jax','jay','jbx','jby','mfA','mfB']
LO=np.array([0,0,-np.pi,0,.3,.55,-.6,-.6,0]+[.01]*8+[-.4,-.35,-.35,-.25,.85,.85]);HI=np.array([24,24,np.pi,.2,.8,.85,.6,.6,1]+[1]*8+[0,.35,.35,.25,1.15,1.15])
def lp(X): # log prior shape beyond the box: wheels usually roll and point ahead unless crushed
    z=np.zeros(len(X)); z+=-X[:,6:8].__abs__().sum(1)/.12; z+=-(X[:,9:17]/.35).sum(1)*.5; z+=-.5*((X[:,17:21]/[.4,.15,.15,.12])**2).sum(1)-.5*(((X[:,21:23]-1)/.06)**2).sum(1); return z
def run(X,t,crush):
    n=len(X);one=np.ones(n);g=lambda k:X[:,NAMES.index(k)]
    na,nb=fang(t['a'],t['LA']),fang(t['b'],t['LB']);rel=wrap(g('rel'));mix=g('nmix')
    d=wrap(rel+nb+np.pi-na);nang=na+mix*d
    p=dict(va=g('va'),vb=g('vb'),rel=rel,e=g('e'),muc=g('muc'),mu=g('mu'),steerA=g('steerA'),steerB=g('steerB'),dragA=X[:,9:13],dragB=X[:,13:17],
      ax=t['a'][0]+g('jax'),ay=t['a'][1]+g('jay'),bx=t['b'][0]+g('jbx'),by=t['b'][1]+g('jby'),mA=t['mA']*g('mfA'),mB=t['mB']*g('mfB'),
      LA=t['LA']*one,WA=t['WA']*one,LB=t['LB']*one,WB=t['WB']*one,kA=.093*t['LA']**2*one,kB=.093*t['LB']**2*one,nang=nang)
    S,c,ok=simulate(p,dt=.03);ok&=np.abs(d)<1.75
    o=obs(*S[0][:3],*S[1][:3],*c)-real_obs(t);o[:,2]=wrap(o[:,2])
    ob=real_obs(t);sc=.12*np.hypot(ob[3],ob[4])+.5
    e2=(o[:,[0,1,3,4]]**2).sum(1)/sc**2/2+(o[:,2]/.2)**2
    if crush:
        cr,(cx,cy)=lambda a,b,x,y:a*y-b*x,c
        ke=lambda m,k,vx,vy,w:.5*m*(vx**2+vy**2+k*w**2)
        E=p['_loss']; Ec=energy(t['a'],t['LA'],*crush[0])+energy(t['b'],t['LB'],*crush[1]); e2=e2+(np.log(np.maximum(E,1)/Ec)/.35)**2
    return np.where(ok,np.sqrt(e2),1e3)
def obs(*a):
    from real import obs_from; return obs_from(*a)
def solve(t,crush,seed=0,n=6000,rounds=14):
    r=np.random.default_rng(seed);w0=HI-LO;Q=lambda m:LO+w0*r.random((m,len(LO)))
    def prior(m):
        X=Q(m*3);X[:,6:8]=r.laplace(0,.12,(m*3,2)).clip(-.6,.6);X[:,9:17]=r.exponential(.45,(m*3,8)).clip(.01,1)
        for i in(0,1):X[r.random(m*3)<.12,i]=0
        nb,na=fang(t['b'],t['LB']),fang(t['a'],t['LA']);X=X[np.abs(wrap(X[:,2]+nb+np.pi-na))<1.75];return X[:m]
    X=prior(n*3);e=run(X,t,crush);K=900
    for k in range(rounds):
        I=np.argsort(e)[:K];X,e=X[I],e[I];tol=max(np.quantile(e,.5),1.);w=np.exp(-.5*(e/tol)**2);w/=w.sum()
        J=r.choice(len(X),n,p=w);J2,J3=r.integers(0,len(X),n),r.integers(0,len(X),n)
        g=r.choice([.25,.5,.8],n)[:,None];Y=X[J]+g*(X[J2]-X[J3])+r.normal(0,.01,(n,len(LO)))*w0
        z=r.random((n,2))<.06;Y[:,:2]=np.where(z,0,Y[:,:2]);Y=np.where(Y<LO,2*LO-Y,Y);Y=np.where(Y>HI,2*HI-Y,Y).clip(LO,HI)
        a=np.log(r.random(n))<lp(Y)-lp(X[J]);Y=Y[a];ey=run(Y,t,crush);X=np.vstack([X,Y]);e=np.r_[e,ey]
    I=np.argsort(e)[:1500];X,e=X[I],e[I];w=np.exp(-.5*e**2)+1e-300;return X,e,w/w.sum()
def q(x,w,z=(.1,.5,.9)):o=np.argsort(x);c=np.cumsum(w[o]);return [x[o][min(np.searchsorted(c,a),len(x)-1)] for a in z]
if __name__=='__main__':
    k=sys.argv[1];use=len(sys.argv)<3;t=T[k];t0=time.time();X,e,w=solve(t,CR[k] if use else None)
    va,vb=q(X[:,0]/mph,w),q(X[:,1]/mph,w);rt=wrap(D(t['B0'][2]-t['A0'][2]));re=q(np.degrees(wrap(X[:,2]-rt)),w)
    print(f"test {k} {'with depth' if use and CR[k] else 'no depth  '}: A true {t['v'][0]:4} -> {va[1]:4.1f} [{va[0]:.0f}-{va[2]:.0f}] | B true {t['v'][1]:4} -> {vb[1]:4.1f} [{vb[0]:.0f}-{vb[2]:.0f}] mph | angle err {re[1]:4.0f} [{re[0]:.0f},{re[2]:.0f}] | best {e[0]:.2f} | {time.time()-t0:.0f}s")
