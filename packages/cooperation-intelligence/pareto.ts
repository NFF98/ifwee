export type Objective = {
 name:string;
 combine:'sum'|'max';
 contributions:ReadonlyMap<string,number>;
};

export function dominates(left:readonly number[],right:readonly number[]):boolean {
 return left.every((value,i)=>value<=right[i]!)&&left.some((value,i)=>value<right[i]!);
}

export function addNondominated<T>(front:T[],point:T,objective:(point:T)=>readonly number[]):void {
 const values=objective(point);
 if(front.some(item=>dominates(objective(item),values)))return;
 for(let i=front.length-1;i>=0;i--)if(dominates(values,objective(front[i]!)))front.splice(i,1);
 front.push(point);
}

export function addAction(objectives:readonly Objective[],values:readonly number[],id:string):number[] {
 return objectives.map(({combine,contributions},index)=>{
  const contribution=contributions.get(id)??0;
  return combine==='sum'?values[index]!+contribution:Math.max(values[index]!,contribution);
 });
}

export function validateObjectives(objectives:readonly Objective[],depth:number):boolean {
 return objectives.length>0&&objectives.length<=2048&&new Set(objectives.map(row=>row.name)).size===objectives.length&&
  objectives.every(row=>!!row.name&&(row.combine==='sum'||row.combine==='max')&&
   [...row.contributions.values()].every(value=>Number.isSafeInteger(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER/Math.max(depth,1)));
}
