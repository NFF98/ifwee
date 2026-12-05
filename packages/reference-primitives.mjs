// Sprint 0 純運算參考；不是產品 Runtime。
export function splitYen(total, ids) {
  if (!Number.isSafeInteger(total) || total < 0 || total > 100000000 || !ids.length || new Set(ids).size !== ids.length) throw new Error('INVALID_INPUT');
  const sorted = [...ids].sort();
  return Object.fromEntries(sorted.map((id,i)=>[id,Math.floor(total/ids.length)+(i<total%ids.length?1:0)]));
}
export function solveActivity({totalCost,minParticipants,maxParticipants,members}) {
  if (!Number.isInteger(minParticipants)||!Number.isInteger(maxParticipants)||minParticipants<2||maxParticipants>12||minParticipants>maxParticipants||members.length>12||new Set(members.map(m=>m.id)).size!==members.length||!Number.isSafeInteger(totalCost)||totalCost<0||totalCost>100000000) throw new Error('INVALID_INPUT');
  const eligible=members.filter(m=>['accept','conditional'].includes(m.intent)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  let best=null;
  for(let mask=1;mask<(1<<eligible.length);mask++){
    const chosen=eligible.filter((_,i)=>mask&(1<<i));
    if(chosen.length<minParticipants||chosen.length>maxParticipants) continue;
    const ids=chosen.map(m=>m.id),costs=splitYen(totalCost,ids);
    if(!chosen.every(m=>(m.maxCost===undefined||costs[m.id]<=m.maxCost)&&(m.minParticipants===undefined||chosen.length>=m.minParticipants)&&(m.requiredMemberId===undefined||ids.includes(m.requiredMemberId))&&(m.requiredRole===undefined||chosen.some(p=>(p.roles??[]).includes(m.requiredRole))))) continue;
    if(!best||ids.length>best.ids.length||(ids.length===best.ids.length&&JSON.stringify(ids)<JSON.stringify(best.ids))) best={ids,costs};
  }
  return best;
}
export function scoreMetrics(config, entries) {
  const map=new Map(config.metrics.map(m=>[m.key,m]));
  if(map.size!==config.metrics.length||![1,2].includes(config.displayDivisor)||entries.length>1000) throw new Error('INVALID_INPUT');
  let total=0;
  for(const entry of entries){
    const m=map.get(entry.metricKey);
    if(!m||!Number.isSafeInteger(entry.value)||entry.value<0||entry.value>m.maxValue||!Number.isInteger(m.weight)||m.weight<0||m.weight>20) throw new Error('INVALID_INPUT');
    total+=entry.value*m.weight;
    if(!Number.isSafeInteger(total)) throw new Error('LIMIT_EXCEEDED');
  }
  return total/config.displayDivisor;
}
export function rankScores(scores) {
  const sorted=[...scores].sort((a,b)=>b.score-a.score||(a.id<b.id?-1:a.id>b.id?1:0));
  let rank=0,last;
  return sorted.map((row,i)=>{if(i===0||row.score!==last)rank=i+1;last=row.score;return {...row,rank}});
}
