import { divergence, fieldCurls, period, plus, primer, mesh, inner, probeEdge, scale, index, clips } from '../src/flow.mjs';
import { newJig, prime, tools } from '../src/jig.mjs';
import { limits, measure, workChange } from '../src/order.mjs';

const quiet=newJig('quiet','q'), loop=newJig('loop','l');
console.log('div same:', JSON.stringify(divergence(quiet.values))===JSON.stringify(divergence(loop.values)));
console.log('curl quiet:', fieldCurls(quiet.values), 'curl loop:', fieldCurls(loop.values));
console.log('period quiet/loop:', period(quiet.values)/scale, period(loop.values)/scale);
console.log('loop-quiet == mesh:', JSON.stringify(loop.values)===JSON.stringify(plus(primer,mesh)));
const diff=loop.values.map((v,i)=>v-quiet.values[i]);
console.log('diff is mesh:', JSON.stringify(diff)===JSON.stringify(mesh), 'div diff:', new Set(divergence(diff)).size, 'curl diff:', new Set(fieldCurls(diff)).size, 'period diff:', period(diff)/scale);

// enumerate plans from primed blank
const start=prime(newJig('work','ring-origin'));
const ids=Object.keys(tools);
function enumPlans(jig, rules){
  const used=new Set(jig.steps.map(s=>s.id));
  const spentQ=jig.steps.reduce((n,s)=>n+s.quarters,0);
  const out=[];
  const avail=ids.filter(id=>!used.has(id));
  function rec(cur, qBudget, tBudget, first){
    // closure needs total quarters ==4
    if(qBudget===0){ const m=measure(cur,rules); if(m.hole===0&&m.total<=rules.time&&m.drift<=rules.maxDivergence&&!m.failures.length) out.push({steps:cur.steps.map(s=>({...s})),time:m.total,drift:m.drift}); return; }
    for(const id of avail){
      if(cur.steps.some(s=>s.id===id)) continue;
      if(tools[id].cost>tBudget) continue;
      for(let q=1;q<=Math.min(4,qBudget);q++){
        let next;
        try{ next=workChange(cur,id,q,rules); }catch{ continue; }
        rec(next, qBudget-q, tBudget-tools[id].cost);
      }
    }
  }
  rec(jig, 4-spentQ, rules.time-jig.steps.reduce((n,s)=>n+s.cost,0));
  return out;
}
const plans=enumPlans(start, limits());
console.log('plan count default:', plans.length);
const pts=[...new Set(plans.map(p=>p.time+','+p.drift))].sort();
console.log('all (time,drift) points:', pts);
// pareto
const sorted=[...new Map(plans.map(p=>[p.time+'|'+p.drift,p])).values()];
const frontier=sorted.filter(p=>!sorted.some(o=>o!==p&&o.time<=p.time&&o.drift<=p.drift&&(o.time<p.time||o.drift<p.drift)));
console.log('frontier:', frontier.map(p=>`(${p.time},${p.drift})`));
const g15=enumPlans(start, limits({guard:'e11'}));
console.log('guard e11 count:', g15.length, 'frontier:', [...new Set(g15.map(p=>`(${p.time},${p.drift}`))].sort());
const none=enumPlans(start, limits({time:2,maxDivergence:.49}));
console.log('tight count:', none.length);
// ring tour values
for(const [name,j] of [['quiet',quiet],['loop',loop]]){
  const vals=inner.map(d=>probeEdge(j.values,d).value/scale);
  console.log(name, vals, 'sum', vals.reduce((a,b)=>a+b,0));
}
