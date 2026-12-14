import {prepareGraphCandidate,reviewCandidate} from '../batch-factory/card-factory.ts';
import {prepareTypedCandidate,reviewTypedCandidate} from '../batch-factory/typed-factory.ts';
import {id,invalid,keys} from './cooperation-command.ts';
import {validateTypedPublication} from './typed-host.ts';

type Obj=Record<string,unknown>;
type RPC=(name:string,args:Obj)=>Promise<unknown>;
const object=(value:unknown):value is Obj=>!!value&&typeof value==='object'&&!Array.isArray(value);
const provenanceHash=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);

function parse(value:unknown){
 if(typeof value!=='string')return invalid();
 return JSON.parse(value) as unknown;
}

export async function handleFactoryFunction(actor:string,body:Obj,rpc:RPC){
 keys(body,['action','kind','operation','candidateId','payload']);
 const {kind,operation,payload}=body;
 if((kind!=='graph'&&kind!=='typed')||typeof operation!=='string'||
  !['stage','attest','approve','revoke','evidence'].includes(operation)||!object(payload))return invalid();
 const candidateId=id(body.candidateId);
 const call=(args:Obj|null)=>rpc('ifwee_factory_function',{
  p_actor:actor,p_kind:kind,p_action:operation,p_candidate:candidateId,p_payload:args,
 });
 if(operation==='revoke'||operation==='evidence')return call(payload);
 // Check capability before spending CPU on validation. SQL repeats this check in the write transaction.
 const authorization=await call(null) as {spec?:Parameters<typeof validateTypedPublication>[0]};
 let checked:Obj;
 try{
  if(operation==='stage'){
   keys(payload,['source']);
   const source=parse(payload.source);
   const prepared=kind==='graph'?await prepareGraphCandidate(source):await prepareTypedCandidate(source);
   checked={source:payload.source,prepared};
  }else if(operation==='attest'){
   keys(payload,['source','manifest',...(kind==='typed'?['oracle']:[])]);
   const source=parse(payload.source);
   const result=kind==='graph'?await reviewCandidate(source):await reviewTypedCandidate(source,parse(payload.oracle));
   checked={...payload,result};
  }else if(kind==='typed'){
   keys(payload,['sourceHash','contentHash','evidenceHash','scope','labels','reviewedOutputs','privacyArtifactHash']);
   if(!authorization.spec||!provenanceHash(payload.privacyArtifactHash))return invalid();
   validateTypedPublication(authorization.spec,payload.labels,payload.reviewedOutputs);
   checked=payload;
  }else{
   keys(payload,['sourceHash','contentHash','evidenceHash','scope']);
   checked=payload;
  }
 }catch{return invalid();}
 return call(checked);
}
