import {buildCooperationCandidates, type CandidateDependencies, type Availability, type ReservationNeed, type ResourceNeed, type ResourceSupply, type ReviewRecipe} from '../cooperation-intelligence/capabilities.ts';
import {addNondominated,type Objective} from '../cooperation-intelligence/pareto.ts';
import type {ReservationOperator} from '../cooperation-intelligence/reservation-operator.ts';
import {solveRound} from '../cooperation-intelligence/round-core.ts';
import {mergeReceipts,promiseBranchLimit,promiseSemanticVersion,type Receipt} from '../cooperation-intelligence/promise-semantics.ts';
import {id, integer, invalid, keys} from './cooperation-command.ts';

export type CompositionGoal = {
 kind:'composition';
 tradeoffs?:true;
 items:{label:string;count:number;equivalentTo:number|null;service?:'free-pickup'}[];
 tasks:{label:string;start:number;end:number;duration:number}[];
};
type InquiryWindow = {notBefore?:number;notAfter?:number};
export type CompositionInquiry = InquiryWindow & (
 {kind:'resource';item:number;count:number} |
 {kind:'task';task:number;start:number;end:number});
export type CompositionInput = {
 kind:'composition';
 supplies:{item:number;count:number;reserve:number;divisible:boolean;acceptEquivalent:boolean}[];
 needs:{item:number;count:number;acceptReplacement:boolean}[];
 time:{start:number;end:number;skills:number[]}|null;
 inquiry?:CompositionInquiry;
 condition?:{version:typeof promiseSemanticVersion; alternatives:Receipt[][];participation?:true;implication?:'necessary'|'willing-if';
  taskRequirement?:{task:number;actor:string|null}};
};
type Step = ({kind:'transfer'}|{kind:'substitute';replacementFor:string}) & {from:string;to:string;item:string;amount:number;afterTask?:string}
 | {kind:'delegate';actor:string;requester:string;task:string;start:number;end:number};
export type CompositionPlan = {steps:Step[];participants:string[];repairCost:number;objectives?:number[]};
type CompositionOutcome = {status:'feasible';plan:CompositionPlan; alternatives?:CompositionPlan[]; frontierComplete?:boolean}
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
 if(!raw||typeof raw!=='object'||!('kind' in raw)||raw.kind!=='composition')return invalid();
 const hasTradeoffs=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'tradeoffs'));
 const fields=keys(raw,['kind','items','tasks',...(hasTradeoffs?['tradeoffs']:[])]);
 if(hasTradeoffs&&fields.tradeoffs!==true)return invalid();
 const items=list(fields.items,6,row=>{
  const hasService=Boolean(row&&typeof row==='object'&&Object.hasOwn(row,'service'));
  const item=keys(row,['label','count','equivalentTo',...(hasService?['service']:[])]);
  if(hasService&&(item.service!=='free-pickup'||item.equivalentTo!==null))return invalid();
  return {label:label(item.label),count:integer(item.count,0,100),
   equivalentTo:item.equivalentTo===null?null:integer(item.equivalentTo,0,5),
   ...(hasService?{service:'free-pickup' as const}:{})};
 });
 const tasks=list(fields.tasks,4,row=>{
  const task=keys(row,['label','start','end','duration']);
  const window=interval(task);
  return {label:label(task.label),...window,duration:integer(task.duration,1,window.end-window.start)};
 });
 if(items.length===0&&tasks.length===0)return invalid();
 if(new Set(items.map(item=>item.label.normalize('NFKC'))).size!==items.length)return invalid();
 if(items.some((item,i)=>item.equivalentTo!==null&&
   (item.equivalentTo===i||!items[item.equivalentTo]||items[item.equivalentTo]!.equivalentTo!==null||items[item.equivalentTo]!.service)))return invalid();
 return {kind:'composition',items,tasks,...(hasTradeoffs?{tradeoffs:true as const}:{})};
}

