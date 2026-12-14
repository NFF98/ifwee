
import { CandidateDependencies } from '../cooperation-intelligence/capabilities.ts';
import { isVerifiedReservationOperator } from '../cooperation-intelligence/reservation-operator.ts';
import { applyCompositionAnswer, planCompositionInquiry, type CompositionQuestion } from './composition-inquiry.ts';
import { optimizeDecision } from '../cooperation-intelligence/adaptive-policy.ts';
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
type Stage = 'pending'|'collecting'|'conditional'|'unknown'|'bounded-infeasible'|'feasible'|'confirming'|'committed'|'completed'|'disputed';
type DiscoveryPolicy = {semanticVersion:typeof promiseSemanticVersion;maxQuestions:number;questionCost:number;openOptions:number;minRemainingMinutes:number;bundle?:PromiseKnowledge};
const defaultDiscovery:DiscoveryPolicy={semanticVersion:promiseSemanticVersion,maxQuestions:24,questionCost:1,openOptions:3,minRemainingMinutes:0};
type KnowledgeVersion = {id:string;version:number;sourceHash:string;contentHash:string};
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
 disputed?:boolean;
 rewardRecorded?:boolean;
 knowledgeVersion?:KnowledgeVersion|null;
 discoveryPolicy?: DiscoveryPolicy | false;
 inquiryAnswers?: number;
 inquiryAttempts?: number;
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
 alternatives?:{plan:Plan;canSelect:boolean}[];
 frontierComplete?:boolean;
 compositionQuestion?:CompositionQuestion;
 inquiryAvailableAt?:number;
 inquiryRefresh?:{at:number;serverNow:number};
 confirmedCount:number;
 fulfilledCount:number;
 canSelect:boolean;
 canConfirm:boolean;
 canFulfill:boolean;
 canDispute:boolean;
 reward:'available'|'recorded'|null;
 success:'awaiting'|'partial'|'disputed'|'achieved';
 myQuestion:{amount:number;reserve:number;partialAmount?:number}|null;
 promiseKnowledge?:Pick<PromiseKnowledge,'semantic'|'interaction'>;
 knowledgeVersion?:KnowledgeVersion;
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
 const policy=round.discoveryPolicy===undefined?defaultDiscovery:round.discoveryPolicy;
 return policy&&policy.semanticVersion===promiseSemanticVersion&&
  Number.isSafeInteger(policy.maxQuestions)&&policy.maxQuestions>0&&
  policy.maxQuestions<=(policy===defaultDiscovery?defaultDiscovery.maxQuestions:12)&&
  Number.isSafeInteger(policy.questionCost)&&policy.questionCost>0&&policy.questionCost<=20&&
  Number.isSafeInteger(policy.openOptions)&&policy.openOptions>=0&&policy.openOptions<=3&&
  Number.isSafeInteger(policy.minRemainingMinutes)&&policy.minRemainingMinutes>=0&&policy.minRemainingMinutes<=60&&
  round.now+policy.minRemainingMinutes*60000<round.deadline?policy:null;
}

function previewWindow(round:StoredRound){
 const boundaries=[round.deadline];
 if(round.discoveryPolicy)boundaries.push(round.deadline-round.discoveryPolicy.minRemainingMinutes*60000);
 if(round.goal.kind==='composition'&&round.goal.tasks.length)
  boundaries.push(Math.ceil(round.now/60000)*60000+1);
 for(const input of Object.values(round.shared)){
  if(input.kind==='resource'&&input.intent==='conditional'){
   if(input.questionNotBefore!==undefined)boundaries.push(input.questionNotBefore);
   if(input.questionNotAfter!==undefined)boundaries.push(input.questionNotAfter);
  }
  if(input.kind==='composition'&&input.inquiry){
   const offer=input.inquiry;
   if(offer.notBefore!==undefined)boundaries.push(offer.notBefore);
   if(offer.notAfter!==undefined)boundaries.push(offer.notAfter);
   if(offer.kind==='task'&&round.goal.kind==='composition'){
    const task=round.goal.tasks[offer.task];
    if(task)boundaries.push((Math.min(task.end,offer.end)-task.duration)*60000+1);
   }
  }
 }
 return Math.min(...boundaries.filter(time=>time>round.now));
}

