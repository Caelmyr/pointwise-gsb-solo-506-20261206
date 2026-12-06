import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, workChange } from '../src/order.mjs';
import { edgePage, fixtures, importEvidence, mount, nextRead, verdict } from '../src/receiver.mjs';
import { receipt } from '../src/app.mjs';

const primed=()=>prime(newJig('work','ring-origin'));
const middle=()=>sealJig(workChange(workChange(primed(),'north',2,limits()),'south',2,limits()));
function inspect(key,sealed=middle(),length=4) {
  let trial=mount(sealed,key);
  for(let i=0;i<length;i++)trial=nextRead(trial,sealed);
  return trial;
}

test('evidence | clean desk reads 3/4, 9/4, -5/4, -7/4 with true ring sum zero', () => {
  const trial=inspect('clean');
  assert.deepEqual(trial.readings.map(r=>r.value),[48,144,-80,-112]);
  const report=verdict(trial);
  assert.deepEqual(report,{legacy:'signed',result:'accept',value:0});
  assert.deepEqual(trial.local.curl,Array(8).fill(0));
});

test('evidence | bypass desk independently reads the same seal and rejects sum 3/2', () => {
  const clean=inspect('clean'), bypass=inspect('bypass');
  assert.equal(clean.source,bypass.source);
  assert.deepEqual(clean.local,bypass.local);
  assert.deepEqual(bypass.readings.map(r=>r.value),[72,168,-56,-88]);
  assert.deepEqual(verdict(bypass),{legacy:'signed',result:'reject',value:96});
});

test('evidence | covered third edge stays unread and ring total stays empty pending', () => {
  const trial=inspect('covered');
  assert.equal(trial.readings.length,4);
  assert.equal(trial.readings[2].raw,null);
  assert.equal(trial.readings[2].value,null);
  assert.deepEqual(verdict(trial),{legacy:'signed',result:'pending',value:null});
});

test('evidence | strict re-import reconstructs each station from the real seal', () => {
  const sealed=middle();
  for(const key of Object.keys(fixtures)) {
    const trial=inspect(key,sealed);
    const back=importEvidence(JSON.stringify(receipt(trial)),sealed);
    assert.deepEqual(back,trial);
  }
});

test('evidence | re-import catches flipped direction', () => {
  const sealed=middle(), raw=JSON.parse(JSON.stringify(receipt(inspect('clean',sealed,2))));
  raw.readings[0].sign=-1; raw.readings[0].value=-raw.readings[0].value;
  assert.throws(()=>importEvidence(JSON.stringify(raw),sealed),/方向|身份/);
});

test('evidence | re-import catches wrong source seal', () => {
  const sealed=middle(), raw=JSON.parse(JSON.stringify(receipt(inspect('clean',sealed))));
  raw.source='ring-origin/other:4';
  assert.throws(()=>importEvidence(JSON.stringify(raw),sealed),/错源/);
});

test('evidence | re-import catches wrong station', () => {
  const sealed=middle(), raw=JSON.parse(JSON.stringify(receipt(inspect('clean',sealed))));
  raw.station='BP-15';raw.key='bypass';
  assert.throws(()=>importEvidence(JSON.stringify(raw),sealed),/错台|不符/);
});

test('evidence | re-import catches fabricated reading and preserves the unread null', () => {
  const sealed=middle(), covered=receipt(inspect('covered',sealed));
  const filled=JSON.parse(JSON.stringify(covered));
  filled.readings[2].raw=10;filled.readings[2].value=10;
  assert.throws(()=>importEvidence(JSON.stringify(filled),sealed),/假读/);
  const back=importEvidence(JSON.stringify(covered),sealed);
  assert.equal(back.readings[2].value,null);
  assert.equal(verdict(back).result,'pending');
});

test('evidence | first edge page is a standalone 390px document and carries resumable JSON', () => {
  const sealed=middle(), trial=inspect('clean',sealed,1);
  const html=edgePage(trial);
  assert.match(html,/width=390/);
  assert.match(html,/DR-10/);
  assert.match(html,/station-ring-evidence\.json/);
  const payload=JSON.parse(html.match(/<pre id="json" hidden>([\s\S]*?)<\/pre>/)[1]);
  assert.deepEqual(payload.readings,trial.readings);
  const back=importEvidence(JSON.stringify(payload),sealed);
  let continued=back;
  for(let i=1;i<4;i++)continued=nextRead(continued,sealed);
  assert.equal(verdict(continued).result,'accept');
});

test('evidence | edge page needs at least one real reading', () => {
  assert.throws(()=>edgePage(mount(middle(),'clean')),/第一真边/);
});

test('evidence | evidence import refuses non-json and seal-less sessions', () => {
  assert.throws(()=>importEvidence('nope',middle()),/有号原证/);
  assert.throws(()=>importEvidence(JSON.stringify(receipt(inspect('clean'))),null),/真实原封/);
});
