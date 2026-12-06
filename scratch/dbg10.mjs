import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { mount, nextRead, importEvidence } from '../src/receiver.mjs';
import { receipt } from '../src/app.mjs';
import { pack, reopen } from '../src/archive.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
let clean=mount(sealed,'clean');for(let i=0;i<4;i++)clean=nextRead(clean,sealed);
const good=JSON.stringify(receipt(clean));
const muts=[s=>{s.readings[0].sign=-1;},s=>{s.source='x';},s=>{s.station='BP-15';s.key='bypass';},s=>{s.readings[1].value=1;}];
for(const mut of muts){const bad=JSON.parse(good);mut(bad);try{importEvidence(JSON.stringify(bad),sealed);}catch(e){}}
console.log('clean.key after:',clean.key,'station:',clean.station);
const full=pack({jig,sealed,order:limits(),work:true,trials:{clean},active:'clean',plates:{}});
try{reopen(full);console.log('ok');}catch(e){console.log('ERR',e.message);}
