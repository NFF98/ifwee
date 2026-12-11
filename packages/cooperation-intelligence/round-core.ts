import {discoverCompiledCooperation, validatedModel, type compileCooperationModel} from './domain.ts';
import type {Plan} from './planner.ts';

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
 config: {totalCost: number; minParticipants: number; maxParticipants: number};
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
};
type MultiStepOutcome = ReturnType<typeof discoverCompiledCooperation> | {status: 'invalid-input'};
type MeetingRound = Omit<MultiStepRound,'kind'|'model'|'reviewed'|'memberLimit'> & {
 kind:'meeting';
 people:readonly string[];
 window:readonly [number,number];
 duration:number;
 windows:Readonly<Record<string,readonly [number,number] | null>>;
};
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
     Object.keys(costs).length !== ids.length || new Set(ids).size !== ids.length) return false;
 const people = new Map(round.members.map(member => [member.id, member]));
 const roles = new Set(ids.flatMap(id => people.get(id)?.roles ?? []));
 const chosen = new Set(ids);
 return ids.every((id, i) => {
  const condition = conditions[id];
  const amount = share(config.totalCost, i, ids.length);
  return people.has(id) && (i === 0 || ids[i - 1]! < id) && willing(condition) && costs[id] === amount
    && (condition.maxCost === undefined || condition.maxCost >= amount)
    && (condition.minParticipants === undefined || condition.minParticipants <= ids.length)
    && (condition.requiredMemberId === undefined || chosen.has(condition.requiredMemberId))
    && (condition.requiredRole === undefined || roles.has(condition.requiredRole));
 });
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
   const solution = {ids, costs: Object.fromEntries(ids.map((id, i) => [id, share(config.totalCost, i, count)]))};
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

function verifyMultiStep(input: ReturnType<typeof compileCooperationModel>, plan: Plan & {participants: string[]}): boolean {
 const {model, participants} = input;
 if (plan.steps.length > model.depth || new Set(plan.steps).size !== plan.steps.length) return false;
 const actions = new Map(model.actions.map(action => [action.id, action]));
 const amounts = [...model.initial];
 const required = new Set<string>();
 const people = new Set<string>();
 let repairCost = 0;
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
 }
 return amounts.every((amount, i) => Number.isSafeInteger(amount) && amount >= model.goal[i]!)
  && repairCost === plan.repairCost
  && required.size === plan.required.length && plan.required.every(fact => required.has(fact))
  && people.size === plan.participants.length && plan.participants.every(actor => people.has(actor));
}

export function solveRound(round: ActivityRound): ActivityOutcome;
export function solveRound(round: MultiStepRound): MultiStepOutcome;
export function solveRound(round: MeetingRound): MeetingOutcome;
export function solveRound(round: ActivityRound | MultiStepRound | MeetingRound): ActivityOutcome | MultiStepOutcome | MeetingOutcome {
 if (!round.groupId || !round.roundId || !Number.isSafeInteger(round.revision) || round.revision < 0 ||
     !Number.isSafeInteger(round.now) || !Number.isSafeInteger(round.deadline) || round.now >= round.deadline) {
  return round.kind === 'activity'
   ? {status: 'invalid-input', solution: null, complete: true, work: 0}
   : {status: 'invalid-input'};
 }
 if (round.kind === 'activity') return solveActivity(round);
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
 const result = discoverCompiledCooperation(input);
 if (!result.plans.every(plan => verifyMultiStep(input, plan))) return {status: 'invalid-input'};
 return result;
}
