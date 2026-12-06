import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { mount, nextRead } from '../src/receiver.mjs';
import { pack } from '../src/archive.mjs';
import { inner } from '../src/flow.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
const trials={};
for(const key of ['clean','bypass','covered']) {
  let t=mount(sealed,key);
  for(let i=0;i<4;i++)t=nextRead(t,sealed);
  trials[key]=t;
}
const raw=JSON.parse(pack({jig,sealed,order:limits(),work:true,trials,active:'clean',plates:{}}));
console.log('trial keys in archive:',Object.keys(raw.trials));
console.log('each trial.key:',Object.entries(raw.trials).map(([k,v])=>k+'='+v.key));
