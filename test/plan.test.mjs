import assert from 'node:assert/strict';
import { test } from 'node:test';
import { index, period } from '../src/flow.mjs';
import { newJig, prime, tools } from '../src/jig.mjs';
import { adoptPlan, driftMap, enumeratePlans, frontier, limits, measure, workChange } from '../src/order.mjs';
import { pack, reopen } from '../src/archive.mjs';

const start=()=>prime(newJig('work','ring-origin'));
const apply=(jig,selections,rules=limits())=>selections.reduce((cur,[id,q])=>workChange(cur,id,q,rules),jig);

test('plan | standard limits yield exactly 36 real quarter combos and the known frontier', () => {
  const plans=enumeratePlans(start(),limits());
  assert.equal(plans.length,36);
  // 每组合真实闭环：总夹档=全档且环和 0
  assert.ok(plans.every(p=>p.steps.reduce((n,s)=>n+s.quarters,0)===4));
  const front=frontier(plans);
  const points=[...new Set(front.map(p=>`(${p.time},${p.drift})`))].sort();
  assert.deepEqual(points,['(1,1)','(2,0.5)','(4,0)']);
  assert.equal(front.filter(p=>p.time===1).length,4);
  assert.equal(front.filter(p=>p.time===2&&p.drift===.5).length,6);
  assert.equal(front.filter(p=>p.time===4).length,1);
});

test('plan | operation orderings are not counted as distinct arrangements', () => {
  const plans=enumeratePlans(start(),limits());
  const sig=plans.map(p=>p.signature);
  assert.equal(new Set(sig).size,sig.length);
  assert.ok(plans.some(p=>p.signature==='north:2|south:2'));
  assert.equal(plans.filter(p=>p.steps.length===1).length,5);
  assert.equal(plans.filter(p=>p.steps.length===2).length,18);
  assert.equal(plans.filter(p=>p.steps.length===3).length,12);
  assert.equal(plans.filter(p=>p.steps.length===4).length,1);
});

test('plan | frontier trials north full, north-south halves and full mesh all appear with same value kept', () => {
  const plans=enumeratePlans(start(),limits());
  for(const signature of ['north:4','north:2|south:2','mesh:4'])
    assert.ok(plans.some(p=>p.signature===signature));
  const measured=signature=>plans.find(p=>p.signature===signature);
  assert.deepEqual([measured('north:4').time,measured('north:4').drift],[1,1]);
  assert.deepEqual([measured('north:2|south:2').time,measured('north:2|south:2').drift],[2,.5]);
  assert.deepEqual([measured('mesh:4').time,measured('mesh:4').drift],[4,0]);
});

test('plan | guard on true inner edge e11 leaves 15 plans with only two frontier tiers', () => {
  const guarded=enumeratePlans(start(),limits({guard:'e11'}));
  assert.equal(guarded.length,15);
  const points=[...new Set(frontier(guarded).map(p=>`(${p.time},${p.drift})`))].sort();
  assert.deepEqual(points,['(1,1)','(2,0.5)']);
  assert.ok(guarded.every(p=>p.steps.every(s=>tools[s.id].field[index.e11]===0)));
});

test('plan | guard blocks only future clips and never rolls back adopted steps', () => {
  const used=workChange(start(),'north',2,limits());
  const guarded=enumeratePlans(used,limits({guard:'e11'}));
  assert.ok(guarded.length>0);
  assert.ok(guarded.every(p=>p.steps.some(s=>s.id==='north'&&s.quarters===2)));
});

test('plan | time 2 with drift at most .49 has no feasible arrangement', () => {
  assert.equal(enumeratePlans(start(),limits({time:2,maxDivergence:.49})).length,0);
});

test('plan | adopting a frontier plan really applies every clip once and closes the ring', () => {
  const plans=enumeratePlans(start(),limits()), plan=plans.find(p=>p.signature==='north:2|south:2');
  const done=adoptPlan(start(),plan,limits());
  assert.equal(period(done.values),0);
  assert.deepEqual(done.steps.map(s=>s.id),['north','south']);
  assert.equal(measure(done,limits()).complete,true);
});

test('plan | remaining plans after an adopted half clip can fully close again', () => {
  const mid=workChange(start(),'north',2,limits());
  const rest=enumeratePlans(mid,limits());
  assert.equal(rest.length,6);
  assert.ok(rest.every(p=>p.steps.some(s=>s.id==='north')));
  for(const plan of rest)assert.equal(period(adoptPlan(mid,plan,limits()).values),0);
});

test('plan | drift map reports real per-station divergence change against G+H baseline', () => {
  const full=apply(start(),[['mesh',4]]);
  assert.deepEqual(driftMap(full),Array(16).fill(0));
  const single=apply(start(),[['east',4]]);
  assert.equal(Math.max(...driftMap(single).map(Math.abs)),1);
});

test('plan | adopting an infeasible plan under tightened limits cannot seal', () => {
  const plans=enumeratePlans(start(),limits());
  const mesh=plans.find(p=>p.signature==='mesh:4');
  assert.throws(()=>adoptPlan(start(),mesh,limits({time:3})),/器时|闭环/);
});

test('plan | same origin cold opened on a narrow session continues a distinct adopted work order', () => {
  const first=apply(start(),[['north',2]]);
  const saved=pack({jig:first,sealed:null,order:limits(),work:true,trials:{},active:null,plates:{}});
  const back=reopen(saved);
  assert.deepEqual(back.jig.steps,[{id:'north',quarters:2,cost:1}]);
  const rest=enumeratePlans(back.jig,limits());
  const done=adoptPlan(back.jig,rest.find(p=>p.signature==='north:2|south:2'),limits());
  assert.equal(period(done.values),0);
  // 另一独立会话从同一原档走不同方案
  const other=reopen(saved);
  const alt=adoptPlan(other.jig,enumeratePlans(other.jig,limits()).find(p=>p.signature==='east:2|north:2'),limits());
  assert.equal(period(alt.values),0);
  assert.notDeepEqual(alt.steps,done.steps);
});

test('plan | mesh costs four unit times while each physical clip costs one', () => {
  assert.equal(tools.mesh.cost,4);
  for(const id of ['north','east','south','west'])assert.equal(tools[id].cost,1);
});
