import { run } from '../src/crash3d.ts'
const mph=.44704,lb=.4536,D=Math.PI/180,car=(L,W,m,H=1.42)=>({L,W,H,m}),dr=(v,d=.05)=>({v,steer:0,drag:[d,d,d,d],massF:1})
const f=(n,s)=>{let t=performance.now(),o;for(let i=0;i<50;i++)o=run(s);t=(performance.now()-t)/50;if(!o)return console.log(n,'no contact');console.log(n.padEnd(34),`${t.toFixed(2)}ms`,'hits',o.hits,o.settled?'':'NOT SETTLED',o.rest.map(r=>`(${r.x.toFixed(1)},${r.y.toFixed(1)}) ${(r.h/D).toFixed(0)}deg up${r.up.toFixed(2)}`).join(' | '),'max crush',o.crush.map(c=>Math.max(...c).toFixed(2)).join('/'))}
const P={mu:.7,muc:.5,stiff:1}
// real tests, true speeds, real impact layout -> compare with measured rest poses in A's impact frame
f('RICSAC 8 want A(3.6,-3.3)-44 B',{a:car(5.2,1.93,4450*lb),b:car(5.2,1.93,4650*lb),da:dr(20.8*mph,.1),db:dr(20.8*mph,.1),xb:3.6-20.8*mph*0+.1,yb:.45+.2,hb:-90*D,...P})
f('RICSAC 12 want A 12deg B 246',{a:car(5.4,2,4540*lb),b:car(4.46,1.66,3150*lb),da:dr(31.5*mph,.2),db:dr(31.5*mph,.2),xb:5.15,yb:1.27,hb:190.5*D,...P})
f('RICSAC 4 rear hit',{a:car(5.4,2,4980*lb),b:car(4.3,1.76,3190*lb),da:dr(38.7*mph,.1),db:dr(0,.1),xb:4.9,yb:-.95,hb:-9*D,...P})
f('gentle bump 10 km/h',{a:car(4.5,1.86,1500),b:car(4.5,1.86,1500),da:dr(2.8,.6),db:dr(0,.6),xb:4.6,yb:0,hb:0,...P})
f('T-bone 70 km/h into SUV',{a:car(4.5,1.86,1500),b:car(4.7,1.9,2100,1.85),da:dr(19.4,.1),db:dr(12,.1),xb:3.4,yb:.5,hb:-90*D,...P})
f('SUV sideways fast (should roll?)',{a:car(4.5,1.86,1500),b:car(4.7,1.8,2000,2.0),da:dr(25,.1),db:dr(20,.9),xb:3.4,yb:1.8,hb:-80*D,...P,mu:.95})
