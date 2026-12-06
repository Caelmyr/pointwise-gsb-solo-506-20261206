import { change, newJig, prime, readInner, sealJig } from './jig.mjs';
import { limits } from './order.mjs';
import { mount, nextRead } from './receiver.mjs';

export function pack({jig,sealed,order,work,trials,active}) {
  return JSON.stringify({version:1,jig,sealed,order,work,trials,active});
}

function restore(saved) {
  let jig=newJig(saved.key,saved.serial);
  if(saved.primed)jig=prime(jig);
  for(const step of saved.steps)jig=change(jig,step.id,step.quarters);
  for(const _ of saved.readings)jig=readInner(jig);
  if(JSON.stringify(jig)!==JSON.stringify(saved))throw new RangeError('原盘、原边、施底或真夹档与原证冲突。');
  return jig;
}

export function reopen(text) {
  const raw=JSON.parse(text);
  if(raw.version!==1||typeof raw.work!=='boolean')throw new RangeError('未知班档。');
  const jig=restore(raw.jig), sealed=raw.sealed?sealJig(restore({...raw.sealed,seal:undefined})):null;
  if(sealed&&sealed.seal!==raw.sealed.seal)throw new RangeError('原封和真原盘不配。');
  const trials={};
  for(const [key,old] of Object.entries(raw.trials)) {
    let trial=mount(sealed,key);
    for(const _ of old.readings)trial=nextRead(trial,sealed);
    if(JSON.stringify(trial)!==JSON.stringify(old))throw new RangeError('独立台、真实有号读边或原封不配。');
    trials[key]=trial;
  }
  if(raw.active!==null&&!Object.hasOwn(trials,raw.active))throw new RangeError('无此实接收台。');
  return {jig,sealed,order:limits(raw.order),work:raw.work,trials,active:raw.active};
}
