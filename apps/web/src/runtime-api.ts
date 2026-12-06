import type {Command,Projection,Template,Result} from '../../../packages/social-function-runtime/runtime.ts';
import {backend} from './backend';
import {validateTemplate} from '../../../packages/social-function-runtime/runtime.ts';
export type Catalog={templates:{id:string;spec:Template}[];instances:{id:string;title:string;revision:number;deadline:string;status:string}[]};
export type Snapshot={id:string;groupId:string;ownerId:string;deadline:number;template:Template;projection:Projection;myCondition:{intent:string;maxCost?:number;minParticipants?:number;requiredMemberId?:string;requiredRole?:string}|null};
export type CreateRequest={groupId:string;templateVersionId:string;instanceId:string;deadline:number};
export type BatchJob={id:string;description:string;status:'queued'|'running'|'needs_review'|'failed'|'rejected'|'published';createdAt:string;candidate:Template|null;templateVersionId:string|null};
export type DerivedRequest=CreateRequest&{title:string;config:Template['config']};
export class RuntimeError extends Error{code:string;definite:boolean;constructor(code:string,definite=false){super(code);this.code=code;this.definite=definite;}}
const known=new Set(['INVALID_INPUT','UNAUTHENTICATED','FORBIDDEN','NOT_FOUND','REVISION_CONFLICT','OPERATION_CONFLICT','EXPIRED','TEMPLATE_REVOKED','UNSUPPORTED_EVENT','UNSUPPORTED_VERSION','LIMIT_EXCEEDED','RATE_LIMITED','INTERNAL_ERROR']);
async function request<T>(body:Record<string,unknown>):Promise<T>{
 if(!backend)throw new RuntimeError('NOT_CONFIGURED',true);
 const {data,error}=await backend.auth.getSession();
 if(error||!data.session)throw new RuntimeError('UNAUTHENTICATED',true);
 // 只從既有登入 session 取 access token；Edge /user 再次驗證。無服務金鑰、無 actor。
 const response=await fetch(import.meta.env.VITE_SUPABASE_URL!.trim().replace(/\/$/,'')+'/functions/v1/ifwee-runtime',{
  method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!.trim(),Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body)
 });
 const result=await response.json();
 if(!response.ok||result?.ok!==true){
  const code=known.has(result?.code)?String(result.code):response.status===401?'UNAUTHENTICATED':response.status===403?'FORBIDDEN':'INTERNAL_ERROR';
  throw new RuntimeError(code,response.status>=400&&response.status<500&&known.has(code));
 }
 return (body.action==='command'?result:result.data) as T;
}
export const runtimeApi={
 batchList:(groupId:string)=>request<BatchJob[]>({action:'batch_list',groupId}),
 batchSubmit:(p:{groupId:string;requestId:string;description:string;consent:true})=>request<{requestId:string;status:BatchJob['status']}>({action:'batch_submit',...p}),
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
