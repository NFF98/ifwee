// 權威 HTTP 邊界：驗證身分後才可呼叫 service-only RPC。
// 同一 TypeScript Runtime；不得從請求接收 actor、group membership、state 或計算結果。
import {execute,readProjection,readMyCondition,validateCommand,canonicalCommand,validateTemplate,type Template,type Instance,type AuthContext,type Result} from './runtime.ts';
import {handleGraphAction} from './graph-host.ts';
import {handleTypedAction} from './typed-host.ts';
import {handleCooperationAction,handleCooperationSnapshot} from './cooperation-host.ts';
import {handleCooperationRound} from './cooperation-round-host.ts';
import {handleCooperationAnalysis} from './cooperation-analysis.ts';
import {handleFactoryFunction} from './factory-admin.ts';
import {describeRequest,runtimeRpcs,type AdmissionCategory,type AdmissionLane,type PreviewEvent,type QueueSample,type RuntimeSample} from './request-metrics.ts';
export interface RuntimeDependencies{
 identify(token:string):Promise<string|null>;
 rpc(name:string,args:Record<string,unknown>):Promise<unknown>;
 admit?(lane:AdmissionLane,group:string,actor:string,signal?:AbortSignal,category?:AdmissionCategory,
  observe?:(sample:QueueSample)=>void):(()=>void)|Promise<()=>void>;
 trace?(sample:RuntimeSample):void;
}
type Obj=Record<string,unknown>;
const rec=(x:unknown):x is Obj=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Expose-Headers':'Retry-After','Cache-Control':'no-store'};
const codes:Record<string,number>={INVALID_INPUT:400,UNAUTHENTICATED:401,FORBIDDEN:403,NOT_FOUND:404,REVISION_CONFLICT:409,OPERATION_CONFLICT:409,EXPIRED:410,TEMPLATE_REVOKED:410,UNSUPPORTED_EVENT:422,UNSUPPORTED_VERSION:422,UNSUPPORTED_GOAL:422,LIMIT_EXCEEDED:422,RATE_LIMITED:429,INTERNAL_ERROR:500};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...cors,
 'Content-Type':'application/json; charset=utf-8',...(status===429?{'Retry-After':'1'}:{})}});}
