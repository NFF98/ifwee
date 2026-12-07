// Authenticated graph factory service boundary. No browser supplied state/actor/approval/library.
import {beginProduction,answerProduction,currentSession,previewProduction,createApprovedInstance,loadApprovedRegistry,type ProductionSession} from '../batch-factory/card-factory.ts';
import {readGraphProjection,executeGraph,type GraphInstance,validateGraphSpec} from './graph.ts';
import type {RuntimeDependencies} from './server.ts';
type Obj=Record<string,unknown>;
type Context=Parameters<typeof beginProduction>[3];
type Library=Parameters<typeof loadApprovedRegistry>[0];
type Memory=Parameters<typeof beginProduction>[2];
type Loaded={context:Context;library:Library;memory:Memory;token:string;session?:ProductionSession;state?:GraphInstance;instanceId?:string|null;previewHash?:string|null};
const reject=(code:string):never=>{throw Error(code);};
const rec=(x:unknown):x is Obj=>typeof x==='object'&&x!==null&&!Array.isArray(x);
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
 // Do not return internal request, memory, state, candidate set, or approvals.
 return {sessionId:id,revision:s.revision,hash:s.hash,status:s.status,question:q?{id:q.id,kind:q.kind,label:q.label,options:q.options.map(o=>({id:o.id,label:o.label})),...(q.min===undefined?{}:{min:q.min}),...(q.max===undefined?{}:{max:q.max})}:null,preview:p?{hash:p.hash,values:p.values,deadline:p.deadline,sources:p.sources,summary:p.summary}:null};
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
  if(body.action==='graph_catalog'){exact(body,['action','groupId']);return rpc('catalog',{groupId:identifier(body.groupId)});}
  if(body.action==='graph_start'){
   exact(body,['action','groupId','sessionId','intent']);
   const groupId=identifier(body.groupId),sessionId=identifier(body.sessionId),x=await load('context',{groupId});
   const s=await beginProduction(body.intent,x.library,x.memory,x.context);
   await rpc('session_start',{groupId,sessionId,token:x.token,session:s});
   return publicSession(sessionId,s,x.library,x.memory,x.context);
  }
  if(body.action==='graph_session'||body.action==='graph_answer'||body.action==='graph_create'){
   exact(body,body.action==='graph_session'?['action','sessionId']:body.action==='graph_answer'?['action','sessionId','answer']:['action','sessionId','instanceId','previewHash']);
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
   if(body.action==='graph_answer'){
    const next=await answerProduction(x.session,body.answer,x.library,x.memory,x.context);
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
   if(body.action==='graph_get')return {id:state.id,groupId:state.groupId,deadline:state.deadline,projection:readGraphProjection(state,x.context)};
   const next=executeGraph(state,body.command,x.context);
   if(!next.ok)return reject(next.code==='REVOKED'?'TEMPLATE_REVOKED':next.code);
   if(!next.replayed)await rpc('instance_commit',{instanceId,token:x.token,expectedRevision:state.revision,state:next.state});
   return {revision:next.state.revision,replayed:next.replayed,projection:next.projection};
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
