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
 read:()=>Promise<T>,accept:(data:T)=>void,reject:(error:unknown)=>void,audience=1):boolean {
 const callbacks=useRef({read,accept,reject,audience});
 callbacks.current={read,accept,reject,audience};
 const update=useRef<(urgent?:boolean)=>void>(()=>{});
 const [stale,setStale]=useState(true);
 useEffect(()=>{
  if(!online){setStale(true);return;}
  let alive=true,working=false,queued=false,failures=0;
  let timer:number|undefined;
  let poll:number|undefined;
  let retryAt=0,lastStarted=0,timerDue=0,urgentQueued=false;
  // Coalesce remote revisions and spread independent members across a
  // group-size-aware window; never increase server admission limits.
  const spread=()=>callbacks.current.audience>=12?Math.min(6000,callbacks.current.audience*200):250;
  const schedule=()=>{
   if(!alive||working)return;
   const now=Date.now(),windowMs=spread();
   const delay=urgentQueued?100+Math.random()*150:100+Math.random()*windowMs;
   const due=Math.max(now+delay,retryAt,lastStarted+(urgentQueued?250:windowMs));
   if(timer!==undefined){
    if(!urgentQueued||timerDue<=due)return;
    window.clearTimeout(timer);
   }
   window.clearTimeout(poll);poll=undefined;timerDue=due;
   timer=window.setTimeout(()=>{timer=undefined;void sync();},Math.max(0,due-now));
  };
  const invalidate=(urgent=false)=>{
   queued=true;urgentQueued=urgentQueued||urgent;setStale(true);schedule();
  };
  const focus=()=>invalidate(true);
  async function sync(){
   window.clearTimeout(poll);poll=undefined;
   working=true;
   queued=false;urgentQueued=false;lastStarted=Date.now();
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
     retryAt=Date.now()+Math.max(error instanceof RuntimeError?error.retryAfterMs:0,400*2**failures+Math.random()*Math.max(350,spread()));
     failures++;queued=true;
    }
   }finally{
    working=false;
    if(alive){
     if(queued)schedule();
     else poll=window.setTimeout(()=>invalidate(),35000+Math.random()*15000);
    }
   }
  }
  update.current=invalidate;
  invalidate();
  window.addEventListener('focus',focus);
  return ()=>{
   alive=false;update.current=()=>{};
   window.clearTimeout(timer);window.clearTimeout(poll);
   window.removeEventListener('focus',focus);
  };
 },[key,online]);
 useEffect(()=>{update.current();},[signal]);
 useEffect(()=>{if(refresh!==0)update.current(true);},[refresh]);
 return stale;
}
