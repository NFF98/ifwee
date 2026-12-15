export type AdmissionLane='runtime'|'solver'|'factory';
export type AdmissionCategory='read'|'foreground_read'|'write';
const actions=new Map<string,{lane:AdmissionLane;category:AdmissionCategory}>();
function register(lane:AdmissionLane,category:AdmissionCategory,names:readonly string[]){
 for(const name of names)actions.set(name,{lane,category});
}
register('runtime','read',['catalog','get','typed_catalog','typed_get','cooperation_list']);
register('runtime','foreground_read',['cooperation_members','cooperation_check_goal']);
register('runtime','write',['create','create_derived','command','typed_create','typed_command',
 'cooperation_propose','cooperation_respond','cooperation_cancel']);
register('solver','read',['cooperation_round_get']);
register('solver','write',['cooperation_round_input','cooperation_round_answer','cooperation_round_defer',
 'cooperation_round_select','cooperation_round_confirm','cooperation_round_refuse',
 'cooperation_round_fulfill','cooperation_round_dispute','cooperation_round_reward']);
register('factory','read',['graph_catalog','graph_get','graph_batch_list','graph_memory_list','cooperation_analysis_status']);
register('factory','foreground_read',['graph_session']);
register('factory','write',['graph_start','graph_start_reviewed','graph_start_job','graph_answer','graph_revise_slot','graph_create',
 'graph_command','graph_batch_submit','graph_memory_save','graph_memory_revoke',
 'cooperation_analysis_start','cooperation_analysis_revoke','factory_discovery','factory_function']);

const factoryOperations=new Set(['stage','attest','approve','revoke','evidence']);
const inputModes=new Set(['private','share','withdraw']);
const legacyEvents=new Set(['join_function','submit_entry','save_my_condition','request_solve','configure_activity','confirm_revision','decline']);

export function describeRequest(body:Record<string,unknown>){
 const action=typeof body.action==='string'&&actions.has(body.action)?body.action:'unknown';
 const known=actions.get(action);
 const lane:AdmissionLane=known?.lane??'runtime';
 let category:AdmissionCategory=known?.category??'read';
 let variant:string|undefined;
 if(action==='cooperation_respond'&&(body.decision==='accept'||body.decision==='decline'))variant=body.decision;
 if(action==='cooperation_round_input'&&typeof body.mode==='string'&&inputModes.has(body.mode))variant=body.mode;
 if((action==='factory_discovery'||action==='factory_function')&&typeof body.operation==='string'&&factoryOperations.has(body.operation)){
  variant=body.operation;
  if(variant==='evidence')category='foreground_read';
 }
 if(action==='command'&&typeof body.command==='object'&&body.command!==null&&'eventType' in body.command){
  const event=body.command.eventType;
  if(typeof event==='string'&&legacyEvents.has(event))variant=event;
 }
 return {action,lane,category,variant};
}

export const runtimeRpcs:ReadonlySet<string>=new Set([
 'ifwee_runtime_catalog','ifwee_runtime_create','ifwee_runtime_create_derived','ifwee_runtime_load','ifwee_runtime_commit',
 'ifwee_graph_factory','ifwee_graph_batch','ifwee_typed_runtime','ifwee_cooperation','ifwee_cooperation_snapshot',
 'ifwee_cooperation_round','ifwee_round_preview','ifwee_cooperation_analysis','ifwee_factory_discovery','ifwee_factory_function',
]);
export type QueueReason='admitted'|'queue_timeout'|'queue_cancelled'|'queue_capacity'|'token_bucket';
export type QueueSample={reason:QueueReason;active:number;activeLimit:number;groupActive:number;groupLimit:number;waiting:number};
export type PreviewEvent='hit'|'pending'|'claim'|'published'|'fenced'|'unavailable';
export type RuntimeSample=ReturnType<typeof describeRequest>&{
 authMs:number;auth:'skipped'|'accepted'|'rejected'|'error';admissionMs:number;queue?:QueueSample;
 processingMs:number;dbMs:number;dbCalls:number;db:Record<string,{calls:number;failed:number;ms:number}>;
 preview:Partial<Record<PreviewEvent,number>>;totalMs:number;status:number;
};
