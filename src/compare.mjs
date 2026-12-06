import { clips, divergence, edges, fieldCurls, harmonic, inner, mesh, minus, names, period, probeEdge, scale } from './flow.mjs';
import { newJig, readInner } from './jig.mjs';
import { reopen } from './archive.mjs';

// 一端 = 一份从网页正常导出的原档，导入后保留来源文本、实边值和孔环实读。
export function importPlate(text) {
  if(typeof text!=='string'||!text.trim())throw new RangeError('须导入真实导出的原档。');
  let state;
  try{ state=reopen(text); }catch(error){ throw new RangeError(`原档无法重放：${error.message}`); }
  const jig=state.jig;
  return {source:text, serial:jig.serial, key:jig.key, values:jig.values, readings:[]};
}

// 沿孔北(e11)、东(s21)、南(e12,反向)、西(s11,反向)逐边实读。
export function tourPlate(plate) {
  if(!plate||plate.readings.length>=inner.length)throw new RangeError('本盘孔环四边已实读完整。');
  let jig={...newJig(plate.key,plate.serial),values:plate.values};
  for(let i=0;i<plate.readings.length;i++)jig=readInner(jig);
  const stepped=readInner(jig);
  return {...plate,readings:stepped.readings};
}

// 冷开后用来源原档重放，证明保存的实边和实读仍来自真实原档。
export function verifyPlate(plate) {
  const fresh=importPlate(plate.source);
  if(fresh.serial!==plate.serial||fresh.key!==plate.key)throw new RangeError('原档来源与保存的对照端不符。');
  if(JSON.stringify(fresh.values)!==JSON.stringify(plate.values))throw new RangeError('对照端实边值被改，原证失效。');
  let jig=fresh;
  for(let i=0;i<plate.readings.length;i++)jig=readInner(jig);
  if(JSON.stringify(jig.readings)!==JSON.stringify(plate.readings))throw new RangeError('孔环实读与原档重放不符。');
  return {...plate,values:fresh.values};
}

export function tourSummary(plate) {
  const rows=plate.readings.map((reading,i)=>({
    turn:i+1, id:reading.id, sign:reading.sign,
    direction:reading.sign===1?'正读':'反读', value:reading.value, shown:reading.value/scale,
  }));
  const complete=rows.length===inner.length;
  const sum=complete?rows.reduce((n,row)=>n+row.value,0):null;
  return {rows, complete, sum:sum===null?null:sum/scale};
}

// 判别只看实边值，不看盘名。
export function comparePlates(a,b) {
  if(!a||!b)throw new RangeError('两端都须先导入真实原档。');
  const divA=divergence(a.values), divB=divergence(b.values);
  const curlA=fieldCurls(a.values), curlB=fieldCurls(b.values);
  const divergenceSame=JSON.stringify(divA)===JSON.stringify(divB);
  const curlSame=JSON.stringify(curlA)===JSON.stringify(curlB);
  const edgeRows=edges.map((line,i)=>({
    id:line.id, from:names[line.from], to:names[line.to],
    a:a.values[i], b:b.values[i], same:a.values[i]===b.values[i],
  }));
  const ring=(()=>{
    if(a.readings.length!==inner.length||b.readings.length!==inner.length)return null;
    const sa=a.readings.reduce((n,r)=>n+r.value,0), sb=b.readings.reduce((n,r)=>n+r.value,0);
    return {a:sa/scale,b:sb/scale,same:sa===sb};
  })();
  return {
    sameSerial:a.serial===b.serial,
    divergenceSame, curlSame, ring, edgeRows,
    periodA:period(a.values)/scale, periodB:period(b.values)/scale,
  };
}

// 同一对位的真实边差，以及该差场是否就是无散无旋的调和来源。
export function traceHarmonic(a,b) {
  if(!a||!b)throw new RangeError('两端都须先导入真实原档。');
  const delta=minus(b.values,a.values);
  const divFree=divergence(delta).every(v=>v===0);
  const curlFree=fieldCurls(delta).every(v=>v===0);
  let multiple=delta.every(v=>v===0)?0:null;
  if(multiple===null) {
    const ratios=[];
    let consistent=true;
    mesh.forEach((m,i)=>{
      if(m===0){ if(delta[i]!==0)consistent=false; }
      else {
        const c=delta[i]/m;
        if(!Number.isInteger(c))consistent=false;
        ratios.push(c);
      }
    });
    if(consistent&&ratios.length&&ratios.every(c=>c===ratios[0]))multiple=ratios[0];
  }
  // 四条原狭缝各自接地解出的都是同一个调和场，调和来源不靠盘名。
  const singleSlitHarmonic=Object.values(clips).every(slit=>JSON.stringify(harmonic(slit))===JSON.stringify(mesh));
  return {
    deltaRows:edges.map((line,i)=>({id:line.id,from:names[line.from],to:names[line.to],
      a:a.values[i],b:b.values[i],delta:delta[i],mesh:mesh[i]})),
    divergenceFree:divFree, curlFree, harmonicMultiple:multiple, singleSlitHarmonic,
  };
}

export { probeEdge };