export function assessCompositionGoal(raw:unknown){
 if(!raw||typeof raw!=='object'||!Object.hasOwn(raw,'budget')){
  return {status:'expressible' as const,goal:parseCompositionGoal(raw)};
 }
 const {budget,...rest}=raw as Record<string,unknown>;
 const goal=parseCompositionGoal(rest);
 const constraint=keys(budget,['currency','maxMinorUnits']);
 if(typeof constraint.currency!=='string'||!/^[A-Z]{3}$/.test(constraint.currency))return invalid();
 const maxMinorUnits=integer(constraint.maxMinorUnits,0,1_000_000_000);
 return {status:'unsupported' as const,
  represented:[...(goal.items.length?['resource-quantity']:[]),...(goal.tasks.length?['delegated-task','time-window']:[])],
  unsupported:[{constraint:'combined-cost-cap',reason:'missing-money-port',currency:constraint.currency,maxMinorUnits}],
 };
}
export function parseCompositionInput(raw:unknown):CompositionInput{
 const hasCondition=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'condition'));
 const hasInquiry=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'inquiry'));
 const fields=keys(raw,['kind','supplies','needs','time',...(hasCondition?['condition']:[]),...(hasInquiry?['inquiry']:[])]);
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
 const condition=hasCondition?parseCondition(fields.condition):undefined;
 if(condition&&!condition.participation&&!supplies.length&&!needs.length&&fields.time===null)return invalid();
 const inquiry=hasInquiry?parseInquiry(fields.inquiry):undefined;
 const common={kind:'composition' as const,supplies,needs,...(condition?{condition}:{}),...(inquiry?{inquiry}:{})};
 if(fields.time===null)return {...common,time:null};
 const supplied=keys(fields.time,['start','end','skills']);
 const skills=list(supplied.skills,4,skill=>integer(skill,0,3));
 unique(skills);
 return {...common,time:{...interval(supplied),skills}};
}

function parseInquiry(raw:unknown):CompositionInquiry {
 if(!raw||typeof raw!=='object'||!('kind' in raw)||(raw.kind!=='resource'&&raw.kind!=='task'))return invalid();
 const hasStart=Object.hasOwn(raw,'notBefore');
 const hasEnd=Object.hasOwn(raw,'notAfter');
 const fields=keys(raw,['kind',...(raw.kind==='resource'?['item','count']:['task','start','end']),
  ...(hasStart?['notBefore']:[]),...(hasEnd?['notAfter']:[])]);
 const notBefore=hasStart?integer(fields.notBefore,1,8640000000000000):undefined;
 const notAfter=hasEnd?integer(fields.notAfter,(notBefore??0)+1,8640000000000000):undefined;
 const window={...(notBefore!==undefined?{notBefore}:{}),...(notAfter!==undefined?{notAfter}:{})};
 return raw.kind==='resource'?{kind:'resource',item:integer(fields.item,0,5),count:integer(fields.count,1,100),...window}:
  {kind:'task',task:integer(fields.task,0,3),...interval(fields),...window};
}

