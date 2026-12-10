import {buildCooperationCandidates, type Availability, type ReservationNeed, type ResourceNeed, type ResourceSupply, type ReviewRecipe} from '../cooperation-intelligence/capabilities.ts';
import {solveRound} from '../cooperation-intelligence/round-core.ts';
import {integer, invalid, keys} from './cooperation-command.ts';

export type CompositionGoal = {
 kind:'composition';
 items:{label:string;count:number;equivalentTo:number|null}[];
 tasks:{label:string;start:number;end:number;duration:number}[];
};
export type CompositionInput = {
 kind:'composition';
 supplies:{item:number;count:number;reserve:number;divisible:boolean;acceptEquivalent:boolean}[];
 needs:{item:number;count:number;acceptReplacement:boolean}[];
 time:{start:number;end:number;skills:number[]}|null;
};
type Step = ({kind:'transfer'}|{kind:'substitute';replacementFor:string}) & {from:string;to:string;item:string;amount:number}
 | {kind:'delegate';actor:string;requester:string;task:string;start:number;end:number};
export type CompositionPlan = {steps:Step[];participants:string[];repairCost:number};
type CompositionOutcome = {status:'feasible';plan:CompositionPlan}
 | {status:'invalid-input'|'conditional'|'unknown'|'bounded-infeasible'};

function list<T>(raw:unknown,max:number,read:(value:unknown)=>T):T[] {
 if(!Array.isArray(raw)||raw.length>max)return invalid();
 return raw.map(read);
}
function unique(items:number[]) {
 if(new Set(items).size!==items.length)return invalid();
}
function label(raw:unknown):string{
 if(typeof raw!=='string'||raw.includes('\0')||[...raw.trim()].length<1||[...raw.trim()].length>50)return invalid();
 return raw.trim();
}
function interval(o:Record<string,unknown>){
 const start=integer(o.start,0,100_000_000);
 return {start,end:integer(o.end,start+1,Math.min(start+10080,100_000_000))};
}
export function parseCompositionGoal(raw:unknown):CompositionGoal {
 const fields=keys(raw,['kind','items','tasks']);
 const items=list(fields.items,6,row=>{
  const item=keys(row,['label','count','equivalentTo']);
  return {label:label(item.label),count:integer(item.count,0,100),
   equivalentTo:item.equivalentTo===null?null:integer(item.equivalentTo,0,5)};
 });
 const tasks=list(fields.tasks,4,row=>{
  const task=keys(row,['label','start','end','duration']);
  const window=interval(task);
  return {label:label(task.label),...window,duration:integer(task.duration,1,window.end-window.start)};
 });
 if(items.length===0&&tasks.length===0)return invalid();
 if(new Set(items.map(item=>item.label.normalize('NFKC'))).size!==items.length)return invalid();
 if(items.some((item,i)=>item.equivalentTo!==null&&
   (item.equivalentTo===i||!items[item.equivalentTo]||items[item.equivalentTo]!.equivalentTo!==null)))return invalid();
 return {kind:'composition',items,tasks};
}
export function parseCompositionInput(raw:unknown):CompositionInput{
 const fields=keys(raw,['kind','supplies','needs','time']);
 const supplies=list(fields.supplies,6,row=>{
  const supply=keys(row,['item','count','reserve','divisible','acceptEquivalent']);
  const count=integer(supply.count,1,100);
  if(typeof supply.divisible!=='boolean'||typeof supply.acceptEquivalent!=='boolean')return invalid();
  return {item:integer(supply.item,0,5),count,reserve:integer(supply.reserve,0,count),
   divisible:supply.divisible,acceptEquivalent:supply.acceptEquivalent};
 });
 const needs=list(fields.needs,6,row=>{
  const need=keys(row,['item','count','acceptReplacement']);
  if(typeof need.acceptReplacement!=='boolean')return invalid();
  return {item:integer(need.item,0,5),count:integer(need.count,1,100),acceptReplacement:need.acceptReplacement};
 });
 unique(supplies.map(row=>row.item));
 unique(needs.map(row=>row.item));
 if(fields.time===null)return {kind:'composition',supplies,needs,time:null};
 const supplied=keys(fields.time,['start','end','skills']);
 const skills=list(supplied.skills,4,skill=>integer(skill,0,3));
 unique(skills);
 return {kind:'composition',supplies,needs,time:{...interval(supplied),skills}};
}
export function validateCompositionBindings(goal:CompositionGoal,input:CompositionInput) {
 return input.supplies.every(row=>row.item<goal.items.length)&&input.needs.every(row=>row.item<goal.items.length)
  && (input.time?.skills.every(index=>index<goal.tasks.length)??true);
}

