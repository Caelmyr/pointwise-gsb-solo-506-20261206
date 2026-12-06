import { divergence, edges, faces, fieldCurls, inner, names, scale } from './flow.mjs';
import { boards, change, newJig, prime, readInner, sealJig, tools } from './jig.mjs';
import { limits, measure, workChange } from './order.mjs';
import { fixtures, mount, nextRead, verdict } from './receiver.mjs';
import { pack, reopen } from './archive.mjs';

export function edgeCsv(jig) {
  const ring=new Map(inner), seen=new Map(jig.readings.map(row=>[row.id,row.value]));
  return ['origin,edge,from,to,native_1_over_64,ring_direction,actual_ring_read_1_over_64',...edges.map((line,i)=>
    [jig.serial,line.id,names[line.from],names[line.to],jig.values[i],ring.get(line.id)??'',seen.get(line.id)??'']
      .map(v=>`"${String(v).replaceAll('"','""')}"`).join(','))].join('\n')+'\n';
}
export function receipt(trial) {return {...trial,...verdict(trial)};}
const ratio=n=>n===null?'未读':String(n/scale);

if(typeof document!=='undefined')initialize();

function initialize() {
  const $=id=>document.getElementById(id), shelf='ring-field-native-v1';
  const text=(id,value)=>{$(id).textContent=value;};
  let state={jig:newJig(),sealed:null,order:limits(),work:false,trials:{},active:null};
  const set=(name,value)=>{state={...state,[name]:value};};
  const row=value=>{const li=document.createElement('li');li.textContent=value;return li;};
  const act=fn=>{try{text('message',fn()||'');}catch(error){text('message',error.message);}render();};
  const bind=(id,fn)=>$(id).addEventListener('click',()=>act(fn));
  function button(id,label,fn,light=false) {
    const btn=document.createElement('button');btn.id=id;btn.textContent=label;
    if(light)btn.className='light';btn.addEventListener('click',()=>act(fn));return btn;
  }
  function exportFile(name,body,mime) {
    const url=URL.createObjectURL(body instanceof Blob?body:new Blob([body],{type:mime}));
    const a=document.createElement('a');a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1400);
  }
  function rect(ctx,x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function lettering(ctx,value,x,y,color='#e8f7ee',font='14px monospace'){
    ctx.font=font;ctx.fillStyle=color;ctx.fillText(value,x,y);
  }
  function drawOld(values) {
    const canvas=$('old'), ctx=canvas.getContext('2d'), sums=divergence(values), curl=fieldCurls(values);
    rect(ctx,0,0,canvas.width,canvas.height,'#e2ede5');
    lettering(ctx,'DIV / LOCAL CURL',10,19,'#1c4a3f','bold 13px monospace');
    sums.forEach((amount,i)=>{
      const x=10+(i%4)*52, y=30+Math.floor(i/4)*31;
      rect(ctx,x,y,46,25,amount<0?'#d7bad2':amount===0?'#cfddd6':'#b6d9c8');
      lettering(ctx,ratio(amount),x+7,y+17,'#1c4a3f');
    });
    lettering(ctx,curl.map(ratio).join('  '),11,164,'#1c4a3f','12px monospace');
  }
  function shaft(ctx,[x0,y0],[x1,y1],color) {
    const angle=Math.atan2(y1-y0,x1-x0);
    ctx.strokeStyle=color;ctx.lineWidth=2.3;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
    for(const a of [-.6,.6]) {ctx.moveTo(x1,y1);ctx.lineTo(x1-10*Math.cos(angle+a),y1-10*Math.sin(angle+a));}
    ctx.stroke();
  }
  function drawField(jig) {
    const canvas=$('field'),ctx=canvas.getContext('2d'), point=i=>[83+i%4*164,63+Math.floor(i/4)*100];
    rect(ctx,0,0,670,420,'#213d3a');
    rect(ctx,247,163,164,100,'#172825');
    lettering(ctx,'OPEN CENTER',278,221,'#a3bdb2','bold 15px monospace');
    fieldCurls(jig.values).forEach((amount,i)=>{
      const [x,y]=faces[i], [px,py]=point(4*y+x);
      lettering(ctx,`旋 ${ratio(amount)}`,px+65,py+57,'#a3bdb2');
    });
    for(const [i,item] of edges.entries()) {
      const a=point(item.from), b=point(item.to), n=jig.values[i], dir=n>=0?1:-1;
      const [first,last]=dir===1?[a,b]:[b,a];
      const trim=(p,q,f)=>p.map((value,j)=>value+(q[j]-value)*f);
      shaft(ctx,trim(first,last,.17),trim(first,last,.83),inner.some(([id])=>id===item.id)?'#ffd477':'#80bda7');
      const center=trim(a,b,.5);
      lettering(ctx,ratio(n),center[0]+5,center[1]-8,'#f9e9be');
    }
    divergence(jig.values).forEach((d,i)=>{
      const [x,y]=point(i);ctx.fillStyle='#d7ede2';ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fill();
      lettering(ctx,`站${names[i]}:${ratio(d)}`,x-23,y-14);
    });
  }
  function renderReceiver() {
    const {sealed,trials,active}=state;
    $('fixtures').replaceChildren(...Object.entries(fixtures).map(([key,item])=>{
      const btn=button(`fit-${key}`,item.name,()=>{
        state={...state,active:key,trials:{...trials,[key]:trials[key]??mount(sealed,key)}};
      },true);btn.disabled=!sealed;btn.setAttribute('aria-pressed',String(active===key));return btn;
    }));
    $('fixture-work').hidden=!active;
    if(!active)return;
    const trial=trials[active], report=verdict(trial);
    text('fixture-name',`${fixtures[active].name} · ${trial.station}`);
    text('outcome',`实读 ${trial.readings.length}/4 · ${report.legacy==='signed'?'旧局部签收':'旧局部退'} · 实环 ${ratio(report.value)} · ${{accept:'实收',reject:'实退',pending:'待补'}[report.result]}`);
    $('probe').disabled=trial.readings.length===4;
    $('outcomes').replaceChildren(...trial.readings.map(r=>row(`${r.id} · ${r.sign===1?'正读':'反读'} · 原边 ${ratio(r.raw)} · 置向 ${ratio(r.value)}`)));
  }
  function render() {
    const {jig,order,work,sealed}=state, usage=measure(jig,order);
    text('origin',`${boards[jig.key]} · ${jig.serial}`);drawField(jig);drawOld(jig.values);
    $('prime').disabled=jig.primed||jig.key!=='work';
    $('read').disabled=jig.readings.length===4;
    text('reading',`原孔实读 ${jig.readings.length}/4 · 有号环和 ${jig.readings.length===4?ratio(jig.readings.reduce((sum,r)=>sum+r.value,0)):'待补'}`);
    $('edge-log').replaceChildren(...jig.readings.map(r=>row(`${r.id} · ${r.sign===1?'正读':'反读'} · ${ratio(r.value)}`)));
    $('clips').replaceChildren(...Object.entries(tools).map(([key,tool])=>{
      const btn=button(`apply-${key}`,tool.name,()=>{
        const amount=Number($('gain').value);set('jig',work?workChange(jig,key,amount,order):change(jig,key,amount));
      },true);btn.disabled=!jig.primed||jig.steps.some(step=>step.id===key)||usage.hole===0;return btn;
    }));
    $('work').checked=work;$('time').value=order.time;$('min-drift').value=order.maxDivergence;$('guard').value=order.guard??'';
    text('summary',`实器时 ${usage.total} · 最大站差 ${usage.drift} · 实环 ${usage.hole}${usage.failures.length?` · ${usage.failures.join('、')}`:''}`);
    $('changes').replaceChildren(...jig.steps.map(step=>row(`${tools[step.id].name} · ${step.quarters}/4 · 器时 ${step.cost}`)));
    $('seal').disabled=!usage.complete||sealed?.serial===jig.serial;
    text('sealed',sealed?`原封 ${sealed.seal}`:'等真实合格补偿。');
    renderReceiver();
  }
  const guards=$('guard');guards.add(new Option('无',''));
  for(const item of edges)guards.add(new Option(item.id,item.id));
  for(const key of Object.keys(boards))bind(`use-${key}`,()=>set('jig',newJig(key)));
  bind('prime',()=>set('jig',prime(state.jig)));
  bind('read',()=>set('jig',readInner(state.jig)));
  bind('seal',()=>{if(!measure(state.jig,state.order).complete)throw new RangeError('当前工单与真实补偿还未合。');state={...state,sealed:sealJig(state.jig),trials:{},active:null};});
  bind('probe',()=>{const {active,trials,sealed}=state;set('trials',{...trials,[active]:nextRead(trials[active],sealed)});});
  bind('old-png',()=>$('old').toBlob(blob=>{if(blob)exportFile('local-diagnostics.png',blob,'image/png');}));
  bind('native-png',()=>$('field').toBlob(blob=>{if(blob)exportFile('native-field.png',blob,'image/png');}));
  bind('edge-csv',()=>exportFile('real-signed-edges.csv',edgeCsv(state.jig),'text/csv'));
  bind('receipt',()=>exportFile('station-ring-evidence.json',JSON.stringify(receipt(state.trials[state.active]),null,2),'application/json'));
  bind('store',()=>{localStorage.setItem(shelf,pack(state));return '实际原档已保存。';});
  function install(body){state=reopen(body);return '已重开真实孔带档。';}
  bind('restore',()=>install(localStorage.getItem(shelf)||'{}'));
  bind('export',()=>exportFile('ring-field-work.json',pack(state),'application/json'));
  $('file').addEventListener('change',async event=>{
    const handle=event.target.files[0];if(!handle)return;
    try{const source=await handle.text();act(()=>install(source));}catch(error){text('message',error.message);}event.target.value='';
  });
  $('limits').addEventListener('submit',event=>{event.preventDefault();act(()=>{
    const order=limits({time:$('time').valueAsNumber,maxDivergence:$('min-drift').valueAsNumber,guard:$('guard').value||null});
    state={...state,order,work:$('work').checked};return '限位已改，保留实际已施原底和真夹。';
  });});
  render();
}
