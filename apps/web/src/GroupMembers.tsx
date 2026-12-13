import {useEffect,useRef,useState} from 'react';
import {readableError,rpc} from './backend';

type Roster={members:{id:string;name:string;role:'member'|'owner'}[];incoming:boolean};

export function GroupMembers({groupId,userId,online,onChange}:{
 groupId:string;userId:string;online:boolean;onChange:()=>Promise<void>;
}){
 const [roster,setRoster]=useState<Roster>();
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const request=(action:string,target:string|null=null)=>rpc<Roster>('ifwee_group_governance',
  {p_group:groupId,p_action:action,p_target:target});
 useEffect(()=>{
  let active=true;
  if(online)void rpc<Roster>('ifwee_group_governance',{p_group:groupId,p_action:'members',p_target:null})
   .then(data=>{if(active){setRoster(data);setError('');}},err=>{if(active){setRoster(undefined);setError(readableError(err));}});
  return()=>{active=false;};
 },[groupId,online]);
 async function run(action:string,target?:string){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setError('');setStatus('');
  try{
   if(action!=='members')await request(action,target??null);
   const updated=await request('members');
   setRoster(updated);
   if(action==='accept'||action==='remove')await onChange();
   if(action==='transfer')setStatus('已提出移交，對方可在 24 小時內於此群組設定接受。');
   if(action==='cancel')setStatus('已取消移交邀請。');
  }catch(error){setError(readableError(error));}
  finally{lock.current=false;setBusy(false);}
 }
 const owner=roster?.members.some(member=>member.id===userId&&member.role==='owner');
 const disabled=busy||!online;
 return <section>
  <div className="section-head"><h3>成員</h3><button className="text-button" disabled={disabled} onClick={()=>void run('members')}>更新成員</button></div>
  {roster?.incoming&&<button disabled={disabled} onClick={()=>{
   if(window.confirm('接受後，你將成為群組管理者。確定接受？'))void run('accept');
  }}>接受群主移交</button>}
  {owner&&<button className="text-button" disabled={disabled} onClick={()=>void run('cancel')}>取消移交邀請</button>}
  {roster&&<ul className="groups">{roster.members.map(member=><li key={member.id}>
   <span>{member.name} · {member.id.slice(0,8)} · {member.role==='owner'?'群主':'成員'}</span>
   {owner&&member.id!==userId&&<div className="inline">
    <button className="text-button" disabled={disabled} onClick={()=>{
     if(window.confirm(`邀請「${member.name}」接任群主？`))void run('transfer',member.id);
    }}>提出移交</button>
    <button className="text-button" disabled={disabled} onClick={()=>{
     if(window.confirm(`確定移除「${member.name}」的群組存取權？`))void run('remove',member.id);
    }}>移除成員</button>
   </div>}
  </li>)}</ul>}
  {status&&<p role="status">{status}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
