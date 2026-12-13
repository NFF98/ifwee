import {reservationStarts,type ReservationOperator,type Window} from '../cooperation-intelligence/reservation-operator.ts';

type Case={window:Window;duration:number;calendars:readonly (readonly Window[])[]};
// 獨立驗證逐分鐘重播，不用候選的區間投影或合併。
export function reservationOracle(input:Case):number[]{
 const result:number[]=[];
 for(let minute=input.window[0];minute+input.duration<=input.window[1];minute++){
  if(input.calendars.every(calendar=>calendar.some(([from,to])=>{
   for(let instant=minute;instant<minute+input.duration;instant++)if(instant<from||instant>=to)return false;
   return true;
  })))result.push(minute);
 }
 return result;
}

function matches(rule:ReservationOperator,input:Case):boolean {
 const expected=reservationOracle(input);
 const actual=[...reservationStarts(rule,input.window,input.duration,input.calendars)];
 return expected.length===actual.length&&expected.every((value,i)=>value===actual[i]);
}

export function synthesizeReservationOperator(training:readonly Case[],heldOut:readonly Case[],budget:number){
 const pool:ReservationOperator[]=[];
 for(const intersection of ['hull','all'] as const)
  for(const endpoint of ['exclusive','inclusive'] as const)
   for(const placements of ['first','all'] as const)pool.push({version:1,intersection,endpoint,placements});
 const counterexamples:number[]=[];
 const priority=new Set<number>();
 let checks=0;
 if(!training.length||!heldOut.length||!Number.isSafeInteger(budget)||budget<1)
  return {status:'unknown' as const,checks,counterexamples};
 for(const rule of pool){
  let failed=false;
  for(const index of new Set([...priority,...training.keys()])){
   if(checks>=budget)return {status:'unknown' as const,checks,counterexamples};
   checks++;
   if(matches(rule,training[index]!))continue;
   priority.add(index);
   counterexamples.push(index);
   failed=true;
   break;
  }
  if(failed)continue;
  for(const [index,input] of heldOut.entries()){
   if(checks>=budget)return {status:'unknown' as const,checks,counterexamples};
   checks++;
   if(!matches(rule,input))return {status:'held-out-failed' as const,checks,counterexamples,index};
  }
  return {status:'needs-review' as const,checks,counterexamples,rule,heldOut:heldOut.length};
 }
 return {status:'no-candidate' as const,checks,counterexamples};
}
