import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { pack, reopen } from '../src/archive.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
console.log('jig has seal?',('seal' in jig), 'sealed.seal=',sealed.seal);
const full=pack({jig,sealed,order:limits(),work:true,trials:{},active:null,plates:{}});
try{ const r=reopen(full); console.log('reopen ok', r.sealed.seal); }catch(e){console.log('ERR',e.message);}
