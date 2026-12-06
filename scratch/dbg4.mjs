import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, adoptPlan, enumeratePlans } from '../src/order.mjs';
import { mount, nextRead } from '../src/receiver.mjs';
let jig=prime(newJig('work','ring-origin'));
jig=adoptPlan(jig,enumeratePlans(jig,limits()).find(p=>p.signature==='north:2|south:2'),limits());
const sealed=sealJig(jig);
let clean=mount(sealed,'clean');for(let i=0;i<4;i++)clean=nextRead(clean,sealed);
let cv=mount(sealed,'covered');for(let i=0;i<4;i++)cv=nextRead(cv,sealed);
console.log('clean source:',clean.source);
console.log('cv source:',cv.source);
console.log('sealed seal:',sealed.seal);
console.log('trial keys clean:',Object.keys(clean));
// Simulate archive loop manually
for(const [key,old] of Object.entries({clean,cv})) {
  let trial=mount(sealed,key);
  for(const _ of old.readings)trial=nextRead(trial,sealed);
  console.log(key,'match?',JSON.stringify(trial)===JSON.stringify(old));
}
