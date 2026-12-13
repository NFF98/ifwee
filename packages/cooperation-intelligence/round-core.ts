import {discoverCompiledCooperation, validatedModel, type compileCooperationModel} from './domain.ts';
import type {Plan} from './planner.ts';
import {addAction,validateObjectives,type Objective} from './pareto.ts';

export type ActivityCondition = {
 intent: 'accept' | 'decline' | 'conditional';
 maxCost?: number;
 minParticipants?: number;
 requiredMemberId?: string;
 requiredRole?: string;
};
export type ActivitySolution = {ids: string[]; costs: Record<string, number>};
type ActivityRound = {
 kind: 'activity';
 groupId: string;
 roundId: string;
 revision: number;
 now: number;
 deadline: number;
 config: {totalCost: number; minParticipants: number; maxParticipants: number; costPolicy?:'within_caps'};
 members: readonly {id: string; roles: readonly string[]}[];
 conditions: Readonly<Record<string, ActivityCondition>>;
 workLimit?: number;
};
type ActivityOutcome =
 | {status: 'invalid-input' | 'bounded-infeasible'; solution: null; complete: true; work: number}
 | {status: 'unknown'; solution: null; complete: false; work: number}
 | {status: 'feasible'; solution: ActivitySolution; complete: true; work: number};
type MultiStepRound = {
 kind: 'multi-step';
 groupId: string;
 roundId: string;
 revision: number;
 now: number;
 deadline: number;
 model: unknown;
 reviewed: unknown;
 memberLimit?:12|200;
 objectives?:readonly Objective[];
 workLimit?:number;
};
type MultiStepOutcome = ReturnType<typeof discoverCompiledCooperation> | {status: 'invalid-input'};
type MeetingRound = Omit<MultiStepRound,'kind'|'model'|'reviewed'|'memberLimit'> & {
 kind:'meeting';
 people:readonly string[];
 window:readonly [number,number];
 duration:number;
 windows:Readonly<Record<string,readonly [number,number] | null>>;
};
type ResourceRound = Pick<MultiStepRound,'groupId'|'roundId'|'revision'|'now'|'deadline'> & {
 kind:'resource';
 target:number;
 sources:readonly {actor:string;capacity:number}[];
};
type ResourceOutcome =
 | {status:'invalid-input'|'bounded-infeasible';available:number}
 | {status:'feasible';available:number;assignments:{actor:string;amount:number}[]};

function solveResource(round:ResourceRound):ResourceOutcome {
 const {target,sources}=round;
 if(!Number.isSafeInteger(target)||target<1||sources.length>200||
    new Set(sources.map(source=>source.actor)).size!==sources.length||
    sources.some(source=>!source.actor||!Number.isSafeInteger(source.capacity)||source.capacity<0||source.capacity>1_000_000))
  return {status:'invalid-input',available:0};
 const available=sources.reduce((sum,source)=>sum+source.capacity,0);
 if(available<target)return {status:'bounded-infeasible',available};
 let missing=target;
 const assignments:{actor:string;amount:number}[]=[];
 // 同質可分資源依容量取最少供給者，容量同分時依固定識別碼排序。
 for(const source of [...sources].sort((a,b)=>b.capacity-a.capacity||a.actor.localeCompare(b.actor))){
  if(!missing)break;
  const amount=Math.min(missing,source.capacity);
  assignments.push({actor:source.actor,amount});
  missing-=amount;
 }
 return {status:'feasible',available,assignments};
}

type MeetingOutcome = {status:'invalid-input'|'conditional'|'bounded-infeasible'|'unknown'}
 | {status:'feasible';start:number;end:number;participants:string[]};

function share(total: number, index: number, count: number): number {
 return Math.floor(total / count) + Number(index < total % count);
}

function willing(condition: ActivityCondition | undefined): condition is ActivityCondition {
 return condition?.intent === 'accept' || condition?.intent === 'conditional';
}

