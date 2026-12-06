import assert from 'node:assert/strict';
import { test } from 'node:test';

// 最小 DOM 垫片：在无浏览器环境真实执行 src/app.mjs 的 initialize() 与事件处理。
class FakeElement {
  constructor(tag='div'){this.tag=tag;this.children=[];this.listeners={};this.style={};this._value='';this.textContent='';this.disabled=false;this.hidden=false;this.checked=false;this.className='';this.files=[];this.download='';this.href='';}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  dispatch(type,event={}){if(this.disabled&&type==='click')return;for(const fn of this.listeners[type]??[])fn(event);}
  click(){this.dispatch('click');}
  replaceChildren(...kids){this.children=kids;}
  append(...kids){this.children.push(...kids);}
  setAttribute(){} getAttribute(){return null;}
  add(option){this.children.push(option);}
  get value(){return this._value;} set value(v){this._value=String(v);}
  getContext(){return new Proxy({},{get:(t,prop)=>{if(prop==='measureText')return ()=>({width:0});return typeof prop==='string'?()=>{}:undefined;},set:()=>true});}
  toBlob(cb){cb({blob:true});}
  query(){return this.children;}
}
class FakeOption { constructor(text,value){this.text=text;this.value=value;} }
const registry={};
const created=[];
globalThis.document={
  getElementById:id=>registry[id]??(registry[id]=new FakeElement()),
  createElement:tag=>{const el=new FakeElement(tag);created.push(el);return el;},
};
globalThis.Option=FakeOption;
globalThis.localStorage={store:{},getItem(k){return this.store[k]??null;},setItem(k,v){this.store[k]=v;}};
const realURL=globalThis.URL;
globalThis.URL=class extends realURL { static createObjectURL(){return 'blob:fake';} static revokeObjectURL(){} };
globalThis.Blob=globalThis.Blob??class{constructor(parts){this.parts=parts;}};

const { pack }=await import('../src/archive.mjs');
const { newJig }=await import('../src/jig.mjs');
await import('../src/app.mjs');
const $=id=>registry[id];
const click=id=>$(id).dispatch('click');
const findButton=label=>created.filter(e=>e.tag==='button'&&e.textContent===label);

test('dom | prime, plan frontier of 36, adopt a real clip and seal through real handlers', () => {
  click('use-work');
  click('prime');
  assert.match($('summary').textContent,/实器时 0/);
  click('plan');
  assert.match($('plan-summary').textContent,/36/);
  assert.match($('plan-summary').textContent,/非支配前沿 3 类/);
  const adopt=findButton('采用此套逐个真下夹');
  assert.ok(adopt.length>=3);
  adopt[0].click();
  assert.match($('summary').textContent,/实环 0/);
  assert.equal($('seal').disabled,false);
  click('seal');
  assert.match($('sealed').textContent,/原封 [0-9a-f-]+\/north:2\/east:2/);
});

test('dom | independent receiver mounts from the seal and reads a full accepting ring', () => {
  const fit=findButton('Direct desk').at(-1);
  assert.equal(fit.disabled,false);
  fit.click();
  assert.equal($('fixture-work').hidden,false);
  for(let i=0;i<4;i++)click('probe');
  assert.match($('outcome').textContent,/实收/);
  assert.match($('outcome').textContent,/实环 0/);
  // 第一真边 390 页导出不抛错
  assert.doesNotThrow(()=>click('edge-page'));
  assert.doesNotThrow(()=>click('receipt'));
});

test('dom | plate import via file handler, full tour and certified comparison', async () => {
  const quiet=pack({jig:newJig('quiet','Q1'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:false,trials:{},active:null,plates:{}});
  const laced=pack({jig:newJig('loop','L1'),sealed:null,order:{time:4,maxDivergence:1,guard:null},work:false,trials:{},active:null,plates:{}});
  const file=id=>({target:{files:[{text:async()=>id==='plate-a'?quiet:laced}],value:''}});
  await new Promise(resolve=>{ $('plate-a').dispatch('change',file('plate-a'));setTimeout(resolve,0); });
  await new Promise(resolve=>{ $('plate-b').dispatch('change',file('plate-b'));setTimeout(resolve,0); });
  for(let i=0;i<4;i++){click('tour-a');click('tour-b');}
  click('run-compare');
  assert.match($('compare-out').textContent,/16 站散度图 相同/);
  assert.match($('compare-out').textContent,/孔环有证：A 0，B 1，不同/);
  click('run-trace');
  assert.match($('compare-out').textContent,/等于 1 份原狭缝调和场 H/);
});

test('dom | store and cold restore keeps adopted work and plate evidence', () => {
  click('store');
  assert.doesNotThrow(()=>click('restore'));
  assert.match($('sealed').textContent,/原封/);
  assert.match($('plate-a-meta').textContent,/Quiet plate · 原号 Q1/);
});
