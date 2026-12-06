import { divergence, fieldCurls, inner, mesh, plus, probeEdge } from './flow.mjs';
import { assertSealable } from './jig.mjs';

export const fixtures=Object.freeze({clean:{name:'Direct desk',serial:'DR-10',coupling:0}, bypass:{name:'Bypass desk',serial:'BP-15',coupling:1.5},
  covered:{name:'Covered desk',serial:'CV-03',coupling:0,covered:2}});

function signals(sealed,key) {return plus(sealed.values,mesh.map(value=>value*fixtures[key].coupling));}

export function mount(sealed,key) {
  if(!sealed||!Object.hasOwn(fixtures,key))throw new RangeError('须同一真原封和独立回接台。');
  assertSealable(sealed);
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

// 独立证导入：必须从真实封件、真实复收台重导有号读取。
// 抓改方向、错源、错台、填假读数；未读仍列且整圈待补，保原始状态。
export function importEvidence(text,sealed) {
  let raw;
  try{ raw=JSON.parse(text); }catch{ throw new RangeError('独立证须是真实复收台导出的有号原证。'); }
  if(!sealed)throw new RangeError('当前没有可用的真实原封可重导。');
  assertSealable(sealed);
  if(!raw||typeof raw.station!=='string'||typeof raw.source!=='string'||typeof raw.key!=='string'||!Array.isArray(raw.readings))
    throw new RangeError('原证缺真实复收台号、来源或有号读取。');
  const fixture=fixtures[raw.key];
  if(!fixture||fixture.serial!==raw.station)throw new RangeError('错台：原证不属于任何真实复收台。');
  if(raw.source!==sealed.seal)throw new RangeError('错源：原证不是从当前真实原封读取。');
  let expected=mount(sealed,raw.key);
  if(JSON.stringify(raw.local)!==JSON.stringify(expected.local))throw new RangeError('原证的旧站散度或普通格旋被改。');
  if(raw.readings.length>inner.length)throw new RangeError('孔环只有四条真实边。');
  for(let i=0;i<raw.readings.length;i++) {
    const given=raw.readings[i], path=inner[i];
    if(!given||given.id!==path[0]||![1,-1].includes(given.sign)||given.sign!==path[1])
      throw new RangeError('改方向或实边身份：有号读取对不上本台孔环。');
    expected=nextRead(expected,sealed);
    const real=expected.readings[i];
    if(given.raw!==real.raw||given.value!==real.value)
      throw new RangeError('填假读数：有号实读与真实复收台不符。');
  }
  return expected;
}

// 第一真边可导出至 390 像素新页；新页自含原证 JSON，可从同原封同台继续。
export function edgePage(trial) {
  if(!trial||trial.readings.length<1)throw new RangeError('须先在真实复收台读到第一真边。');
  const payload=JSON.stringify(receiptSafe(trial));
  const title=`${trial.station} · 第一真边 ${trial.readings[0].id}`;
  const cell=JSON.stringify(trial.readings[0]);
  return `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta name="viewport" content="width=390,initial-scale=1"><title>${title}</title>
<style>body{margin:0;width:390px;background:#223b38;color:#fffbe7;font:15px/1.5 monospace;padding:18px}
h1{font-size:1.15rem;margin:0 0 .6rem}a,button{color:#1c4a3f;background:#ffd477;border:0;border-radius:.3rem;padding:.55rem .7rem;display:inline-block;text-decoration:none;margin:.4rem .4rem .4rem 0;min-height:42px}
pre{white-space:pre-wrap;background:#172825;border-radius:.4rem;padding:.7rem;overflow-wrap:anywhere}
p{color:#a3bdb2}</style></head><body>
<h1>${title}</h1><p>来源原封 ${trial.source}</p><pre>${cell.replaceAll('<','&lt;')}</pre>
<a id="dl" download="station-ring-evidence.json">下载本站原证 JSON</a>
<button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('json').textContent)">复制原证</button>
<pre id="json" hidden>${payload.replaceAll('<','&lt;')}</pre>
<script>const text=document.getElementById('json').textContent;
const blob=new Blob([text],{type:'application/json'});
document.getElementById('dl').href=URL.createObjectURL(blob);<\/script></body></html>`;
}

function receiptSafe(trial) {return {...trial,...verdict(trial)};}
