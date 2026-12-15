import {useCallback,useEffect,useRef,useState} from 'react';
import {RuntimeError} from './runtime-api';

type ReadAction='cooperation_list'|'cooperation_round_get';
type Flight={promise:Promise<unknown>;controller:AbortController;started:number;users:number;idle?:number};
const inFlight=new Map<string,Flight>();

function observe(action:ReadAction,outcome:'started'|'joined'|'cancelled'|'coalesced'){
 window.dispatchEvent(new CustomEvent('ifwee:cooperation-read',{detail:{action,outcome}}));
}

function retain<T>(key:string,action:ReadAction,read:(signal:AbortSignal)=>Promise<T>){
 let flight=inFlight.get(key);
 if(flight){
  window.clearTimeout(flight.idle);
  observe(action,'joined');
 }else{
  const controller=new AbortController();
  const started=performance.now();
  // Bound the request on browsers that lack AbortSignal.any as well.
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  const cancelled=new Promise<never>((_,reject)=>{
   controller.signal.addEventListener('abort',()=>reject(controller.signal.reason),{once:true});
  });
  const promise=Promise.race([Promise.resolve().then(()=>read(controller.signal)),cancelled]).finally(()=>{
   window.clearTimeout(timeout);
   inFlight.delete(key);
  });
  flight={promise,controller,started,users:0};
  inFlight.set(key,flight);
  observe(action,'started');
 }
 const retained=flight;
 retained.users++;
 return {promise:retained.promise as Promise<T>,started:retained.started,
  release(){
   retained.users--;
   if(retained.users===0&&inFlight.get(key)===retained){
    // A replacement effect can attach before an orphaned read is aborted.
    retained.idle=window.setTimeout(()=>{
     if(inFlight.get(key)===retained&&retained.users===0&&!retained.controller.signal.aborted){
      retained.controller.abort();observe(action,'cancelled');
     }
    },250);
   }
  }};
}

type Options<T>={
 key:string;action:ReadAction;online:boolean;audience:number|null;
 read:(signal:AbortSignal)=>Promise<T>;accept:(data:T)=>void;reject:(error:unknown)=>void;
};
export function useCooperationRead<T>(options:Options<T>){
 const {key,action,online}=options;
 const callbacks=useRef(options);
 callbacks.current=options;
 const update=useRef<(urgent?:boolean,requireFresh?:boolean)=>void>(()=>{});
 // Passive revisions may publish an authorized intermediate snapshot while
 // another read is queued. Recovery and post-write fences require a fresh read.
 const invalidate=useCallback((urgent=false,requireFresh=urgent)=>update.current(urgent,requireFresh),[]);
 const [stale,setStale]=useState(true);
 useEffect(()=>{
  if(!online){setStale(true);return;}
  let alive=true,working=false,queued=false,failures=0;
  let timer:number|undefined,poll:number|undefined,release:(()=>void)|undefined;
  let retryAt=0,lastStarted=0,timerDue=0,urgentQueued=false,freshAfter=0;
  // Unknown size uses the existing maximum passive spread. Partial eligibility
  // never stands in for the active group roster.
  const spread=()=>{
   const audience=callbacks.current.audience;
   return audience===null?6000:audience>=12?Math.min(6000,audience*200):250;
  };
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
  function mark(urgent=false,requireFresh=true,showStale=true){
   if(queued||working)observe(action,'coalesced');
   if(requireFresh)freshAfter=performance.now();
   queued=true;urgentQueued=urgentQueued||urgent;
   if(showStale)setStale(true);
   schedule();
  }
  const background=()=>{if(!working&&!queued)mark(false,false,false);};
  async function sync(){
   window.clearTimeout(poll);poll=undefined;
   working=true;queued=false;urgentQueued=false;lastStarted=Date.now();
   const flight=retain(key,action,callbacks.current.read);
   release=flight.release;
   try{
    const value=await flight.promise;
    if(!alive)return;
    if(flight.started<freshAfter){queued=true;return;}
    callbacks.current.accept(value);
    failures=0;retryAt=0;setStale(queued);
   }catch(error){
    if(!alive)return;
    callbacks.current.reject(error);
    setStale(true);
    const retryable=!(error instanceof RuntimeError)||!error.definite||['RATE_LIMITED','PREVIEW_PENDING'].includes(error.code);
    const retryAfter=error instanceof RuntimeError?error.retryAfterMs:0;
    if(retryAfter>0)retryAt=Math.max(retryAt,Date.now()+retryAfter);
    if(retryable&&failures<3){
     retryAt=Math.max(retryAt,Date.now()+400*2**failures+Math.random()*Math.max(350,spread()));
     failures++;queued=true;
    }
   }finally{
    release?.();release=undefined;working=false;
    if(alive){
     if(queued)schedule();
     else poll=window.setTimeout(background,35000+Math.random()*15000);
    }
   }
  }
  update.current=mark;
  setStale(true);
  if(inFlight.has(key))void sync();
  else mark(false,false);
  window.addEventListener('focus',background);
  return ()=>{
   alive=false;update.current=()=>{};
   release?.();release=undefined;
   window.clearTimeout(timer);window.clearTimeout(poll);
   window.removeEventListener('focus',background);
  };
 },[key,action,online]);
 return {stale,invalidate};
}

export function useCooperationRetry(){
 const retryAt=useRef(0);
 const [waiting,setWaiting]=useState(false);
 const timer=useRef<number|undefined>(undefined);
 useEffect(()=>()=>window.clearTimeout(timer.current),[]);
 function defer(error:unknown){
  if(!(error instanceof RuntimeError)||error.retryAfterMs<=0)return;
  retryAt.current=Date.now()+error.retryAfterMs;
  setWaiting(true);
  window.clearTimeout(timer.current);
  const wake=()=>{
   const remaining=retryAt.current-Date.now();
   if(remaining>0)timer.current=window.setTimeout(wake,Math.min(remaining,2147483647));
   else setWaiting(false);
  };
  wake();
 }
 return {waiting,defer,allowed:()=>Date.now()>=retryAt.current};
}