const itemId=(i:number)=>'item-'+i;
const taskId=(i:number)=>'task-'+i;
const unit='piece';
type Scope = {groupId:string;roundId:string;revision:number;now:number;deadline:number};
export function solveComposition(goal:CompositionGoal,inputs: [string,CompositionInput][],owner:string,members:string[],scope:Scope):CompositionOutcome {
 const supplies:ResourceSupply[]=[];
 const needs:ResourceNeed[]=[];
 const availability:Availability[]=[];
 const reservations:ReservationNeed[]=goal.tasks.map((task,i)=>({
  id:taskId(i),owner,kind:'task',skill:taskId(i),
  window:[Math.max(task.start,Math.ceil(scope.now/60000)),Math.min(task.end,Math.floor(scope.deadline/60000))],duration:task.duration,
 }));
 if(reservations.some(task=>task.window[0]+task.duration>task.window[1]))return {status:'bounded-infeasible' as const};
 const recipes:ReviewRecipe[]=[];
 const substitutions=new Set<string>();
 const replacementTargets=new Set<string>();
 for(const [i,item] of goal.items.entries()){
  if(item.count){
   const id='group-'+itemId(i);
   needs.push({id,owner,type:itemId(i),unit,amount:item.count});
   replacementTargets.add(id);
  }
  if(item.equivalentTo===null)continue;
  recipes.push({id:'equivalent-'+i,inputs:[{type:itemId(i),unit,amount:1}],
   outputs:[{type:itemId(item.equivalentTo),unit,amount:1}]});
 }
 for(const [index,[actor,input]] of inputs.entries()){
  if(!validateCompositionBindings(goal,input))return {status:'invalid-input' as const};
  for(const row of input.supplies){
   const id=`supply-${index}-${row.item}`;
   supplies.push({id,owner:actor,type:itemId(row.item),unit,amount:row.count,reserve:row.reserve,divisible:row.divisible,
    willingness:'yes',repairCost:0});
   if(row.acceptEquivalent&&row.divisible)substitutions.add(id);
  }
  for(const row of input.needs){
   const id=`need-${index}-${row.item}`;
   needs.push({id,owner:actor,type:itemId(row.item),unit,amount:row.count});
   if(row.acceptReplacement)replacementTargets.add(id);
  }
  if(input.time?.skills.length)availability.push({owner:actor,windows:[[input.time.start,input.time.end]],
   skills:input.time.skills.map(taskId),willingness:'yes'});
 }
 if(!needs.length&&!reservations.length)return {status:'conditional' as const};
 const built=buildCooperationCandidates({members,supplies,needs,availability,reservations,recipes,depth:12,
  canSubstitute:supply=>substitutions.has(supply.id),acceptsSubstitute:need=>replacementTargets.has(need.id)});
 if(built.status!=='ready')return built;
 const solved=solveRound({kind:'multi-step',...scope,model:{...built.model,members},reviewed:built.reviewed,memberLimit:200});
 if(solved.status!=='feasible')return {status:solved.status};
 const approved=solved.plans.find(plan=>!plan.required.length);
 if(!approved)return {status:'unknown' as const};
 const operations=new Map(built.model.offers.map(offer=>[offer.id,offer]));
 const accounts=new Map(built.model.accounts.map(account=>[account.id,account]));
 const assets=new Map(built.model.assets.map(asset=>[asset.id,asset]));
 const steps:Step[]=[];
 for(const id of approved.steps){
  const offer=operations.get(id)!;
  if(offer.kind==='transfer'){
   for(const leg of offer.legs){
    const from=accounts.get(leg.from)!,to=accounts.get(leg.to)!;
    steps.push({kind:'transfer',from:from.owner,to:to.owner,item:goal.items[Number(to.type.slice(5))]!.label,amount:leg.amount});
   }
  }else if(offer.kind==='convert'){
   const from=accounts.get(offer.inputs[0]!)!,to=accounts.get(offer.outputs[0]!)!;
   steps.push({kind:'substitute',from:from.owner,to:to.owner,item:goal.items[Number(from.type.slice(5))]!.label,
    replacementFor:goal.items[Number(to.type.slice(5))]!.label,amount:1});
  }else{
   const task=goal.tasks[Number(offer.result.slice(5))]!;
   const slot=offer.slots[0]!;
   steps.push({kind:'delegate',actor:assets.get(slot.asset)!.owner,requester:owner,task:task.label,start:slot.start,end:slot.end});
  }
 }
 return {status:'feasible' as const,plan:{steps,participants:approved.participants,repairCost:approved.repairCost} satisfies CompositionPlan};
}
