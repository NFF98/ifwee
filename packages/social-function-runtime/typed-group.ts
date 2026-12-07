// Caller supplies authenticated context and trusted stored state.
import {planTypedProduction,projectReviewedTypedOutputs} from '../batch-factory/typed-factory.ts';
import {evaluateBoundLogic} from './logic-bindings.ts';
type Registry=Parameters<typeof planTypedProduction>[1];
type Policy=Parameters<typeof planTypedProduction>[2];
type Port={id:string;kind:string;unit:string|null};
type Context={actor:string;groupId:string;members:string[];now:number};
type State={groupId:string;members:string[];deadline:number;revision:number;signature:unknown;hash:string;owners:Record<string,string>;ports:Port[];values:Record<string,unknown>;sharing:Record<string,true>};
const fail=(s:string):never=>{throw Error(s);};
const obj=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const nat=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
function context(c:Context){
 if(!uuid(c.actor)||!uuid(c.groupId)||!Array.isArray(c.members)||c.members.length<1||c.members.length>12||!c.members.every(uuid)||new Set(c.members).size!==c.members.length||!c.members.includes(c.actor)||!nat(c.now))return fail('FORBIDDEN');
}
function access(s:State,c:Context){
 context(c);
 if(s.groupId!==c.groupId||s.members.length!==c.members.length||!s.members.every(m=>c.members.includes(m)))return fail('FORBIDDEN_OR_ROSTER_CHANGED');
 if(c.now>=s.deadline)return fail('EXPIRED');
}
function verifyPolicy(c:Context,p:Policy){if(p.now!==c.now)return fail('STALE_POLICY');}
function getPorts(signature:unknown):Port[]{
 if(!obj(signature)||!Array.isArray(signature.inputs))return fail('INVALID_SIGNATURE');
 return structuredClone(signature.inputs) as Port[];
}
// Owner mapping, group scope and deadline are chosen by the authenticated host AFTER explicit review.
// This function must never be fed unreviewed client config as trusted parameters.
export async function createTypedGroupState(signature:unknown,selectedHash:string,owners:unknown,deadline:number,c:Context,registry:Registry,policy:Policy):Promise<State>{
 context(c);verifyPolicy(c,policy);
 if(!nat(deadline)||deadline<=c.now)return fail('INVALID_DEADLINE');
 const plan=await planTypedProduction(signature,registry,policy);
 if(!plan.matches.includes(selectedHash))return fail('UNAPPROVED_SELECTION');
 const ports=getPorts(signature);
 if(!obj(owners)||Object.keys(owners).length!==ports.length)return fail('INVALID_OWNERS');
 const mapping:Record<string,string>={};
 for(const p of ports){const owner=owners[p.id];if(!Object.hasOwn(owners,p.id)||!uuid(owner)||!c.members.includes(owner))return fail('INVALID_OWNERS');mapping[p.id]=owner;}
 return {groupId:c.groupId,members:[...c.members].sort(),deadline,revision:0,signature:structuredClone(signature),hash:selectedHash,owners:mapping,ports,values:{},sharing:{}};
}
// Host must persist returned state via compare-and-swap, never accept client-provided state.
export async function submitTypedGroupValue(s:State,command:unknown,c:Context,registry:Registry,policy:Policy):Promise<State>{
 access(s,c);verifyPolicy(c,policy);
 const withdraw=exact(command,['portId','expectedRevision','withdrawSharing'])&&command.withdrawSharing===true;
 const submit=exact(command,['portId','value','expectedRevision','consentToGroupResult'])&&typeof command.consentToGroupResult==='boolean';
 if((!withdraw&&!submit)||!obj(command)||typeof command.portId!=='string')return fail('INVALID_COMMAND');
 if(command.expectedRevision!==s.revision)return fail('REVISION_CONFLICT');
 const p=s.ports.find(x=>x.id===command.portId);
 if(!p||s.owners[p.id]!==c.actor)return fail('FORBIDDEN_PORT');
 const plan=await planTypedProduction(s.signature,registry,policy);
 if(!plan.matches.includes(s.hash))return fail('UNAPPROVED_SELECTION');
 if(s.revision>=Number.MAX_SAFE_INTEGER)return fail('INVALID_VALUE');
 const next=structuredClone(s);
 next.revision++;
 next.sharing??={};
 delete next.sharing[p.id];
 if(withdraw)return next;
 if(!obj(command.value)||command.value.kind!==p.kind)return fail('INVALID_VALUE');
 const normalized=evaluateBoundLogic({version:'0.1',inputs:{[p.id]:command.value},graph:[],outputs:[p.id]},{[p.id]:{unit:p.unit,source:p.id}})[p.id];
 if(!normalized)return fail('INVALID_VALUE');
 next.values[p.id]={kind:normalized.kind,value:normalized.value};
 if(command.consentToGroupResult===true)next.sharing[p.id]=true;
 return next;
}
// Read only group-authorized results. No raw submissions, owner IDs or lineage in projection.
// Missing inputs are never treated as zero, false or an empty set.
export async function readTypedGroup(s:State,c:Context,registry:Registry,policy:Policy,reviewedOutputs:readonly string[]=[]){
 access(s,c);verifyPolicy(c,policy);
 const plan=await planTypedProduction(s.signature,registry,policy);
 if(!plan.matches.includes(s.hash))return fail('UNAPPROVED_SELECTION');
 const missing=s.ports.filter(p=>!Object.hasOwn(s.values,p.id));
 const common={revision:s.revision,total:s.ports.length,submitted:s.ports.length-missing.length,myPending:missing.filter(p=>s.owners[p.id]===c.actor).map(p=>p.id)};
 if(missing.length)return {...common,status:'awaiting_inputs' as const,results:null};
 const sharedInputs=Object.fromEntries(s.ports.filter(p=>s.sharing?.[p.id]===true).map(p=>[p.id,s.values[p.id]]));
 const results=await projectReviewedTypedOutputs(s.signature,s.hash,registry,policy,sharedInputs,reviewedOutputs);
 if(!Object.keys(results).length)return {...common,status:'withheld' as const,results:null};
 return {...common,status:'ready_for_review' as const,results};
}
