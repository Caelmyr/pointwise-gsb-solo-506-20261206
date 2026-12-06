import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, workChange, enumeratePlans, frontier, adoptPlan, measure, driftMap } from '../src/order.mjs';
import { mount, nextRead, verdict, importEvidence, edgePage } from '../src/receiver.mjs';
import { importPlate, tourPlate, comparePlates, traceHarmonic, verifyPlate } from '../src/compare.mjs';
import { pack, reopen } from '../src/archive.mjs';
import { receipt } from '../src/app.mjs';
import { inner } from '../src/flow.mjs';
const base=order=>({jig:null,sealed:null,order,work:true,trials:{},active:null,plates:{}});
const q=pack({...base(limits()),jig:newJig('quiet','SER-Q')});
const l=pack({...base(limits()),jig:newJig('loop','SER-L')});
let A=importPlate(q), B=importPlate(l);
for(const _ of inner){A=tourPlate(A);B=tourPlate(B);}
let jig=prime(newJig('work','ring-origin'));
const rules=limits();
let plans=enumeratePlans(jig,rules);
jig=adoptPlan(jig,plans.find(p=>p.signature==='north:2|south:2'),rules);
const sealed=sealJig(jig);
let clean=mount(sealed,'clean'), bypass=mount(sealed,'bypass');
for(let i=0;i<4;i++){clean=nextRead(clean,sealed);bypass=nextRead(bypass,sealed);}
let cv=mount(sealed,'covered');for(let i=0;i<4;i++)cv=nextRead(cv,sealed);
let one=mount(sealed,'clean');one=nextRead(one,sealed);
const full=pack({jig,sealed,order:rules,work:true,trials:{clean,bypass,cv},active:'clean',plates:{a:A}});
const raw=JSON.parse(full);
console.log('raw.sealed.seal=',raw.sealed.seal);
console.log('sealed.seal=',sealed.seal);
console.log('same values?',JSON.stringify(raw.sealed.values)===JSON.stringify(sealed.values));
// reconstruct manually
import('../src/archive.mjs');
try{ const r=reopen(full); console.log('ok'); }catch(e){console.log('ERR',e.message);}
