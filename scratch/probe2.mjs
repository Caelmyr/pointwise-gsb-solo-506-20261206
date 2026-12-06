import { period, scale } from '../src/flow.mjs';
import { newJig, prime, tools } from '../src/jig.mjs';
import { limits, measure, workChange } from '../src/order.mjs';

const start=prime(newJig('work','ring-origin'));
const ids=Object.keys(tools);
function enumPlans(jig, rules){
  const used=new Set(jig.steps.map(s=>s.id));
  const spentQ=jig.steps.reduce((n,s)=>n+s.quarters,0);
  const avail=ids.filter(id=>!used.has(id));
  const seen=new Set(); const out=[];
  function rec(cur, qBudget, tBudget){
    if(qBudget===0){
      const m=measure(cur,rules);
      if(m.hole===0&&!m.failures.length){
        const sig=[...cur.steps].sort((a,b)=>a.id.localeCompare(b.id)).map(s=>`${s.id}:${s.quarters}`).join('|');
        if(!seen.has(sig)){seen.add(sig);out.push({sig,steps:cur.steps.map(s=>({...s})),time:m.total,drift:m.drift});}
      }
      return;
    }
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
console.log('unique plans:', plans.length);
const groups={};
for(const p of plans){const n=p.steps.length; (groups[n]??=[]).push(p);}
for(const [n,arr] of Object.entries(groups)) console.log(n,'clip:',arr.length);
const pts=[...new Set(plans.map(p=>`(${p.time},${p.drift})`))].sort();
console.log('points:', pts);
const frontier=plans.filter(p=>!plans.some(o=>o!==p&&o.time<=p.time&&o.drift<=p.drift&&(o.time<p.time||o.drift<p.drift)));
console.log('frontier unique:', [...new Set(frontier.map(p=>`(${p.time},${p.drift})`))].sort());
console.log('frontier configs:'); for(const p of frontier.sort((a,b)=>a.time-b.time)) console.log(' ',p.sig);
const g=enumPlans(start, limits({guard:'e11'}));
console.log('guard count:', g.length, 'points:', [...new Set(g.map(p=>`(${p.time},${p.drift})`))].sort());
const gf=g.filter(p=>!g.some(o=>o!==p&&o.time<=p.time&&o.drift<=p.drift&&(o.time<p.time||o.drift<p.drift)));
console.log('guard frontier:', [...new Set(gf.map(p=>`(${p.time},${p.drift})`))].sort());
console.log('tight:', enumPlans(start, limits({time:2,maxDivergence:.49})).length);
// after adopting north half, remaining completable plans
let mid=workChange(start,'north',2,limits());
const rest=enumPlans(mid, limits());
console.log('after north:2, completions:', rest.length, rest.map(p=>p.sig));
// all frontier configs detail incl which clips
console.log('(2,0.5) configs:', plans.filter(p=>p.time===2&&p.drift===.5).map(p=>p.sig));
console.log('(1,1) configs:', plans.filter(p=>p.time===1).map(p=>p.sig));
console.log('(4,0) config:', plans.filter(p=>p.drift===0).map(p=>p.sig));
