import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans, measure } from '../src/order.mjs';
import { mount, nextRead } from '../src/receiver.mjs';
import { pack, reopen } from '../src/archive.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
let clean=mount(sealed,'clean');for(let i=0;i<4;i++)clean=nextRead(clean,sealed);
const full=pack({jig,sealed,order:limits(),work:true,trials:{clean},active:'clean',plates:{}});
console.log('sealed keys',Object.keys(sealed));
console.log('jig keys',Object.keys(jig));
try{ const r=reopen(full); console.log('ok',r.sealed.seal); }catch(e){console.log('ERR',e.message);}
