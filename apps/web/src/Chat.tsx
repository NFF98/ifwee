import {useEffect,useRef,useState,type FormEvent} from 'react';
import {backend,messageApi,readableError,type Message} from './backend';
import {detectIntent,type Intent} from './intent';
import {FunctionCards} from './FunctionCards';

export interface PendingMessage {id:string;body:string}
const labels:Record<Intent,string>={activity:'條件式活動',challenge:'朋友運動挑戰'};
export function Chat({groupId,userId,online,pending,onPending}:{groupId:string;userId:string;online:boolean;pending:PendingMessage|null;onPending:(p:PendingMessage|null)=>void}){
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');
 const [sending,setSending]=useState(false);
 const [connected,setConnected]=useState(false);
 const [error,setError]=useState('');
 const [sendError,setSendError]=useState('');
 const [ready,setReady]=useState(false);
 const [enabled,setEnabled]=useState(true);
 const [dismissed,setDismissed]=useState('');
 const [manual,setManual]=useState(false);
 const [choice,setChoice]=useState<Intent|null>(null);
 const [functionSignal,setFunctionSignal]=useState(0);
 const cursor=useRef(0);
 const syncRef=useRef<()=>void>(()=>{});
 const sendLock=useRef(false);
 useEffect(()=>{
  if(!backend||!online){setConnected(false);return;}
  const client=backend;
  let alive=true, running=false, again=false;
  async function sync(){
   if(!alive)return;
   if(running){again=true;return;}
   running=true;
   try{
    do{
     again=false;
     let more=true;
     while(alive&&more){
      const page=await messageApi.list(groupId,cursor.current);
      if(!alive)return;
      if(page.hasMore&&page.nextCursor<=cursor.current)throw new Error('INVALID_CURSOR');
      cursor.current=page.nextCursor;
      setMessages(prev=>{
       const bySeq=new Map(prev.map(m=>[m.seq,m]));
       for(const m of page.messages)bySeq.set(m.seq,m);
       return [...bySeq.values()].sort((a,b)=>a.seq-b.seq);
      });
      more=page.hasMore;
     }
     setReady(true);setError('');
    }while(alive&&again);
   }catch(e){
    if(alive){setError(readableError(e));if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='42501'){cursor.current=0;setMessages([]);setReady(false);}}
   }finally{running=false;}
  }
  syncRef.current=()=>void sync();
  const channel=client.channel('group:'+groupId,{config:{private:true}})
   .on('broadcast',{event:'message'},()=>void sync())
   .on('broadcast',{event:'function'},()=>{if(alive)setFunctionSignal(n=>n+1);})
   .subscribe(status=>{
    if(!alive)return;
    setConnected(status==='SUBSCRIBED');
    if(status==='SUBSCRIBED'){void sync();setFunctionSignal(n=>n+1);}
   });
  void sync();
  const timer=window.setInterval(()=>void sync(),15000);
  const focus=()=>void sync();
  window.addEventListener('focus',focus);
  return()=>{alive=false;syncRef.current=()=>{};window.clearInterval(timer);window.removeEventListener('focus',focus);void client.removeChannel(channel);};
 },[groupId,online]);
 async function transmit(p:PendingMessage){
  if(!online||sendLock.current)return;
  sendLock.current=true;setSending(true);setSendError('');
  try{
   await messageApi.send(groupId,p.id,p.body);
   onPending(null);
   syncRef.current();
  }catch(e){setSendError(readableError(e));}
  finally{sendLock.current=false;setSending(false);}
 }
 function submit(e:FormEvent){
  e.preventDefault();
  if(pending||sendLock.current||!draft.trim())return;
  const p={id:crypto.randomUUID(),body:draft.trim()};
  onPending(p);setDraft('');
  if(online)void transmit(p);
 }
 const last=messages.at(-1);
 const suggested=enabled&&last&&last.id!==dismissed?detectIntent(last.body):null;
 return <section className="panel chat">
  <div className="section-head"><h2>聊天</h2><small role="status">{!online?'離線':connected?'即時已連線':'同步中／定期補回'}</small></div>
  {!ready&&<p className="small">尚未讀取訊息。</p>}
  {error&&<p role="alert" className="warning">{error} <button className="text-button" onClick={()=>syncRef.current()}>重試讀取</button></p>}
  <ol className="message-list" aria-label="聊天訊息" aria-live="polite">
   {messages.map(m=><li className={m.author_id===userId?'mine':'other'} key={m.id}><small>{m.author_id===userId?'你':'成員 '+m.author_id.slice(0,6)} · {new Date(m.created_at).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})}</small><p>{m.body}</p></li>)}
  </ol>
  {pending&&<div className="warning"><p>{pending.body}</p><small>{sending?'傳送中，尚未收到 ACK':sendError?'尚未確認送達：'+sendError:'待送／尚未收到 ACK'}</small><button disabled={!online||sending} onClick={()=>void transmit(pending)}>以相同識別碼重試</button></div>}
  <form className="inline" onSubmit={submit}><label className="sr-only" htmlFor="message-body">訊息</label><input id="message-body" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={4000} placeholder="輸入訊息"/><button disabled={!!pending||sending||!draft.trim()}>送出</button></form>
  <p className="small">成功存入伺服器不代表已讀。未送訊息暫存在本次登入的記憶體，重新整理或登出會清除。</p>
  {suggested&&<div className="notice"><p>建議：{labels[suggested]}</p><button onClick={()=>{setChoice(suggested);setManual(true);}}>查看功能</button><button className="text-button" onClick={()=>setDismissed(last!.id)}>忽略</button></div>}
  <div className="section-head"><button className="secondary" onClick={()=>{setChoice(null);setManual(!manual);}}>功能入口</button><label><input className="intent-toggle" type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> 本地建議</label></div>
  <FunctionCards groupId={groupId} userId={userId} online={online} signal={functionSignal} manual={manual} suggestion={choice}/>
 </section>;
}
