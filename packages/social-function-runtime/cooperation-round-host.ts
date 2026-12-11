import { buildCooperationCandidates } from '../cooperation-intelligence/capabilities.ts';
import { decideInquiry } from '../cooperation-intelligence/inquiry-policy.ts';
import { promiseSemanticVersion, type PromiseKnowledge } from '../cooperation-intelligence/promise-semantics.ts';
import { solveRound, type ActivityCondition } from '../cooperation-intelligence/round-core.ts';
import { id, integer, invalid, keys } from './cooperation-command.ts';
import type {CooperationGoal} from './cooperation-host.ts';
import {parseCompositionInput,solveComposition,validateCompositionBindings,type CompositionInput,type CompositionPlan} from './cooperation-composition.ts';

export type RoundInput =
 | ({kind:'activity'} & ActivityCondition)
 | {kind:'resource';intent:'accept'|'decline'|'conditional';amount:number;reserve:number;allowQuestion?:boolean;
    questionNotBefore?:number;questionNotAfter?:number;deferredRevision?:number}
 | {kind:'meeting';intent:'accept';start:number;end:number}
 | {kind:'meeting';intent:'decline'}
 | CompositionInput;
type Person = {id:string;name:string;roles:string[]};
type Assignment = {actor:string;amount:number};
type Plan = {digest:string;participants:string[];assignments:Assignment[];scheduled?:{start:number;end:number};
 steps?:CompositionPlan['steps']};
type Stage = 'collecting'|'conditional'|'unknown'|'bounded-infeasible'|'feasible'|'confirming'|'committed'|'completed';
type DiscoveryPolicy = {semanticVersion:typeof promiseSemanticVersion;maxQuestions:number;questionCost:number;openOptions:number;minRemainingMinutes:number;bundle?:PromiseKnowledge};
const defaultDiscovery:DiscoveryPolicy={semanticVersion:promiseSemanticVersion,maxQuestions:12,questionCost:1,openOptions:3,minRemainingMinutes:0};
type StoredRound = {
 goal:CooperationGoal;
 title:string;
 proposer:string;
 revision:number;
 status:'active'|'completed';
 deadline:number;
 now:number;
 members:Person[];
 mine:{value:RoundInput;shared:boolean;privateRevision:number}|null;
 shared:Record<string,RoundInput>;
 plan:Plan|null;
 confirmed:string[];
 fulfilled:string[];
 discoveryPolicy?: DiscoveryPolicy | false;
 inquiryAnswers?: number;
 deferredActors?: string[];
};
export type RoundView = {
 goal:CooperationGoal;
 title:string;
 revision:number;
 deadline:number;
 stage:Stage;
 members:Pick<Person,'id'|'name'>[];
 mine:StoredRound['mine'];
 plan:Plan|null;
 confirmedCount:number;
 fulfilledCount:number;
 canSelect:boolean;
 canConfirm:boolean;
 canFulfill:boolean;
 myQuestion:{amount:number;reserve:number}|null;
 promiseKnowledge?:Pick<PromiseKnowledge,'semantic'|'interaction'>;
 discovery?:{kind:'resource';suggestedAmount:number}|{kind:'composition';options:{item:number;count:number}[];tasks?:number[]};
};
type RPC = (name:string,args:Record<string,unknown>)=>Promise<unknown>;