export function verifyActivityWitness(round: ActivityRound, witness: ActivitySolution): boolean {
 const {config, conditions} = round;
 const {ids, costs} = witness;
 if (ids.length < config.minParticipants || ids.length > config.maxParticipants ||
     Object.keys(costs).length !== ids.length || new Set(ids).size !== ids.length||
     ids.reduce((total,id)=>total+(costs[id]??NaN),0)!==config.totalCost) return false;
 const people = new Map(round.members.map(member => [member.id, member]));
 const roles = new Set(ids.flatMap(id => people.get(id)?.roles ?? []));
 const chosen = new Set(ids);
 return ids.every((id, i) => {
  const condition = conditions[id];
  const amount=costs[id]!;
  return people.has(id) && (i === 0 || ids[i - 1]! < id) && willing(condition) &&
    Number.isSafeInteger(amount)&&amount>=0&&(config.costPolicy==='within_caps'||amount===share(config.totalCost,i,ids.length))
    && (condition.maxCost === undefined || condition.maxCost >= amount)
    && (condition.minParticipants === undefined || condition.minParticipants <= ids.length)
    && (condition.requiredMemberId === undefined || chosen.has(condition.requiredMemberId))
    && (condition.requiredRole === undefined || roles.has(condition.requiredRole));
 });
}

function costAssignments(round:ActivityRound,ids:readonly string[]):Record<string,number> {
 const total=round.config.totalCost;
 if(round.config.costPolicy!=='within_caps')
  return Object.fromEntries(ids.map((id,i)=>[id,share(total,i,ids.length)]));
 const caps=ids.map(id=>round.conditions[id]?.maxCost??total);
 const capacity=(level:number)=>caps.reduce((sum,cap)=>sum+Math.min(cap,level),0);
 if(capacity(total)<total)return {};
 // 先求能覆蓋總額的最低整數上限，再依穩定順序分配餘數。
 let lower=0,upper=total;
 while(lower<upper){
  const level=Math.floor((lower+upper)/2);
  if(capacity(level)>=total)upper=level;
  else lower=level+1;
 }
 const amounts=caps.map(cap=>Math.min(cap,Math.max(0,lower-1)));
 let left=total-amounts.reduce((sum,amount)=>sum+amount,0);
 return Object.fromEntries(ids.map((id,i)=>{
  const amount=amounts[i]!;
  if(left&&amount<caps[i]!){left--;return [id,amount+1];}
  return [id,amount];
 }));
}

function solveActivity(round: ActivityRound): ActivityOutcome {
 const {config} = round;
 if (!Number.isSafeInteger(config.totalCost) || config.totalCost < 0 ||
     !Number.isSafeInteger(config.minParticipants) || !Number.isSafeInteger(config.maxParticipants) ||
     config.minParticipants < 1 || config.minParticipants > config.maxParticipants ||
     new Set(round.members.map(m => m.id)).size !== round.members.length) {
  return {status: 'invalid-input', solution: null, complete: true, work: 0};
 }
 const workLimit = round.workLimit ?? 12000;
 if (round.members.length > 200 || !Number.isSafeInteger(workLimit) || workLimit < 1 || workLimit > 12000) {
  return {status: 'unknown', solution: null, complete: false, work: 0};
 }
 const eligible = round.members.filter(member => willing(round.conditions[member.id])).map(member => member.id).sort();
 let work = 0;
 // 大小由大到小，組合依穩定識別碼排序。第一個有效方案保留舊排序。
 for (let count = Math.min(eligible.length, config.maxParticipants); count >= config.minParticipants; count--) {
  const position = Array.from({length: count}, (_, i) => i);
  for (;;) {
   if (work >= workLimit) return {status: 'unknown', solution: null, complete: false, work};
   work++;
   const ids = position.map(i => eligible[i]!);
   const solution={ids,costs:costAssignments(round,ids)};
   if (verifyActivityWitness(round, solution)) return {status: 'feasible', solution, complete: true, work};
   let last = count - 1;
   while (last >= 0 && position[last] === eligible.length - count + last) last--;
   if (last < 0) break;
   position[last]!++;
   for (let i = last + 1; i < count; i++) position[i] = position[i - 1]! + 1;
  }
 }
 return {status: 'bounded-infeasible', solution: null, complete: true, work};
}

