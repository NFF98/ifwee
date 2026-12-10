import { buildCooperationCandidates } from '../cooperation-intelligence/capabilities.ts';
import { decideInquiry } from '../cooperation-intelligence/inquiry-policy.ts';
import { solveRound, type ActivityCondition } from '../cooperation-intelligence/round-core.ts';
import { id, integer, invalid, keys } from './cooperation-command.ts';
import type {CooperationGoal} from './cooperation-host.ts';
import {parseCompositionInput,solveComposition,validateCompositionBindings,type CompositionInput,type CompositionPlan} from './cooperation-composition.ts';

export type RoundInput =
 | ({kind:'activity'} & ActivityCondition)
 | {kind:'resource';intent:'accept'|'decline'|'conditional';amount:number;reserve:number;allowQuestion?:boolean}
 | {kind:'meeting';intent:'accept';start:number;end:number}
 | {kind:'meeting';intent:'decline'}
 | CompositionInput;
type Person = {id:string;name:string;roles:string[]};
type Assignment = {actor:string;amount:number};
type Plan = {digest:string;participants:string[];assignments:Assignment[];scheduled?:{start:number;end:number};
 steps?:CompositionPlan['steps']};
type Stage = 'collecting'|'conditional'|'unknown'|'bounded-infeasible'|'feasible'|'confirming'|'committed'|'completed';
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
 discovery?:{kind:'resource';suggestedAmount:number}|{kind:'composition';options:{item:number;count:number}[]};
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
  const fields=keys(raw,intent==='conditional'?['kind','intent','amount','reserve','allowQuestion']:['kind','intent','amount','reserve']);
  const amount=integer(fields.amount,intent==='decline'?0:1,intent==='decline'?0:1_000_000);
  const reserve=integer(fields.reserve,0,amount);
  if(intent==='conditional'){
   if(typeof fields.allowQuestion!=='boolean')return invalid();
   return {kind,intent,amount,reserve,allowQuestion:fields.allowQuestion};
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
   const askable=built.model.facts.filter(fact=>fact.value==='unknown');
   const authorized=new Set(askable.map(fact=>fact.id));
   const inquiry=result.status==='conditional'?decideInquiry({
    clauses:result.plans.map(plan=>plan.required).filter(clause=>clause.every(id=>authorized.has(id))),
    questions:askable.map(fact=>({id:fact.id,actor:fact.owner,cost:1,availableAt:state.now})),
    now:state.now,deadline:state.deadline,budget:Math.min(askable.length,12),selectedWitness:false,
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

function openDiscovery(round:StoredRound,actor:string,stage:Stage):RoundView['discovery']{
 if(stage!=='collecting'&&stage!=='conditional')return;
 if(Object.hasOwn(round.shared,actor))return;
 const shared=Object.values(round.shared);
 if(round.goal.kind==='resource'){
  const offered=shared.reduce((sum,input)=>sum+(input.kind==='resource'&&input.intent==='accept'?input.amount-input.reserve:0),0);
  const suggestedAmount=round.goal.amount-offered;
  return suggestedAmount>0?{kind:'resource',suggestedAmount}:undefined;
 }
 if(round.goal.kind!=='composition')return;
 const goal=round.goal;
 const options=goal.items.flatMap((item,i)=>{
  const offered=shared.reduce((sum,input)=>sum+(input.kind==='composition'&&!input.condition?
   input.supplies.filter(row=>row.item===i).reduce((total,row)=>total+row.count-row.reserve,0):0),0);
  return item.count>offered?[{item:i,count:item.count-offered}]:[];
 }).slice(0,3);
 if(options.length)return {kind:'composition',options};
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
  const discovery=openDiscovery(round,actor,stage);
  const finishingTime=Math.max(plan?.scheduled?.end??0,...(plan?.steps??[]).flatMap(step=>step.kind==='delegate'?[step.end]:[]));
  const view:RoundView={
   goal:round.goal,title:round.title,revision:round.revision,deadline:round.deadline,members:round.members.map(({id,name})=>({id,name})),
   mine:round.mine,plan,stage,confirmedCount:round.confirmed.length,fulfilledCount:round.fulfilled.length,
   canSelect:stage==='feasible'&&(involved||actor===round.proposer),
   canConfirm:stage==='confirming'&&involved&&!round.confirmed.includes(actor),
   canFulfill:stage==='committed'&&involved&&!round.fulfilled.includes(actor)&&
    finishingTime*60000<=round.now,
   myQuestion:questionOwner===actor&&ownShared?.kind==='resource'
    ? {amount:ownShared.amount,reserve:ownShared.reserve}:null,
   ...(discovery?{discovery}:{}),
  };
  return view;
 }
 const fields=[...base,'operationId','expectedRevision'];
 const operationId=id(body.operationId);
 const expectedRevision=integer(body.expectedRevision,0,2147483647);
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
