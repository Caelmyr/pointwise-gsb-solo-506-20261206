class FakeElement {
  constructor(tag='div'){this.tag=tag;this.children=[];this.listeners={};this.style={};this._value='';this.textContent='';this.disabled=false;this.hidden=false;this.checked=false;this.className='';this.files=[];this.download='';this.href='';}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  dispatch(type,event={}){for(const fn of this.listeners[type]??[])fn(event);}
  click(){this.dispatch('click');}
  replaceChildren(...kids){this.children=kids;}
  append(...kids){this.children.push(...kids);}
  setAttribute(){} getAttribute(){return null;}
  add(option){this.children.push(option);}
  get value(){return this._value;} set value(v){this._value=String(v);}
  getContext(){return new Proxy({},{get:(t,prop)=>{if(prop==='measureText')return ()=>({width:0});return typeof prop==='string'?()=>{}:undefined;},set:()=>true});}
  toBlob(cb){cb({blob:true});}
}
class FakeOption { constructor(text,value){this.text=text;this.value=value;} }
const registry={};const created=[];
globalThis.document={getElementById:id=>registry[id]??(registry[id]=new FakeElement()),createElement:tag=>{const el=new FakeElement(tag);created.push(el);return el;}};
globalThis.Option=FakeOption;
globalThis.localStorage={store:{},getItem(k){return this.store[k]??null;},setItem(k,v){this.store[k]=v;}};
const realURL=globalThis.URL;
globalThis.URL=class extends realURL{static createObjectURL(){return 'blob:fake';}static revokeObjectURL(){}};
await import('../src/app.mjs');
const $=id=>registry[id];
$('use-work').dispatch('click');$('prime').dispatch('click');$('plan').dispatch('click');
const adopt=created.filter(e=>e.tag==='button'&&e.textContent==='采用此套逐个真下夹');
adopt[0].click();
console.log('seal disabled?',$('seal').disabled,'summary:',$('summary').textContent);
$('seal').dispatch('click');
console.log('sealed:',$('sealed').textContent);
const desk=created.filter(e=>e.tag==='button'&&e.textContent==='Direct desk');
console.log('desk count',desk.length,'disabled?',desk.map(d=>d.disabled));
desk.at(-1).click();
console.log('message after desk click:',$('message').textContent);
console.log('fixture hidden?',$('fixture-work').hidden);