function verifyMultiStep(input: ReturnType<typeof compileCooperationModel>, plan: Plan & {participants: string[]},objectives?:readonly Objective[]): boolean {
 const {model, participants} = input;
 if (plan.steps.length > model.depth || new Set(plan.steps).size !== plan.steps.length) return false;
 const actions = new Map(model.actions.map(action => [action.id, action]));
 const amounts = [...model.initial];
 const required = new Set<string>();
 const people = new Set<string>();
 let repairCost = 0;
 let values=objectives?.map(()=>0);
 for (const id of plan.steps) {
  const action = actions.get(id);
  if (!action || !amounts.every((amount, i) => amount >= Math.max(action.needs[i]!, action.spend[i]!))) return false;
  for (const fact of action.requires) {
   if (model.facts[fact] === 'unknown' || model.facts[fact] === 'withheld') required.add(fact);
   else if (model.facts[fact] !== 'yes') return false;
  }
  for (let i = 0; i < amounts.length; i++) amounts[i]! += action.produce[i]! - action.spend[i]!;
  for (const actor of participants.get(id) ?? []) people.add(actor);
  repairCost += action.repairCost;
  if(values&&objectives)values=addAction(objectives,values,id);
 }
 return amounts.every((amount, i) => Number.isSafeInteger(amount) && amount >= model.goal[i]!)
  && repairCost === plan.repairCost
  && (!values||(plan.objectives?.length===values.length&&values.every((value,i)=>value===plan.objectives![i])))
  && required.size === plan.required.length && plan.required.every(fact => required.has(fact))
  && people.size === plan.participants.length && plan.participants.every(actor => people.has(actor));
}

export function solveRound(round: ActivityRound): ActivityOutcome;
export function solveRound(round: MultiStepRound): MultiStepOutcome;
export function solveRound(round: MeetingRound): MeetingOutcome;
export function solveRound(round: ResourceRound): ResourceOutcome;
export function solveRound(round: ActivityRound | MultiStepRound | MeetingRound | ResourceRound): ActivityOutcome | MultiStepOutcome | MeetingOutcome | ResourceOutcome {
 if (!round.groupId || !round.roundId || !Number.isSafeInteger(round.revision) || round.revision < 0 ||
     !Number.isSafeInteger(round.now) || !Number.isSafeInteger(round.deadline) || round.now >= round.deadline) {
  return round.kind === 'activity'
   ? {status: 'invalid-input', solution: null, complete: true, work: 0}
   : round.kind==='resource'?{status:'invalid-input',available:0}:{status:'invalid-input'};
 }
 if (round.kind === 'activity') return solveActivity(round);
 if (round.kind === 'resource') return solveResource(round);
 if (round.kind === 'meeting') {
  const {people,windows,window,duration}=round;
  if(people.length>200)return {status:'unknown'};
  if(people.length<2||new Set(people).size!==people.length||!Number.isSafeInteger(duration)||duration<1||
     !window.every(Number.isSafeInteger)||window[0]>=window[1])return {status:'invalid-input'};
  const submitted=people.map(person=>windows[person]);
  if(submitted.some(slot=>slot===null))return {status:'bounded-infeasible'};
  if(submitted.some(slot=>slot===undefined))return {status:'conditional'};
  const start=Math.max(window[0],Math.ceil(round.now/60000),...submitted.map(slot=>slot![0]));
  const end=start+duration;
  const verified=end<=Math.min(window[1],Math.floor(round.deadline/60000)) &&
   submitted.every(slot=>slot!.every(Number.isSafeInteger)&&slot![0]<=start&&end<=slot![1]);
  return verified?{status:'feasible',start,end,participants:[...people].sort()}:{status:'bounded-infeasible'};
 }
 const input = validatedModel(round.model, round.reviewed, round.memberLimit);
 if (!input) return {status: 'invalid-input'};
 if(round.objectives&&!validateObjectives(round.objectives,input.model.depth))return {status:'invalid-input'};
 const result = discoverCompiledCooperation(input,round.objectives,round.workLimit);
 if (!result.plans.every(plan => verifyMultiStep(input, plan,round.objectives))) return {status: 'invalid-input'};
 return result;
}
