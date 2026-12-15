import type {Command,Projection,Template,Result} from '../../../packages/social-function-runtime/runtime.ts';
import type {Capability} from './graph-discovery';
import type {GraphIntent,ProductionQuestion,proposeGraphCustomization} from '../../../packages/batch-factory/card-factory.ts';
import type {readGraphProjection} from '../../../packages/social-function-runtime/graph.ts';
import type {TypedCatalog,TypedSnapshot} from '../../../packages/social-function-runtime/typed-host.ts';
import type {CooperationAction,ProposalCard,ProposalDraft,ProposalMember,ProposalSnapshot} from '../../../packages/social-function-runtime/cooperation-host.ts';
import type {RoundView} from '../../../packages/social-function-runtime/cooperation-round-host.ts';
import type {AnalysisView} from '../../../packages/social-function-runtime/cooperation-analysis.ts';
import {backend} from './backend';
import {validateTemplate} from '../../../packages/social-function-runtime/runtime.ts';
export type Catalog={templates:{id:string;spec:Template}[];instances:{id:string;title:string;revision:number;deadline:string;status:string}[]};
export type Snapshot={id:string;groupId:string;ownerId:string;deadline:number;template:Template;projection:Projection;myCondition:{intent:string;maxCost?:number;minParticipants?:number;requiredMemberId?:string;requiredRole?:string}|null};
export type CreateRequest={groupId:string;templateVersionId:string;instanceId:string;deadline:number};
export type DerivedRequest=CreateRequest&{title:string;config:Template['config']};
export class RuntimeError extends Error{
 constructor(public code:string,public definite=false,public retryAfterMs=0){super(code);}
}
const known=new Set(['INVALID_INPUT','UNAUTHENTICATED','FORBIDDEN','NOT_FOUND','REVISION_CONFLICT','OPERATION_CONFLICT','EXPIRED','TEMPLATE_REVOKED','UNSUPPORTED_EVENT','UNSUPPORTED_VERSION','LIMIT_EXCEEDED','RATE_LIMITED','INTERNAL_ERROR']);
async function request<T>(body:Record<string,unknown>,read?:{signal:AbortSignal;actor:string},
 project?:(data:unknown,sync:unknown)=>T):Promise<T>{
 if(!backend)throw new RuntimeError('NOT_CONFIGURED',true);
 const {data,error}=await backend.auth.getSession();
 if(read?.signal.aborted)throw read.signal.reason;
 if(error||!data.session||(read&&data.session.user.id!==read.actor))throw new RuntimeError('UNAUTHENTICATED',true);
 const timeout=typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined;
 const signal=read&&timeout&&typeof AbortSignal.any==='function'?AbortSignal.any([read.signal,timeout]):read?.signal??timeout;
 // 只從既有登入 session 取 access token；Edge /user 再次驗證。無服務金鑰、無 actor。
 const response=await fetch(import.meta.env.VITE_SUPABASE_URL!.trim().replace(/\/$/,'')+'/functions/v1/ifwee-runtime',{
  method:'POST',cache:'no-store',
  signal,
  headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!.trim(),Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body)
 });
 const result=await response.json().catch(()=>null);
 if(!response.ok||result?.ok!==true){
  const code=known.has(result?.code)?String(result.code):response.status===401?'UNAUTHENTICATED':response.status===403?'FORBIDDEN':response.status===429?'RATE_LIMITED':'INTERNAL_ERROR';
  const retry=response.headers.get('Retry-After');
  const wait=retry===null?0:/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
  throw new RuntimeError(code,Boolean(result?.code&&known.has(result.code)&&response.status>=400&&response.status<500),
   Number.isFinite(wait)?Math.max(0,wait):0);
 }
 return project?project(result.data,result.sync):(body.action==='command'?result:result.data) as T;
}
export type GraphCatalog={instances:{id:string;title:string;revision:number;deadline:number;status:string}[];capabilities:Capability[];canSubmit:boolean};
export type MemoryOption={slotId:string;value:number;unit:string;label:string;scopes:('personal'|'group')[]};
export type GraphMemory={memoryId:string;title:string;label:string;scope:'personal'|'group';value:number;unit:string;expiresAt:number;canRevoke:boolean};
export type GraphSnapshot={id:string;groupId:string;deadline:number;projection:ReturnType<typeof readGraphProjection>;memoryOptions?:MemoryOption[]};
export type GraphSession={sessionId:string;revision:number;hash:string;status:'clarify'|'ready_for_review'|'needs_batch';question:(Pick<ProductionQuestion,'id'|'kind'|'label'|'min'|'max'>&{options:{id:string;label:string}[]})|null;preview:{hash:string;values:Record<string,number>;deadline:number;sources:Record<string,'explicit'|'memory'>;summary:{title:string;metric:{label:string;unit:string;maxValue:number};results:{id:string;label:string;semantic:string}[];slots:{id:string;unit:string;min:number;max:number}[]}}|null;customization?:NonNullable<Awaited<ReturnType<typeof proposeGraphCustomization>>>};
export type GraphJob={id:string;description:string;status:string;candidate:{spec:{title:string}}|null;createdAt:string};
export const graphApi={
 catalog:(groupId:string)=>request<GraphCatalog>({action:'graph_catalog',groupId}),
 get:(instanceId:string)=>request<GraphSnapshot>({action:'graph_get',instanceId}),
 start:(groupId:string,intent:GraphIntent,sessionId:string)=>request<GraphSession>({action:'graph_start',groupId,intent,sessionId}),
 startJob:(groupId:string,requestId:string,sessionId:string)=>request<GraphSession>({action:'graph_start_job',groupId,requestId,sessionId}),
 session:(sessionId:string)=>request<GraphSession>({action:'graph_session',sessionId}),
 answer:(sessionId:string,answer:unknown)=>request<GraphSession>({action:'graph_answer',sessionId,answer}),
 reviseSlot:(sessionId:string,revision:number,challengeHash:string,slotId:string,value:number)=>request<GraphSession>({action:'graph_revise_slot',sessionId,revision,challengeHash,slotId,value}),
 memories:(groupId:string)=>request<GraphMemory[]>({action:'graph_memory_list',groupId}),
 saveMemory:(instanceId:string,slotId:string,scope:'personal'|'group',expiresAt:number)=>request<{memoryId:string}>({action:'graph_memory_save',instanceId,slotId,scope,expiresAt}),
 revokeMemory:(memoryId:string)=>request<{memoryId:string;revoked:boolean}>({action:'graph_memory_revoke',memoryId}),
 create:(sessionId:string,instanceId:string,previewHash:string)=>request<{instanceId:string;revision:number}>({action:'graph_create',sessionId,instanceId,previewHash}),
 command:(instanceId:string,command:unknown)=>request<{revision:number;replayed:boolean;projection:GraphSnapshot['projection']}>({action:'graph_command',instanceId,command}),
 jobs:(groupId:string)=>request<GraphJob[]>({action:'graph_batch_list',groupId}),
 submit:(groupId:string,requestId:string,description:string)=>request<{requestId:string;status:string}>({action:'graph_batch_submit',groupId,requestId,description,consent:true})
};
export const typedApi={
 catalog:(groupId:string)=>request<TypedCatalog>({action:'typed_catalog',groupId}),
 get:(instanceId:string)=>request<TypedSnapshot>({action:'typed_get',instanceId}),
 create:(body:{groupId:string;instanceId:string;hash:string;owners:Record<string,string>;deadline:number})=>
  request<{instanceId:string;revision:number}>({action:'typed_create',...body,confirmed:true}),
 command:(instanceId:string,command:Record<string,unknown>)=>
  request<{revision:number;replayed:boolean}>({action:'typed_command',instanceId,command}),
};
type ProposalReceipt={proposalId:string;revision:number;replayed:boolean};
export const cooperationAnalysisApi={
 start:(groupId:string,jobId:string,draftId:string,draftVersion:number,selection:{id:string;hash:string}[])=>
  request<AnalysisView>({action:'cooperation_analysis_start',groupId,jobId,draftId,draftVersion,selection,provider:'local',consent:true}),
 status:(groupId:string,jobId:string)=>request<AnalysisView>({action:'cooperation_analysis_status',groupId,jobId}),
 revoke:(groupId:string,jobId:string)=>request<AnalysisView>({action:'cooperation_analysis_revoke',groupId,jobId}),
};
export const cooperationApi={
 list:(groupId:string)=>request<ProposalCard[]>({action:'cooperation_list',groupId}),
 async snapshot(groupId:string,actor:string,signal:AbortSignal){
  const read={actor,signal};
  const project=(data:unknown,sync:unknown):ProposalSnapshot=>{
   if(!Array.isArray(data))throw new RuntimeError('INTERNAL_ERROR');
   const fields=sync as Partial<Omit<ProposalSnapshot,'cards'>>|null|undefined;
   const seq=fields?.seq,rosterSize=fields?.rosterSize,serverNow=fields?.serverNow;
   return {cards:data as ProposalCard[],
    seq:typeof seq==='number'&&Number.isSafeInteger(seq)&&seq>=0?seq:null,
    rosterSize:typeof rosterSize==='number'&&Number.isSafeInteger(rosterSize)&&rosterSize>=1?rosterSize:null,
    serverNow:typeof serverNow==='number'&&Number.isSafeInteger(serverNow)&&serverNow>0?serverNow:null};
  };
  try{return await request<ProposalSnapshot>({action:'cooperation_list',groupId,syncVersion:1},read,project);}
  catch(error){
   // The old strict API rejects the opt-in field. Only retry the authorized
   // read on that definite validation response, never on denial or overload.
   if(!(error instanceof RuntimeError)||!error.definite||error.code!=='INVALID_INPUT')throw error;
   return request<ProposalSnapshot>({action:'cooperation_list',groupId},read,project);
  }
 },
 members:(groupId:string)=>request<ProposalMember[]>({action:'cooperation_members',groupId}),
 propose:(draft:ProposalDraft)=>request<ProposalReceipt>({action:'cooperation_propose',...draft}),
 respond:(groupId:string,proposalId:string,expectedRevision:number,operationId:string,action:CooperationAction)=>
  request<ProposalReceipt>(action==='cancel'
   ? {action:'cooperation_cancel',groupId,proposalId,expectedRevision,operationId}
   : {action:'cooperation_respond',groupId,proposalId,expectedRevision,operationId,decision:action}),
 round:(groupId:string,roundId:string,read?:{actor:string;signal:AbortSignal})=>
  request<RoundView>({action:'cooperation_round_get',groupId,roundId},read),
 roundCommand:(groupId:string,roundId:string,action:string,body:Record<string,unknown>)=>
  request<{revision:number;replayed:boolean}>({action:'cooperation_round_'+action,groupId,roundId,...body}),
};
export const runtimeApi={
 async catalog(groupId:string){const data=await request<Catalog>({action:'catalog',groupId});return {...data,templates:data.templates.flatMap(t=>{try{return[{...t,spec:validateTemplate(t.spec)}];}catch{return[];}})};},
 createDerived:(p:DerivedRequest)=>request<{instanceId:string;revision:number}>({action:'create_derived',...p}),
 create:(p:CreateRequest)=>request<{instanceId:string;revision:number}>({action:'create',...p}),
 async get(instanceId:string){const s=await request<Snapshot>({action:'get',instanceId});return {...s,template:validateTemplate(s.template)};},
 command:(command:Command)=>request<Extract<Result,{ok:true}>>({action:'command',instanceId:command.instanceId,command})
};
export function runtimeError(e:unknown){
 const code=e instanceof RuntimeError?e.code:'';
 const labels:Record<string,string>={INVALID_INPUT:'請確認輸入值及條件。',UNAUTHENTICATED:'請重新登入。',FORBIDDEN:'你已沒有此功能的存取或操作權限。',NOT_FOUND:'找不到這項功能。',REVISION_CONFLICT:'其他成員已更新，請讀取最新方案後重新操作。',OPERATION_CONFLICT:'操作識別碼已使用，請先讀取最新狀態。',EXPIRED:'已超過截止時間。',TEMPLATE_REVOKED:'此版本已撤銷。',UNSUPPORTED_EVENT:'此版本不支援該操作。',LIMIT_EXCEEDED:'群組或功能已達使用上限。',RATE_LIMITED:'操作太頻繁，請稍後重試。'};
 return labels[code]??'尚未確認操作結果，請確認網路後重試。';
}
