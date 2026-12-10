import {id,integer,invalid,keys} from './cooperation-command.ts';
import {parseCompositionGoal,type CompositionGoal} from './cooperation-composition.ts';

type ObjectValue = Record<string, unknown>;

export type CreationPolicy =
 | {kind: 'proposer_plus_one' | 'owner_only' | 'all'}
 | {kind: 'owner_plus' | 'proportion'; value: number};

export type CooperationAction = 'accept' | 'decline' | 'cancel';
export type ProposalStatus = 'pending' | 'active' | 'cancelled' | 'declined' | 'expired' | 'roster_changed' | 'completed';
export type CooperationGoal = {kind:'activity';totalCost:number;minParticipants:number;maxParticipants:number}
 | {kind:'resource';name:string;amount:number}
 | {kind:'meeting';start:number;end:number;duration:number}
 | CompositionGoal;
export type ProposalCard = {
 id: string;
 title: string;
 summary: string;
 policy: CreationPolicy;
 policyVersion: 1;
 deadline: number;
 revision: number;
 status: ProposalStatus;
 roundId: string | null;
 myVote: 'accept' | 'decline' | null;
 eligibleCount: number;
 requiredCount: number;
 acceptCount: number;
 allowedActions: CooperationAction[];
};

export type ProposalDraft = {
 groupId: string;
 proposalId: string;
 title: string;
 summary: string;
 deadline: number;
 policy: CreationPolicy;
 goal: CooperationGoal;
};

type Receipt = {proposalId: string; revision: number; replayed: boolean};
type RPC = (name: string, args: ObjectValue) => Promise<unknown>;

function text(value: unknown, max: number): string {
 if (typeof value !== 'string' || value.includes('\0') || [...value].length > max) return invalid();
 const normalized = value.trim();
 if (!normalized) return invalid();
 return normalized;
}

function policy(value: unknown): CreationPolicy {
 if (!value || typeof value !== 'object' || !('kind' in value)) return invalid();
 const {kind} = value;
 switch (kind) {
  case 'proposer_plus_one':
  case 'owner_only':
  case 'all':
   keys(value, ['kind']);
   return {kind};
  case 'owner_plus':
  case 'proportion': {
   const payload = keys(value, ['kind', 'value']);
   return {kind, value: integer(payload.value, 1, kind === 'owner_plus' ? 199 : 100)};
  }
  default:
   return invalid();
 }
}

function goal(value: unknown): CooperationGoal {
 if (!value || typeof value !== 'object' || !('kind' in value)) return invalid();
 if(value.kind==='activity'){
  const fields=keys(value,['kind','totalCost','minParticipants','maxParticipants']);
  const minParticipants=integer(fields.minParticipants,2,200);
  return {kind:'activity',totalCost:integer(fields.totalCost,0,1_000_000_000),minParticipants,
   maxParticipants:integer(fields.maxParticipants,minParticipants,200)};
 }
 if(value.kind==='resource'){
  const fields=keys(value,['kind','name','amount']);
  return {kind:'resource',name:text(fields.name,50),amount:integer(fields.amount,1,1_000_000)};
 }
 if(value.kind==='meeting'){
  const fields=keys(value,['kind','start','end','duration']);
  const start=integer(fields.start,0,100_000_000);
  const end=integer(fields.end,start+1,Math.min(100_000_000,start+10080));
  return {kind:'meeting',start,end,duration:integer(fields.duration,1,end-start)};
 }
 if(value.kind==='composition')return parseCompositionGoal(value);
 return invalid();
}

export async function handleCooperationAction(actor: string, body: ObjectValue, rpc: RPC): Promise<ProposalCard[] | Receipt> {
 const groupId = id(body.groupId);
 const call = (action: string, args: ObjectValue) =>
  rpc('ifwee_cooperation', {p_actor: actor, p_action: action, p_args: {groupId, ...args}});
 switch (body.action) {
  case 'cooperation_list':
   keys(body, ['action', 'groupId']);
   return await call('list', {}) as ProposalCard[];
  case 'cooperation_propose':
   keys(body, ['action', 'groupId', 'proposalId', 'title', 'summary', 'deadline', 'policy', 'goal']);
   return await call('propose', {
    proposalId: id(body.proposalId),
    title: text(body.title, 100),
    summary: text(body.summary, 500),
    deadline: integer(body.deadline, 1, 8640000000000000),
    policy: policy(body.policy),
    goal: goal(body.goal),
   }) as Receipt;
  case 'cooperation_respond':
  case 'cooperation_cancel': {
   const responding = body.action === 'cooperation_respond';
   const fields = ['action', 'groupId', 'proposalId', 'operationId', 'expectedRevision'];
   keys(body, responding ? [...fields, 'decision'] : fields);
   if (responding && body.decision !== 'accept' && body.decision !== 'decline') return invalid();
   return await call(responding ? 'respond' : 'cancel', {
    proposalId: id(body.proposalId),
    operationId: id(body.operationId),
    expectedRevision: integer(body.expectedRevision, 0, 2147483647),
    ...(responding ? {decision: body.decision} : {}),
   }) as Receipt;
  }
  default:
   return invalid();
 }
}
