import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { mount, nextRead, fixtures } from '../src/receiver.mjs';
import { pack, reopen } from '../src/archive.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
const trials={};
for(const key of ['clean','bypass','covered']) {
  let t=mount(sealed,key);
  for(let i=0;i<4;i++)t=nextRead(t,sealed);
  trials[key]=t;
}
const full=pack({jig,sealed,order:limits(),work:true,trials,active:'clean',plates:{}});
try{ const r=reopen(full); console.log('reopen OK',Object.keys(r.trials)); }catch(e){console.log('ERR',e.message);}
