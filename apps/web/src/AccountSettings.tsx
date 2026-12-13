import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {Session} from '@supabase/supabase-js';
import {backend,readableError,rpc} from './backend';

export function AccountSettings({session,online,close}:{session:Session;online:boolean;close:()=>void}){
 const [name,setName]=useState('');
 const [loaded,setLoaded]=useState(false);
 const [mode,setMode]=useState<'password'|'email'|null>(null);
 const [current,setCurrent]=useState('');
 const [value,setValue]=useState('');
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  let active=true;
  void rpc<string>('ifwee_profile',{p_display_name:null}).then(
   result=>{if(active){setName(result);setLoaded(true);}},
   error=>{if(active)setStatus(readableError(error));});
  return()=>{active=false;};
 },[]);
 async function run(action:()=>Promise<void>){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setStatus('');
  try{await action();}catch(error){setStatus(readableError(error));}
  finally{lock.current=false;setBusy(false);}
 }
 function profile(event:FormEvent){
  event.preventDefault();
  void run(async()=>{
   setName(await rpc<string>('ifwee_profile',{p_display_name:name.trim()}));
   setStatus('暱稱已更新。');
  });
 }
 function changeAuth(event:FormEvent){
  event.preventDefault();
  if(!mode||!session.user.email||!backend)return;
  const email=session.user.email;
  const client=backend;
  void run(async()=>{
   try{
    if(mode==='password'){
     const {error}=await client.auth.updateUser({password:value,current_password:current});
     if(error)throw error;
     setStatus('密碼已更新。');
    }else{
     const verified=await client.auth.signInWithPassword({email,password:current});
     if(verified.error)throw verified.error;
     if(verified.data.user?.id!==session.user.id)throw Error('FORBIDDEN');
     const {error}=await client.auth.updateUser({email:value.trim()},
      {emailRedirectTo:new URL(import.meta.env.BASE_URL,location.origin).href});
     if(error)throw error;
     setStatus('已提出更新信箱。請依確認郵件的指示完成。');
    }
    setMode(null);setValue('');
   }finally{setCurrent('');}
  });
 }
 return <section className="panel">
  <button className="text-button" onClick={close} disabled={busy}>‹ 群組</button>
  <h1>我的帳號</h1>
  <form onSubmit={profile}>
   <label>暱稱<input value={name} onChange={event=>setName(event.target.value)} required maxLength={50} disabled={!loaded||busy}/></label>
   <button disabled={!loaded||busy||!online||!name.trim()}>儲存暱稱</button>
  </form>
  <p>{session.user.email}</p>
  {mode===null?<div className="inline">
   <button className="secondary" onClick={()=>setMode('password')} disabled={!online||busy}>變更密碼</button>
   <button className="secondary" onClick={()=>setMode('email')} disabled={!online||busy||!session.user.email}>變更登入信箱</button>
  </div>:<form onSubmit={changeAuth}>
   <label>目前密碼<input type="password" autoComplete="current-password" value={current}
    onChange={event=>setCurrent(event.target.value)} required disabled={busy}/></label>
   <label>{mode==='password'?'新密碼':'新信箱'}<input type={mode==='password'?'password':'email'}
    autoComplete={mode==='password'?'new-password':'email'} minLength={mode==='password'?8:undefined}
    value={value} onChange={event=>setValue(event.target.value)} required disabled={busy}/></label>
   <button disabled={busy||!online}>確認變更</button>
   <button type="button" className="text-button" disabled={busy} onClick={()=>{setMode(null);setValue('');setCurrent('');}}>取消</button>
  </form>}
  <button className="text-button" disabled={!online||busy} onClick={()=>void run(async()=>{
   if(!window.confirm('確定登出其他裝置？'))return;
   const {error}=await backend!.auth.signOut({scope:'others'});
   if(error)throw error;
   setStatus('已撤銷其他裝置的登入更新權限。');
  })}>登出其他裝置</button>
  {status&&<p role="status">{status}</p>}
 </section>;
}
