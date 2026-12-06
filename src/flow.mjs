export const scale=64;
export const names=Object.freeze(Array.from({length:16},(_,id)=>`${id%4}${Math.floor(id/4)}`));
const edge=(axis,x,y)=>axis+x+y;
export const edges=Object.freeze(names.flatMap((name,from)=>{
  const [x,y]=Array.from(name,Number), links=[];
  if(x<3)links.push({id:edge('e',x,y),from,to:from+1});
  if(y<3)links.push({id:edge('s',x,y),from,to:from+4});
  return links;
}));
export const index=Object.freeze(Object.fromEntries(edges.map((item,key)=>[item.id,key])));
export const empty=()=>Array(edges.length).fill(0);
export const face=(x,y)=>[[edge('e',x,y),1],[edge('s',x+1,y),1],[edge('e',x,y+1),-1],[edge('s',x,y),-1]];
export const inner=Object.freeze(face(1,1));
export const faces=Object.freeze(Array.from({length:9},(_,id)=>[id%3,Math.floor(id/3)]).filter(([x,y])=>x!==1||y!==1));
export const rawAt=(values,id)=>values[index[id]];
export const integral=(values,steps)=>steps.reduce((acc,[id,sign])=>acc+sign*rawAt(values,id),0);
export const period=values=>integral(values,inner);
export const fieldCurls=values=>faces.map(([x,y])=>integral(values,face(x,y)));

export function divergence(values) {
  const sums=Array(names.length).fill(0);
  for(const [key,{from,to}] of edges.entries()) { sums[from]+=values[key];sums[to]-=values[key]; }
  return sums;
}

export function grad(potential) {return edges.map(({from,to})=>potential[to]-potential[from]);}
export const primer=Object.freeze(grad(names.map(name=>scale*(Number(name[0])+2*Number(name[1])))));
export const plus=(a,b)=>a.map((n,i)=>n+b[i]);
export const minus=(a,b)=>a.map((n,i)=>n-b[i]);
export function stencil(spec) {return edges.map(item=>scale*(spec[item.id]??0));}
export const clips=Object.freeze({north:stencil({e11:1,e10:1}),east:stencil({s21:1,s31:1}),
  south:stencil({e12:-1,e13:-1}),west:stencil({s11:-1,s01:-1})});

function solve(matrix) {
  for(let j=0;j<matrix.length;j++) {
    const pivot=matrix.findIndex((row,i)=>i>=j&&Math.abs(row[j])>1e-10);
    if(pivot<0)throw new RangeError('接地网没有唯一真解。');
    [matrix[j],matrix[pivot]]=[matrix[pivot],matrix[j]];
    const mag=matrix[j][j];matrix[j]=matrix[j].map(value=>value/mag);
    for(let i=0;i<matrix.length;i++) {
      if(i===j)continue;
      const gain=matrix[i][j];matrix[i]=matrix[i].map((value,k)=>value-gain*matrix[j][k]);
    }
  }
  return matrix.map(row=>row.at(-1));
}

export function harmonic(base=clips.north) {
  const residual=divergence(base);
  const neighbors=names.map((_,id)=>edges.filter(line=>line.from===id||line.to===id).map(line=>line.from===id?line.to:line.from));
  const matrix=neighbors.slice(1).map((adj,i)=>[...names.slice(1).map((_,j)=>i===j?adj.length:Number(adj.includes(j+1))*-1),-residual[i+1]]);
  const potential=[0,...solve(matrix)];
  const real=minus(base,grad(potential));
  const native=real.map(Math.round);
  if(real.some((value,i)=>Math.abs(value-native[i])>1e-7)||divergence(native).some(Boolean))throw new RangeError('此路的调和解不在已标定仪表的精确步距。');
  return native;
}

export const mesh=Object.freeze(harmonic());
export function probeEdge(values,dir) {
  if(!Array.isArray(dir)||dir.length!==2||!Object.hasOwn(index,dir[0])||![1,-1].includes(dir[1])) {
    throw new RangeError('实边原号和观看方向不齐。');
  }
  const [id,sign]=dir, raw=rawAt(values,id);
  return {id,sign,raw,value:raw*sign};
}
