// Authenticated graph factory service boundary. No browser supplied state/actor/approval/library.
import {beginProduction,answerProduction,reviseProductionSlot,currentSession,previewProduction,createApprovedInstance,loadApprovedRegistry,proposeGraphCustomization,type ProductionSession} from '../batch-factory/card-factory.ts';
import {readGraphProjection,executeGraph,type GraphInstance,validateGraphSpec} from './graph.ts';
import type {RuntimeDependencies} from './server.ts';
type Obj=Record<string,unknown>;
type Context=Parameters<typeof beginProduction>[3];
type Library=Parameters<typeof loadApprovedRegistry>[0];
type Memory=Parameters<typeof beginProduction>[2];
type Loaded={context:Context;library:Library;memory:Memory;token:string;session?:ProductionSession;state?:GraphInstance;instanceId?:string|null;previewHash?:string|null};
const reject=(code:string):never=>{throw Error(code);};
function exact(o:Obj,keys:string[]){if(Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))reject('INVALID_INPUT');}
function identifier(v:unknown):string{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))return reject('INVALID_INPUT');return v.toLowerCase();}
function hash(v:unknown):string{if(typeof v!=='string'||!/^[0-9a-f]{64}$/.test(v))return reject('INVALID_INPUT');return v;}
function integer(v:unknown,min:number,max:number){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return reject('INVALID_INPUT');return v;}
function factoryError(e:unknown):never{
 const message=e instanceof Error?e.message:'INTERNAL_ERROR';
 if(['STALE_SELECTION','STALE_CHALLENGE','STALE_OR_INVALID_ANSWER','CONFIRMATION_MISMATCH','PREVIEW_CHANGED'].includes(message))return reject('REVISION_CONFLICT');
 if(['INVALID_INTENT_SPEC','INVALID_VALUE','INVALID_CHOICE','INVALID_CANDIDATE','QUESTION_CONTRACT','UNRESOLVED','SEMANTIC_REVIEW_REQUIRED'].includes(message))return reject('INVALID_INPUT');
 if(message==='SESSION_FORBIDDEN')return reject('FORBIDDEN');
 if(message==='SESSION_LIMIT')return reject('LIMIT_EXCEEDED');
 throw e;
}
async function publicSession(id:string,s:ProductionSession,lib:Library,mem:Memory,ctx:Context){
 const q=s.question;
 const p=s.status==='ready_for_review'?await previewProduction(s,lib,mem,ctx):null;
 const customization=s.status==='needs_batch'?await proposeGraphCustomization(s.request,lib):null;
 // Do not return internal request, memory, state, candidate set, or approvals.
 return {sessionId:id,revision:s.revision,hash:s.hash,status:s.status,question:q?{id:q.id,kind:q.kind,label:q.label,options:q.options.map(o=>({id:o.id,label:o.label})),...(q.min===undefined?{}:{min:q.min}),...(q.max===undefined?{}:{max:q.max})}:null,preview:p?{hash:p.hash,values:p.values,deadline:p.deadline,sources:p.sources,summary:p.summary}:null,...(customization?{customization}:{})};
}
export async function handleGraphAction(actor:string,body:Obj,deps:RuntimeDependencies){
 const rpc=(action:string,args:Obj)=>deps.rpc('ifwee_graph_factory',{p_actor:actor,p_action:action,p_args:args});
 async function load(action:string,args:Obj){
  const x=await rpc(action,args) as Loaded;
  if(!x||x.context?.actor!==actor||!Array.isArray(x.context.members)||!x.context.members.includes(actor)||!Array.isArray(x.library)||!Array.isArray(x.memory))return reject('INTERNAL_ERROR');
  hash(x.token);
  const library=await loadApprovedRegistry(x.library,{reviewers:[...new Set(x.library.map(r=>r.approval.reviewerId))],now:x.context.now});
  return {...x,library};
 }
 try{
  if(body.action==='graph_catalog'){
   exact(body,['action','groupId']);const groupId=identifier(body.groupId),x=await load('context',{groupId});
   const catalog=await rpc('catalog',{groupId}) as {instances:unknown[]};
   return {instances:catalog.instances,capabilities:x.library.map(r=>({hash:r.approval.hash,metricKey:r.candidate.metricKey,title:r.candidate.spec.title,metricLabel:r.candidate.spec.metric.label,unit:r.candidate.spec.metric.unit,version:r.candidate.spec.version,results:r.candidate.spec.results.map(s=>({semantic:s.semantic,label:s.label})),slots:r.candidate.spec.slots.map(s=>({id:s.id,min:s.min,max:s.max})),maxValue:r.candidate.spec.metric.maxValue})),canSubmit:x.context.groupApprovers?.includes(actor)===true};
  }
  if(body.action==='graph_batch_submit'||body.action==='graph_batch_list'){
   const submit=body.action==='graph_batch_submit';exact(body,submit?['action','groupId','requestId','description','consent']:['action','groupId']);
   const groupId=identifier(body.groupId);
   if(!submit)return deps.rpc('ifwee_graph_batch',{p_actor:actor,p_action:'list',p_args:{groupId}});
   if(body.consent!==true||typeof body.description!=='string')return reject('INVALID_INPUT');
   const description=body.description.trim();
   if(!description||Array.from(description).length>2000||/https?:|www\.|@|sb_(?:secret|publishable)_|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\b\d{8,}\b|[<>]/i.test(description))return reject('INVALID_INPUT');
   const requestHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(description)))].map(x=>x.toString(16).padStart(2,'0')).join('');
   return deps.rpc('ifwee_graph_batch',{p_actor:actor,p_action:'submit',p_args:{groupId,requestId:identifier(body.requestId),description,requestHash}});
  }
  if(body.action==='graph_start_job'||body.action==='graph_start_reviewed'){
   const isJob=body.action==='graph_start_job';
   exact(body,isJob?['action','groupId','requestId','sessionId']:['action','groupId','hash','sessionId']);
   const groupId=identifier(body.groupId),sessionId=identifier(body.sessionId);
   const result=isJob?await deps.rpc('ifwee_graph_batch',{p_actor:actor,p_action:'resolve',p_args:{groupId,requestId:identifier(body.requestId)}}) as {hash:string}:{hash:hash(body.hash)};
   const x=await load('context',{groupId}),record=x.library.find(r=>r.approval.hash===result.hash);
   if(!record)return reject('TEMPLATE_REVOKED');
   const spec=record.candidate.spec,required=spec.results.map(r=>r.semantic);
   const intent={schemaVersion:'0.2',metricKey:record.candidate.metricKey,unit:spec.metric.unit,required,forbidden:['progress','ranking','total'].filter(s=>!required.includes(s as typeof required[number])),slots:{},deadline:null,unresolved:[]};
   const s=await beginProduction(intent,x.library,x.memory,x.context,[record.approval.hash]);
   await rpc('session_start',{groupId,sessionId,token:x.token,session:s});
   return publicSession(sessionId,s,x.library,x.memory,x.context);
  }
  if(body.action==='graph_start'){
   exact(body,['action','groupId','sessionId','intent']);
   const groupId=identifier(body.groupId),sessionId=identifier(body.sessionId),x=await load('context',{groupId});
   const s=await beginProduction(body.intent,x.library,x.memory,x.context);
   await rpc('session_start',{groupId,sessionId,token:x.token,session:s});
   return publicSession(sessionId,s,x.library,x.memory,x.context);
  }
  if(body.action==='graph_session'||body.action==='graph_answer'||body.action==='graph_create'||body.action==='graph_revise_slot'){
   exact(body,body.action==='graph_session'?['action','sessionId']:body.action==='graph_answer'?['action','sessionId','answer']:body.action==='graph_revise_slot'?['action','sessionId','revision','challengeHash','slotId','value']:['action','sessionId','instanceId','previewHash']);
   const sessionId=identifier(body.sessionId),x=await load('session_load',{sessionId});
   if(!x.session)return reject('INTERNAL_ERROR');
   if(x.instanceId){
    if(body.action==='graph_create'&&identifier(body.instanceId)===x.instanceId&&hash(body.previewHash)===x.previewHash)return {instanceId:x.instanceId,revision:0};
    return reject('OPERATION_CONFLICT');
   }
   if(body.action==='graph_session'){
    const s=await currentSession(x.session,x.library,x.memory,x.context);
    return publicSession(sessionId,s,x.library,x.memory,x.context);
   }
   if(body.action==='graph_answer'||body.action==='graph_revise_slot'){
    const next=body.action==='graph_answer'?await answerProduction(x.session,body.answer,x.library,x.memory,x.context):await reviseProductionSlot(x.session,{revision:body.revision,challengeHash:body.challengeHash,slotId:body.slotId,value:body.value},x.library,x.memory,x.context);
    await rpc('session_save',{sessionId,token:x.token,expectedRevision:x.session.revision,expectedHash:x.session.hash,session:next});
    return publicSession(sessionId,next,x.library,x.memory,x.context);
   }
   const instanceId=identifier(body.instanceId),previewHash=hash(body.previewHash);
   const p=await previewProduction(x.session,x.library,x.memory,x.context);
   if(p.hash!==previewHash)return reject('REVISION_CONFLICT');
   const state=await createApprovedInstance(p,{hash:previewHash,actor,confirmed:true},{id:instanceId,groupId:x.context.groupId,deadline:p.deadline},x.library,x.context);
   return rpc('session_create',{sessionId,instanceId,token:x.token,expectedHash:x.session.hash,previewHash,state});
  }
  if(body.action==='graph_get'||body.action==='graph_command'){
   exact(body,body.action==='graph_get'?['action','instanceId']:['action','instanceId','command']);
   const instanceId=identifier(body.instanceId),x=await load('instance_load',{instanceId});
   if(!x.state||x.state.id!==instanceId||x.state.groupId!==x.context.groupId)return reject('INTERNAL_ERROR');
   const state=x.state;
   validateGraphSpec(state.spec);
   if(body.action==='graph_get'){
    const scopes:string[]=[];if(state.entries.length>0){if(state.participants.includes(actor))scopes.push('personal');if(x.context.groupApprovers?.includes(actor))scopes.push('group');}
    const memoryOptions=scopes.length?state.spec.slots.map(slot=>{const node=state.spec.graph.find(n=>n.op==='threshold@1'&&n.slot===slot.id);const result=state.spec.results.find(r=>r.from===node?.id);
     return {slotId:slot.id,value:state.slots[slot.id],unit:slot.unit,label:result?.label??state.spec.metric.label,scopes};}):[];
    return {id:state.id,groupId:state.groupId,deadline:state.deadline,projection:readGraphProjection(state,x.context),memoryOptions};
   }
   const next=executeGraph(state,body.command,x.context);
   if(!next.ok)return reject(next.code==='REVOKED'?'TEMPLATE_REVOKED':next.code);
   if(!next.replayed)await rpc('instance_commit',{instanceId,token:x.token,expectedRevision:state.revision,state:next.state});
   return {revision:next.state.revision,replayed:next.replayed,projection:next.projection};
  }
  if(body.action==='graph_memory_list'){
   exact(body,['action','groupId']);const x=await load('context',{groupId:identifier(body.groupId)});
   // SQL already filters by member, scope, expiry, and active version. Expose no owner/approver ID.
   return x.memory.flatMap(m=>{
    const rec=x.library.find(r=>r.approval.hash===m.hash),slot=rec?.candidate.spec.slots.find(s=>s.id===m.slotId);
    if(!rec||!slot||!('id' in m)||typeof m.id!=='string')return [];
    const node=rec.candidate.spec.graph.find(n=>n.op==='threshold@1'&&n.slot===slot.id);
    return [{memoryId:identifier(m.id),title:rec.candidate.spec.title,label:rec.candidate.spec.results.find(r=>r.from===node?.id)?.label??rec.candidate.spec.metric.label,scope:m.scope,value:m.value,unit:slot.unit,expiresAt:m.expiresAt,canRevoke:m.ownerId===actor}];
   });
  }
  if(body.action==='graph_memory_save'){
   exact(body,['action','instanceId','scope','slotId','expiresAt']);
   if(body.scope!=='personal'&&body.scope!=='group')return reject('INVALID_INPUT');
   if(typeof body.slotId!=='string'||!/^[a-z][a-z0-9_]{0,47}$/.test(body.slotId))return reject('INVALID_INPUT');
   return rpc('memory_save',{instanceId:identifier(body.instanceId),scope:body.scope,slotId:body.slotId,expiresAt:integer(body.expiresAt,1,8640000000000000)});
  }
  if(body.action==='graph_memory_revoke'){exact(body,['action','memoryId']);return rpc('memory_revoke',{memoryId:identifier(body.memoryId)});}
  return reject('INVALID_INPUT');
 }catch(e){return factoryError(e);}
}
