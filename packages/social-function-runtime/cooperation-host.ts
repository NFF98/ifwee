import {id,integer,invalid,keys} from './cooperation-command.ts';
import {assessCompositionGoal,type CompositionGoal} from './cooperation-composition.ts';

type ObjectValue = Record<string, unknown>;

export type CreationPolicy =
 | {kind: 'proposer_plus_one' | 'owner_only' | 'all'}
 | {kind: 'owner_plus' | 'proportion'; value: number};

export type CooperationAction = 'accept' | 'decline' | 'cancel';
export type ProposalStatus = 'pending' | 'active' | 'cancelled' | 'declined' | 'expired' | 'roster_changed' | 'completed';
export type CooperationGoal = {kind:'activity';totalCost:number;minParticipants:number;maxParticipants:number;costPolicy?:'within_caps'}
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
 canOpen?:boolean;
 costPolicy?:'within_caps'|null;
};

export type ProposalDraft = {
 groupId: string;
 proposalId: string;
 title: string;
 summary: string;
 deadline: number;
 policy: CreationPolicy;
 goal: CooperationGoal;
 participantIds?:string[];
};
export type ProposalMember={id:string;name:string;isOwner:boolean};
export type ProposalSnapshot={cards:ProposalCard[];seq:number|null;rosterSize:number|null;serverNow:number|null};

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
  const adaptive=Object.hasOwn(value,'costPolicy');
  const fields=keys(value,['kind','totalCost','minParticipants','maxParticipants',...(adaptive?['costPolicy']:[])]);
  if(adaptive&&fields.costPolicy!=='within_caps')return invalid();
  const minParticipants=integer(fields.minParticipants,2,200);
  return {kind:'activity',totalCost:integer(fields.totalCost,0,1_000_000_000),minParticipants,
   maxParticipants:integer(fields.maxParticipants,minParticipants,200),...(adaptive?{costPolicy:'within_caps' as const}:{})};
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
 if(value.kind==='composition'){
  const result=assessCompositionGoal(value);
  if(result.status==='unsupported')throw new Error('UNSUPPORTED_GOAL');
  return result.goal;
 }
 return invalid();
}

export async function handleCooperationSnapshot(actor:string,body:ObjectValue,rpc:RPC):Promise<ProposalSnapshot>{
 keys(body,['action','groupId']);
 const groupId=id(body.groupId);
 try{return await rpc('ifwee_cooperation_snapshot',{p_actor:actor,p_group:groupId}) as ProposalSnapshot;}
 catch(error){
  if(!(error instanceof Error)||error.message!=='COOPERATION_SNAPSHOT_UNAVAILABLE')throw error;
  const cards=await rpc('ifwee_cooperation',{p_actor:actor,p_action:'list',p_args:{groupId}}) as ProposalCard[];
  return {cards,seq:null,rosterSize:null,serverNow:null};
 }
}

export async function handleCooperationAction(actor: string, body: ObjectValue, rpc: RPC): Promise<ProposalCard[] | ProposalMember[] | Receipt | ReturnType<typeof assessCompositionGoal>> {
 const groupId = id(body.groupId);
 const call = (action: string, args: ObjectValue) =>
  rpc('ifwee_cooperation', {p_actor: actor, p_action: action, p_args: {groupId, ...args}});
 switch (body.action) {
  case 'cooperation_list':
   keys(body, ['action', 'groupId']);
   return await call('list', {}) as ProposalCard[];
  case 'cooperation_members':
   keys(body,['action','groupId']);
   return await call('members',{}) as ProposalMember[];
  case 'cooperation_check_goal':
   keys(body,['action','groupId','goal']);
   await call('members',{});
   return assessCompositionGoal(body.goal);
  case 'cooperation_propose': {
   const scoped=Object.hasOwn(body,'participantIds');
   keys(body, ['action', 'groupId', 'proposalId', 'title', 'summary', 'deadline', 'policy', 'goal',...(scoped?['participantIds']:[])]);
   const raw=body.participantIds;
   if(scoped&&(!Array.isArray(raw)||raw.length<2||raw.length>200))return invalid();
   const participantIds=Array.isArray(raw)?raw.map(id).sort():undefined;
   if(participantIds&&new Set(participantIds).size!==participantIds.length)return invalid();
   return await call('propose', {
    proposalId: id(body.proposalId),
    title: text(body.title, 100),
    summary: text(body.summary, 500),
    deadline: integer(body.deadline, 1, 8640000000000000),
    policy: policy(body.policy),
    goal: goal(body.goal),
    ...(participantIds?{participantIds}:{}),
   }) as Receipt;
  }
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
