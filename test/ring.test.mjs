import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clips, divergence, edges, fieldCurls, harmonic, index, inner, mesh, period, plus, primer, probeEdge } from '../src/flow.mjs';
import { change, newJig, prime, readInner, sealJig } from '../src/jig.mjs';
import { limits, measure, workChange } from '../src/order.mjs';
import { mount, nextRead, verdict } from '../src/receiver.mjs';
import { pack, reopen } from '../src/archive.mjs';
import { edgeCsv, receipt } from '../src/app.mjs';

const actualPrime=()=>prime(newJig('work','ring-origin'));
function apply(jig, selections, rules=limits()) {
  return selections.reduce((current,[key,amount])=>workChange(current,key,amount,rules),jig);
}
const middle=()=>sealJig(apply(actualPrime(),[['north',2],['south',2]]));
function inspect(key,sealed=middle(),length=4) {
  let trial=mount(sealed,key);
  for(let i=0;i<length;i++)trial=nextRead(trial,sealed);
  return trial;
}
const archive=(jig,sealed=null,trials={},active=null)=>({jig,sealed,trials,active,order:limits(),work:true});

test('flow | equal measured local maps can conceal a real hole period', () => {
  const field=plus(primer,mesh);
  assert.deepEqual(divergence(field),divergence(primer));
  assert.deepEqual(fieldCurls(field),Array(8).fill(0));
  assert.deepEqual([period(primer),period(field)],[0,64]);
});
test('flow | actual oriented reader applies the sign of reverse sides', () => {
  assert.deepEqual(inner.map(dir=>probeEdge(primer,dir).value),[64,128,-64,-128]);
  assert.equal(probeEdge(mesh,['e12',-1]).value,16);
});
test('flow | each grounded slit independently solves the same harmonic field', () => {
  for(const sample of Object.values(clips))assert.deepEqual(harmonic(sample),mesh);
  assert.deepEqual(divergence(mesh),Array(16).fill(0));
  assert.deepEqual(fieldCurls(mesh),Array(8).fill(0));
  assert.equal(mesh[index.e11],16);
});
test('flow | four direction-aware cut fields retain every ordinary face curl', () => {
  assert.equal(edges.length,24);
  for(const data of Object.values(clips))assert.equal(period(data),64);
  assert.ok(Object.values(clips).every(data=>fieldCurls(data).every(value=>value===0)));
});
test('flow | wrong raw edge identity or orientation cannot invent a reading', () => {
  assert.throws(()=>probeEdge(primer,['s31',0]));
  assert.throws(()=>probeEdge(primer,['never',1]));
});
test('jig | primer physically changes the edge data once and keeps hole period', () => {
  const blank=newJig('work','correct'), ready=prime(blank);
  assert.equal(period(ready.values),period(blank.values));
  assert.notDeepEqual(ready.values,blank.values);
  assert.equal(ready.primed,true);
  assert.throws(()=>prime(ready));
});
test('jig | a genuine half clip changes two calibrated edge readings and the period', () => {
  const desk=actualPrime(), revised=change(desk,'north',2);
  assert.equal(revised.values[index.e11],desk.values[index.e11]-32);
  assert.equal(revised.values[index.e10],desk.values[index.e10]-32);
  assert.equal(period(revised.values),32);
  assert.throws(()=>change(revised,'north',2));
});
test('jig | changing the actual field requires a new local ring read', () => {
  const first=readInner(actualPrime()), revised=change(first,'north',2);
  assert.equal(first.readings.length,1);
  assert.equal(revised.readings.length,0);
  assert.notEqual(readInner(revised).readings[0].value,first.readings[0].value);
});
test('jig | the actual ordered reader preserves all four native oriented source edges', () => {
  let jig=newJig('loop','loop-1');
  for(const _ of inner)jig=readInner(jig);
  assert.equal(jig.readings.length,4);
  assert.deepEqual(jig.readings.map(r=>r.id),['e11','s21','e12','s11']);
  assert.equal(jig.readings.reduce((n,r)=>n+r.value,0),64);
  assert.throws(()=>readInner(jig));
});
test('jig | open half-work cannot be sealed and real adopted middle can', () => {
  assert.throws(()=>sealJig(change(actualPrime(),'south',2)));
  assert.throws(()=>change(actualPrime(),'invalid',2));
  assert.equal(middle().seal,'ring-origin/north:2/south:2');
});
test('order | real single clip split clips and mesh trade time against divergence change', () => {
  const source=actualPrime();
  const cases=[[['east',4]],[['north',2],['south',2]],[['mesh',4]]];
  assert.deepEqual(cases.map(chain=>{const v=measure(apply(source,chain),limits());return [v.total,v.drift,v.hole,v.complete];}),[[1,1,0,true],[2,.5,0,true],[4,0,0,true]]);
  assert.deepEqual(source.steps,[]);
});
test('order | a protected true edge blocks two instruments while retaining other routes', () => {
  const source=actualPrime(), suited=limits({guard:'e11'});
  assert.throws(()=>workChange(source,'north',4,suited),/保护/);
  assert.throws(()=>workChange(source,'mesh',4,suited),/保护/);
  const valid=apply(source,[['east',2],['south',2]],suited);
  assert.equal(valid.values[index.e11],source.values[index.e11]);
  assert.equal(measure(valid,suited).complete,true);
});
test('order | tighter current time requires no invented full field commitment', () => {
  const rule=limits({time:2,maxDivergence:.49});
  const source=actualPrime();
  assert.throws(()=>workChange(source,'mesh',4,rule),/器时不足/);
  for(const chain of [[['north',4]],[['north',2],['south',2]]])assert.equal(measure(apply(source,chain,rule),rule).complete,false);
});
test('order | selected hardware must fit a real quarter step and cannot overdrive', () => {
  const source=actualPrime(), first=workChange(source,'east',3,limits());
  assert.throws(()=>workChange(first,'south',2,limits()));
  assert.throws(()=>workChange(first,'mesh',.5,limits()));
});
test('order | latest work limits refer to actual adopted cost and local drift', () => {
  const yard=apply(actualPrime(),[['mesh',4]]);
  const reduced=measure(yard,limits({time:3}));
  assert.equal(reduced.complete,false);
  assert.deepEqual(reduced.failures,['器时超限']);
  assert.throws(()=>limits({guard:'inner-cell'}));
});
test('receiver | same original and local field can produce opposite real ring decisions', () => {
  const sealed=middle(), clean=inspect('clean',sealed), bypass=inspect('bypass',sealed);
  assert.equal(clean.source,bypass.source);
  assert.deepEqual(clean.local,bypass.local);
  assert.deepEqual([verdict(clean),verdict(bypass)],[{legacy:'signed',result:'accept',value:0},{legacy:'signed',result:'reject',value:96}]);
  assert.deepEqual(bypass.readings.map(row=>row.value),[72,168,-56,-88]);
});
test('receiver | a covered third raw edge stays missing while other signed values survive', () => {
  const exact=inspect('covered');
  assert.deepEqual(exact.readings.map(row=>row.value),[48,144,null,-112]);
  assert.equal(exact.readings[2].raw,null);
  assert.deepEqual(verdict(exact),{legacy:'signed',result:'pending',value:null});
});
test('receiver | first actual sample is not the whole integral', () => {
  const partial=inspect('clean',middle(),1);
  assert.deepEqual(partial.readings,[{id:'e11',sign:1,raw:48,value:48}]);
  assert.equal(verdict(partial).result,'pending');
});
test('receiver | another true seal is not usable by the same opened independent station', () => {
  const a=middle(), b=sealJig(apply(actualPrime(),[['east',4]]));
  assert.throws(()=>nextRead(inspect('clean',a,1),b));
  assert.throws(()=>nextRead({...inspect('clean',a,1),station:'BP-15'},a));
});
test('receiver | nonunit readings on the backward side retain raw magnitude and sign', () => {
  const ring=inspect('bypass').readings[3];
  assert.deepEqual(ring,{id:'s11',sign:-1,raw:88,value:-88});
});
test('archive | cold same actual primed original can be continued independently', () => {
  const before=actualPrime(), reopened=reopen(pack(archive(before)));
  assert.deepEqual(reopened.jig,before);
  assert.equal(period(apply(reopened.jig,[['west',4]]).values),0);
});
test('archive | a rewritten physical edge value is rejected by replay', () => {
  const frozen=JSON.parse(pack(archive(actualPrime())));
  frozen.jig.values[index.e11]++;
  assert.throws(()=>reopen(JSON.stringify(frozen)),/原边/);
});
test('archive | first real station edge survives reopening with no loss of order', () => {
  const jig=apply(actualPrime(),[['north',2],['south',2]]),sealed=sealJig(jig),clean=inspect('clean',sealed,1);
  const restored=reopen(pack(archive(jig,sealed,{clean},'clean')));
  assert.deepEqual(nextRead(restored.trials.clean,restored.sealed),inspect('clean',sealed,2));
});
test('archive | old test receipt cannot be reassigned to another original or filled missing', () => {
  const jig=apply(actualPrime(),[['north',2],['south',2]]),sealed=sealJig(jig),covered=inspect('covered',sealed);
  const raw=JSON.parse(pack(archive(jig,sealed,{covered},'covered')));
  assert.equal(reopen(JSON.stringify(raw)).trials.covered.readings[2].raw,null);
  raw.trials.covered.source='different-ring';
  assert.throws(()=>reopen(JSON.stringify(raw)));
});
test('archive | imported remaining physical plan retains actual used tool and amount', () => {
  const before=change(actualPrime(),'north',2), resumed=reopen(pack(archive(before)));
  assert.deepEqual(resumed.jig.steps,[{id:'north',quarters:2,cost:1}]);
  assert.deepEqual(apply(resumed.jig,[['south',2]]).values,middle().values);
});
test('app | CSV exports all true native edges and exact negative oriented reading', () => {
  let board=newJig('quiet','source-record');
  for(const _ of inner)board=readInner(board);
  const csv=edgeCsv(board);
  assert.equal(csv.trim().split('\n').length,25);
  assert.match(csv,/"s11","11","12","128","-1","-128"/);
});
test('app | acquired local report keeps zero and absent different in exports', () => {
  const raw=JSON.parse(JSON.stringify(receipt(inspect('covered'))));
  assert.equal(raw.local.curl[0],0);
  assert.equal(raw.readings[2].value,null);
  assert.equal(raw.value,null);
});
test('app | CSV quotes true origin without shifting its edge columns', () => {
  assert.ok(edgeCsv(newJig('loop','site "B"')).includes('"site ""B""","e00"'));
});
test('app | fixed same-seal exported receipt contains known ring sum', () => {
  const actual=receipt(inspect('bypass'));
  assert.equal(actual.source,middle().seal);
  assert.equal(actual.value,96);
  assert.equal(actual.result,'reject');
});
test('app | unsampled real native edge is distinguishable from actual report', () => {
  const jig=readInner(newJig('quiet','raw'));
  assert.ok(edgeCsv(jig).includes('"e11","11","21","64","1","64"'));
  assert.ok(edgeCsv(jig).includes('"s21","21","22","128","1",""'));
});
