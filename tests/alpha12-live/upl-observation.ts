// Verifier-side decoding only. The browser's observed read is always required.
// A delta is not a full actor-authorized view; obtain a separately measured
// snapshot from the same actor and scope, never replay a write.
type Wire={kind?:string;version?:number;rows?:unknown[];view?:{revision:number;stream?:{seq:number;rosterRevision?:string}};seq?:number;
 fromSeq?:number;fromRevision?:number;stream?:{seq:number;rosterRevision?:string};rosterRevision?:string;common?:{revision?:number};actor?:unknown};
type Payload={action?:string;groupId?:string;roundId?:string;syncVersion?:number;after?:{seq?:number;revision?:number;rosterRevision?:string}|null};
type Reply={json():Promise<unknown>;status():number;ok():boolean;dispose():Promise<void>};
type Hooks={headers:()=>Promise<Record<string,string>>;
 post:(payload:Record<string,unknown>,headers:Record<string,string>)=>Promise<Reply>;
 record:(event:'attempt'|'response'|'transport-failed',status?:number)=>void};
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function unpackSnapshot(action:string,data:unknown){
 if(!obj(data)||data.kind!=='snapshot')throw Error('UPL_ORACLE_SNAPSHOT_REQUIRED');
 const wire=data as Wire;
 if(action==='cooperation_list'){
  if(wire.version!==1||!Array.isArray(wire.rows)||!integer(wire.seq))
   throw Error('UPL_PROPOSAL_SNAPSHOT_INVALID');
  return {value:wire.rows,seq:wire.seq};
 }
 if(wire.version!==2||!obj(wire.view)||!integer(wire.view.revision)||!obj(wire.view.stream)||!integer(wire.view.stream.seq))
  throw Error('UPL_ROUND_SNAPSHOT_INVALID');
 return {value:wire.view,seq:wire.view.stream.seq};
}
export async function readUplObservation(data:unknown,payload:Payload,action:string,hooks:Hooks):Promise<unknown>{
 if(action!=='cooperation_list'&&action!=='cooperation_round_get'||payload?.syncVersion!==2)return data;
 if(payload.action!==action||!uuid.test(payload.groupId??'')||(action==='cooperation_round_get'&&!uuid.test(payload.roundId??'')))
  throw Error('UPL_ORACLE_SCOPE_INVALID');
 if(!obj(data))throw Error('UPL_READ_ENVELOPE_INVALID');
 const wire=data as Wire;
 if(wire.kind==='snapshot')return unpackSnapshot(action,wire).value;
 const list=action==='cooperation_list';
 const seq=list?wire.seq:wire.stream?.seq;
 const after=payload.after;
 if(wire.kind!=='delta'||wire.version!==(list?1:2)||!integer(seq)||!integer(wire.fromSeq)||seq<wire.fromSeq||
  !after||wire.fromSeq!==after.seq||
  (list?!Array.isArray(wire.rows)||wire.rosterRevision!==after.rosterRevision:
   !obj(wire.common)||!obj(wire.actor)||!integer(wire.fromRevision)||wire.fromRevision!==after.revision||
   !integer(wire.common.revision)||wire.common.revision<wire.fromRevision||wire.stream?.rosterRevision!==after.rosterRevision))
  throw Error('UPL_DELTA_INVALID');
 const headers=await hooks.headers();
 if(!headers.authorization?.startsWith('Bearer ')||!headers.apikey)throw Error('UPL_ORACLE_AUTH_MISSING');
 if(headers['x-ifwee-upl']!=='2')throw Error('UPL_ORACLE_PROTOCOL_MISSING');
 const safeHeaders={authorization:headers.authorization,apikey:headers.apikey,'content-type':'application/json','x-ifwee-upl':headers['x-ifwee-upl']};
 const snapshotPayload={action,groupId:payload.groupId,...(list?{}:{roundId:payload.roundId}),syncVersion:2,after:null};
 hooks.record('attempt');
 let result:Reply;
 try{result=await hooks.post(snapshotPayload,safeHeaders);}
 catch{hooks.record('transport-failed');throw Error('UPL_ORACLE_TRANSPORT');}
 try{
  hooks.record('response',result.status());
  const reply=await result.json();
  if(!result.ok()||!obj(reply)||reply.ok!==true)throw Error('UPL_ORACLE_HTTP_'+result.status());
  const full=unpackSnapshot(action,reply.data);
  if(full.seq<seq)throw Error('UPL_ORACLE_SEQUENCE_REGRESSION');
  return full.value;
 }finally{await result.dispose();}
}
