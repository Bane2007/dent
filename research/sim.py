"""Planar two-car crash: rigid impact at the dent, then four-wheel tyre slide to rest. Batched numpy. Units: m, s, kg, rad."""
import numpy as np
G=9.81
def rot(t,x,y): c,s=np.cos(t),np.sin(t); return c*x-s*y, s*x+c*y
def simulate(p, dt=.02, T=9.):
    """p: dict of arrays (n,). a?,b? = dent point in each car's frame (x forward, y left). Car A starts at origin heading 0.
    returns impact frame rest poses A(x,y,psi), B(x,y,psi), contact point is (cx,cy)."""
    n=len(p['va']); f=np.float32
    psiA=np.zeros(n); psiB=p['rel']
    cx,cy=p['ax'],p['ay']; bx,by=rot(psiB,p['bx'],p['by']); xB,yB=cx-bx,cy-by
    rax,ray=cx,cy; rbx,rby=bx,by
    vax,vay=p['va'],np.zeros(n); vbx,vby=p['vb']*np.cos(psiB),p['vb']*np.sin(psiB)
    N=p['nang']; nx,ny=np.cos(N),np.sin(N); tx,ty=-ny,nx     # normal points from A into B
    ux,uy=vax-vbx,vay-vby; un=ux*nx+uy*ny; ut=ux*tx+uy*ty
    mA,mB=p['mA'],p['mB']; IA,IB=mA*p['kA'],mB*p['kB']
    cr=lambda ax,ay,bx,by:ax*by-ay*bx
    an,at=cr(rax,ray,nx,ny),cr(rax,ray,tx,ty); bn,bt=cr(rbx,rby,nx,ny),cr(rbx,rby,tx,ty)
    im=1/mA+1/mB; Knn=im+an**2/IA+bn**2/IB; Ktt=im+at**2/IA+bt**2/IB; Knt=an*at/IA+bn*bt/IB
    rn=(1+p['e'])*un; det=Knn*Ktt-Knt**2
    Jn=(Ktt*rn-Knt*ut)/det; Jt=(Knn*ut-Knt*rn)/det
    lim=p['muc']*Jn; sl=np.abs(Jt)>lim; sg=np.sign(Jt)
    Jn2=rn/(Knn+sg*p['muc']*Knt); Jn=np.where(sl,Jn2,Jn); Jt=np.where(sl,sg*p['muc']*Jn2,Jt)
    valid=(un>1)&(Jn>0)
    Jx,Jy=Jn*nx+Jt*tx,Jn*ny+Jt*ty
    # energy lost in the impact (goes into bending metal)
    p['_loss']=.5*un*Jn*(1-p['e'])+np.maximum(0,.5*ut*Jt)
    S=[]
    for (x,y,psi,vx,vy,rx,ry,m,I,sgn,dr,st,L,W) in (
        (np.zeros(n),np.zeros(n),psiA,vax,vay,rax,ray,mA,IA,-1,p['dragA'],p['steerA'],p['LA'],p['WA']),
        (xB,yB,psiB,vbx,vby,rbx,rby,mB,IB,1,p['dragB'],p['steerB'],p['LB'],p['WB'])):
        vx=vx+sgn*Jx/m; vy=vy+sgn*Jy/m; w=sgn*cr(rx,ry,Jx,Jy)/I
        x,y,psi,vx,vy,w=[np.array(q,dtype=f) for q in (x,y,psi,vx,vy,w)]
        wx=np.stack([.29*L,.29*L,-.29*L,-.29*L],1).astype(f); wy=np.stack([.42*W,-.42*W,.42*W,-.42*W],1).astype(f)
        ste=np.stack([st,st,0*st,0*st],1).astype(f); cs,ss=np.cos(ste),np.sin(ste); mu=p['mu'].astype(f)[:,None]
        k=(I/m).astype(f); dr=dr.astype(f)
        for _ in range(int(T/dt)):
            c,s=np.cos(psi),np.sin(psi); u=c*vx+s*vy; v=-s*vx+c*vy
            wu=u[:,None]-w[:,None]*wy; wv=v[:,None]+w[:,None]*wx
            lo=cs*wu+ss*wv; la=-ss*wu+cs*wv
            fl=-dr*np.tanh(lo/.4); fs=-np.tanh(la/np.maximum(.5,.12*np.abs(lo)))*np.sqrt(np.maximum(1-fl**2,.05))
            fx=mu*G/4*(cs*fl-ss*fs); fy=mu*G/4*(ss*fl+cs*fs)
            ax,ay=fx.sum(1),fy.sum(1); al=(wx*fy-wy*fx).sum(1)/k
            vx+=dt*(c*ax-s*ay); vy+=dt*(s*ax+c*ay); w+=dt*al; x+=dt*vx; y+=dt*vy; psi+=dt*w
            if np.abs(vx).max()+np.abs(vy).max()<.1: break
        S.append((x,y,psi,np.hypot(vx,vy)))
    return S,(cx,cy),valid
def unknowns(n,r):
    """everything the drivers cannot tell us"""
    dr=lambda:np.where(r.random((n,4))<.35,r.uniform(.5,1,(n,4)),r.uniform(.01,.25,(n,4)))
    st=lambda:np.where(r.random(n)<.5,r.normal(0,.05,n),r.normal(0,.25,n))
    pk=lambda:np.where(r.random(n)<.15,0,r.uniform(0,22,n))
    return dict(va=pk(),vb=pk(),rel=r.uniform(-np.pi,np.pi,n),e=r.uniform(0,.2,n),muc=r.uniform(.3,.8,n),mu=r.uniform(.55,.85,n),dragA=dr(),dragB=dr(),steerA=st(),steerB=st())