function typedInput(raw:unknown):RoundInput {
 if(raw&&typeof raw==='object'&&'kind' in raw&&raw.kind==='composition')return parseCompositionInput(raw);
 if(!raw || typeof raw!=='object' || !('kind' in raw) || !('intent' in raw))return invalid();
 const {kind,intent}=raw;
 if(intent!=='accept' && intent!=='decline' && intent!=='conditional')return invalid();
 if(kind==='activity'){
  if(intent==='conditional'){
   const fields=keys(raw,['kind','intent','maxCost','minParticipants','requiredMemberId']);
   return {kind,intent,maxCost:integer(fields.maxCost,0,1_000_000_000),
    minParticipants:integer(fields.minParticipants,2,200),
    ...(fields.requiredMemberId===null?{}:{requiredMemberId:id(fields.requiredMemberId)})};
  }
  keys(raw,['kind','intent']);
  return {kind,intent};
 }
 if(kind==='resource'){
  const hasSchedule=intent==='conditional'&&Object.hasOwn(raw,'questionNotBefore');
  const hasEnd=intent==='conditional'&&Object.hasOwn(raw,'questionNotAfter');
  const fields=keys(raw,intent==='conditional'?['kind','intent','amount','reserve','allowQuestion',
   ...(hasSchedule?['questionNotBefore']:[]),...(hasEnd?['questionNotAfter']:[])]:['kind','intent','amount','reserve']);
  const amount=integer(fields.amount,intent==='decline'?0:1,intent==='decline'?0:1_000_000);
  const reserve=integer(fields.reserve,0,amount);
  if(intent==='conditional'){
   if(typeof fields.allowQuestion!=='boolean'||((hasSchedule||hasEnd)&&!fields.allowQuestion))return invalid();
   const start=hasSchedule?integer(fields.questionNotBefore,1,8640000000000000):undefined;
   const end=hasEnd?integer(fields.questionNotAfter,(start??0)+1,8640000000000000):undefined;
   return {kind,intent,amount,reserve,allowQuestion:fields.allowQuestion,
    ...(start!==undefined?{questionNotBefore:start}:{}),...(end!==undefined?{questionNotAfter:end}:{})};
  }
  return {kind,intent,amount,reserve};
 }
 if(kind==='meeting'&&intent==='accept'){
  const fields=keys(raw,['kind','intent','start','end']);
  const start=integer(fields.start,0,100_000_000);
  return {kind,intent,start,end:integer(fields.end,start+1,100_000_000)};
 }
 if(kind==='meeting'&&intent==='decline'){
  keys(raw,['kind','intent']);
  return {kind,intent};
 }
 return invalid();
}

async function digest(value:unknown) {
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const hashed=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hashed),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function availableDiscovery(round:StoredRound){
 const policy=round.discoveryPolicy??defaultDiscovery;
 return policy&&policy.semanticVersion===promiseSemanticVersion&&
  round.now+policy.minRemainingMinutes*60000<round.deadline?policy:null;
}

