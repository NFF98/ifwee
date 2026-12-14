import {useEffect,useRef,useState} from 'react';
import {RuntimeError} from './runtime-api';

const inFlight=new Map<string,Promise<unknown>>();

function readOnce<T>(key:string,read:()=>Promise<T>):Promise<T>{
 const existing=inFlight.get(key);
 if(existing)return existing as Promise<T>;
 const request=read().finally(()=>{if(inFlight.get(key)===request)inFlight.delete(key);});
 inFlight.set(key,request);
 return request;
}

export function useCooperationRead<T>(key:string,online:boolean,signal:number,refresh:number,
 read:()=>Promise<T>,accept:(data:T)=>void,reject:(error:unknown)=>void):boolean {
 const callbacks=useRef({read,accept,reject});
 callbacks.current={read,accept,reject};
 const update=useRef<()=>void>(()=>{});
 const [stale,setStale]=useState(true);
 useEffect(()=>{
  if(!online){setStale(true);return;}
  let alive=true,working=false,queued=false,failures=0;
  let timer:number|undefined;
  let poll:number|undefined;
  let retryAt=0;
  const schedule=(delay:number)=>{
   if(!alive||working||timer!==undefined)return;
   // A queued reconciliation supersedes the idle fallback poll. Leaving both
   // armed can invalidate and discard the very snapshot that is catching up.
   window.clearTimeout(poll);poll=undefined;
   timer=window.setTimeout(()=>{timer=undefined;void sync();},Math.max(delay,retryAt-Date.now()));
  };
  const invalidate=()=>{
   queued=true;setStale(true);schedule(100+Math.random()*150);
  };
  async function sync(){
   window.clearTimeout(poll);poll=undefined;
   working=true;
   queued=false;
   try{
    const value=await readOnce(key,callbacks.current.read);
    if(!alive)return;
    // A newer notification queues another read, not a discarded snapshot.
    callbacks.current.accept(value);
    failures=0;retryAt=0;setStale(queued);
   }catch(error){
    if(!alive)return;
    callbacks.current.reject(error);
    setStale(true);
    const retryable=!(error instanceof RuntimeError)||!error.definite||['RATE_LIMITED','PREVIEW_PENDING'].includes(error.code);
    if(retryable&&failures<3){
     retryAt=Date.now()+Math.max(error instanceof RuntimeError?error.retryAfterMs:0,400*2**failures+Math.random()*350);
     failures++;queued=true;
    }
   }finally{
    working=false;
    if(alive){
     if(queued)schedule(100);
     else poll=window.setTimeout(invalidate,35000+Math.random()*15000);
    }
   }
  }
  update.current=invalidate;
  invalidate();
  window.addEventListener('focus',invalidate);
  return ()=>{
   alive=false;update.current=()=>{};
   window.clearTimeout(timer);window.clearTimeout(poll);
   window.removeEventListener('focus',invalidate);
  };
 },[key,online]);
 useEffect(()=>{update.current();},[signal,refresh]);
 return stale;
}
