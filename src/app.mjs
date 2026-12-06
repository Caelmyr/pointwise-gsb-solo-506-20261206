import { divergence, edges, faces, fieldCurls, inner, names, scale } from './flow.mjs';
import { boards, change, newJig, prime, readInner, sealJig, tools } from './jig.mjs';
import { adoptPlan, driftMap, enumeratePlans, frontier, limits, measure, workChange } from './order.mjs';
import { edgePage, fixtures, importEvidence, mount, nextRead, verdict } from './receiver.mjs';
import { comparePlates, importPlate, tourPlate, tourSummary, traceHarmonic, verifyPlate } from './compare.mjs';
import { pack, reopen } from './archive.mjs';

export function edgeCsv(jig) {
  const ring=new Map(inner), seen=new Map(jig.readings.map(row=>[row.id,row.value]));
  return ['origin,edge,from,to,native_1_over_64,ring_direction,actual_ring_read_1_over_64',...edges.map((line,i)=>
    [jig.serial,line.id,names[line.from],names[line.to],jig.values[i],ring.get(line.id)??'',seen.get(line.id)??'']
      .map(v=>`"${String(v).replaceAll('"','""')}"`).join(','))].join('\n')+'\n';
}
export function receipt(trial) {return {...trial,...verdict(trial)};}
const ratio=n=>n===null?'未读':String(n/scale);
const frac=n=>{
  const q=Math.round(n*4);
  if(q===0)return '0';
  const sign=q<0?'-':'', a=Math.abs(q), w=Math.trunc(a/4), r=a%4;
  return sign+(w?String(w):'')+(r?`${w?' ':''}${r}/4`:'');
};

if(typeof document!=='undefined')initialize();