function parseCondition(raw:unknown):NonNullable<CompositionInput['condition']>{
 const participation=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'participation'));
 const hasImplication=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'implication'));
 const hasTask=Boolean(raw&&typeof raw==='object'&&Object.hasOwn(raw,'taskRequirement'));
 const fields=keys(raw,['version','alternatives',...(participation?['participation']:[]),...(hasImplication?['implication']:[]),
  ...(hasTask?['taskRequirement']:[])]);
 const task=hasTask?keys(fields.taskRequirement,['task','actor']):null;
 const taskRequirement=task?{task:integer(task.task,0,3),actor:task.actor===null?null:id(task.actor)}:undefined;
 const implication=fields.implication;
 if(participation&&fields.participation!==true)return invalid();
 if(hasImplication&&implication!=='necessary'&&implication!=='willing-if')return invalid();
 if(fields.version!==promiseSemanticVersion)return invalid();
 const alternatives=list(fields.alternatives,promiseBranchLimit,option=>{
  const branch=list(option,6,entry=>{
   const term=keys(entry,['item','count']);
   return {item:integer(term.item,0,5),count:integer(term.count,1,100)};
  });
  if(!branch.length&&!taskRequirement)return invalid();
  unique(branch.map(receipt=>receipt.item));
  return branch;
 });
 if(!alternatives.length)return invalid();
 return {version:promiseSemanticVersion,alternatives,...(participation?{participation:true as const}:{}),
  ...(taskRequirement?{taskRequirement}:{}),
  ...(implication==='necessary'||implication==='willing-if'?{implication}:{})};
}
export function validateCompositionBindings(goal:CompositionGoal,input:CompositionInput,members?:readonly string[]) {
 const task=input.condition?.taskRequirement;
 const inquiry=input.inquiry;
 const offered=inquiry?.kind==='task'?goal.tasks[inquiry.task]:undefined;
 const validInquiry=!inquiry||(inquiry.kind==='resource'?
  inquiry.item<goal.items.length&&!input.supplies.some(row=>row.item===inquiry.item):
  Boolean(!input.time&&offered&&Math.min(offered.end,inquiry.end)-Math.max(offered.start,inquiry.start)>=offered.duration));
 return validInquiry&&input.supplies.every(row=>row.item<goal.items.length)&&input.needs.every(row=>row.item<goal.items.length)
  && (input.time?.skills.every(index=>index<goal.tasks.length)??true)
  && (!task||(task.task<goal.tasks.length&&(!members||task.actor===null||members.includes(task.actor))))
  && (input.condition?.alternatives.every(branch=>branch.every(row=>row.item<goal.items.length)&&
   (!input.condition?.participation||branch.some(row=>goal.items[row.item]?.service==='free-pickup')))??true);
}

const itemId=(i:number)=>'item-'+i;
const taskId=(i:number)=>'task-'+i;
const unit='piece';
export type CompositionScope = {groupId:string;roundId:string;revision:number;now:number;deadline:number;
 dependencies?:CandidateDependencies; reservationOperator?:ReservationOperator; objectiveActors?:readonly string[];
 branchWorkLimit?:number; branchTimeLimitMs?:number};
export function solveComposition(goal:CompositionGoal,inputs: [string,CompositionInput][],owner:string,members:string[],scope:CompositionScope):CompositionOutcome {
 if(inputs.some(([,input])=>!validateCompositionBindings(goal,input,members)))return {status:'invalid-input'};
 const ordered=[...inputs].sort(([a],[b])=>a<b?-1:a>b?1:0);
 if(goal.tradeoffs)scope={...scope,objectiveActors:ordered.flatMap(([actor,input])=>input.supplies.length||input.time?.skills.length?[actor]:[])};
 const optional=ordered.filter(([,input])=>input.condition);
 const shared=ordered.filter(([,input])=>!input.condition);
 if(!optional.length)return solveCompositionBranch(goal,shared,owner,members,scope);
 // 每位提供者可被略過，或選一條經本人提供的條件分支。
 const base=solveCompositionBranch(goal,shared,owner,members,scope);
 if(base.status==='feasible'&&!goal.tradeoffs&&!optional.some(([,input])=>input.condition?.participation))return base;
 let unknown=base.status==='unknown';
 const optionsByActor=optional.map(([actor,input])=>{
  const options=new Map<string,[string,CompositionInput]>();
  for(const branch of input.condition!.alternatives){
   const exact=new Set(branch.map(receipt=>receipt.item));
   const needs=mergeReceipts([...input.needs,...branch]).map(receipt=>({...receipt,
    acceptReplacement:!exact.has(receipt.item)&&Boolean(input.needs.find(row=>row.item===receipt.item)?.acceptReplacement)}));
   const candidate={...input,needs,condition:{...input.condition!,alternatives:[branch]}};
   options.set(JSON.stringify(candidate),[actor,candidate]);
  }
  return Array.from(options.values());
 });
 const workLimit=Math.min(1024,Math.max(1,scope.branchWorkLimit??256));
 const stopAt=performance.now()+Math.min(500,Math.max(1,scope.branchTimeLimitMs??120));
 let work=0;
 let cut=false;
 const used:[string,CompositionInput][]=[];
 function* combinations(index:number):Generator<[string,CompositionInput][]>{
  if(++work>workLimit||performance.now()>=stopAt){cut=true;return;}
  if(index===optionsByActor.length){if(used.length)yield [...used];return;}
  yield* combinations(index+1);
  for(const option of optionsByActor[index]!){
   if(cut)return;
   used.push(option);
   yield* combinations(index+1);
   used.pop();
  }
 }
 let best:Extract<CompositionOutcome,{status:'feasible'}>|undefined=base.status==='feasible'?base:undefined;
 let participationCount=0;
 const front:CompositionPlan[]=[];
 let frontierComplete=true;
 function record(result:CompositionOutcome){
  if(result.status==='feasible'){
   frontierComplete&&=result.frontierComplete!==false;
   for(const candidate of [result.plan,...result.alternatives??[]]){
    if(front.some(plan=>JSON.stringify(plan.steps)===JSON.stringify(candidate.steps)))continue;
    addNondominated(front,candidate,plan=>plan.objectives!);
   }
  }else if(result.status!=='bounded-infeasible')frontierComplete=false;
 }
 if(goal.tradeoffs)record(base);
 for(const used of combinations(0)){
  const welcomed=used.filter(([,input])=>input.condition?.participation).length;
  if(!goal.tradeoffs&&base.status==='feasible'&&welcomed<=participationCount)continue;
  const result=solveCompositionBranch(goal,[...shared,...used],owner,members,scope);
  if(goal.tradeoffs){
   record(result);
   continue;
  }
  if(result.status==='feasible'){
   if(base.status!=='feasible')return result;
   if(result.plan.repairCost<=base.plan.repairCost&&
    base.plan.participants.every(actor=>result.plan.participants.includes(actor))){
    best=result;
    participationCount=welcomed;
   }
  }
  if(result.status==='unknown')unknown=true;
 }
 if(goal.tradeoffs){
  frontierComplete&&=!cut;
  if(front.length)return {status:'feasible',plan:front[0]!,alternatives:front.slice(1),frontierComplete};
  return {status:frontierComplete?'bounded-infeasible':'unknown'};
 }
 if(best)return cut||unknown?{...best,frontierComplete:false}:best;
 return {status:unknown||cut?'unknown':base.status==='conditional'?'conditional':'bounded-infeasible'};
}

