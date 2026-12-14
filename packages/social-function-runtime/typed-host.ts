import {compileTypedResult} from '../a2ui-adapter/typed-result.ts';
import {createTypedGroupState,readTypedGroup,submitTypedGroupValue} from './typed-group.ts';
import type {RuntimeDependencies} from './server.ts';

type Obj=Record<string,unknown>;
type State=Awaited<ReturnType<typeof createTypedGroupState>>;
type Labels=Parameters<typeof compileTypedResult>[2]&{inputs:Record<string,string>};
export type TypedInput=State['ports'][number]&{label:string;options:{id:string;label:string}[];unitLabel:string|null;value:unknown;shared:boolean};
export type TypedSnapshot={id:string;groupId:string;revision:number;title:string;wire:unknown;own:TypedInput[]};
export type TypedCatalog={
 canCreate:boolean;members:string[];
 templates:{hash:string;ports:State['ports'];labels:Labels}[];
 instances:{id:string;title:string;revision:number}[];
};
type Loaded={
 state:State; members:string[]; roster:string; now:number;
 hash:string; spec:{functionKey:string;inputs:State['ports'];outputs:State['ports']};
 reviewer:string; approvedAt:number; labels:Labels; reviewedOutputs:string[];
 prior:null|{actor:string;hash:string;revision:number};
};
const fail=(code:string):never=>{throw Error(code);};
const obj=(x:unknown):x is Obj=>!!x&&typeof x==='object'&&!Array.isArray(x);
const nat=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const uuid=(x:unknown):string=>typeof x==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x)?x.toLowerCase():fail('INVALID_INPUT');
const safeLabel=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=100&&!/[<>\x00-\x1f\x7f]/.test(x);
function exact(o:Obj,keys:string[]){
 if(Object.keys(o).length!==keys.length||!keys.every(key=>Object.hasOwn(o,key)))fail('INVALID_INPUT');
}
function ownLabel(labels:Record<string,string>,key:string){
 if(!obj(labels)||!Object.hasOwn(labels,key)||!safeLabel(labels[key]))return fail('INVALID_INPUT');
 return labels[key]!;
}
function optionsFor(labels:Labels,unit:string){
 const options=obj(labels.options)&&Object.hasOwn(labels.options,unit)?labels.options[unit]:undefined;
 if(!obj(options)||Object.keys(options).length<1||Object.keys(options).length>64)return fail('INVALID_INPUT');
 return Object.keys(options).sort().map(id=>{
  if(!/^[a-z][a-z0-9_]{0,47}$/.test(id)||['constructor','prototype'].includes(id))return fail('INVALID_INPUT');
  return {id,label:ownLabel(options,id)};
 });
}
function reviewedInputs(s:Pick<Loaded,'labels'>,ports:State['ports']){
 return ports.map(port=>({
  ...port,label:ownLabel(s.labels.inputs,port.id),
  options:port.kind==='set'?optionsFor(s.labels,port.unit!):[],
  unitLabel:port.kind==='integer'?ownLabel(s.labels.units,port.unit!):null,
 }));
}
function verifyReview(s:Pick<Loaded,'labels'|'reviewedOutputs'|'spec'>){
 if(!safeLabel(s.labels?.title)||!Array.isArray(s.reviewedOutputs)||!s.reviewedOutputs.length||
 new Set(s.reviewedOutputs).size!==s.reviewedOutputs.length||!s.reviewedOutputs.every(id=>s.spec.outputs.some(port=>port.id===id)))fail('TEMPLATE_REVOKED');
 for(const port of s.spec.outputs.filter(port=>s.reviewedOutputs.includes(port.id))){
  ownLabel(s.labels.outputs,port.id);
  if(port.kind==='set')optionsFor(s.labels,port.unit!);
  if(port.kind==='integer')ownLabel(s.labels.units,port.unit!);
 }
}
export function validateTypedPublication(spec:Loaded['spec'],labels:unknown,reviewedOutputs:unknown){
 if(!obj(labels)||!Array.isArray(reviewedOutputs))return fail('INVALID_INPUT');
 exact(labels,['title','inputs','outputs','units','options']);
 const ports=[...spec.inputs,...spec.outputs.filter(port=>reviewedOutputs.includes(port.id))];
 const required={inputs:spec.inputs.map(port=>port.id),outputs:reviewedOutputs,
  units:[...new Set(ports.filter(port=>port.kind==='integer').map(port=>port.unit!))],
  options:[...new Set(ports.filter(port=>port.kind==='set').map(port=>port.unit!))]};
 for(const [field,ids] of Object.entries(required)){
  const entries=labels[field];
  if(!obj(entries))return fail('INVALID_INPUT');
  exact(entries,ids);
 }
 const reviewed={spec,labels:labels as Labels,reviewedOutputs};
 verifyReview(reviewed);
 reviewedInputs(reviewed,spec.inputs);
}
async function fingerprint(command:unknown[]){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(command)));
 return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
}

