import { divergence, fieldCurls, index, mesh, minus, period, plus, primer, rawAt, scale } from './flow.mjs';
import { change, tools } from './jig.mjs';

export function limits({time=4, maxDivergence=1, guard=null}={}) {
  if(!Number.isInteger(time)||time<1||time>12||!Number.isFinite(maxDivergence)||maxDivergence<0)throw new RangeError('请输入实际可用器时和非负站差。');
  if(guard!==null&&!Object.hasOwn(index,guard))throw new RangeError('保护的须是真有号原边。');
  return {time,maxDivergence,guard};
}

export function measure(jig,rules) {
  const total=jig.steps.reduce((n,step)=>n+step.cost,0);
  const changeInDivergence=jig.primed?divergence(minus(jig.values,plus(mesh,primer))):[];
  const drift=Math.max(0,...changeInDivergence.map(Math.abs))/scale;
  const hole=period(jig.values)/scale;
  const failures=[];
  if(total>rules.time)failures.push('器时超限');
  if(drift>rules.maxDivergence)failures.push('最大站差超限');
  if(fieldCurls(jig.values).some(Boolean))failures.push('普通格实旋超限');
  return {total,drift,hole,failures,complete:jig.primed&&hole===0&&!failures.length};
}

export function workChange(jig,id,quarters,rules) {
  const after=change(jig,id,quarters);
  if(rules.guard!==null&&rawAt(tools[id].field,rules.guard)!==0)throw new RangeError('本夹会动保护的真边。');
  const usage=measure(after,rules);
  if(usage.total>rules.time)throw new RangeError('器时不足。');
  return after;
}

// 各站散度相对完成原底 G+H 的实际变化（实单位）。
export function driftMap(jig) {
  if(!jig.primed)return [];
  return divergence(minus(jig.values,plus(mesh,primer))).map(v=>v/scale);
}

// 只按夹档组合枚举（不按重排操作重复计），每组都是可完全闭环的真实安排。
export function enumeratePlans(jig,rules) {
  if(!jig.primed)throw new RangeError('原底真已施之后才排续工单。');
  const ids=Object.keys(tools);
  const used=new Set(jig.steps.map(step=>step.id));
  const spentQ=jig.steps.reduce((n,step)=>n+step.quarters,0);
  const spentT=jig.steps.reduce((n,step)=>n+step.cost,0);
  const seen=new Set(), plans=[];
  function rec(current,qBudget,tBudget) {
    if(qBudget===0) {
      const usage=measure(current,rules);
      if(usage.hole===0&&!usage.failures.length) {
        const signature=[...current.steps].sort((a,b)=>a.id.localeCompare(b.id)).map(s=>`${s.id}:${s.quarters}`).join('|');
        if(!seen.has(signature)) {
          seen.add(signature);
          plans.push({signature,steps:current.steps.map(s=>({...s})),time:usage.total,drift:usage.drift,hole:usage.hole});
        }
      }
      return;
    }
    for(const id of ids) {
      if(used.has(id)||current.steps.some(s=>s.id===id)||tools[id].cost>tBudget)continue;
      for(let q=1;q<=Math.min(4,qBudget);q++) {
        let after;
        try{ after=workChange(current,id,q,rules); }catch{ continue; }
        rec(after,qBudget-q,tBudget-tools[id].cost);
      }
    }
  }
  rec(jig,4-spentQ,rules.time-spentT);
  return plans;
}

// 总器时与最大站散度绝对偏移都向小的相反要求：完整非支配组，同价值配置全保留。
export function frontier(plans) {
  return plans.filter(p=>!plans.some(o=>o!==p&&o.time<=p.time&&o.drift<=p.drift&&(o.time<p.time||o.drift<p.drift)));
}

// 采用后逐个真下夹；先前实下的档不回滚，最终不满足现有限制不能封盘。
export function adoptPlan(jig,plan,rules) {
  let current=jig;
  for(const step of plan.steps) {
    const prior=current.steps.find(s=>s.id===step.id);
    if(prior) {
      if(prior.quarters!==step.quarters)throw new RangeError('该夹已实下的档与工单不符，不能改档。');
      continue;
    }
    current=workChange(current,step.id,step.quarters,rules);
  }
  const usage=measure(current,rules);
  if(usage.hole!==0||!usage.complete)throw new RangeError('采用的安排未能真实闭环，未达现有限制。');
  return current;
}