async function preview(state:StoredRound,scope:{groupId:string;roundId:string}):Promise<{stage:Stage;plan:Plan|null;questionOwner?:string}> {
 const terms={...scope,revision:state.revision,now:state.now,deadline:state.deadline};
 const answers=Object.entries(state.shared);
 const pending=answers.length<state.members.length;
 let assignments:Assignment[];
 let participants:string[];
 let scheduled:Plan['scheduled'];
 let steps:Plan['steps'];
 if(state.goal.kind==='activity'){
  const conditions=Object.fromEntries(answers.flatMap(([actor,input])=>input.kind==='activity'?[[actor,input]]:[]));
  const result=solveRound({kind:'activity',...terms,config:state.goal,members:state.members,conditions});
  if(result.status!=='feasible'){
   return {stage:result.status==='bounded-infeasible'&&pending?'collecting':
    result.status==='invalid-input'?'unknown':result.status,plan:null};
  }
  participants=result.solution.ids;
  assignments=participants.map(actor=>({actor,amount:result.solution.costs[actor]!}));
 }else if(state.goal.kind==='meeting'){
  const windows=Object.fromEntries(answers.flatMap(([actor,input])=>input.kind==='meeting'
   ?[[actor,input.intent==='accept'?[input.start,input.end] as const:null]]:[]));
  const result=solveRound({kind:'meeting',...terms,people:state.members.map(person=>person.id),
   window:[state.goal.start,state.goal.end],duration:state.goal.duration,windows});
  if(result.status!=='feasible')return {stage:result.status==='invalid-input'?'unknown':
   result.status==='conditional'?'collecting':result.status,plan:null};
  participants=result.participants;
  assignments=[];
  scheduled={start:result.start,end:result.end};
 }else if(state.goal.kind==='composition'){
  const inputs: [string,CompositionInput][]=answers.flatMap(([id,input])=>input.kind==='composition'?[[id,input]]:[]);
  const result=solveComposition(state.goal,inputs,state.proposer,state.members.map(person=>person.id),terms);
  if(result.status!=='feasible')return {stage:result.status==='invalid-input'?'unknown':
   result.status==='conditional'||(result.status==='bounded-infeasible'&&pending)?'collecting':result.status,plan:null};
  participants=result.plan.participants;
  steps=result.plan.steps;
  assignments=[];
 }else{
  const target={id:'requested',owner:state.proposer,type:'shared-resource',unit:'unit',amount:state.goal.amount};
  const supplies=answers.flatMap(([actor,input])=>input.kind==='resource' && input.intent!=='decline'?[{
   id:actor,owner:actor,type:target.type,unit:target.unit,amount:input.amount,reserve:input.reserve,divisible:true,
   willingness:input.intent==='conditional'?'unknown' as const:'yes' as const,repairCost:0,allowQuestion:input.allowQuestion===true,
  }]:[]);
  const members=state.members.map(person=>person.id);
  const built=buildCooperationCandidates({members,depth:12,supplies,needs:[target],availability:[],reservations:[],recipes:[]});
  if(built.status!=='ready')return {stage:'unknown',plan:null};
  const result=solveRound({kind:'multi-step',...terms,model:{...built.model,members},reviewed:built.reviewed,memberLimit:200});
  if(result.status!=='feasible'){
   const policy=availableDiscovery(state);
   const deferred = new Set(state.deferredActors);
   const cutoff=state.deadline-(policy?.minRemainingMinutes??0)*60000;
   const askable=built.model.facts.filter(fact=>{
    if(fact.value!=='unknown'||deferred.has(fact.owner))return false;
    const input=state.shared[fact.owner];
    if(input?.kind!=='resource')return false;
    return Math.max(state.now,input.questionNotBefore??state.now)<Math.min(cutoff,input.questionNotAfter??cutoff);
   });
   const authorized=new Set(askable.map(fact=>fact.id));
   const rotation=Number.parseInt(scope.roundId.slice(-8),16)%members.length;
   const rank=new Map(members.map((actor,index)=>[actor,(index-rotation+members.length)%members.length]));
   const inquiry=result.status==='conditional'&&policy?decideInquiry({
    clauses:result.plans.map(plan=>plan.required).filter(clause=>clause.every(id=>authorized.has(id))),
    questions:askable.map(fact=>{
     const input=state.shared[fact.owner];
     return {id:fact.id,actor:fact.owner,cost:policy.questionCost,tieOrder:rank.get(fact.owner),
      availableAt:input?.kind==='resource'?input.questionNotBefore??state.now:state.now,
      availableUntil:input?.kind==='resource'?input.questionNotAfter:undefined};
    }),
    now:state.now,deadline:cutoff,
    budget:Math.min(askable.length,Math.max(0,policy.maxQuestions-(state.inquiryAnswers??0))),selectedWitness:false,
   }):null;
   return {stage:result.status==='bounded-infeasible'&&pending?'collecting':
    result.status==='invalid-input'?'unknown':result.status,plan:null,
    ...(inquiry?.kind==='ask'?{questionOwner:inquiry.question.actor}:{})};
  }
  const plan=result.plans.find(p=>!p.required.length);
  if(!plan)return {stage:'unknown',plan:null};
  const chosen=new Set(plan.steps);
  const totals=new Map<string,number>();
  for(const offer of built.model.offers){
   if(offer.kind!=='transfer'||!chosen.has(offer.id))continue;
   for(const leg of offer.legs)totals.set(leg.from,(totals.get(leg.from)??0)+leg.amount);
  }
  participants=plan.participants;
  assignments=[...totals].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([actor,amount])=>({actor,amount}));
 }
 const hash=await digest([scope.groupId,scope.roundId,state.revision,state.deadline,state.goal,1,participants,assignments,scheduled??null,steps??null]);
 return {stage:'feasible',plan:{digest:hash,participants,assignments,...(scheduled?{scheduled}:{}),...(steps?{steps}:{})}};
}

