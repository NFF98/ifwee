import {useEffect,useRef,useState,type FormEvent} from 'react';
import {readableError,rpc} from './backend';

type Contact={id:string;name:string;status:'pending'|'accepted'|'rejected'|'removed';incoming:boolean;directGroup:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function Contacts({userId,online,close,openDirect}:{userId:string;online:boolean;close:()=>void;openDirect:(id:string)=>Promise<void>}){
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [id,setId]=useState('');
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const disabled=busy||!online;
 useEffect(()=>{
  let active=true;
  if(online)void rpc<Contact[]>('ifwee_friendship',{p_action:'list',p_target:null})
   .then(value=>{if(active)setContacts(value);},error=>{if(active)setStatus(readableError(error));});
  return()=>{active=false;};
 },[online]);
 async function action(name:string,target:string|null){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setStatus('');
  try{
   if(name!=='list'){
    const result=await rpc<{groupId?:string}>('ifwee_friendship',{p_action:name,p_target:target});
    if(result.groupId){await openDirect(result.groupId);return;}
    if(name==='invite'){setId('');setStatus('好友邀請已處理。');}
   }
   setContacts(await rpc<Contact[]>('ifwee_friendship',{p_action:'list',p_target:null}));
  }catch(error){setStatus(readableError(error));}
  finally{lock.current=false;setBusy(false);}
 }
 function invite(event:FormEvent){
  event.preventDefault();
  if(uuid.test(id.trim()))void action('invite',id.trim());
 }
 return <section className="panel">
  <button type="button" className="text-button" disabled={busy} onClick={close}>‹ 群組</button>
  <h1>好友</h1>
  <p>將自己的成員識別碼分享給想加入的好友。</p>
  <p><code>{userId}</code></p>
  <form onSubmit={invite}>
   <label>對方的成員識別碼<input value={id} maxLength={36} required onChange={event=>setId(event.target.value)}/></label>
   <button disabled={disabled||!uuid.test(id.trim())}>送出好友邀請</button>
   <button type="button" className="text-button" disabled={disabled||!uuid.test(id.trim())} onClick={()=>void action('unblock',id.trim())}>解除對此成員的封鎖</button>
  </form>
  <button type="button" className="text-button" disabled={disabled} onClick={()=>void action('list',null)}>更新好友</button>
  <ul className="groups">{contacts.map(contact=><li key={contact.id}>
   <strong>{contact.name}</strong> · {contact.id.slice(0,8)}
   {contact.status==='pending'&&<p>{contact.incoming?'收到好友邀請':'等待對方回覆'}</p>}
   {contact.status==='pending'&&contact.incoming&&<div className="inline">
    <button disabled={disabled} onClick={()=>void action('accept',contact.id)}>接受</button>
    <button className="text-button" disabled={disabled} onClick={()=>void action('reject',contact.id)}>拒絕</button>
   </div>}
   {contact.status==='accepted'&&<div className="inline">
    <button disabled={disabled} onClick={()=>void action('direct',contact.id)}>開啟私聊</button>
    <button className="text-button" disabled={disabled} onClick={()=>{
     if(window.confirm('確定結束好友關係及私聊？聊天歷史會保留。'))void action('remove',contact.id);
    }}>解除好友</button>
   </div>}
   {contact.status!=='accepted'&&contact.directGroup&&<button className="text-button" disabled={disabled}
    onClick={()=>void openDirect(contact.directGroup!)}>查看私聊歷史</button>}
   <button className="text-button" disabled={disabled} onClick={()=>{
    if(window.confirm('確定封鎖這位成員的好友邀請及私聊？'))void action('block',contact.id);
   }}>封鎖</button>
  </li>)}</ul>
  {status&&<p role="status">{status}</p>}
 </section>;
}
