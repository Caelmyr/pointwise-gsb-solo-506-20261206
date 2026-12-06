import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { mount, nextRead } from '../src/receiver.mjs';
import { importPlate, tourPlate } from '../src/compare.mjs';
import { pack, reopen } from '../src/archive.mjs';
import { inner } from '../src/flow.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
let A=importPlate(pack({jig:newJig('quiet','SER-Q'),sealed:null,order:limits(),work:true,trials:{},active:null,plates:{}}));
for(const _ of inner)A=tourPlate(A);
const trials={};
for(const key of ['clean','bypass','covered']) {let t=mount(sealed,key);for(let i=0;i<4;i++)t=nextRead(t,sealed);trials[key]=t;}
const full=pack({jig,sealed,order:limits(),work:true,trials,active:'clean',plates:{a:A}});
try{ const r=reopen(full); console.log('reopen OK'); }catch(e){console.log('ERR',e.message);}