function openDiscovery(round:StoredRound,actor:string,stage:Stage,scope:{groupId:string;roundId:string}):RoundView['discovery']{
 const own=Object.hasOwn(round.shared,actor)?round.shared[actor]:undefined;
 // A shared demand is not a refusal to volunteer supply. Keep the original
 // demand/time terms, and explore only an explicit, optional extra input.
 const contributor=own?.kind==='composition'&&(own.needs.length>0||own.condition)?own:undefined;
 if(stage!=='collecting'&&stage!=='conditional'&&!(stage==='bounded-infeasible'&&contributor))return;
 const policy=availableDiscovery(round);
 if(!policy?.openOptions)return;
 if(own&&!contributor)return;
 const shared=Object.values(round.shared);
 if(round.goal.kind==='resource'){
  const offered=shared.reduce((sum,input)=>sum+(input.kind==='resource'&&input.intent==='accept'?input.amount-input.reserve:0),0);
  const suggestedAmount=round.goal.amount-offered;
  return suggestedAmount>0?{kind:'resource',suggestedAmount}:undefined;
 }
 if(round.goal.kind!=='composition')return;
 const goal=round.goal;
 const inputs:[string,CompositionInput][]=Object.entries(round.shared).flatMap(([id,input])=>
  input.kind==='composition'?[[id,input]]:[]);
 const demand=goal.items.map(({count},item)=>{
  const possibleSupply=inputs.reduce((total,[,input])=>{
   const supply=input.supplies.find(row=>row.item===item);
   return total+(supply?supply.count-supply.reserve:0);
  },0);
  const sharedBounds=inputs.reduce((total,[,input])=>total+Math.max(
   input.needs.find(row=>row.item===item)?.count??0,
   ...input.condition?.alternatives.map(branch=>branch.find(row=>row.item===item)?.count??0)??[]),0);
  return Math.min(100,Math.max(0,count-possibleSupply)+sharedBounds);
 });
 const availableTasks=policy.bundle?.function.discoveryTargets==='resources'?[]:
  goal.tasks.flatMap((task,index)=>task.end>Math.ceil(round.now/60000)?[index]:[]);
 const taskStart=Math.min(...availableTasks.map(index=>goal.tasks[index]!.start));
 const taskEnd=Math.max(...availableTasks.map(index=>goal.tasks[index]!.end));
 const assumedSupplies=goal.items.flatMap(({equivalentTo},item)=>{
  const count=Math.min(100,demand[item]!+(equivalentTo===null?0:demand[equivalentTo]!));
  return count&&!contributor?.supplies.some(row=>row.item===item)?
   [{item,count,reserve:0,divisible:true,acceptEquivalent:equivalentTo!==null}]:[];
 });
 const assumedTime=contributor?.time??(taskEnd-taskStart<=10080&&availableTasks.length
  ?{start:taskStart,end:taskEnd,skills:availableTasks}:null);
 const assumed:CompositionInput={kind:'composition',
  supplies:[...contributor?.supplies??[],...assumedSupplies],
  needs:contributor?.needs??[],time:assumedTime,...(contributor?.condition?{condition:contributor.condition}:{})};
 const options:{item:number;count:number}[]=[];
 const tasks:number[]=[];
 if(assumedSupplies.length||(!contributor?.time&&assumedTime)){
  const hypothetical=solveComposition(goal,[...inputs.filter(([id])=>id!==actor),[actor,assumed]],round.proposer,round.members.map(person=>person.id),
   {...scope,revision:round.revision,now:round.now,deadline:round.deadline});
  if(hypothetical.status==='feasible'){
   for(const {item:index} of assumedSupplies){
    const item=goal.items[index]!;
    const count=hypothetical.plan.steps.reduce((total,step)=>total+
     (step.kind!=='delegate'&&step.from===actor&&step.item===item.label&&(!contributor||step.to!==actor)?step.amount:0),0);
    if(count)options.push({item:index,count});
   }
   if(!contributor?.time)for(const step of hypothetical.plan.steps){
    if(step.kind==='delegate'&&step.actor===actor){
     const matches=goal.tasks.flatMap((task,index)=>task.label===step.task&&task.start<=step.start&&task.end>=step.end?[index]:[]);
     if(matches.length===1&&!tasks.includes(matches[0]!))tasks.push(matches[0]!);
    }
   }
  }
 }
 if(options.length||tasks.length)return {kind:'composition',options:options.slice(0,policy.openOptions),
  ...(tasks.length&&options.length<policy.openOptions?{tasks:tasks.slice(0,policy.openOptions-options.length)}:{})};
 // No repeated input from an existing participant without a counterfactual witness.
 if(contributor)return;
 const remaining=goal.items.flatMap((item,i)=>{
  const offered=shared.reduce((sum,input)=>sum+(input.kind==='composition'&&!input.condition?
   input.supplies.filter(row=>row.item===i).reduce((total,row)=>total+row.count-row.reserve,0):0),0);
  return item.count>offered?[{item:i,count:item.count-offered}]:[];
 }).slice(0,policy.openOptions);
 if(remaining.length)return {kind:'composition',options:remaining};
}