type PreviewLease={state:'claimed';generation:number}|{state:'ready';result:Preview}|{state:'pending'};
async function sharedPreview(round:StoredRound,scope:RoundScope,actor:string,rpc:RPC):Promise<Preview>{
 const validUntil=previewWindow(round);
 if(!Number.isFinite(validUntil))return {stage:'pending',plan:null};
 // Only shared inputs and scope metadata enter this key or its persisted result.
 const attempts=round.inquiryAttempts??round.inquiryAnswers??0;
 const key=await digest(['alpha14-preview-2',scope.groupId,scope.roundId,round.revision,round.deadline,validUntil,
  round.goal,round.proposer,round.members.map(({id,roles})=>[id,roles]),round.knowledgeVersion?.contentHash??null,
  round.discoveryPolicy,attempts,[...round.deferredActors??[]].sort(),Object.entries(round.shared).sort(([a],[b])=>a.localeCompare(b))]);
 const args={p_actor:actor,p_group:scope.groupId,p_round:scope.roundId,p_revision:round.revision,p_attempts:attempts,
  p_knowledge:round.knowledgeVersion?.id??null,p_key:key,p_valid_until:validUntil};
 const read=await rpc('ifwee_round_preview',{...args,p_generation:null,p_result:null}) as PreviewLease;
 if(read.state==='ready')return read.result;
 if(read.state==='pending')return {stage:'pending',plan:null};
 const start=performance.now();
 const result=await preview(round,scope);
 const saved=await rpc('ifwee_round_preview',{...args,p_generation:read.generation,p_result:result}) as PreviewLease;
 console.info(JSON.stringify({metric:'round_preview',revision:round.revision,kind:round.goal.kind,
  elapsedMs:Math.round(performance.now()-start),outcome:saved.state,solverStatus:result.stage}));
 return saved.state==='ready'?saved.result:{stage:'pending',plan:null};
}

type RoundScope = {groupId:string;roundId:string};
type Preview = {stage:Stage;plan:Plan|null;questionOwner?:string;partialAmount?:number;
 alternatives?:Plan[];frontierComplete?:boolean;compositionQuestion?:CompositionQuestion;inquiryAvailableAt?:number};
const roundDependencies = new Map<string,CandidateDependencies>();

function compositionScope(state:StoredRound,scope:RoundScope){
 const key=scope.groupId+'/'+scope.roundId;
 let dependencies=roundDependencies.get(key);
 if(!dependencies)dependencies=new CandidateDependencies();
 else roundDependencies.delete(key);
 roundDependencies.set(key,dependencies);
 if(roundDependencies.size>32)roundDependencies.delete(roundDependencies.keys().next().value!);
 const reservation=state.discoveryPolicy&&state.discoveryPolicy.bundle?.operator?.reservation;
 return {...scope,revision:state.revision,now:state.now,deadline:state.deadline,dependencies,
  ...(isVerifiedReservationOperator(reservation)?{reservationOperator:reservation}:{})};
}