function solveCompositionBranch(goal:CompositionGoal,inputs: [string,CompositionInput][],owner:string,members:string[],scope:CompositionScope):CompositionOutcome {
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
 const externalReceipts=new Set<string>();
 for(const [i,item] of goal.items.entries()){
  // 共同門檻由每位收件者的實際交接一起滿足，只有剩餘需求才交給發起者。
  const personalized = inputs.reduce((total, [,input]) =>
   total + (input.needs.find(row=>row.item===i)?.count??0), 0);
  const remainder = Math.max(0,item.count-personalized);
  if(remainder){
   const id='group-'+itemId(i);
   needs.push({id,owner,type:itemId(i),unit,amount:remainder});
   replacementTargets.add(id);
  }
  if(item.equivalentTo===null)continue;
  recipes.push({id:'equivalent-'+i,inputs:[{type:itemId(i),unit,amount:1}],
   outputs:[{type:itemId(item.equivalentTo),unit,amount:1}]});
 }
 const roster=new Map([...members].sort().map((actor,index)=>[actor,index]));
 for(const [actor,input] of inputs){
  const index=roster.get(actor);
  for(const row of input.supplies){
   const id=`supply-${index}-${row.item}`;
   const task=input.condition?.taskRequirement;
   supplies.push({id,owner:actor,type:itemId(row.item),unit,amount:row.count,reserve:row.reserve,divisible:row.divisible,
    willingness:'yes',repairCost:0,...(task?{prerequisiteTask:taskId(task.task)}:{})});
   if(row.acceptEquivalent&&row.divisible&&!task)substitutions.add(id);
  }
  for(const row of input.needs){
   const id=`need-${index}-${row.item}`;
   needs.push({id,owner:actor,type:itemId(row.item),unit,amount:row.count});
   if(row.acceptReplacement)replacementTargets.add(id);
   if(input.condition?.alternatives.some(branch=>branch.some(receipt=>receipt.item===row.item)))externalReceipts.add(id);
  }
  if(input.time?.skills.length)availability.push({owner:actor,windows:[[input.time.start,input.time.end]],
   skills:input.time.skills.map(taskId),willingness:'yes'});
 }
 if(!needs.length&&!reservations.length)return {status:'conditional' as const};
 const built=buildCooperationCandidates({members,supplies,needs,availability,reservations,recipes,depth:12,
  canTransfer:(supply,need)=>!externalReceipts.has(need.id)||supply.owner!==need.owner,
  canAssign:(need,actor)=>inputs.every(([participant,input])=>{
   const required=input.condition?.taskRequirement;
   return !required||taskId(required.task)!==need.id||(required.actor===null?participant!==actor:required.actor===actor);
  }),
  canSubstitute:supply=>substitutions.has(supply.id),acceptsSubstitute:need=>replacementTargets.has(need.id),
  reservationOperator:scope.reservationOperator},scope.dependencies);
 if(built.status!=='ready')return built;
 const operations=new Map(built.model.offers.map(offer=>[offer.id,offer]));
 const accounts=new Map(built.model.accounts.map(account=>[account.id,account]));
 const assets=new Map(built.model.assets.map(asset=>[asset.id,asset]));
 const objectives:Objective[]=[];
 if(goal.tradeoffs){
  const measures=new Map<string,Map<string,number>>();
  const measure=(name:string,combine:Objective['combine']='sum')=>{
   const contributions=new Map<string,number>();
   measures.set(name,contributions);
   objectives.push({name,combine,contributions});
  };
  measure('steps');measure('repair');measure('finish','max');
  for(const actor of scope.objectiveActors??[]){
   measure('time:'+actor);
   goal.items.forEach((_,item)=>measure('item:'+actor+':'+item));
  }
  for(const [id,offer] of operations){
   measures.get('steps')!.set(id,1);
   if(offer.repairCost)measures.get('repair')!.set(id,offer.repairCost);
   if(offer.kind==='reserve'){
    for(const slot of offer.slots){
     measures.get('time:'+assets.get(slot.asset)!.owner)!.set(id,slot.end-slot.start);
     measures.get('finish')!.set(id,Math.max(measures.get('finish')!.get(id)??0,slot.end));
    }
   }else{
    const debits=offer.kind==='transfer'?offer.legs:offer.inputs.map(from=>({from,amount:1}));
    for(const {from,amount} of debits){
     const account=accounts.get(from)!;
     const line=measures.get('item:'+account.owner+':'+Number(account.type.slice(5)))!;
     line.set(id,(line.get(id)??0)+amount);
    }
   }
  }
 }
 const solved=solveRound({kind:'multi-step',...scope,model:{...built.model,members},reviewed:built.reviewed,memberLimit:200,
  ...(objectives.length?{objectives}:{})});
 if(solved.status!=='feasible')return {status:solved.status};
 const candidates=solved.plans.filter(plan=>!plan.required.length);
 if(!candidates.length)return {status:'unknown' as const};
 function project(approved:(typeof candidates)[number]):CompositionPlan {
 const steps:Step[]=[];
 for(const id of approved.steps){
  const offer=operations.get(id)!;
  if(offer.kind==='transfer'){
   for(const leg of offer.legs){
    const from=accounts.get(leg.from)!,to=accounts.get(leg.to)!;
    const prerequisite=supplies.find(supply=>supply.id===leg.from)?.prerequisiteTask;
    const afterTask=prerequisite?goal.tasks[Number(prerequisite.slice(5))]?.label:undefined;
    steps.push({kind:'transfer',from:from.owner,to:to.owner,item:goal.items[Number(to.type.slice(5))]!.label,amount:leg.amount,
     ...(afterTask?{afterTask}:{})});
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
 return {steps,participants:approved.participants,repairCost:approved.repairCost,
  ...(approved.objectives?{objectives:approved.objectives}:{})};
 }
 return {status:'feasible',plan:project(candidates[0]!),
  ...(goal.tradeoffs?{alternatives:candidates.slice(1).map(project),frontierComplete:solved.frontier?.complete===true}:{})};
}
