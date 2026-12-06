import { change, newJig, prime, readInner, sealJig } from './jig.mjs';
import { limits } from './order.mjs';
import { mount, nextRead } from './receiver.mjs';

export const ARCHIVE_VERSION=2;

export function pack({jig,sealed,order,work,trials,active,plates={}}) {
  return JSON.stringify({version:ARCHIVE_VERSION,jig,sealed,order,work,trials,active,plates});
}

function restore(saved) {
  let jig=newJig(saved.key,saved.serial);
  if(saved.primed)jig=prime(jig);
  for(const step of saved.steps)jig=change(jig,step.id,step.quarters);
  for(const _ of saved.readings)jig=readInner(jig);
  if(JSON.stringify(jig)!==JSON.stringify(saved))throw new RangeError('原盘、原边、施底或真夹档与原证冲突。');
  return jig;
}

// 窄屏存开：对照端的来源原档与孔环真进度一起重放验证后才恢复。
function restorePlates(plates) {
  const out={};
  for(const [slot,plate] of Object.entries(plates||{})) {
    const state=reopen(plate.source);
    const jig=state.jig;
    if(jig.serial!==plate.serial||jig.key!==plate.key||JSON.stringify(jig.values)!==JSON.stringify(plate.values))
      throw new RangeError('对照端来源原档与保存的实边不符。');
    let walked=jig;
    for(let i=0;i<plate.readings.length;i++)walked=readInner(walked);
    if(JSON.stringify(walked.readings)!==JSON.stringify(plate.readings))
      throw new RangeError('对照端孔环实读与原档重放不符。');
    out[slot]={...plate,values:jig.values,readings:walked.readings};
  }
  return out;
}

export function reopen(text) {
  const raw=JSON.parse(text);
  if(![1,2].includes(raw.version)||typeof raw.work!=='boolean')throw new RangeError('未知班档。');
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
  const plates=raw.version===2?restorePlates(raw.plates):{};
  return {jig,sealed,order:limits(raw.order),work:raw.work,trials,active:raw.active,plates};
}