async function preview(state:StoredRound,scope:RoundScope):Promise<Preview> {
 const terms={...scope,revision:state.revision,now:state.now,deadline:state.deadline};
 const answers=Object.entries(state.shared);
 const pending=answers.length<state.members.length;
 let assignments:Assignment[];
 let participants:string[];
 let scheduled:Plan['scheduled'];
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
  const members=state.members.map(person=>person.id);
  const candidateScope=compositionScope(state,scope);
  const goal=state.goal;
  const result=solveComposition(goal,inputs,state.proposer,members,candidateScope);
  if(result.status!=='feasible'){
   const policy=availableDiscovery(state);
   if(policy&&result.status!=='invalid-input'&&inputs.some(([,input])=>input.inquiry)){
    const decision=planCompositionInquiry(goal,inputs,state.proposer,members,{...candidateScope,dependencies:new CandidateDependencies()},policy,
     state.inquiryAttempts??state.inquiryAnswers??0,new Set(state.deferredActors));
    if(decision.kind==='ask')return {stage:'conditional',plan:null,questionOwner:decision.question.actor,compositionQuestion:decision.prompt};
    if(decision.kind==='wait')return {stage:'conditional',plan:null,inquiryAvailableAt:decision.until};
    if(decision.kind==='stop'&&['world-limit','proof-incomplete','work-limit'].includes(decision.reason))
     return {stage:'unknown',plan:null};
   }
   return {stage:result.status==='invalid-input'?'unknown':
    result.status==='conditional'||(result.status==='bounded-infeasible'&&pending)?'collecting':result.status,plan:null};
  }
  const materialize=async ({participants,steps}:CompositionPlan):Promise<Plan>=>({
   digest:await digest([scope.groupId,scope.roundId,state.deadline,goal,2,participants,[],null,steps]),participants,assignments:[],steps,
  });
  const plan=await materialize(result.plan);
  if(!goal.tradeoffs)return {stage:'feasible',plan,...(result.frontierComplete===false?{frontierComplete:false}:{})};
  const materialized=await Promise.all((result.alternatives??[]).slice(0,32).map(materialize));
  const unique=new Map(materialized.filter(option=>option.digest!==plan.digest).map(option=>[option.digest,option]));
  const alternatives=[...unique.values()].slice(0,12);
  return {stage:'feasible',plan,alternatives,frontierComplete:result.frontierComplete===true&&
   (result.alternatives?.length??0)===materialized.length&&unique.size===alternatives.length};
 }else{
  const settled=solveRound({kind:'resource',...terms,target:state.goal.amount,sources:answers.flatMap(([actor,input])=>
   input.kind==='resource'&&input.intent==='accept'?[{actor,capacity:input.amount-input.reserve}]:[])});
  if(settled.status==='invalid-input')return {stage:'unknown',plan:null};
  if(settled.status==='feasible'){
   assignments=settled.assignments.sort((a,b)=>a.actor.localeCompare(b.actor));
   participants=[...new Set([state.proposer,...assignments.map(assignment=>assignment.actor)])].sort();
  }else{
   const missing=state.goal.amount-settled.available;
   const conditional=answers.flatMap(([actor,input])=>
    input.kind==='resource'&&input.intent==='conditional'&&input.amount>input.reserve?[{actor,input}]:[]);
   if(conditional.reduce((sum,{input})=>sum+input.amount-input.reserve,0)<missing)
    return {stage:pending?'collecting':'bounded-infeasible',plan:null};
   const policy=availableDiscovery(state);
   if(!policy)return {stage:'conditional',plan:null};
   const deferred=new Set(state.deferredActors);
   const cutoff=state.deadline-policy.minRemainingMinutes*60000;
   const members=state.members.map(person=>person.id);
   const rotation=Number.parseInt(scope.roundId.slice(-8),16)%members.length;
   const rank=new Map(members.map((actor,index)=>[actor,(index-rotation+members.length)%members.length]));
   const askable=conditional.filter(({actor,input})=>input.allowQuestion&&!deferred.has(actor)&&
    Math.max(state.now,input.questionNotBefore??state.now)<Math.min(cutoff,input.questionNotAfter??cutoff));
   const remaining=Math.min(askable.length,Math.max(0,policy.maxQuestions-(state.inquiryAttempts??state.inquiryAnswers??0)));
   const amounts=new Map(askable.map(({actor,input})=>{
    const full=input.amount-input.reserve;
    const options:Record<string,number>={confirm:full,decline:0};
    if(full>missing)options.partial=missing;
    return [actor,options] as const;
   }));
   const inquiry=optimizeDecision({
    outcomes:[],capacity:{target:missing,amounts},
    questions:askable.map(({actor,input})=>({
     id:actor,actor,cost:policy.questionCost,tieOrder:rank.get(actor),answers:Object.keys(amounts.get(actor)!),
     availableAt:input.questionNotBefore??state.now,availableUntil:input.questionNotAfter,
    })),
    now:state.now,deadline:cutoff,turns:remaining,costLimit:remaining*policy.questionCost,
   });
   return {stage:'conditional',plan:null,
    ...(inquiry.kind==='ask'?{questionOwner:inquiry.question.actor,
     ...(amounts.get(inquiry.question.id)?.partial?{partialAmount:missing}:{})}:{})};
  }
 }
 const hash=await digest([scope.groupId,scope.roundId,state.deadline,state.goal,2,participants,assignments,scheduled??null,null]);
 return {stage:'feasible',plan:{digest:hash,participants,assignments,...(scheduled?{scheduled}:{})}};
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
 const trySupply=(supplies:typeof assumedSupplies,time:CompositionInput['time'])=>{
  const hypothetical=solveComposition(goal,[...inputs.filter(([id])=>id!==actor),[actor,{
   ...assumed,supplies:[...contributor?.supplies??[],...supplies],time,
  }]],round.proposer,round.members.map(person=>person.id),
   {...scope,revision:round.revision,now:round.now,deadline:round.deadline});
  if(hypothetical.status!=='feasible')return;
  const options=supplies.flatMap(({item:index})=>{
   const item=goal.items[index]!;
   const count=hypothetical.plan.steps.reduce((total,step)=>total+
    (step.kind!=='delegate'&&step.from===actor&&step.item===item.label&&(!contributor||step.to!==actor)?step.amount:0),0);
   return count?[{item:index,count}]:[];
  });
  const tasks=new Set<number>();
  if(!contributor?.time&&time)for(const step of hypothetical.plan.steps){
   if(step.kind==='delegate'&&step.actor===actor){
    const matches=goal.tasks.flatMap((task,index)=>task.label===step.task&&task.start<=step.start&&task.end>=step.end?[index]:[]);
    if(matches.length===1)tasks.add(matches[0]!);
   }
  }
  if(!options.length&&!tasks.size)return;
  const linkedPeople=hypothetical.plan.steps.flatMap(step=>step.kind==='delegate'?[step.actor]:[step.from]);
  return {options,tasks:[...tasks],sharedContributors:new Set(linkedPeople.filter(person=>person!==actor)).size};
 };
 // 逐一重跑供給及可用時間。先保留新增一項資料即可啟用最多既有共享承諾的選項。
 const individual=assumedSupplies.flatMap(supply=>{
  const candidate=trySupply([supply],contributor?.time??null);
  return candidate?[candidate]:[];
 });
 if(!contributor?.time&&assumedTime){
  const candidate=trySupply([],assumedTime);
  if(candidate)individual.push(candidate);
 }
 const best=Math.max(0,...individual.map(candidate=>candidate.sharedContributors));
 const candidates=individual.filter(candidate=>candidate.sharedContributors===best);
 const combined=candidates.length?undefined:trySupply(assumedSupplies,assumedTime);
 const options=candidates.length?candidates.flatMap(candidate=>candidate.options):combined?.options??[];
 const tasks=[...new Set(candidates.length?candidates.flatMap(candidate=>candidate.tasks):combined?.tasks??[])];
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

