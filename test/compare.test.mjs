import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inner, period, probeEdge, scale } from '../src/flow.mjs';
import { newJig, readInner } from '../src/jig.mjs';
import { comparePlates, importPlate, tourPlate, tourSummary, traceHarmonic, verifyPlate } from '../src/compare.mjs';
import { pack, reopen } from '../src/archive.mjs';

const quietPack=()=>pack({jig:newJig('quiet','quiet-serial'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:false,trials:{},active:null,plates:{}});
const loopPack=()=>pack({jig:newJig('loop','loop-serial'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:false,trials:{},active:null,plates:{}});
const tourAll=plate=>{let p=plate;for(const _ of inner)p=tourPlate(p);return p;};

test('compare | both ends import real exported archives and keep source plus 24 native edges', () => {
  const a=importPlate(quietPack()), b=importPlate(loopPack());
  assert.equal(a.values.length,24);
  assert.equal(a.serial,'quiet-serial');
  assert.equal(typeof a.source,'string');
  assert.throws(()=>importPlate('{}'),/原/);
  assert.throws(()=>importPlate('not json'),/原/);
});

test('compare | ring walk keeps edge identity, direction, real value, running sum and completeness', () => {
  let plate=importPlate(quietPack());
  assert.equal(tourSummary(plate).complete,false);
  assert.equal(tourSummary(plate).sum,null);
  for(let i=0;i<inner.length;i++) {
    plate=tourPlate(plate);
    const summary=tourSummary(plate);
    assert.equal(summary.rows.length,i+1);
    assert.deepEqual(summary.rows[i].id,inner[i][0]);
    assert.equal(summary.rows[i].sign,inner[i][1]);
  }
  const summary=tourSummary(plate);
  assert.equal(summary.complete,true);
  assert.deepEqual(plate.readings.map(r=>r.id),['e11','s21','e12','s11']);
  assert.deepEqual(summary.rows.map(r=>r.sign),[1,1,-1,-1]);
  assert.deepEqual(summary.rows.map(r=>r.shown),[1,2,-1,-2]);
  assert.equal(summary.sum,0);
  assert.throws(()=>tourPlate(plate),/完整/);
});

test('compare | quiet and laced share 16 divergences and 8 outer curls but differ in ring certificate', () => {
  const a=tourAll(importPlate(quietPack()));
  const b=tourAll(importPlate(loopPack()));
  const report=comparePlates(a,b);
  assert.equal(report.divergenceSame,true);
  assert.equal(report.curlSame,true);
  assert.equal(report.edgeRows.filter(r=>r.same).length,0);
  assert.deepEqual([report.periodA,report.periodB],[0,1]);
  assert.deepEqual([report.ring.a,report.ring.b,report.ring.same],[0,1,false]);
});

test('compare | same archive on both ends yields same ring certificate', () => {
  const a=tourAll(importPlate(quietPack()));
  const b=tourAll(importPlate(quietPack()));
  const report=comparePlates(a,b);
  assert.equal(report.divergenceSame,true);
  assert.equal(report.edgeRows.every(r=>r.same),true);
  assert.deepEqual([report.ring.a,report.ring.b,report.ring.same],[0,0,true]);
});

test('compare | local zero curl is not a ring certificate and missing reads stay pending', () => {
  const a=importPlate(quietPack()), b=importPlate(loopPack());
  const partial=comparePlates(a,b);
  assert.equal(partial.ring,null);
  const sumA=tourSummary(tourAll(a)).sum, sumB=tourSummary(tourAll(b)).sum;
  assert.notEqual(sumA,sumB);
});

test('compare | trace shows the true edge difference is exactly one harmonic source H', () => {
  const a=importPlate(quietPack()), b=importPlate(loopPack());
  const trace=traceHarmonic(a,b);
  assert.equal(trace.divergenceFree,true);
  assert.equal(trace.curlFree,true);
  assert.equal(trace.harmonicMultiple,1);
  assert.equal(trace.singleSlitHarmonic,true);
  const same=traceHarmonic(a,importPlate(quietPack()));
  assert.equal(same.harmonicMultiple,0);
});

test('compare | comparison never judges by board name and survives swap', () => {
  const a=tourAll(importPlate(quietPack()));
  const b=tourAll(importPlate(loopPack()));
  const r1=comparePlates(a,b), r2=comparePlates(b,a);
  assert.equal(r1.ring.a,r2.ring.b);
  assert.equal(r1.divergenceSame,r2.divergenceSame);
  assert.equal(traceHarmonic(b,a).harmonicMultiple,-1);
});

test('compare | cold reopen replays source archives and keeps certified progress', () => {
  const plates={a:tourAll(importPlate(quietPack())),b:tourPlate(importPlate(loopPack()))};
  const saved=pack({jig:newJig('work','w'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:true,trials:{},active:null,plates});
  const back=reopen(saved);
  assert.deepEqual(back.plates.a.readings,plates.a.readings);
  assert.equal(back.plates.b.readings.length,1);
  assert.doesNotThrow(()=>verifyPlate(back.plates.a));
});

test('compare | tampered saved edge or reading is rejected on replay', () => {
  const plates={a:tourAll(importPlate(quietPack()))};
  const raw=JSON.parse(pack({jig:newJig('work','w'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:true,trials:{},active:null,plates}));
  raw.plates.a.values[0]++;
  assert.throws(()=>reopen(JSON.stringify(raw)),/实边/);
  const raw2=JSON.parse(pack({jig:newJig('work','w'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:true,trials:{},active:null,plates}));
  raw2.plates.a.readings[0].value=999;
  assert.throws(()=>reopen(JSON.stringify(raw2)),/孔环/);
});

test('compare | raw reader still records native oriented values on imported plates', () => {
  const plate=tourAll(importPlate(loopPack()));
  assert.deepEqual(plate.readings.map(r=>r.value/scale),[1.25,2.25,-.75,-1.75]);
  assert.equal(plate.readings.reduce((n,r)=>n+r.value,0)/scale,1);
});
