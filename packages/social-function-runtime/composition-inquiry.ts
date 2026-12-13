import {optimizeDecision,type AdaptiveQuestion,type ReachableOutcome} from '../cooperation-intelligence/adaptive-policy.ts';
import {solveComposition,type CompositionGoal,type CompositionInput,type CompositionInquiry,type CompositionScope} from './cooperation-composition.ts';

type Answer = boolean | number;
type Consent = {actor:string;input:CompositionInput;offer:CompositionInquiry;answers:Answer[]};
type Policy = {maxQuestions:number;questionCost:number;minRemainingMinutes:number};
export type CompositionQuestion = {offer:CompositionInquiry;answers:Answer[]};

export function applyCompositionAnswer(input:CompositionInput,answer:Answer):CompositionInput {
 const {inquiry,...shared}=input;
 if(!inquiry||answer===false)return shared;
 if(inquiry.kind==='resource'&&typeof answer==='number'){
  return {...shared,supplies:[...shared.supplies,{item:inquiry.item,count:answer,reserve:0,divisible:true,acceptEquivalent:false}]};
 }
 if(inquiry.kind==='task'&&answer===true)return {...shared,time:{start:inquiry.start,end:inquiry.end,skills:[inquiry.task]}};
 throw new Error('INVALID_INPUT');
}

export function planCompositionInquiry(goal:CompositionGoal,inputs:[string,CompositionInput][],owner:string,
 members:string[],scope:CompositionScope,policy:Policy,attempts:number,deferred:ReadonlySet<string>) {
 const deadline=scope.deadline-policy.minRemainingMinutes*60_000;
 const turns=policy.maxQuestions-attempts;
 if(turns<=0||deadline<=scope.now)return {kind:'stop',reason:'budget-or-deadline'} as const;
 const consent:Consent[]=[];
 let worlds=1;
 for(const member of members){
  const input=inputs.find(([actor])=>actor===member)?.[1];
  if(!input?.inquiry||deferred.has(member))continue;
  const offer=input.inquiry;
  const task=offer.kind==='task'?goal.tasks[offer.task]:undefined;
  const taskCutoff=offer.kind==='task'&&task?(Math.min(task.end,offer.end)-task.duration)*60_000+1:deadline;
  const until=Math.min(deadline,offer.notAfter??deadline,taskCutoff);
  if(Math.max(scope.now,offer.notBefore??scope.now)>=until)continue;
  const answers:Answer[]=offer.kind==='resource'?[false,...(offer.count===1?[]:[1]),offer.count]:[false,true];
  worlds*=answers.length;
  if(worlds>32)return {kind:'stop',reason:'world-limit'} as const;
  consent.push({actor:member,input,offer:{...offer,notAfter:until},answers});
 }
 if(!consent.length)return {kind:'stop',reason:'no-consent'} as const;
 const questions:AdaptiveQuestion[]=consent.map(({actor,offer,answers},tieOrder)=>({
  id:actor,actor,tieOrder,cost:policy.questionCost,answers:answers.map(String),
  availableAt:offer.notBefore??scope.now,availableUntil:offer.notAfter,
 }));
 const outcomes:ReachableOutcome[]=[];
 const budgetEnds=performance.now()+(scope.branchTimeLimitMs??120);
 const times=[...new Set([scope.now,...questions.map(question=>question.availableAt)])].sort((a,b)=>a-b);
 function evaluateWorld(shared:[string,CompositionInput][],requirements:ReachableOutcome['requirements']):boolean {
  let validThrough:number|undefined;
  for(const now of times){
   if(performance.now()>=budgetEnds)return false;
   const result=solveComposition(feasibilityGoal,shared,owner,members,{...scope,now});
   if(result.status==='unknown'||result.status==='invalid-input')return false;
   if(result.status!=='feasible')break;
   validThrough=now;
   if(!feasibilityGoal.tasks.length){validThrough=deadline;break;}
  }
  if(validThrough!==undefined)outcomes.push({requirements,rank:0,validThrough});
  return true;
 }
 const evidence=inputs.filter(([actor])=>!consent.some(entry=>entry.actor===actor));
 const feasibilityGoal:CompositionGoal={kind:goal.kind,items:goal.items,tasks:goal.tasks};
 function visit(index:number,accepted:[string,CompositionInput][],requirements:ReachableOutcome['requirements']):boolean {
  if(index===consent.length)return evaluateWorld([...evidence,...accepted],requirements);
  const {actor,input,answers}=consent[index]!;
  return answers.every(answer=>visit(index+1,[...accepted,[actor,applyCompositionAnswer(input,answer)]],
   [...requirements,{question:actor,accepts:[String(answer)]}]));
 }
 if(!visit(0,[],[]))return {kind:'stop',reason:'proof-incomplete'} as const;
 const remaining=Math.min(turns,questions.length);
 const decision=optimizeDecision({now:scope.now,deadline,turns:remaining,costLimit:remaining*policy.questionCost,questions,outcomes:reduceOutcomes(outcomes,questions)});
 if(decision.kind==='ask'){
  const entry=consent.find(row=>row.actor===decision.question.actor)!;
  return {...decision,prompt:{offer:entry.offer,answers:entry.answers} satisfies CompositionQuestion};
 }
 return decision;
}

function reduceOutcomes(outcomes:ReachableOutcome[],questions:readonly AdaptiveQuestion[]):ReachableOutcome[] {
 let reduced=outcomes;
 for(const question of questions){
  const groups=new Map<string,{others:ReachableOutcome['requirements'];answers:Set<string>;validThrough?:number}>();
  const unchanged:ReachableOutcome[]=[];
  for(const outcome of reduced){
   const match=outcome.requirements.find(req=>req.question===question.id);
   if(!match){unchanged.push(outcome);continue;}
   const others=outcome.requirements.filter(req=>req!==match);
   const key=JSON.stringify([outcome.validThrough,others]);
   const group=groups.get(key)??{others,answers:new Set<string>(),validThrough:outcome.validThrough};
   for(const answer of match.accepts)group.answers.add(answer);
   groups.set(key,group);
  }
  reduced=[...unchanged,...[...groups.values()].map(({others,answers,validThrough})=>({
   rank:0,validThrough,requirements:answers.size===question.answers.length?others:
    [...others,{question:question.id,accepts:[...answers].sort()}],
  }))];
 }
 return reduced;
}
