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
