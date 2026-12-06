import { clips, fieldCurls, inner, mesh, minus, period, plus, primer, probeEdge } from './flow.mjs';

export const boards=Object.freeze({quiet:'Quiet plate',loop:'Laced plate',work:'Blank field'});
export const tools=Object.freeze({north:{name:'North clip',cost:1,field:clips.north}, east:{name:'East clip',cost:1,field:clips.east},
  south:{name:'South clip',cost:1,field:clips.south},west:{name:'West clip',cost:1,field:clips.west},
  mesh:{name:'Harmonic mesh',cost:4,field:mesh}});

export function newJig(key='work',serial=globalThis.crypto.randomUUID()) {
  if(!Object.hasOwn(boards,key)||typeof serial!=='string'||!serial.trim())throw new RangeError('须装真实孔带盘和原号。');
  const values=key==='quiet'?[...primer]:key==='loop'?plus(primer,mesh):[...mesh];
  return {serial,key,values,primed:false,steps:[],readings:[]};
}

export function prime(jig) {
  if(jig.key!=='work'||jig.primed)throw new RangeError('同一原盘只能实际施一次原底。');
  return {...jig,values:plus(jig.values,primer),primed:true,readings:[]};
}

export function change(jig,id,quarters) {
  const driver=tools[id];
  if(!jig.primed||!Object.hasOwn(tools,id)||!Number.isInteger(quarters)||quarters<1||quarters>4||
    jig.steps.some(step=>step.id===id)||jig.steps.reduce((n,step)=>n+step.quarters,0)+quarters>4) {
    throw new RangeError('已有真实原底，再用未动过的实际夹，累计至多全档。');
  }
  const difference=driver.field.map(value=>value*quarters/4);
  return {...jig,values:minus(jig.values,difference),steps:[...jig.steps,{id,quarters,cost:driver.cost}],readings:[]};
}

export function readInner(jig) {
  const path=inner[jig.readings.length];
  if(!path)throw new RangeError('原孔四边都已实际读完。');
  return {...jig,readings:[...jig.readings,probeEdge(jig.values,path)]};
}

export function sealJig(jig) {
  assertSealable(jig);
  return {...jig,seal:`${jig.serial}/${jig.steps.map(({id,quarters})=>`${id}:${quarters}`).join('/')}`};
}

// 纯校验：原底已施、至少一夹、普通格实旋不变且真实孔环为 0，才可认作原封。
export function assertSealable(jig) {
  if(!jig.primed||!jig.steps.length||period(jig.values)!==0||fieldCurls(jig.values).some(Boolean)) {
    throw new RangeError('原盘须实做合格补偿才可封。');
  }
}
