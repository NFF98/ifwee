type Feasibility = 'feasible'|'infeasible'|'unknown';

export type GapProof<T> =
 | {status:'feasible'|'unknown';checks:number}
 | {status:'proved';conflict:T[];checks:number};

export function minimalConflict<T>(constraints:readonly T[],evaluate:(subset:readonly T[])=>Feasibility):GapProof<T>{
 let checks=1;
 const full=evaluate(constraints);
 if(full!=='infeasible')return {status:full,checks};
 let current=[...constraints];
 for(const constraint of constraints){
  const subset=current.filter(candidate=>candidate!==constraint);
  const status=evaluate(subset);
  checks++;
  if(status==='unknown')return {status,checks};
  if(status==='infeasible')current=subset;
 }
 return {status:'proved',conflict:current,checks};
}

// 查核只增加授權的修復資源。較大的已涵蓋集合不再重跑，硬條件維持原值。
export function minimalRepairs<T>(options:readonly T[],evaluate:(active:readonly T[])=>Feasibility,maxChecks:number){
 const repairs:T[][]=[];
 const unresolved:T[][]=[];
 let checks=0;
 let complete=true;
 const queue:T[][]=[[]];
 while(queue.length){
  const candidate=queue.shift()!;
  if(repairs.some(repair=>repair.every(item=>candidate.includes(item))))continue;
  if(checks===maxChecks){complete=false;break;}
  checks++;
  const status=evaluate(candidate);
  if(status==='feasible'){
   if(!unresolved.some(subset=>subset.every(item=>candidate.includes(item))))repairs.push(candidate);
   continue;
  }
  if(status==='unknown'){complete=false;unresolved.push(candidate);continue;}
  const start=candidate.length?options.indexOf(candidate.at(-1)!)+1:0;
  for(let index=start;index<options.length;index++)queue.push([...candidate,options[index]!]);
 }
 return {repairs,complete,checks};
}
