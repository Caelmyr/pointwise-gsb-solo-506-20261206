import assert from 'node:assert/strict';
import { inner } from '../src/flow.mjs';
import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, workChange, enumeratePlans, frontier, adoptPlan, measure, driftMap } from '../src/order.mjs';
import { mount, nextRead, verdict, importEvidence, edgePage } from '../src/receiver.mjs';
import { importPlate, tourPlate, comparePlates, traceHarmonic, verifyPlate } from '../src/compare.mjs';
import { pack, reopen, ARCHIVE_VERSION } from '../src/archive.mjs';
import { receipt } from '../src/app.mjs';

const base=order=>({jig:null,sealed:null,order,work:true,trials:{},active:null,plates:{}});

// 1) 双原盘：导出->交换->冷开->各走完整孔环->对照
const q=pack({...base(limits()),jig:newJig('quiet','SER-Q')});
const l=pack({...base(limits()),jig:newJig('loop','SER-L')});
let A=importPlate(q), B=importPlate(l);
for(const _ of inner){A=tourPlate(A);B=tourPlate(B);}
const cmp=comparePlates(A,B);
assert.equal(cmp.divergenceSame&&cmp.curlSame,true);
assert.deepEqual([cmp.ring.a,cmp.ring.b],[0,1]);
assert.equal(traceHarmonic(A,B).harmonicMultiple,1);
// 交换两端
assert.equal(traceHarmonic(B,A).harmonicMultiple,-1);
// 冷开保存对照
const saved=pack({...base(limits()),jig:newJig('work','W'),plates:{a:A,b:B}});
const cold=reopen(saved);
assert.equal(ARCHIVE_VERSION,2);
assert.deepEqual(cold.plates.a.readings.map(r=>r.id),inner.map(d=>d[0]));
assert.doesNotThrow(()=>verifyPlate(cold.plates.b));

// 2) 续工单全旅程
let jig=prime(newJig('work','ring-origin'));
const rules=limits();
let plans=enumeratePlans(jig,rules);
assert.equal(plans.length,36);
assert.deepEqual([...new Set(frontier(plans).map(p=>`(${p.time},${p.drift})`))].sort(),['(1,1)','(2,0.5)','(4,0)']);
// 采用北南各半
jig=adoptPlan(jig,plans.find(p=>p.signature==='north:2|south:2'),rules);
assert.equal(measure(jig,rules).complete,true);
assert.equal(Math.max(...driftMap(jig).map(Math.abs)),.5);
const sealed=sealJig(jig);
assert.match(sealed.seal,/north:2\/south:2/);

// 护边 e11：从新盘验证 15 套与两档
const guarded=enumeratePlans(prime(newJig('work','g')),limits({guard:'e11'}));
assert.equal(guarded.length,15);
assert.deepEqual([...new Set(frontier(guarded).map(p=>`(${p.time},${p.drift})`))].sort(),['(1,1)','(2,0.5)']);
// 限时2 站差.49 无解
assert.equal(enumeratePlans(prime(newJig('work','t')),limits({time:2,maxDivergence:.49})).length,0);

// 3) 同一北南各半原封到两个独立台
let clean=mount(sealed,'clean'), bypass=mount(sealed,'bypass');
for(let i=0;i<4;i++){clean=nextRead(clean,sealed);bypass=nextRead(bypass,sealed);}
assert.deepEqual(clean.readings.map(r=>r.value),[48,144,-80,-112]);
assert.equal(verdict(clean).result,'accept');
assert.deepEqual(bypass.readings.map(r=>r.value),[72,168,-56,-88]);
assert.equal(verdict(bypass).result,'reject');
// CV-03 第三边空、待补
let cv=mount(sealed,'covered');for(let i=0;i<4;i++)cv=nextRead(cv,sealed);
assert.equal(cv.readings[2].raw,null);assert.equal(verdict(cv).result,'pending');
// 第一边 390 页 -> 重导继续
let one=mount(sealed,'clean');one=nextRead(one,sealed);
const html=edgePage(one);
assert.match(html,/width=390/);
const payload=JSON.parse(html.match(/<pre id="json" hidden>([\s\S]*?)<\/pre>/)[1]);
let back=importEvidence(JSON.stringify(payload),sealed);
for(let i=1;i<4;i++)back=nextRead(back,sealed);
assert.equal(verdict(back).result,'accept');
// 篡改方向/读数/源/台全被抓
const good=JSON.stringify(receipt(clean));
for(const [mut,re] of [[s=>{s.readings[0].sign=-1;},/方向|身份/],[s=>{s.source='x';},/错源/],[s=>{s.station='BP-15';s.key='bypass';},/错台|不符/],[s=>{s.readings[1].value=1;},/假读/]]){
  const bad=JSON.parse(good);mut(bad);
  assert.throws(()=>importEvidence(JSON.stringify(bad),sealed),re);
}
// 全状态冷开（含封件、台证、对照）
const full=pack({jig,sealed,order:rules,work:true,trials:{clean,bypass,covered:cv},active:'clean',plates:{a:A}});
const again=reopen(full);
assert.equal(again.sealed.seal,sealed.seal);
assert.equal(again.trials.covered.readings[2].raw,null);
assert.deepEqual(again.plates.a.values,A.values);
console.log('E2E all assertions passed; archive version',ARCHIVE_VERSION);
