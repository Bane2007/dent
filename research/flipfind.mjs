import { find } from '../src/infer3d.ts'
const C={L:4.5,W:1.85,H:1.42,m:1500},S={L:4.75,W:1.95,H:1.75,m:2150}
for(const lie of ['side','roof']){const t=Date.now(),f=find({a:C,b:S,dentsA:[{x:2.25,y:0,z:.55,d:.48}],dentsB:[{x:.3,y:.97,z:.6,d:.48}],restA:{x:0,y:0,h:0,lie:'wheels'},restB:{x:5,y:3,h:1,lie},mu:[.6,.85],loose:1.3},'both',1,650,9);console.log('SUV on its',lie,'-> misfit',f.misfit.toFixed(2),'place',f.parts.place.toFixed(2),((Date.now()-t)/1000).toFixed(1)+'s')}
