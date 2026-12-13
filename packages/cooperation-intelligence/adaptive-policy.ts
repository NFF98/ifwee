import type {Inquiry} from './inquiry-policy.ts';

export type AdaptiveQuestion = Inquiry & {
 answers: readonly string[];
 duration?: number;
};
export type ReachableOutcome = {
 validThrough?:number;
 requirements: readonly {question: string; accepts: readonly string[]}[];
 // 業務明示的偏好序位。0 為最佳；等價方案使用同一序位。
 rank: number;
};
type Score = {regret: number; cost: number};
type Choice = {kind:'stop'} | {kind:'ask';question:AdaptiveQuestion} | {kind:'wait';until:number};
type Bound = {choice:Choice; lower:Score; upper:Score};
type CapacityDomain = {target:number; amounts:ReadonlyMap<string,Readonly<Record<string,number>>>};
type Input = {
 questions:readonly AdaptiveQuestion[];
 outcomes:readonly ReachableOutcome[];
 now:number;
 deadline:number;
 turns:number;
 costLimit:number;
 workLimit?:number;
 waitCost?:number;
 capacity?:CapacityDomain;
};
export type DecisionIntent = Choice & {
 lower:Score;
 upper:Score;
 // 若拒答與沒有資訊不可區分，不可承諾；成本上限適用於所有分支。
 noResponse:{action:'stop'; costLimit:number};
 exact:boolean;
 work:number;
 reason:'quality'|'deadline'|'budget'|'no-gain'|'work-limit';
};

const empty = {regret:0,cost:0};
function compare(a:Score,b:Score){return a.regret-b.regret||a.cost-b.cost;}
function withCost(score:Score,cost:number):Score{return {regret:score.regret,cost:score.cost+cost};}
function max(a:Score,b:Score){return compare(a,b)>=0?a:b;}
function min(a:Score,b:Score){return compare(a,b)<=0?a:b;}