export async function handleCooperationRound(actor:string,body:Record<string,unknown>,rpc:RPC) {
 const scope={groupId:id(body.groupId),roundId:id(body.roundId)};
 const call=(action:string,args:Record<string,unknown>={})=>
  rpc('ifwee_cooperation_round',{p_actor:actor,p_action:action,p_args:{...scope,...args}});
 const base=['action','groupId','roundId'];
 if(body.action==='cooperation_round_get'){
  keys(body,base);
  const round=await call('load') as StoredRound;
  const {plan,stage,questionOwner}=round.plan?{plan:round.plan,stage:round.status==='completed'?'completed':
   round.plan.participants.length===round.confirmed.length?'committed':'confirming',questionOwner:undefined} as const:await preview(round,scope);
  const involved=Boolean(plan?.participants.includes(actor));
  const ownShared=round.shared[actor];
  const discovery=openDiscovery(round,actor,stage,scope);
  const bundle=round.goal.kind==='composition'&&round.discoveryPolicy?round.discoveryPolicy.bundle:undefined;
  const finishingTime=Math.max(plan?.scheduled?.end??0,...(plan?.steps??[]).flatMap(step=>step.kind==='delegate'?[step.end]:[]));
  const view:RoundView={
   goal:round.goal,title:round.title,revision:round.revision,deadline:round.deadline,members:round.members.map(({id,name})=>({id,name})),
   mine:round.mine,plan,stage,confirmedCount:round.confirmed.length,fulfilledCount:round.fulfilled.length,
   canSelect:stage==='feasible'&&(involved||actor===round.proposer),
   canConfirm:stage==='confirming'&&involved&&!round.confirmed.includes(actor),
   canFulfill:stage==='committed'&&involved&&!round.fulfilled.includes(actor)&&
    finishingTime*60000<=round.now,
   myQuestion:questionOwner===actor&&ownShared?.kind==='resource'&&
    !(round.mine?.value.kind==='resource'&&round.mine.value.deferredRevision===round.revision)
    ? {amount:ownShared.amount,reserve:ownShared.reserve}:null,
   ...(discovery?{discovery}:{}),
   ...(bundle?{promiseKnowledge:{semantic:bundle.semantic,interaction:bundle.interaction}}:{}),
  };
  return view;
 }
 const fields=[...base,'operationId','expectedRevision'];
 const operationId=id(body.operationId);
 const expectedRevision=integer(body.expectedRevision,0,2147483647);
 if(body.action==='cooperation_round_defer'||body.action==='cooperation_round_answer'){
  const answered=body.action==='cooperation_round_answer';
  keys(body,[...fields,'privateRevision',...(answered?['answer']:[])]);
  if(answered&&typeof body.answer!=='boolean')return invalid();
  const privateRevision=integer(body.privateRevision,0,2147483647);
  const round=await call('load') as StoredRound;
  const own=round.mine?.value;
  const published=round.shared[actor];
  const request={operationId,expectedRevision,privateRevision,inquiry:answered?'answer':'defer',...(answered?{answer:body.answer}:{})};
  if(round.revision!==expectedRevision||round.mine?.privateRevision!==privateRevision)return call('replayinquiry',request);
  if(own?.kind!=='resource'||published?.kind!=='resource'||published.intent!=='conditional'||!published.allowQuestion||round.plan)
   throw new Error('FORBIDDEN');
  const {questionOwner}=await preview(round,scope);
  if(questionOwner!==actor||own.deferredRevision===round.revision)throw new Error('FORBIDDEN');
  if(answered){
   const value=body.answer?{kind:'resource',intent:'accept',amount:published.amount,reserve:published.reserve}:
    {kind:'resource',intent:'decline',amount:0,reserve:0};
   return call('input',{...request,mode:'share',value});
  }
  return call('input',{...request,mode:'private',value:{...own,deferredRevision:expectedRevision}});
 }
 if(body.action==='cooperation_round_input'){
  const fieldsForInput=[...fields,'privateRevision','mode'];
  const mode=body.mode;
  if(mode!=='share'&&mode!=='private'&&mode!=='withdraw')return invalid();
  keys(body,mode==='withdraw'?fieldsForInput:[...fieldsForInput,'value']);
  const privateRevision=integer(body.privateRevision,0,2147483647);
  const value=mode==='withdraw'?null:typedInput(body.value);
  if(value?.kind==='composition'){
   const {goal}=await call('load') as StoredRound;
   if(goal.kind!=='composition'||!validateCompositionBindings(goal,value))return invalid();
  }
  return call('input',{operationId,expectedRevision,privateRevision,mode,...(value?{value}:{})});
 }
 keys(body,[...fields,'digest']);
 if(typeof body.digest!=='string'||!/^[a-f0-9]{64}$/.test(body.digest))return invalid();
 const command={operationId,expectedRevision,digest:body.digest};
 switch(body.action){
  case 'cooperation_round_select': {
   const round=await call('load') as StoredRound;
   if(round.revision!==expectedRevision)return call('select',command);
   const {plan}=await preview(round,scope);
   if(!plan||plan.digest!==body.digest)throw new Error('REVISION_CONFLICT');
   return call('select',{...command,plan});
  }
  case 'cooperation_round_confirm': return call('confirm',command);
  case 'cooperation_round_refuse': return call('refuse',command);
  case 'cooperation_round_fulfill': return call('fulfill',command);
  default: return invalid();
 }
}
