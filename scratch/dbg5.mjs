import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
let jig=prime(newJig('work','r'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
console.log('sealed has seal prop:',sealed.seal);
try{ sealJig(sealed); console.log('re-seal ok'); }catch(e){console.log('re-seal ERR:',e.message);}
