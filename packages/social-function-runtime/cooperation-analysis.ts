import {compileResourceIdea} from '../cooperation-intelligence/promise-semantics.ts';
import {id,integer,invalid,keys} from './cooperation-command.ts';

type Source = {id:string;body:string};
type Draft = {
 schemaVersion:1;
 goalDraft:{kind:'resource';name:string;amount:number}|
  {kind:'activity';totalCost:number;minParticipants:number;maxParticipants:number};
 evidence:{messageId:string;start:number;end:number};
 unknowns:('participants'|'deadline'|'successCriteria')[];
};
export type AnalysisView = {
 jobId:string;
 draftVersion:number;
 status:'pending'|'disabled'|'ready'|'unrecognized'|'revoked'|'expired';
 result?:Draft|null;
};
type RPC=(name:string,args:Record<string,unknown>)=>Promise<unknown>;

function localDraft(source:readonly Source[]):Draft|null {
 const candidates=source.flatMap(message=>{
  const parsed=compileResourceIdea(message.body);
  if(parsed.status==='understood')return [{
   goalDraft:parsed.goal as Draft['goalDraft'],
   evidence:{messageId:message.id,start:parsed.span[0],end:parsed.span[1]},
  }];
  const activity=/^\s*([0-9０-９]+)\s*(?:位|人)\s*([\p{L}]{1,30})[，,、]\s*(?:總費用|總價|全部費用)\s*([0-9０-９]+)\s*元[。]?\s*$/u.exec(message.body);
  if(!activity||/(?:不|拒絕|取消|或|如果|是否)/u.test(activity[2]!))return [];
  const minParticipants=Number(activity[1]!.normalize('NFKC'));
  const totalCost=Number(activity[3]!.normalize('NFKC'));
  if(!Number.isSafeInteger(minParticipants)||minParticipants<2||minParticipants>200||
     !Number.isSafeInteger(totalCost)||totalCost<0||totalCost>1_000_000_000)return [];
  const goalDraft:Draft['goalDraft']={kind:'activity',minParticipants,maxParticipants:minParticipants,totalCost};
  return [{goalDraft,evidence:{messageId:message.id,start:0,end:message.body.length}}];
 });
 const first=candidates[0];
 if(!first||candidates.some(candidate=>JSON.stringify(candidate.goalDraft)!==JSON.stringify(first.goalDraft)))return null;
 return {schemaVersion:1,...first,unknowns:['participants','deadline','successCriteria']};
}

export async function handleCooperationAnalysis(actor:string,body:Record<string,unknown>,rpc:RPC):Promise<AnalysisView>{
 const groupId=id(body.groupId),jobId=id(body.jobId);
 const base=['action','groupId','jobId'];
 const call=(action:string,additional:Record<string,unknown>={})=>
  rpc('ifwee_cooperation_analysis',{p_actor:actor,p_action:action,p_args:{groupId,jobId,...additional}}) as
   Promise<AnalysisView & {source?:Source[]}>;
 if(body.action==='cooperation_analysis_start'){
  keys(body,[...base,'draftId','draftVersion','provider','selection','consent']);
  if((body.provider!=='local'&&body.provider!=='gemini')||body.consent!==true||
   !Array.isArray(body.selection)||body.selection.length<1||body.selection.length>8)return invalid();
  const selection=body.selection.map(raw=>{
   const row=keys(raw,['id','hash']);
   if(typeof row.hash!=='string'||!/^[a-f0-9]{64}$/.test(row.hash))return invalid();
   return {id:id(row.id),hash:row.hash};
  });
  return call('start',{draftId:id(body.draftId),draftVersion:integer(body.draftVersion,1,2147483647),
   provider:body.provider,selection,consent:true});
 }
 keys(body,base);
 if(body.action==='cooperation_analysis_revoke')return call('revoke');
 if(body.action!=='cooperation_analysis_status')return invalid();
 const {source,...snapshot}=await call('read');
 if(snapshot.status!=='pending'||!source)return snapshot;
 return call('publish',{result:localDraft(source)});
}
