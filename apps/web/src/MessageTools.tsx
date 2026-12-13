import {useEffect,useRef,useState,type FormEvent} from 'react';
import {readableError,rpc,type Message} from './backend';

type Preferences={lastReadSeq:number;latestSeq:number;muted:boolean};
type SearchPage={messages:Message[];nextBefore:number|null};
const startCursor=Number.MAX_SAFE_INTEGER+1;

export function MessageTools({groupId,online,lastVisible}:{groupId:string;online:boolean;lastVisible:number}){
 const [prefs,setPrefs]=useState<Preferences>();
 const [query,setQuery]=useState('');
 const [submitted,setSubmitted]=useState('');
 const [results,setResults]=useState<SearchPage>();
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  let active=true;
  if(online)void rpc<Preferences>('ifwee_chat_preference',{p_group:groupId,p_read:null,p_muted:null})
   .then(value=>{if(active)setPrefs(value);},e=>{if(active)setError(readableError(e));});
  return()=>{active=false;};
 },[groupId,online]);
 async function run(task:()=>Promise<void>){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{await task();}catch(e){setResults(undefined);setError(readableError(e));}
  finally{lock.current=false;setBusy(false);}
 }
 function search(event:FormEvent){
  event.preventDefault();
  const term=query.trim();
  if(term.length<2)return;
  void run(async()=>{
   setResults(undefined);setSubmitted(term);
   setResults(await rpc<SearchPage>('ifwee_search_messages',{p_group:groupId,p_query:term,p_before:startCursor}));
  });
 }
 const disabled=busy||!online;
 const unread=Math.max(lastVisible,prefs?.latestSeq??0)-(prefs?.lastReadSeq??0);
 function preference(read:number|null,mute:boolean|null){
  void run(async()=>setPrefs(await rpc<Preferences>('ifwee_chat_preference',{p_group:groupId,p_read:read,p_muted:mute})));
 }
 return <details>
  <summary>搜尋訊息與未讀設定{prefs&&!prefs.muted&&unread>0?` · 未讀 ${unread}`:''}</summary>
  {prefs&&<div className="inline">
   <button type="button" className="text-button" disabled={disabled||lastVisible<=prefs.lastReadSeq}
    onClick={()=>preference(lastVisible,null)}>將已顯示的訊息標為已讀</button>
   <button type="button" className="text-button" disabled={disabled} aria-pressed={prefs.muted}
    onClick={()=>preference(null,!prefs.muted)}>{prefs.muted?'顯示未讀提醒':'靜音未讀提醒'}</button>
  </div>}
  <form className="inline" onSubmit={search}>
   <label className="sr-only" htmlFor="message-search">搜尋這個群組的訊息</label>
   <input id="message-search" placeholder="搜尋這個群組" value={query} minLength={2} maxLength={100}
    required onChange={event=>{setQuery(event.target.value);setResults(undefined);}}/>
   <button disabled={disabled}>搜尋</button>
  </form>
  {results&&<div aria-live="polite">
   {results.messages.length?<ul>{results.messages.map(message=><li key={message.id}>
    <small>{new Date(message.created_at).toLocaleString('zh-TW')}</small><p>{message.body}</p>
   </li>)}</ul>:<p>這一頁沒有符合的訊息。</p>}
   {results.nextBefore!==null&&<button type="button" className="text-button" disabled={disabled}
    onClick={()=>void run(async()=>setResults(await rpc<SearchPage>('ifwee_search_messages',{
     p_group:groupId,p_query:submitted,p_before:results.nextBefore
    })))}>搜尋更早的訊息</button>}
  </div>}
  {error&&<p role="alert">{error}</p>}
 </details>;
}
