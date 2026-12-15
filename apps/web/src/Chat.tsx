import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {backend,messageApi,readableError,type Message} from './backend';
import type {ChatDraft} from './chat-draft';
import {CooperationProposals,type CooperationNotice,type ProposalSource} from './CooperationProposals';
import {FunctionCards} from './FunctionCards';
import {GraphFactoryChat} from './GraphFactoryChat';
import {TypedRuntimeChat} from './TypedRuntimeChat';
import {MessageTools} from './MessageTools';
import {readArchive,writeArchive,type FunctionPage,type FunctionNavigation} from './function-navigation';

export interface PendingMessage {id:string;body:string}

export function Chat({groupId,userId,online,pending,onPending}:{groupId:string;userId:string;online:boolean;pending:PendingMessage|null;onPending:(p:PendingMessage|null)=>void}){
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');
 const [sending,setSending]=useState(false);
 const [connected,setConnected]=useState(false);
 const [error,setError]=useState('');
 const [sendError,setSendError]=useState('');
 const [ready,setReady]=useState(false);
 const [selecting,setSelecting]=useState(false);
 const [selected,setSelected]=useState<string[]>([]);
 const [source,setSource]=useState<{id:string;draft:ChatDraft|null}|null>(null);
 const [graphSource,setGraphSource]=useState<{id:string;text:string}|null>(null);
 const [functionSignal,setFunctionSignal]=useState(0);
 const cooperationListener=useRef<((notice:CooperationNotice)=>void)|null>(null);
 const subscribeCooperation=useCallback((receive:(notice:CooperationNotice)=>void)=>{
  cooperationListener.current=receive;
  return ()=>{if(cooperationListener.current===receive)cooperationListener.current=null;};
 },[]);
 const [proposalSource,setProposalSource]=useState<ProposalSource|null>(null);
 const [page,setPage]=useState<FunctionPage>('chat');
 const [archived,setArchived]=useState<string[]>(()=>readArchive(userId,groupId));
 const [archiveError,setArchiveError]=useState('');
 function navigate(next:FunctionPage){setPage(next);}
 function archive(id:string,hide:boolean){const next=hide?[...new Set([...archived,id])]:archived.filter(x=>x!==id);if(!writeArchive(userId,groupId,next)){setArchiveError('此瀏覽器無法保存封存設定。');return;}setArchived(next);setArchiveError('');}
 const navigation=(kind:'legacy'|'graph'|'typed'):FunctionNavigation=>({view:page==='new'?'create':page==='archive'?'archive':page===kind?'detail':page==='functions'?'list':'hidden',archived,onArchive:archive,onOpen:()=>navigate(kind),onBack:()=>navigate('functions'),onCreated:()=>navigate(kind)});
 const cursor=useRef(0);
 const syncRef=useRef<()=>void>(()=>{});
 const receiveRef=useRef<(message:Message)=>void>(()=>{});
 const pendingRef=useRef(pending);
 pendingRef.current=pending;
 const onPendingRef=useRef(onPending);
 onPendingRef.current=onPending;
 const sendLock=useRef(false);
 // Authoritative CDC/read can prove delivery even if the write ACK is lost.
 const observedOwn=useRef<string|null>(null);
 const chatRead=useRef<ReturnType<typeof messageApi.list>|null>(null);
 useEffect(()=>{
  if(!backend||!online){setConnected(false);return;}
  const client=backend;
  let alive=true, running=false, again=false, deltaReady=false;
  let cooperationCursor:number|null=null;
  const recoverCooperation=()=>cooperationListener.current?.({kind:'snapshot'});
  setConnected(false);
  const buffered=new Map<number,Message>();
  function receive(message:Message,authoritativePage=false){
   if(!alive||message.group_id!==groupId||!Number.isSafeInteger(message.seq)||message.seq<=cursor.current)return;
   if(!authoritativePage&&message.seq!==cursor.current+1){
    if(buffered.size<100)buffered.set(message.seq,message);
    if(!running)void sync();
    return;
   }
   const entries=[message];
   buffered.delete(message.seq);
   cursor.current=message.seq;
   while(buffered.has(cursor.current+1)){
    cursor.current++;
    entries.push(buffered.get(cursor.current)!);
    buffered.delete(cursor.current);
   }
   setMessages(prev=>[...prev,...entries]);
   const own=entries.find(row=>row.author_id===userId&&row.client_message_id===pendingRef.current?.id);
   if(own){
    observedOwn.current=own.client_message_id;
    pendingRef.current=null;onPendingRef.current(null);setSendError('');
   }
  }
  async function sync(){
   if(!alive)return;
   if(running){again=true;return;}
   running=true;
   try{
    do{
     again=false;
     let more=true;
     for(let pageNumber=0;alive&&more&&pageNumber<10;pageNumber++){
      const after=cursor.current;
      const current=chatRead.current;
      if(current)await current.catch(()=>{});
      if(!alive)return;
      const request=messageApi.list(groupId,after);
      chatRead.current=request;
      const page=await request.finally(()=>{if(chatRead.current===request)chatRead.current=null;});
      if(!alive)return;
      if(page.hasMore&&page.nextCursor<=after)throw new Error('INVALID_CURSOR');
      // A page can be superseded by deltas while the request is in flight.
      for(const message of page.messages)receive(message,true);
      more=page.hasMore;
     }
     setReady(true);setError('');
    }while(alive&&again);
   }catch(e){
    if(alive){setError(readableError(e));if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='42501'){cursor.current=0;buffered.clear();setMessages([]);setReady(false);}}
   }finally{running=false;}
  }
  syncRef.current=()=>void sync();
  receiveRef.current=receive;
  // Private-only Realtime: reuse the authorized group topic for all deltas.
  const channel=client.channel('group:'+groupId,{config:{private:true}})
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'group_id=eq.'+groupId},
    event=>receive(event.new as Message))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'ifwee_cooperation_events',filter:'group_id=eq.'+groupId},
    ({new:change})=>{
     if(!alive)return;
     const {seq,proposal_id:proposalId,revision,impact}=change;
     if(change.group_id!==groupId||!Number.isSafeInteger(seq)||seq<1){recoverCooperation();return;}
     if(cooperationCursor!==null&&seq<=cooperationCursor)return;
     const gap=cooperationCursor===null||seq!==cooperationCursor+1;
     cooperationCursor=seq;
     if(gap||change.event_version!==1){recoverCooperation();return;}
     if(impact==='roster'){cooperationListener.current?.({kind:'roster',seq});return;}
     if(typeof proposalId!=='string'||!Number.isSafeInteger(revision)||revision<0||
      (impact!=null&&impact!=='proposal'&&impact!=='round')){recoverCooperation();return;}
     cooperationListener.current?.({kind:impact==='round'?'round':'proposal',seq,proposalId,revision});
    })
   .on('broadcast',{event:'function'},()=>{if(alive)setFunctionSignal(n=>n+1);})
   .on('system',{},event=>{
    if(!alive||event.extension!=='postgres_changes')return;
    // Channel join is not CDC readiness. Reconcile the cursor after replication
    // starts, including writes made between the initial read and CDC readiness.
    if(event.status==='ok'){
     if(!deltaReady){
      deltaReady=true;setConnected(true);
      void sync();recoverCooperation();
     }
    }else{
     deltaReady=false;setConnected(false);
     recoverCooperation();
    }
   })
   .subscribe(status=>{
    if(!alive)return;
    if(status==='SUBSCRIBED'){
     void sync();setFunctionSignal(n=>n+1);recoverCooperation();
    }else{
     deltaReady=false;setConnected(false);
     recoverCooperation();
    }
   });
  const fallback=window.setTimeout(()=>void sync(),1000);
  const timer=window.setInterval(()=>void sync(),30000+Math.random()*15000);
  const focus=()=>void sync();
  window.addEventListener('focus',focus);
  return()=>{alive=false;syncRef.current=()=>{};receiveRef.current=()=>{};window.clearTimeout(fallback);window.clearInterval(timer);window.removeEventListener('focus',focus);void client.removeChannel(channel);};
 },[groupId,userId,online]);
 async function transmit(p:PendingMessage){
  if(!online||sendLock.current)return;
  sendLock.current=true;setSending(true);setSendError('');
  try{
   const ack=await messageApi.send(groupId,p.id,p.body);
   receiveRef.current({id:ack.messageId, group_id:groupId, author_id:userId, client_message_id:p.id,
    body:p.body, seq:ack.seq, created_at:ack.createdAt});
   if(pendingRef.current?.id===p.id){pendingRef.current=null;onPending(null);}
  }catch(e){
   if(observedOwn.current===p.id){setSendError('');return;}
   setSendError(readableError(e));
   if(typeof e==='object'&&e!==null&&'code' in e&&['42501','22023'].includes(String(e.code))){
    if(pendingRef.current?.id===p.id){pendingRef.current=null;onPending(null);setDraft(p.body);}
   }
  }
  finally{sendLock.current=false;setSending(false);}
 }
 function submit(e:FormEvent){
  e.preventDefault();
  if(pending||sendLock.current||!draft.trim())return;
  const p={id:crypto.randomUUID(),body:draft.trim()};
  observedOwn.current=null;pendingRef.current=p;onPending(p);setDraft('');
  if(online)void transmit(p);
 }
 function proposeFromMessages(ids:readonly string[]){
  const own=messages.filter(message=>message.author_id===userId&&ids.includes(message.id));
  setProposalSource({id:crypto.randomUUID(),summary:own.map(message=>message.body).join('\n').slice(0,500),
   selection:own.map(({id,body})=>({id,body}))});
  setSelected([]);
  setSelecting(false);
 }
 return <><nav className="workspace-nav" aria-label="群組頁面"><button aria-current={page==='chat'?'page':undefined} onClick={()=>navigate('chat')}>聊天</button><button aria-current={['functions','archive','legacy','graph','typed'].includes(page)?'page':undefined} onClick={()=>navigate('functions')}>共享功能</button><button aria-current={page==='new'?'page':undefined} onClick={()=>{setSource(null);setGraphSource(null);navigate('new');}}>＋ 新功能</button></nav><section className="panel chat" hidden={page!=='chat'}>
  <div className="section-head"><h2>聊天</h2><small role="status">{!online?'離線':connected?'即時已連線':'同步中／定期補回'}</small></div>
  {!ready&&<p className="small">尚未讀取訊息。</p>}
  {error&&<p role="alert" className="warning">{error} <button className="text-button" onClick={()=>syncRef.current()}>重試讀取</button></p>}
  {ready&&<MessageTools groupId={groupId} online={online} lastVisible={messages.at(-1)?.seq??0}/>}
  <button type="button" className="text-button" aria-pressed={selecting} onClick={()=>{
   setSelecting(!selecting);setSelected([]);
  }}>{selecting?'取消選取':'選取訊息'}</button>
  {selecting&&<div className="notice">
   <p>可選取自己發出的訊息。選取內容只填入私人草稿，可先修改再送出。</p>
   <button type="button" disabled={!selected.length} onClick={()=>proposeFromMessages(selected)}>以選取的訊息喬一下</button>
  </div>}
  <ol className="message-list" aria-label="聊天訊息" aria-live="polite">
   {messages.map(m=><li className={m.author_id===userId?'mine':'other'} key={m.id}><small>{m.author_id===userId?'你':'成員 '+m.author_id.slice(0,6)} · {new Date(m.created_at).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})}</small><p>{m.body}</p>{m.author_id===userId&&(selecting
    ?<label><input type="checkbox" checked={selected.includes(m.id)}
     disabled={!selected.includes(m.id)&&selected.length>=8} onChange={event=>{
     const checked=event.target.checked;
     setSelected(old=>checked?[...old,m.id]:old.filter(id=>id!==m.id));
    }}/> 選取這則訊息</label>
    :<button type="button" className="text-button" onClick={()=>proposeFromMessages([m.id])}>從這則訊息提議合作</button>)}</li>)}
  </ol>
  {pending&&<div className="warning"><p>{pending.body}</p><small>{sending?'傳送中，尚未收到 ACK':sendError?'尚未確認送達：'+sendError:'待送／尚未收到 ACK'}</small><button disabled={!online||sending} onClick={()=>void transmit(pending)}>以相同識別碼重試</button></div>}
  {!pending&&sendError&&<p role="alert" className="warning">{sendError}</p>}
  <form className="inline" onSubmit={submit}><label className="sr-only" htmlFor="message-body">訊息</label><input id="message-body" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={4000} placeholder="輸入訊息"/><button disabled={!!pending||sending||!draft.trim()}>送出</button></form>
  <p className="small">成功存入伺服器不代表已讀。未送訊息暫存在本次登入的記憶體，重新整理或登出會清除。</p>
  <CooperationProposals key={userId+':'+groupId} groupId={groupId} userId={userId} online={online} subscribe={subscribeCooperation} source={proposalSource}
   onSourceUsed={()=>setProposalSource(null)} onUnsupported={()=>{setSource(null);setGraphSource(null);navigate('new');}}/>

 </section><section className="panel function-page" hidden={page==='chat'} aria-label="功能頁面">
 {page==='functions'&&<><div className="section-head"><h2>共享功能</h2><button className="text-button" onClick={()=>navigate('archive')}>已封存（{archived.length}）</button></div><p className="small">選擇一個功能，開啟獨立操作頁面。</p><button className="secondary" onClick={()=>{setSource(null);setGraphSource(null);navigate('new');}}>＋ 新增功能</button></>}
 {page==='archive'&&<><button className="text-button" onClick={()=>navigate('functions')}>‹ 返回共享功能</button><h2>已封存</h2><p className="small">只從此帳號在這個瀏覽器的清單隱藏，不影響其他成員，也不刪除共同資料。</p></>}
 {page==='new'&&<><h2>新增功能</h2><p className="small">從聊天訊息建立，或提出新玩法。新玩法需要人工審查，並非立即生成。</p>{!source&&!graphSource&&<button className="text-button" onClick={()=>navigate('chat')}>‹ 回聊天選擇訊息</button>}</>}
 {archiveError&&<p role="alert">{archiveError}</p>}
  <FunctionCards navigation={navigation('legacy')} groupId={groupId} userId={userId} online={online} signal={functionSignal} source={source} onClose={()=>{setSource(null);setGraphSource(null);}}/>
  <GraphFactoryChat navigation={navigation('graph')} key={groupId+':'+userId} groupId={groupId} userId={userId} online={online} signal={functionSignal} source={graphSource} onClose={()=>{setSource(null);setGraphSource(null);}}/>
  <TypedRuntimeChat navigation={navigation('typed')} key={'typed:'+groupId+':'+userId} groupId={groupId} userId={userId} online={online} signal={functionSignal}/>
 </section></>;
}