export async function handleTypedAction(actor:string,body:Obj,deps:RuntimeDependencies){
 const rpc=(action:string,args:Obj)=>deps.rpc('ifwee_typed_runtime',{p_actor:actor,p_action:action,p_args:args});
 if(body.action==='typed_catalog'){
  exact(body,['action','groupId']);
  return rpc('catalog',{groupId:uuid(body.groupId)});
 }
 if(body.action==='typed_create'){
  exact(body,['action','instanceId','groupId','hash','owners','deadline','confirmed']);
  const instanceId=uuid(body.instanceId),groupId=uuid(body.groupId);
  if(body.confirmed!==true||!nat(body.deadline)||body.deadline>8640000000000000||typeof body.hash!=='string'||!/^[0-9a-f]{64}$/.test(body.hash))return fail('INVALID_INPUT');
  const s=await rpc('prepare',{groupId,hash:body.hash}) as Loaded;
  verifyReview(s);
  const {functionKey,inputs,outputs}=s.spec;
  reviewedInputs(s,inputs);
  const context={actor,groupId,members:s.members,now:s.now};
  const registry=[{spec:s.spec,approval:{hash:s.hash,reviewerId:s.reviewer,approvedAt:s.approvedAt,scope:'global' as const}}];
  const state=await createTypedGroupState({functionKey,inputs,outputs},s.hash,body.owners,body.deadline,context,registry,{reviewers:[s.reviewer],now:s.now});
  return rpc('create',{groupId,instanceId,hash:s.hash,roster:s.roster,state});
 }
 const instanceId=uuid(body.instanceId);
 let operationId:string|null=null,command:Obj|null=null,commandHash:string|null=null;
 if(body.action==='typed_get')exact(body,['action','instanceId']);
 else if(body.action==='typed_command'&&obj(body.command)){
  exact(body,['action','instanceId','command']);
  const {operationId:op,...input}=body.command;
  if(typeof input.portId!=='string'||!nat(input.expectedRevision))return fail('INVALID_INPUT');
  operationId=uuid(op);
  if(input.withdrawSharing===true){
   exact(input,['portId','expectedRevision','withdrawSharing']);
   commandHash=await fingerprint(['withdraw',input.portId,input.expectedRevision]);
  }else{
   exact(input,['portId','expectedRevision','value','consentToGroupResult']);
   if(typeof input.consentToGroupResult!=='boolean'||!obj(input.value))return fail('INVALID_INPUT');
   exact(input.value,['kind','value']);
   commandHash=await fingerprint(['submit',input.portId,input.expectedRevision,input.value.kind,input.value.value,input.consentToGroupResult]);
  }
  command=input;
 }else return fail('INVALID_INPUT');

 const s=await rpc('load',{instanceId,operationId}) as Loaded;
 verifyReview(s);
 const context={actor,groupId:s.state.groupId,members:s.members,now:s.now};
 const registry=[{spec:s.spec,approval:{hash:s.hash,reviewerId:s.reviewer,approvedAt:s.approvedAt,scope:'global' as const}}];
 const policy={reviewers:[s.reviewer],now:s.now};
 const own=reviewedInputs(s,s.state.ports.filter(port=>s.state.owners[port.id]===actor));
 if(!command){
  const projection=await readTypedGroup(s.state,context,registry,policy,s.reviewedOutputs);
  let wire:null|ReturnType<typeof compileTypedResult>=null;
  try{wire=compileTypedResult(instanceId,projection,s.labels);}
  catch(e){if(!(e instanceof Error)||!['INVALID_TYPED_EXPERIENCE','UNSUPPORTED_SURFACE'].includes(e.message))throw e;}
  return {id:instanceId,groupId:s.state.groupId,revision:projection.revision,title:s.labels.title,wire,
   own:own.map(port=>({...port,value:s.state.values[port.id]??null,shared:s.state.sharing[port.id]===true}))} satisfies TypedSnapshot;
 }
 if(s.prior){
  if(s.prior.actor!==actor||s.prior.hash!==commandHash)return fail('OPERATION_CONFLICT');
  return {revision:s.prior.revision,replayed:true};
 }
 const port=own.find(port=>port.id===command.portId);
 if(!port)return fail('FORBIDDEN');
 if(port.kind==='set'&&obj(command.value)&&Array.isArray(command.value.value)&&
    !command.value.value.every(id=>port.options.some(option=>option.id===id)))return fail('INVALID_INPUT');
 const state=await submitTypedGroupValue(s.state,command,context,registry,policy);
 return rpc('commit',{instanceId,operationId,commandHash,expectedRevision:s.state.revision,portId:command.portId,state});
}
