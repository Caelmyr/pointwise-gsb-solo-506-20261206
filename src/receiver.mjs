import { divergence, fieldCurls, inner, mesh, plus, probeEdge } from './flow.mjs';
import { sealJig } from './jig.mjs';

export const fixtures=Object.freeze({clean:{name:'Direct desk',serial:'DR-10',coupling:0}, bypass:{name:'Bypass desk',serial:'BP-15',coupling:1.5},
  covered:{name:'Covered desk',serial:'CV-03',coupling:0,covered:2}});

function signals(sealed,key) {return plus(sealed.values,mesh.map(value=>value*fixtures[key].coupling));}

export function mount(sealed,key) {
  if(!sealed||!Object.hasOwn(fixtures,key)||sealJig(sealed).seal!==sealed.seal)throw new RangeError('须同一真原封和独立回接台。');
  const actual=signals(sealed,key);
  return {key,station:fixtures[key].serial,source:sealed.seal,local:{divergence:divergence(actual),curl:fieldCurls(actual)},readings:[]};
}

export function nextRead(trial,sealed) {
  const fixture=fixtures[trial.key], turn=trial.readings.length;
  if(!fixture||fixture.serial!==trial.station||trial.source!==sealed.seal||!inner[turn])throw new RangeError('本原封在此独立台无下一真边。');
  const path=inner[turn], reading=turn===fixture.covered?{id:path[0],sign:path[1],raw:null,value:null}:probeEdge(signals(sealed,trial.key),path);
  return {...trial,readings:[...trial.readings,reading]};
}

export function verdict(trial) {
  const actual=trial.readings.length===4&&trial.readings.every(read=>read.value!==null);
  const value=actual?trial.readings.reduce((sum,reading)=>sum+reading.value,0):null;
  const sign=trial.local.curl.every(n=>n===0);
  return {legacy:sign?'signed':'reject',result:!actual?'pending':value===0?'accept':'reject',value};
}