// An inquiry may act only on the caller's current shared input, not a newer private draft.
function sameSharedInput(round:StoredRound,actor:string):boolean {
 const shared=round.shared[actor];
 return !!shared&&JSON.stringify(shared)===JSON.stringify(round.mine?.value);
}

function previewAuthority(round:StoredRound,validUntil=previewWindow(round)){
 return {previewAuthority:{versionId:round.knowledgeVersion?.id??null,validUntil}};
}

export async function handleCooperationRound(actor:string,body:Record<string,unknown>,rpc:RPC) {
 const scope={groupId:id(body.groupId),roundId:id(body.roundId)};
 const call=(action:string,args:Record<string,unknown>={})=>
  rpc('ifwee_cooperation_round',{p_actor:actor,p_action:action,p_args:{...scope,...args}});
 const base=['action','groupId','roundId'];
 if(body.action==='cooperation_round_get'){
  keys(body,base);
  const round=await call('load') as StoredRound;
  const {plan,stage,questionOwner,partialAmount,alternatives,frontierComplete,compositionQuestion,inquiryAvailableAt}:Preview=round.plan?{plan:round.plan,stage:round.status==='completed'?'completed':
   round.disputed?'disputed':round.plan.participants.length===round.confirmed.length?'committed':'confirming',questionOwner:undefined,partialAmount:undefined} as const:await sharedPreview(round,scope,actor,rpc);
  const involved=Boolean(plan?.participants.includes(actor));
  const ownShared=round.shared[actor];
  const discovery=stage==='pending'||compositionQuestion||inquiryAvailableAt?undefined:openDiscovery(round,actor,stage,scope);
  const bundle=round.goal.kind==='composition'&&round.discoveryPolicy?round.discoveryPolicy.bundle:undefined;
  const finishingTime=Math.max(plan?.scheduled?.end??0,...(plan?.steps??[]).flatMap(step=>step.kind==='delegate'?[step.end]:[]));
  const ownQuestion=questionOwner===actor&&sameSharedInput(round,actor);
  const cutoff=round.deadline-(round.discoveryPolicy?round.discoveryPolicy.minRemainingMinutes:0)*60000;
  const ownCompositionWait=ownShared?.kind==='composition'&&ownShared.inquiry?.notBefore===inquiryAvailableAt&&inquiryAvailableAt!==undefined;
  const windowChanges=!plan&&availableDiscovery(round)&&sameSharedInput(round,actor)&&
   ownShared?.kind==='resource'&&ownShared.intent==='conditional'&&ownShared.allowQuestion
   ? [ownShared.questionNotBefore,...(ownQuestion?[ownShared.questionNotAfter,cutoff]:[])]
   : ownCompositionWait?[inquiryAvailableAt]
   : ownQuestion&&ownShared?.kind==='composition'?[ownShared.inquiry?.notAfter,cutoff]:[];
  const nextChange=Math.min(...windowChanges.filter((time):time is number=>time!==undefined&&time>round.now));
  const view:RoundView={
   goal:round.goal,title:round.title,revision:round.revision,deadline:round.deadline,members:round.members.map(({id,name})=>({id,name})),
   mine:round.mine,plan,stage,confirmedCount:round.confirmed.length,fulfilledCount:round.fulfilled.length,
   canSelect:stage==='feasible'&&(involved||actor===round.proposer),
   canConfirm:stage==='confirming'&&involved&&!round.confirmed.includes(actor),
   canFulfill:stage==='committed'&&involved&&!round.fulfilled.includes(actor)&&
    finishingTime*60000<=round.now,
   canDispute:stage==='committed'&&involved,
   reward:stage==='completed'&&involved?(round.rewardRecorded?'recorded':'available'):null,
   success:stage==='completed'?'achieved':stage==='disputed'?'disputed':round.fulfilled.length?'partial':'awaiting',
   myQuestion:ownQuestion&&ownShared?.kind==='resource'&&
    !(round.mine?.value.kind==='resource'&&round.mine.value.deferredRevision===round.revision)
    ? {amount:ownShared.amount,reserve:ownShared.reserve,...(partialAmount!==undefined?{partialAmount}:{})}:null,
   ...(alternatives?{alternatives:alternatives.map(plan=>({plan,canSelect:actor===round.proposer||plan.participants.includes(actor)}))}:{}),
   ...(frontierComplete!==undefined?{frontierComplete}:{}),
   ...(compositionQuestion&&ownQuestion?{compositionQuestion}:{}),
   ...(ownCompositionWait?{inquiryAvailableAt}:{}),
   ...(Number.isFinite(nextChange)?{inquiryRefresh:{at:nextChange,serverNow:round.now}}:{}),
   ...(discovery?{discovery}:{}),
   ...(bundle?{promiseKnowledge:{semantic:bundle.semantic,interaction:bundle.interaction}}:{}),
   ...(round.knowledgeVersion?{knowledgeVersion:round.knowledgeVersion}:{}),
  };
  return view;
 }
 const fields=[...base,'operationId','expectedRevision'];
 const operationId=id(body.operationId);
 const expectedRevision=integer(body.expectedRevision,0,2147483647);
 if(body.action==='cooperation_round_defer'||body.action==='cooperation_round_answer'){
  const answered=body.action==='cooperation_round_answer';
  keys(body,[...fields,'privateRevision',...(answered?['answer']:[])]);
  const answer=answered&&typeof body.answer!=='boolean'?integer(body.answer,1,1_000_000):body.answer;
  const privateRevision=integer(body.privateRevision,0,2147483647);
  const round=await call('load') as StoredRound;
  const own=round.mine?.value;
  const published=round.shared[actor];
  const request={operationId,expectedRevision,privateRevision,inquiry:answered?'answer':'defer',...(answered?{answer:body.answer}:{})};
  if(round.revision!==expectedRevision||round.mine?.privateRevision!==privateRevision)return call('replayinquiry',request);
  if(own?.kind==='composition'&&published?.kind==='composition'&&published.inquiry&&!round.plan&&sameSharedInput(round,actor)){
   const {stage,questionOwner,compositionQuestion}=await sharedPreview(round,scope,actor,rpc);
   if(stage==='pending'){
     console.info(JSON.stringify({metric:'runtime_rate_limit',reason:'preview_pending',lane:'solver',operation:'inquiry'}));
     throw new Error('RATE_LIMITED');
    }
   if(questionOwner!==actor||!compositionQuestion)throw new Error('FORBIDDEN');
   if(!answered)return call('input',{...request,...previewAuthority(round),mode:'private',value:own});
   if((typeof answer!=='number'&&typeof answer!=='boolean')||!compositionQuestion.answers.includes(answer))return invalid();
   return call('input',{...request,...previewAuthority(round),mode:'share',value:applyCompositionAnswer(published,answer)});
  }
  if(own?.kind!=='resource'||published?.kind!=='resource'||published.intent!=='conditional'||!published.allowQuestion||round.plan||!sameSharedInput(round,actor))
   throw new Error('FORBIDDEN');
  const {stage,questionOwner,partialAmount}=await sharedPreview(round,scope,actor,rpc);
  if(stage==='pending'){
     console.info(JSON.stringify({metric:'runtime_rate_limit',reason:'preview_pending',lane:'solver',operation:'inquiry'}));
     throw new Error('RATE_LIMITED');
    }
  if(questionOwner!==actor||own.deferredRevision===round.revision)throw new Error('FORBIDDEN');
  if(answered){
   if(typeof answer==='number'&&answer!==partialAmount)return invalid();
   const value=answer===false?{kind:'resource',intent:'decline',amount:0,reserve:0}:
    {kind:'resource',intent:'accept',amount:typeof answer==='number'?answer+published.reserve:published.amount,reserve:published.reserve};
   return call('input',{...request,...previewAuthority(round),mode:'share',value});
  }
  return call('input',{...request,...previewAuthority(round),mode:'private',value:{...own,deferredRevision:expectedRevision}});
 }
 if(body.action==='cooperation_round_input'){
  const fieldsForInput=[...fields,'privateRevision','mode'];
  const mode=body.mode;
  if(mode!=='share'&&mode!=='private'&&mode!=='withdraw')return invalid();
  keys(body,mode==='withdraw'?fieldsForInput:[...fieldsForInput,'value']);
  const privateRevision=integer(body.privateRevision,0,2147483647);
  const value=mode==='withdraw'?null:typedInput(body.value);
  if(value?.kind==='composition'){
   const {goal,members}=await call('load') as StoredRound;
   if(goal.kind!=='composition'||!validateCompositionBindings(goal,value,members.map(person=>person.id)))return invalid();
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
   const current=await sharedPreview(round,scope,actor,rpc);
   if(current.stage==='pending'){
     console.info(JSON.stringify({metric:'runtime_rate_limit',reason:'preview_pending',lane:'solver',operation:'select'}));
     throw new Error('RATE_LIMITED');
    }
   const plan=[current.plan,...current.alternatives??[]].find(plan=>plan?.digest===body.digest);
   if(!plan)throw new Error('REVISION_CONFLICT');
   return call('select',{...command,...previewAuthority(round,round.deadline),plan});
  }
  case 'cooperation_round_confirm': return call('confirm',command);
  case 'cooperation_round_refuse': return call('refuse',command);
  case 'cooperation_round_fulfill': return call('fulfill',command);
  case 'cooperation_round_dispute': return call('dispute',command);
  case 'cooperation_round_reward': return call('reward',command);
  default: return invalid();
 }
}
