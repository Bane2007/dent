"""Four real RICSAC staged crashes (dents, stopping positions read off published figures; speeds are the measured truth, used only for scoring)."""
import numpy as np,time,sys
from sim import *
mph=.44704;lb=.4536;D=np.radians
# px centre+heading at impact and rest, metres per px, dent points, contact px
T={'8':dict(s=.0170,A0=(325,599,90),B0=(289,406,0),A1=(517,390,46),B1=(625,300,-52),c=(325,463),a=(2.6,0),b=(.4,-.95),mA=4450*lb,mB=4650*lb,LA=5.2,WA=1.93,LB=5.2,WB=1.93,v=(20.8,20.8)),
 '9':dict(s=.0233,A0=(255,396,90),B0=(181,274,0),A1=(692,328,-17),B1=(867,434,-62),c=(255,318),a=(1.78,0),b=(1.72,-1.),mA=2270*lb,mB=4900*lb,LA=3.55,WA=1.5,LB=5.4,WB=2.,v=(21.2,21.2)),
 '4':dict(s=.0380,A0=(241,664,90),B0=(266,540,81),A1=(621,328,-16),B1=(712,169,2),c=(251,595),a=(2.7,-.4),b=(-2.2,.25),mA=4980*lb,mB=3190*lb,LA=5.4,WA=2.,LB=4.3,WB=1.76,v=(38.7,0)),
 '12':dict(s=.0137,A0=(290,415,0),B0=(665,322,190.5),A1=(462,474,12),B1=(817,290,245.5),c=(500,376),a=(2.7,.55),b=(2.2,.33),mA=4540*lb,mB=3150*lb,LA=5.4,WA=2.,LB=4.46,WB=1.66,v=(31.5,31.5))}
wrap=lambda a:(a+np.pi)%(2*np.pi)-np.pi
def obs_from(Ax,Ay,Ap,Bx,By,Bp,cx,cy):
    x,y=rot(-Ap,Bx-Ax,By-Ay); u,v=rot(-Ap,cx-Ax,cy-Ay); return np.stack([x,y,wrap(Bp-Ap),u,v],-1)
def real_obs(t):
    s=t['s'];q=lambda P:(P[0]*s,-P[1]*s,D(P[2]));A,B=q(t['A1']),q(t['B1']);return obs_from(*A,*B,t['c'][0]*s,-t['c'][1]*s)
if __name__=='__main__':
    n=int(sys.argv[2]) if len(sys.argv)>2 else 120000;k=sys.argv[1];t=T[k];r=np.random.default_rng(int(k));t0=time.time()
    p=unknowns(n,r);one=np.ones(n);j=lambda s:r.normal(0,s,n)
    p.update(ax=t['a'][0]-r.uniform(0,.4,n),ay=t['a'][1]+j(.15),bx=t['b'][0]+j(.15),by=t['b'][1]+j(.1),mA=t['mA']*(1+j(.06)),mB=t['mB']*(1+j(.06)),LA=t['LA']*one,WA=t['WA']*one,LB=t['LB']*one,WB=t['WB']*one,kA=.093*t['LA']**2*one,kB=.093*t['LB']**2*one)
    face=lambda a,L,W:np.array([0. if a[0]>.4*L else np.pi if a[0]<-.4*L else np.pi/2 if a[1]>0 else -np.pi/2])
    na=face(t['a'],t['LA'],t['WA'])[0];nb=face(t['b'],t['LB'],t['WB'])[0]
    inB=p['rel']+nb+np.pi; pick=r.random(n)<.5; p['nang']=np.where(pick,na,inB)+j(.15)
    S,c,ok=simulate(p);ok&=np.cos(wrap(inB-na))>.3
    o=obs_from(*S[0][:3],*S[1][:3],*c);ob=real_obs(t);d=o-ob;d[:,2]=wrap(d[:,2]);L=np.hypot(ob[3],ob[4])+1.5
    e=np.sqrt((d[:,0]**2+d[:,1]**2+d[:,3]**2+d[:,4]**2)/(.25*L+.6)**2+(d[:,2]/.35)**2);e[~ok]=9e9
    I=np.argsort(e)[:150];w=np.exp(-.5*(e[I]/max(e[I][30],.5))**2);w/=w.sum()
    def q(x):o=np.argsort(x);c=np.cumsum(w[o]);return [x[o][np.searchsorted(c,z)] for z in(.1,.5,.9)]
    va,vb=q(p['va'][I]/mph),q(p['vb'][I]/mph);rt=wrap(D(t['B0'][2]-t['A0'][2]));re=q(np.degrees(wrap(p['rel'][I]-rt)))
    print(f"test {k}: car A true {t['v'][0]} guess {va[1]:.1f} [{va[0]:.0f}-{va[2]:.0f}] | car B true {t['v'][1]} guess {vb[1]:.1f} [{vb[0]:.0f}-{vb[2]:.0f}] mph | angle error {re[1]:.0f} [{re[0]:.0f},{re[2]:.0f}] deg | best fit {e[I][0]:.2f} | {time.time()-t0:.0f}s")