export function optimizeDecision(input:Input):DecisionIntent {
 const {now,deadline,costLimit,turns}=input;
 const stop:Choice={kind:'stop'};
 const questions=[...input.questions].sort((a,b)=>(a.tieOrder??0)-(b.tieOrder??0)||a.id.localeCompare(b.id));
 const lastRank=Math.max(0,...input.outcomes.map(outcome=>outcome.rank))+1;
 const workLimit=input.workLimit??16_000;
 const memo=new Map<string,Bound>();
 let work=0;
 const capacity=input.capacity;
 const maximum=new Map(questions.map(question=>[question.id,capacity?
  Math.max(...question.answers.map(answer=>capacity.amounts.get(question.id)?.[answer]??0)):0]));
 const equivalence=new Map(questions.map(q=>[q.id,JSON.stringify([q.availableAt,q.availableUntil,q.duration,q.cost,
  q.answers.map(answer=>capacity?.amounts.get(q.id)?.[answer])])]));

 function evaluate(outcomes:readonly ReachableOutcome[], asked:ReadonlySet<string>, time:number,left:number,budget:number,collected:number):Bound {
  // 已知可行的序位與仍可能達到的最佳序位構成可核對的 regret 上界。
  const possible=outcomes.reduce((best,outcome)=>Math.min(best,outcome.rank),lastRank);
  const certain=outcomes.reduce((best,outcome)=>outcome.requirements.length||time>(outcome.validThrough??deadline)?
   best:Math.min(best,outcome.rank),lastRank);
  const potential=capacity?collected+questions.reduce((sum,q)=>sum+(asked.has(q.id)?0:maximum.get(q.id)!),0):0;
  const regret=capacity?Number(collected<capacity.target&&potential>=capacity.target):certain-possible;
  const stopScore={regret,cost:0};
  if (!stopScore.regret || !left || !budget || time>=deadline) return {choice:stop,lower:stopScore,upper:stopScore};
  const state=capacity?questions.filter(q=>!asked.has(q.id)).map(q=>equivalence.get(q.id)).sort():[...asked].sort();
  const key=JSON.stringify([outcomes,state,time,left,budget,collected]);
  const cached=memo.get(key);
  if(cached)return cached;
  if(work>=workLimit)return {choice:stop,lower:empty,upper:stopScore};
  work++;
  let best:Bound={choice:stop,lower:stopScore,upper:stopScore};
  let lower=stopScore;
  const relevant=new Set(outcomes.filter(outcome=>outcome.rank<certain).flatMap(outcome=>outcome.requirements.map(req=>req.question)));
  let nextWindow=deadline;
  const equivalentTried=new Set<string>();
  for(const question of questions){
   if(!(capacity?maximum.get(question.id):relevant.has(question.id))||asked.has(question.id)||question.cost>budget)continue;
   const equivalenceKey=equivalence.get(question.id)!;
   if(capacity&&equivalentTried.has(equivalenceKey))continue;
   equivalentTried.add(equivalenceKey);
   const end=Math.min(deadline,question.availableUntil??deadline);
   const duration=question.duration??0;
   if(Math.max(time,question.availableAt)+duration>=end)continue;
   if(time<question.availableAt){
    nextWindow=Math.min(nextWindow,question.availableAt);
    continue;
   }
   const after=new Set([...asked,question.id]);
   let worstLower=empty;
   let worstUpper=empty;
   const transitions=new Set<string>();
   for(const answer of question.answers){
    const remaining=outcomes.flatMap(outcome=>{
     const test=outcome.requirements.find(req=>req.question===question.id);
     if(!test)return [outcome];
     return test.accepts.includes(answer)
      ? [{...outcome,requirements:outcome.requirements.filter(req=>req!==test)}] : [];
    });
    const amount=capacity?.amounts.get(question.id)?.[answer]??0;
    // Answers with the same residual possibilities and capacity have identical
    // continuations. Keep the original answer choices in the published policy.
    const transition=JSON.stringify([amount,remaining]);
    if(transitions.has(transition))continue;
    transitions.add(transition);
    const value=evaluate(remaining,after,time+duration,left-1,budget-question.cost,collected+amount);
    worstLower=max(worstLower,value.lower);
    worstUpper=max(worstUpper,value.upper);
    if(compare(withCost(worstLower,question.cost),best.upper)>=0)break;
   }
   const branchLower=withCost(worstLower,question.cost);
   const branchUpper=withCost(worstUpper,question.cost);
   lower=min(lower,branchLower);
   if(compare(branchLower,best.upper)<0&&compare(branchUpper,best.upper)<0)
    best={choice:{kind:'ask',question},lower:branchLower,upper:branchUpper};
  }
  if(nextWindow<deadline){
   const cost=input.waitCost??0;
   if(cost<=budget){
    const later=evaluate(outcomes,asked,nextWindow,left,budget-cost,collected);
    const upper=withCost(later.upper,cost);
    lower=min(lower,withCost(later.lower,cost));
    if(compare(upper,best.upper)<0)best={choice:{kind:'wait',until:nextWindow},upper,lower};
   }
  }
  const result={...best,lower};
  memo.set(key,result);
  return result;
 }

 const questionById=new Map(questions.map(question=>[question.id,question]));
 const valid=questionById.size===questions.length&&
  [now,deadline,turns,costLimit,workLimit,input.waitCost??0].every(Number.isSafeInteger)&&(input.waitCost??0)>=0&&turns>=0&&costLimit>=0&&workLimit>=1&&
  questions.every(q=>q.answers.length>=2&&new Set(q.answers).size===q.answers.length&&
   Number.isSafeInteger(q.cost)&&q.cost>0&&Number.isSafeInteger(q.availableAt)&&
   (q.availableUntil===undefined||Number.isSafeInteger(q.availableUntil))&&
   (q.duration===undefined||(Number.isSafeInteger(q.duration)&&q.duration>=0)))&&
  (!capacity||(!input.outcomes.length&&Number.isSafeInteger(capacity.target)&&capacity.target>0&&
   questions.every(q=>q.answers.every(answer=>{
    const amount=capacity.amounts.get(q.id)?.[answer];
    return Number.isSafeInteger(amount)&&amount!>=0&&amount!<=1_000_000;
   }))))&&input.outcomes.every(o=>Number.isSafeInteger(o.rank)&&o.rank>=0&&o.rank<Number.MAX_SAFE_INTEGER&&
   (o.validThrough===undefined||Number.isSafeInteger(o.validThrough))&&
   new Set(o.requirements.map(r=>r.question)).size===o.requirements.length&&
   o.requirements.every(r=>r.accepts.length>0&&r.accepts.every(a=>questionById.get(r.question)?.answers.includes(a))));
 const bound=valid?evaluate(input.outcomes,new Set(),now,Math.min(questions.length,turns),costLimit,0):
  {choice:stop,lower:empty,upper:{regret:Math.max(1,lastRank),cost:0}};
 const exact=compare(bound.lower,bound.upper)===0;
 return {...bound.choice,lower:bound.lower,upper:bound.upper,exact,work,
  noResponse:{action:'stop',costLimit},
  reason:!exact?'work-limit':now>=deadline?'deadline':!turns||!costLimit?'budget':
   bound.choice.kind==='stop'?'no-gain':'quality'};
}
