import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { backend, groupApi, readableError, type Group, type Invitation, type InvitePreview } from './backend';

import {Chat,type PendingMessage} from './Chat';
import {AccountSettings} from './AccountSettings';
import {GroupMembers} from './GroupMembers';
import {Contacts} from './Contacts';

const appHome=()=>new URL(import.meta.env.BASE_URL,location.origin).href;
const tokenPattern=/^[a-f0-9]{64}$/;
function takeInvite():string {
  const fragment=new URLSearchParams(location.hash.slice(1)).get('invite');
  if(fragment!==null){
    history.replaceState(null,'',location.pathname+location.search);
    if(tokenPattern.test(fragment)){sessionStorage.setItem('ifwee-invite',fragment);return fragment;}
    sessionStorage.removeItem('ifwee-invite');return '';
  }
  const saved=sessionStorage.getItem('ifwee-invite')||'';
  return tokenPattern.test(saved)?saved:'';
}
function takeAuthError():string {
 const fragment=new URLSearchParams(location.hash.slice(1));
 const search=new URLSearchParams(location.search);
 if(!fragment.has('error_code')&&!search.has('error_code'))return '';
 history.replaceState(null,'',location.pathname);
 return '這個登入或復原連結無法使用，請重新申請。';
}
function Frame({children}:{children:React.ReactNode}){
  return <main className="shell"><header className="brand"><span className="logo">ifw<span>ee</span></span><span className="tag">朋友 · 群組</span></header>{children}<footer>邀請制測試版 · 目前未提供端對端加密</footer></main>;
}
export function App(){
  const [session,setSession]=useState<Session|null>(null);
  const [recovering,setRecovering]=useState(false);
  const [initializing,setInitializing]=useState(Boolean(backend));
  const [inviteToken,setInviteToken]=useState(takeInvite);
  const [notice,setNotice]=useState(takeAuthError);
  const [online,setOnline]=useState(navigator.onLine);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    window.addEventListener('online',update);window.addEventListener('offline',update);
    const hash=()=>setInviteToken(takeInvite());
    window.addEventListener('hashchange',hash);
    return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);window.removeEventListener('hashchange',hash);};
  },[]);
  useEffect(()=>{
    if(!backend)return;
    const {data:{subscription}}=backend.auth.onAuthStateChange((event,s)=>{
      if(event==='PASSWORD_RECOVERY')setRecovering(true);
      if(event==='SIGNED_OUT')setRecovering(false);
      setSession(s);setInitializing(false);
    });
    return()=>subscription.unsubscribe();
  },[]);
  const clearInvite=()=>{sessionStorage.removeItem('ifwee-invite');setInviteToken('');};
  if(!backend)return <Frame><section className="panel hero"><span className="eyebrow">SPRINT 1 · 測試環境</span><h1>IFWEE 尚未連接後端</h1><p>登入、建立群組與邀請需要 IFWEE 專用 Supabase 設定。現在沒有資料連線，不會建立假帳號或假群組。</p><p className="small">請由管理員配置專案 URL 與公開金鑰。</p></section></Frame>;
  if(initializing)return <Frame><p role="status">正在確認登入狀態…</p></Frame>;
  return <Frame>{!online&&<p className="warning" role="status">目前離線，未完成的操作不算成功。</p>}{notice&&<p role="status" className="notice">{notice}</p>}{session&&recovering?<Recovery online={online} onDone={()=>{setRecovering(false);setNotice('密碼已更新。');}}/>:session?<Workspace key={session.user.id} session={session} token={inviteToken} clearInvite={clearInvite} online={online} notify={setNotice}/>:<Auth pending={Boolean(inviteToken)} online={online}/>}</Frame>;
}
function Auth({pending,online}:{pending:boolean;online:boolean}){
  const [mode,setMode]=useState<'login'|'signup'|'reset'>('login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function submit(e:FormEvent){
    e.preventDefault();if(!backend||busy||!online)return;setBusy(true);setMessage('');
    try{
      if(mode==='reset'){
        const res=await backend.auth.resetPasswordForEmail(email.trim(),{redirectTo:appHome()});
        if(res.error&&res.error.status!==400&&res.error.status!==404)throw res.error;
        setMessage('若此信箱有可復原的帳號，請查收密碼重設連結。');
        return;
      }
      const res=mode==='signup'?await backend.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:appHome()}}):await backend.auth.signInWithPassword({email:email.trim(),password});
      if(res.error)throw res.error;
      if(mode==='signup'&&!res.data.session)setMessage('若註冊成功，請依電子郵件指示驗證後登入。');
    }catch(err){setMessage(readableError(err));}finally{setBusy(false);setPassword('');}
  }
  function choose(next:typeof mode){setMode(next);setPassword('');setMessage('');}
  const heading={login:'歡迎回來',signup:'建立 IFWEE 帳號',reset:'找回帳號'}[mode];
  const submitLabel={login:'登入',signup:'建立帳號',reset:'寄送重設連結'}[mode];
  return <section className="panel hero"><span className="eyebrow">真人之間的互動</span><h1>{heading}</h1><p>{mode==='reset'?'輸入註冊時使用的信箱。':pending?'你收到朋友的群組邀請，登入後可以查看並自行決定是否加入。':'先登入，和朋友建立自己的群組。'}</p>
   <form onSubmit={submit}>
    <label htmlFor="email">電子郵件</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
    {mode!=='reset'&&<><label htmlFor="password">密碼（至少 8 個字元）</label><input id="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/></>}
    <button disabled={busy||!online}>{busy?'處理中…':submitLabel}</button>
   </form>
   {message&&<p className="notice" role="status">{message}</p>}
   {mode==='login'?<>
    <button className="text-button" onClick={()=>choose('signup')} disabled={busy}>沒有帳號？建立帳號</button>
    <button className="text-button" onClick={()=>choose('reset')} disabled={busy}>忘記密碼</button>
   </>:<button className="text-button" onClick={()=>choose('login')} disabled={busy}>返回登入</button>}
  </section>;
}
function Recovery({online,onDone}:{online:boolean;onDone:()=>void}){
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function run(cancel:boolean){
    if(!backend||!online||busy)return;
    setBusy(true);setError('');
    try{
      const result=cancel?await backend.auth.signOut({scope:'local'}):await backend.auth.updateUser({password});
      if(result.error)throw result.error;
      if(!cancel)onDone();
    }catch(error){setError(readableError(error));}
    finally{setBusy(false);}
  }
  return <section className="panel hero"><h1>設定新密碼</h1><form onSubmit={e=>{e.preventDefault();void run(false);}}>
   <label htmlFor="new-password">新密碼（至少 8 個字元）</label>
   <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8}/>
   <button disabled={busy||!online}>儲存新密碼</button>
  </form>
  <button className="text-button" disabled={busy||!online} onClick={()=>void run(true)}>取消並返回登入</button>
  {error&&<p className="warning" role="alert">{error}</p>}
  </section>;
}
function Workspace({session,token,clearInvite,online,notify}:{session:Session;token:string;clearInvite:()=>void;online:boolean;notify:(m:string)=>void}){
  const [groups,setGroups]=useState<Group[]>([]);
  const [outbox,setOutbox]=useState<Record<string,PendingMessage|null>>({});
  const [loaded,setLoaded]=useState(false);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [selected,setSelected]=useState<string|null>(null);
  const [settings,setSettings]=useState(false);
  const [account,setAccount]=useState(false);
  const [contacts,setContacts]=useState(false);
  const [invite,setInvite]=useState<Invitation|null>(null);
  const [preview,setPreview]=useState<InvitePreview|null>(null);
  const [previewError,setPreviewError]=useState('');
  // Only the newest list request may publish its result. An initial read can
  // otherwise overwrite a newer post-create or post-invite membership list.
  const groupReadEpoch=useRef(0);
  useEffect(()=>{const epoch=++groupReadEpoch.current;groupApi.list().then(rows=>{if(epoch===groupReadEpoch.current){setGroups(rows);setLoaded(true);}},err=>{if(epoch===groupReadEpoch.current){setError(readableError(err));setLoaded(true);}});return()=>{groupReadEpoch.current++;};},[session.user.id]);
  useEffect(()=>{let active=true;setPreview(null);setPreviewError('');if(token)groupApi.preview(token).then(p=>{if(active)setPreview(p);},e=>{if(active)setPreviewError(readableError(e));});return()=>{active=false;};},[token,session.user.id]);
  async function reload(){const epoch=++groupReadEpoch.current;const rows=await groupApi.list();if(epoch===groupReadEpoch.current){setGroups(rows);setLoaded(true);}}
  async function openConfirmedGroup(id:string){
    // An acknowledged create/join is never retried just because its list read
    // failed. Reconcile the returned ID through the same authenticated RLS path.
    const epoch=++groupReadEpoch.current;
    setSelected(id);setSettings(false);setInvite(null);
    let rows:Group[]|undefined;
    try{rows=await groupApi.list();}catch{/* the exact group read below is the fallback */}
    if(epoch!==groupReadEpoch.current)return;
    if(rows?.some(row=>row.id===id)){setGroups(rows);setLoaded(true);return;}
    try{
      const row=await groupApi.get(id);
      if(epoch!==groupReadEpoch.current)return;
      if(!row)throw new Error('GROUP_SYNC_PENDING');
      setGroups(previous=>[row,...(rows??previous).filter(item=>item.id!==id)]);
      setLoaded(true);
    }catch{
      if(epoch!==groupReadEpoch.current)return;
      if(rows){setGroups(rows);setLoaded(true);}
      setError('伺服器已確認操作，但群組畫面尚未同步。請重新整理群組清單，不需再次建立或加入。');
    }
  }
  async function run(fn:()=>Promise<void>){if(busy||!online)return;setBusy(true);setError('');notify('');try{await fn();}catch(e){setError(readableError(e));}finally{setBusy(false);}}
  const group=token?undefined:groups.find(g=>g.id===selected);
  const link=invite?appHome()+'#invite='+invite.token:'';
  if(account&&!token)return <AccountSettings session={session} online={online} close={()=>setAccount(false)}/>;
  if(contacts&&!token)return <Contacts userId={session.user.id} online={online} close={()=>setContacts(false)}
   openDirect={async id=>{setContacts(false);await openConfirmedGroup(id);}}/>;
  return <>{!group&&<><div className="workspace-head"><div><span className="eyebrow">你的空間</span><h1>群組</h1></div><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{if(Object.values(outbox).some(Boolean)&&!window.confirm('仍有未確認的訊息，登出會清除本地待送資料。確定登出？'))return;const r=await backend!.auth.signOut();if(r.error)throw r.error;clearInvite();notify('已登出。');})}>登出</button></div>
  <div className="inline"><button className="text-button" onClick={()=>setAccount(true)}>我的帳號</button>
   <button className="text-button" onClick={()=>setContacts(true)}>好友</button></div>
  {token&&<section className="panel"><h2>朋友的邀請</h2>{preview?<><p>加入「{preview.name}」？你可以自行決定。</p><button disabled={busy||!online} onClick={()=>void run(async()=>{const id=await groupApi.redeem(token);clearInvite();notify('已加入群組。');await openConfirmedGroup(id);})}>確認加入</button></>:<p role="status">{previewError||'正在確認邀請…'}</p>}<button className="text-button" disabled={busy} onClick={clearInvite}>略過邀請</button></section>}
  <section className="panel"><h2>建立新群組</h2><form className="inline" onSubmit={e=>{e.preventDefault();void run(async()=>{const id=await groupApi.create(name.trim());setName('');notify('群組已建立。');await openConfirmedGroup(id);});}}><label className="sr-only" htmlFor="group-name">群組名稱</label><input id="group-name" placeholder="例如：週末羽球" value={name} maxLength={80} required onChange={e=>setName(e.target.value)}/><button disabled={busy||!online||!name.trim()}>建立</button></form></section>
  <section className="panel"><div className="section-head"><h2>我的群組</h2><button className="text-button" disabled={busy||!online} onClick={()=>void run(reload)}>重新整理</button></div>{!loaded?<p role="status">讀取群組…</p>:groups.length===0?<p className="small">還沒有群組。建立群組或接受朋友的邀請。</p>:<ul className="groups">{groups.map(g=><li key={g.id}><button className="group-row" aria-pressed={selected===g.id} disabled={busy} onClick={()=>{setSelected(g.id);setSettings(false);setInvite(null);}}><span className="avatar">{g.name.slice(0,1)}</span><span>{g.name}<small>{g.owner_id===session.user.id?'建立者':'成員'}</small></span><span aria-hidden="true">›</span></button></li>)}</ul>}</section>
  </>}{group&&<><div className="group-page-head"><button className="secondary" onClick={()=>{setSelected(null);setSettings(false);setInvite(null);}}>‹ 群組</button><h1>{group.name}</h1>{group.conversation_kind==='direct'?<button className="text-button" onClick={()=>setContacts(true)}>好友</button>:<button className="text-button" onClick={()=>setSettings(x=>!x)}>{settings?'返回聊天':'設定'}</button>}</div><div hidden={settings}><Chat key={group.id} groupId={group.id} userId={session.user.id} online={online} pending={outbox[group.id]||null} onPending={p=>setOutbox(prev=>({...prev,[group.id]:p}))}/></div></>}
  {group&&settings&&<section className="panel"><span className="eyebrow">群組設定</span><h2>{group.name}</h2><p className="small">管理群組及邀請。</p>{group.owner_id===session.user.id?<><button disabled={busy||!online} onClick={()=>void run(async()=>{setInvite(await groupApi.invite(group.id));})}>建立 24 小時邀請連結</button>{invite&&<div className="invite-box"><label htmlFor="invite-link">分享給朋友（連結如同加入憑證）</label><input id="invite-link" readOnly value={link} onFocus={e=>e.target.select()}/><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(link);notify('已複製邀請連結。');})}>複製連結</button><button className="text-button" disabled={busy||!online} onClick={()=>void run(async()=>{await groupApi.revoke(invite.invite_id);setInvite(null);notify('邀請已撤銷。');})}>撤銷此邀請</button></div>}</>:<button className="secondary" disabled={busy||!online} onClick={()=>void run(async()=>{if(outbox[group.id]){setError('請先處理未確認訊息，再離開群組。');return;}if(!window.confirm('確定離開這個群組？'))return;await groupApi.leave(group.id);setSelected(null);setSettings(false);await reload();notify('已離開群組。');})}>離開群組</button>}</section>}
  {group&&settings&&<section className="panel"><GroupMembers key={group.id} groupId={group.id} userId={session.user.id} online={online} onChange={reload}/></section>}
  {error&&<p className="warning" role="alert">{error}</p>}</>;
}