function err(code:string,operationId?:string){return response({ok:false,code,message:code,...(operationId?{operationId}:{})},codes[code]??500);}
function reject(code:string):never{throw new Error(code);}
function exact(o:Obj,keys:string[]){if(Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))reject('INVALID_INPUT');}
function identifier(value:unknown):string{if(!uuid(value))return reject('INVALID_INPUT');return value;}
async function json(req:Request):Promise<unknown>{
 if(!req.body)return reject('INVALID_INPUT');
 const reader=req.body.getReader();let size=0;const decoder=new TextDecoder('utf-8',{fatal:true});let value='';
 try{for(;;){const {done,value:chunk}=await reader.read();if(done)break;size+=chunk.byteLength;if(size>65536){await reader.cancel();return reject('LIMIT_EXCEEDED');}value+=decoder.decode(chunk,{stream:true});}value+=decoder.decode();return JSON.parse(value);}
 catch(e){if(e instanceof Error&&e.message==='LIMIT_EXCEEDED')throw e;return reject('INVALID_INPUT');}
 finally{reader.releaseLock();}
}
async function sha256(s:string){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
type Loaded={state:Instance;members:AuthContext['members'];now:number;prior:null|{actor:string;hash:string;result:Result}};
export async function handleRuntimeRequest(req:Request,dependencies:RuntimeDependencies):Promise<Response>{
 const started=performance.now();
 const metrics:RuntimeSample={...describeRequest({}),auth:'skipped',authMs:0,admissionMs:0,processingMs:0,
  dbMs:0,dbCalls:0,db:{},preview:{},totalMs:0,status:0};
 const deps:RuntimeDependencies={
  async identify(token){
   const time=performance.now();
   try{
    const actor=await dependencies.identify(token);
    metrics.auth=uuid(actor)?'accepted':'rejected';
    return actor;
   }catch(error){metrics.auth='error';throw error;}
   finally{metrics.authMs+=performance.now()-time;}
  },
  async rpc(name,args){
   const time=performance.now();
   const bucket=runtimeRpcs.has(name)?name:'unknown';
   const db=metrics.db[bucket]??={calls:0,failed:0,ms:0};
   metrics.dbCalls++;db.calls++;
   try{return await dependencies.rpc(name,args);}
   catch(error){db.failed++;throw error;}
   finally{const elapsed=performance.now()-time;db.ms+=elapsed;metrics.dbMs+=elapsed;}
  },
  async admit(lane,group,actor,signal,category){
   const time=performance.now();
   try{
    const release=await (dependencies.admit?.(lane,group,actor,signal,category,sample=>{metrics.queue=sample;})??(()=>{}));
    const admitted=performance.now();
    return ()=>{metrics.processingMs=performance.now()-admitted;release();};
   }
   finally{metrics.admissionMs+=performance.now()-time;}
  },
 };
 const result=await routeRuntimeRequest(req,deps,metrics);
 metrics.totalMs=performance.now()-started;metrics.status=result.status;
 dependencies.trace?.(metrics);
 return result;
}

async function routeRuntimeRequest(req:Request,deps:RuntimeDependencies,metrics:RuntimeSample):Promise<Response>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return response({ok:false,code:'INVALID_INPUT',message:'INVALID_INPUT'},405);
 let operationId:string|undefined;
 let release:(()=>void)|undefined;
 try{
  const auth=req.headers.get('Authorization')??'';
  const match=/^Bearer ([^\s]{1,16384})$/i.exec(auth);
  if(!match?.[1])return err('UNAUTHENTICATED');
  const identity=await deps.identify(match[1]);
  if(!uuid(identity))return err('UNAUTHENTICATED');
  const actor=identity.toLowerCase();
  const body=await json(req);if(!rec(body))return err('INVALID_INPUT');
  if(typeof body.action==='string'){
   Object.assign(metrics,describeRequest(body));
   const op=body.operationId??(rec(body.command)?body.command.operationId:undefined)??
    (body.action==='cooperation_propose'?body.proposalId:undefined);
   if(uuid(op))operationId=op;
   release=await deps.admit?.(metrics.lane,uuid(body.groupId)?body.groupId.toLowerCase():'unscoped',actor,req.signal,metrics.category);
   // Do not start a queued write after cancellation. Existing DB authorization
   // and operation-ID reconciliation remain authoritative after admission.
   if(req.signal.aborted)return err('RATE_LIMITED',operationId);
  }
  if(body.action==='factory_function')return response({ok:true,data:await handleFactoryFunction(actor,body,deps.rpc)});
  if(body.action==='factory_discovery'){
   exact(body,['action','operation','candidateId','payload']);
   if(typeof body.operation!=='string'||!['stage','attest','approve','revoke','evidence'].includes(body.operation)||!rec(body.payload))return err('INVALID_INPUT');
   return response({ok:true,data:await deps.rpc('ifwee_factory_discovery',{
    p_actor:actor,p_action:body.operation,p_version:identifier(body.candidateId),p_payload:body.payload,
   })});
  }
  if(typeof body.action==='string'&&body.action.startsWith('cooperation_analysis_'))
   return response({ok:true,data:await handleCooperationAnalysis(actor,body,deps.rpc)});
  if(typeof body.action==='string'&&body.action.startsWith('cooperation_round_')){
   const observe=(event:PreviewEvent)=>{metrics.preview[event]=(metrics.preview[event]??0)+1;};
   return response({ok:true,data:await handleCooperationRound(actor,body,deps.rpc,observe)});
  }
  if(body.action==='cooperation_list'&&Object.hasOwn(body,'syncVersion')){
   if(body.syncVersion!==1)return err('INVALID_INPUT');
   const payload={...body};delete payload.syncVersion;
   const {cards,seq,rosterSize,serverNow}=await handleCooperationSnapshot(actor,payload,deps.rpc);
   return response({ok:true,data:cards,sync:{seq,rosterSize,serverNow}});
  }
  if(typeof body.action==='string'&&body.action.startsWith('cooperation_'))return response({ok:true,data:await handleCooperationAction(actor,body,deps.rpc)});
  if(typeof body.action==='string'&&body.action.startsWith('graph_'))return response({ok:true,data:await handleGraphAction(actor,body,deps)});
  if(typeof body.action==='string'&&body.action.startsWith('typed_')){
   try{return response({ok:true,data:await handleTypedAction(actor.toLowerCase(),body,deps)});}
   catch(e){
    const code=e instanceof Error?e.message:'';
    if(['INVALID_COMMAND','INVALID_DEADLINE','INVALID_OWNERS','INVALID_VALUE','INVALID_LOGIC','INVALID_LOGIC_BINDING'].includes(code))return err('INVALID_INPUT');
    if(['FORBIDDEN_PORT','FORBIDDEN_OR_ROSTER_CHANGED'].includes(code))return err('FORBIDDEN');
    if(['UNAPPROVED_OR_CHANGED','UNAPPROVED_SELECTION','UNAPPROVED_OR_MISMATCHED_SELECTION'].includes(code))return err('TEMPLATE_REVOKED');
    throw e;
   }
  }
  if(body.action==='catalog'){
   exact(body,['action','groupId']);
   return response({ok:true,data:await deps.rpc('ifwee_runtime_catalog',{p_actor:actor,p_group:identifier(body.groupId)})});
  }
  if(body.action==='create'){
   exact(body,['action','groupId','templateVersionId','instanceId','deadline']);
   if(typeof body.deadline!=='number'||!Number.isSafeInteger(body.deadline)||body.deadline<1||body.deadline>8640000000000000)return err('INVALID_INPUT');
   return response({ok:true,data:await deps.rpc('ifwee_runtime_create',{p_actor:actor,p_group:identifier(body.groupId),p_version:identifier(body.templateVersionId),p_id:identifier(body.instanceId),p_deadline_ms:body.deadline})});
  }
  if(body.action==='create_derived'){
   exact(body,['action','groupId','templateVersionId','instanceId','deadline','title','config']);
   const groupId=identifier(body.groupId),versionId=identifier(body.templateVersionId),id=identifier(body.instanceId);
   if(typeof body.deadline!=='number'||!Number.isSafeInteger(body.deadline)||body.deadline<1||body.deadline>8640000000000000||typeof body.title!=='string'||!body.title.trim()||body.title.length>100||!rec(body.config))return err('INVALID_INPUT');
   const catalog=await deps.rpc('ifwee_runtime_catalog',{p_actor:actor,p_group:groupId}) as {templates:{id:string;spec:Template}[]};
   const found=catalog.templates.find(v=>v.id===versionId);if(!found)return err('NOT_FOUND');
   const base=validateTemplate(found.spec);
   if(('metrics' in base.config)!==Object.hasOwn(body.config,'metrics'))return err('INVALID_INPUT');
   const spec=validateTemplate({...base,title:body.title.trim(),config:body.config,ui:base.ui.map(u=>u.type==='title'?{...u,label:(body.title as string).trim()}:u.type==='metric_form'?{...u,label:'申報自己的紀錄'}:u)});
   return response({ok:true,data:await deps.rpc('ifwee_runtime_create_derived',{p_actor:actor,p_group:groupId,p_version:versionId,p_id:id,p_deadline_ms:body.deadline,p_spec:spec})});
  }
  if(body.action!=='get'&&body.action!=='command')return err('INVALID_INPUT');
  let command:ReturnType<typeof validateCommand>|null=null;
  let id:string;
  if(body.action==='get'){exact(body,['action','instanceId']);id=identifier(body.instanceId);}
  else{
   exact(body,['action','instanceId','command']);id=identifier(body.instanceId);
   if(rec(body.command)&&uuid(body.command.operationId))operationId=body.command.operationId;
   command=validateCommand(body.command);
   if(command.instanceId!==id)return err('NOT_FOUND',operationId);
  }
  const snap=await deps.rpc('ifwee_runtime_load',{p_actor:actor,p_id:id,p_operation:command?.operationId??null}) as Loaded;
  const {state}=snap;
  const ctx:AuthContext={actor,groupId:state.groupId,members:snap.members,now:snap.now};
  const projection=readProjection(state,ctx);
  if(!command){
   return response({ok:true,data:{id:state.id,groupId:state.groupId,ownerId:state.ownerId,deadline:state.deadline,template:state.template,projection,myCondition:readMyCondition(state,ctx)}});
  }
  const hash=await sha256(canonicalCommand(command));
  if(snap.prior){
   if(snap.prior.actor!==actor||snap.prior.hash!==hash)return err('OPERATION_CONFLICT',operationId);
   return response(snap.prior.result);
  }
  const transition=execute(state,ctx,command);
  if(!transition.result.ok)return response(transition.result,codes[transition.result.code]??500);
  // 原始 canonical payload 不落 event log；持久化只存 SHA-256 與安全結果。
  const next={...transition.state,events:[]};
  const result=await deps.rpc('ifwee_runtime_commit',{p_actor:actor,p_id:id,p_operation:command.operationId,p_hash:hash,p_expected:state.revision,p_members:snap.members,p_state:next,p_result:transition.result});
  return response(result);
 }catch(e){
  const code=e instanceof Error&&Object.hasOwn(codes,e.message)?e.message:'INTERNAL_ERROR';
  return err(code,operationId);
 }finally{
  release?.();
 }
}
