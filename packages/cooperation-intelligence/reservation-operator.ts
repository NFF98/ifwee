export type Window=readonly [number,number];
export type ReservationOperator={
 version:1;
 intersection:'all'|'hull';
 endpoint:'inclusive'|'exclusive';
 placements:'all'|'first';
};
export const verifiedReservationOperator=Object.freeze({
 version:1,intersection:'all',endpoint:'inclusive',placements:'all',
} as const satisfies ReservationOperator);

export function isVerifiedReservationOperator(raw:unknown):raw is typeof verifiedReservationOperator {
 if(!raw||typeof raw!=='object')return false;
 const rule=raw as Record<string,unknown>;
 return Object.keys(rule).length===4&&Object.entries(verifiedReservationOperator).every(([key,value])=>rule[key]===value);
}

export function* reservationStarts(
 rule:ReservationOperator,window:Window,duration:number,calendars:readonly (readonly Window[])[],
):Generator<number>{
 let domains:Window[]=[[window[0],window[1]-duration]];
 for(const windows of calendars){
  let allowed:Window[]=windows.map(([start,end])=>[start,end-duration]);
  if(rule.intersection==='hull'&&allowed.length)allowed=[
   [Math.min(...allowed.map(row=>row[0])),Math.max(...allowed.map(row=>row[1]))],
  ];
  domains=domains.flatMap(([lo,hi])=>allowed.flatMap(([start,end])=>{
   const left=Math.max(lo,start);
   const right=Math.min(hi,end);
   return left<=right?[[left,right] as const]:[];
  }));
  // 每一輪合併開始點的整數區間，避免重疊視窗放大中間結果。
  domains.sort(([a],[b])=>a-b);
  const merged:Window[]=[];
  for(const range of domains){
   const last=merged.at(-1);
   if(last&&range[0]<=last[1]+1)merged[merged.length-1]=[last[0],Math.max(last[1],range[1])];
   else merged.push(range);
  }
  domains=merged;
 }
 for(const [from,to] of domains)for(let start=from;start<=to;start++){
  if(rule.endpoint==='exclusive'&&start===to)continue;
  yield start;
  if(rule.placements==='first')return;
 }
}