function initialize() {
  const $=id=>document.getElementById(id), shelf='ring-field-native-v1';
  const text=(id,value)=>{$(id).textContent=value;};
  let state={jig:newJig(),sealed:null,order:limits(),work:false,trials:{},active:null,plates:{},plan:null};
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
    $('edge-page').disabled=trial.readings.length<1;
    $('outcomes').replaceChildren(...trial.readings.map(r=>row(`${r.id} · ${r.sign===1?'正读':'反读'} · 原边 ${ratio(r.raw)} · 置向 ${ratio(r.value)}`)));
  }
  function renderPlates() {
    for(const slot of ['a','b']) {
      const plate=state.plates[slot];
      text(`plate-${slot}-meta`,plate?`${boards[plate.key]} · 原号 ${plate.serial}`:'未导入真实原档');
      if(!plate){$(`plate-${slot}-tour`).replaceChildren();continue;}
      const summary=tourSummary(plate);
      $(`plate-${slot}-tour`).replaceChildren(
        ...summary.rows.map(r=>row(`${r.id} · ${r.direction} · 实读 ${frac(r.shown)}`)),
        row(summary.complete?`同圈和 ${frac(summary.sum)} · 完整`:'同圈和 待补 · 待补'));
      $(`tour-${slot}`).disabled=summary.complete;
    }
  }
  function renderPlan() {
    const {jig,order,plan}=state;
    if(!plan){text('plan-summary','');$('plan-frontier').replaceChildren();text('drift-map','');return;}
    text('plan-summary',`现限制下真实可闭环组合 ${plan.all} 套（不按重排重复计），非支配前沿 ${plan.front.length} 类、共 ${plan.frontConfigs} 套同价值配置。`);
    $('plan-frontier').replaceChildren(...plan.front.map(item=>{
      const li=document.createElement('li');
      li.textContent=`(器时 ${item.time}, 最大站差 ${frac(item.drift)}) · ${item.configs.length} 套：${item.configs.map(c=>c.signature).join('；')}`;
      const go=button('adopt','采用此套逐个真下夹',()=>{
        if(!jig.primed)throw new RangeError('先由 Blank field 真实打一笔保守底压 G。');
        const chosen=item.configs[0];
        set('jig',adoptPlan(jig,chosen,order));
        set('plan',null);
        return '已按工单逐个真下夹，先前实下的档未回滚。';
      });
      li.append(go);return li;
    }));
    const drift=driftMap(jig);
    text('drift-map',drift.length?`各站散度实际偏移：${drift.map((v,i)=>`${names[i]} ${frac(v)}`).join(' · ')}`:'');
  }
  function render() {
    const {jig,order,work,sealed,plan}=state, usage=measure(jig,order);
    text('origin',`${boards[jig.key]} · ${jig.serial}`);drawField(jig);drawOld(jig.values);
    $('prime').disabled=jig.primed||jig.key!=='work';
    $('read').disabled=jig.readings.length===4;
    text('reading',`原孔实读 ${jig.readings.length}/4 · 有号环和 ${jig.readings.length===4?ratio(jig.readings.reduce((sum,r)=>sum+r.value,0)):'待补'}`);
    $('edge-log').replaceChildren(...jig.readings.map(r=>row(`${r.id} · ${r.sign===1?'正读':'反读'} · ${ratio(r.value)}`)));
    $('clips').replaceChildren(...Object.entries(tools).map(([key,tool])=>{
      const btn=button(`apply-${key}`,tool.name,()=>{
        const amount=Number($('gain').value);set('jig',work?workChange(jig,key,amount,order):change(jig,key,amount));
        set('plan',null);
      },true);btn.disabled=!jig.primed||jig.steps.some(step=>step.id===key)||usage.hole===0;return btn;
    }));
    $('work').checked=work;$('time').value=order.time;$('min-drift').value=order.maxDivergence;$('guard').value=order.guard??'';
    text('summary',`实器时 ${usage.total} · 最大站差 ${frac(usage.drift)} · 实环 ${frac(usage.hole)}${usage.failures.length?` · ${usage.failures.join('、')}`:''}`);
    $('changes').replaceChildren(...jig.steps.map(step=>row(`${tools[step.id].name} · ${step.quarters}/4 · 器时 ${step.cost}`)));
    $('seal').disabled=!usage.complete||sealed?.serial===jig.serial;
    text('sealed',sealed?`原封 ${sealed.seal}`:'等真实合格补偿。');
    renderPlates();renderPlan();renderReceiver();
  }
  const guards=$('guard');guards.add(new Option('无',''));
  for(const item of edges)guards.add(new Option(item.id,item.id));
  for(const key of Object.keys(boards))bind(`use-${key}`,()=>set('jig',newJig(key)));
  bind('prime',()=>set('jig',prime(state.jig)));
  bind('read',()=>set('jig',readInner(state.jig)));
  bind('seal',()=>{if(!measure(state.jig,state.order).complete)throw new RangeError('当前工单与真实补偿还未合。');state={...state,sealed:sealJig(state.jig),trials:{},active:null};});
  bind('probe',()=>{const {active,trials,sealed}=state;set('trials',{...trials,[active]:nextRead(trials[active],sealed)});});
  bind('plan',()=>{
    const all=enumeratePlans(state.jig,state.order);
    if(!all.length)throw new RangeError('现限制下没有可完全闭环的真实安排。');
    const tiers=[...new Map(frontier(all).map(p=>[`${p.time}|${p.drift}`,null])).keys()];
    const grouped=tiers.map(key=>{
      const [time,drift]=key.split('|').map(Number);
      return {time,drift,configs:all.filter(o=>o.time===time&&o.drift===drift)};
    });
    set('plan',{all:all.length,front:grouped,frontConfigs:grouped.reduce((n,g)=>n+g.configs.length,0)});
  });
  bind('old-png',()=>$('old').toBlob(blob=>{if(blob)exportFile('local-diagnostics.png',blob,'image/png');}));
  bind('native-png',()=>$('field').toBlob(blob=>{if(blob)exportFile('native-field.png',blob,'image/png');}));
  bind('edge-csv',()=>exportFile('real-signed-edges.csv',edgeCsv(state.jig),'text/csv'));
  bind('receipt',()=>exportFile('station-ring-evidence.json',JSON.stringify(receipt(state.trials[state.active]),null,2),'application/json'));
  bind('edge-page',()=>{const trial=state.trials[state.active];exportFile('first-edge-390.html',edgePage(trial),'text/html');});
  bind('store',()=>{localStorage.setItem(shelf,pack(state));return '实际原档、对照端与工单已保存。';});
  function install(body){const next=reopen(body);state={...next,plan:null};return '已重开真实孔带档，对照端经原档重放验证。';}
  bind('restore',()=>install(localStorage.getItem(shelf)||'{}'));
  bind('export',()=>exportFile('ring-field-work.json',pack(state),'application/json'));
  $('file').addEventListener('change',async event=>{
    const handle=event.target.files[0];if(!handle)return;
    try{const source=await handle.text();act(()=>install(source));}catch(error){text('message',error.message);}event.target.value='';
  });
  for(const slot of ['a','b']) {
    $(`plate-${slot}`).addEventListener('change',async event=>{
      const handle=event.target.files[0];if(!handle)return;
      try{
        const source=await handle.text();
        act(()=>set('plates',{...state.plates,[slot]:importPlate(source)}));
      }catch(error){text('message',error.message);}
      event.target.value='';
    });
    bind(`tour-${slot}`,()=>{
      const plate=state.plates[slot];
      const verified=verifyPlate(plate);
      set('plates',{...state.plates,[slot]:tourPlate(verified)});
    });
  }
  bind('run-compare',()=>{
    const report=comparePlates(state.plates.a,state.plates.b);
    text('compare-out',`16 站散度图 ${report.divergenceSame?'相同':'不同'} · 八外格实旋图 ${report.curlSame?'相同':'不同'} · 实边 ${report.edgeRows.filter(r=>r.same).length}/24 相同`
      +(report.ring?` · 孔环有证：A ${frac(report.ring.a)}，B ${frac(report.ring.b)}，${report.ring.same?'相同':'不同'}`:' · 孔环待两端实读完整')
      +(report.sameSerial?' · 同原号':' · 异原号'));
    $('compare-rows').replaceChildren(...report.edgeRows.filter(r=>!r.same).map(r=>row(`${r.id} (${r.from}→${r.to})：A ${frac(r.a/scale)} / B ${frac(r.b/scale)}`)));
  });
  bind('run-trace',()=>{
    const trace=traceHarmonic(state.plates.a,state.plates.b);
    text('compare-out',`真实边差：散度${trace.divergenceFree?'全消':'未消'} · 普通格旋${trace.curlFree?'全0':'非0'} · `
      +(trace.harmonicMultiple===null?'不是单一调和场倍数':trace.harmonicMultiple===0?'两盘实边完全相同':`等于 ${trace.harmonicMultiple} 份原狭缝调和场 H`)
      +` · 四狭缝独立解同场：${trace.singleSlitHarmonic?'是':'否'}`);
    $('compare-rows').replaceChildren(...trace.deltaRows.filter(r=>r.delta!==0).map(r=>row(`${r.id}：差 ${frac(r.delta/scale)}（H 边 ${frac(r.mesh/scale)}）`)));
  });
  $('evidence').addEventListener('change',async event=>{
    const handle=event.target.files[0];if(!handle)return;
    try{
      const body=await handle.text();
      act(()=>{
        const trial=importEvidence(body,state.sealed);
        state={...state,active:trial.key,trials:{...state.trials,[trial.key]:trial}};
        text('evidence-out',`${trial.station} 原证重导通过，保留 ${trial.readings.length} 条有号实读。`);
      });
    }catch(error){text('evidence-out',error.message);}
    event.target.value='';
  });
  $('limits').addEventListener('submit',event=>{event.preventDefault();act(()=>{
    const order=limits({time:$('time').valueAsNumber,maxDivergence:$('min-drift').valueAsNumber,guard:$('guard').value||null});
    state={...state,order,work:$('work').checked,plan:null};return '限位已改，保留实际已施原底和真夹；护边只挡未来。';
  });});
  render();
}
