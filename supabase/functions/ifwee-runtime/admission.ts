type Envelope={rate:number;burst:number;serviceRate:number;serviceLatencySeconds:number};
type Limits={active:number;perGroup:number;envelope?:Envelope};
type Lane='solver'|'factory'|'runtime';
const defaults:Record<Lane,Limits>={
 solver:{active:4,perGroup:2},
 factory:{active:3,perGroup:2},
 runtime:{active:12,perGroup:6},
};
function measuredEnvelope(value:Envelope|undefined):Envelope|undefined{
 if(!value)return;
 const {rate,burst,serviceRate,serviceLatencySeconds}=value;
 if([rate,burst,serviceRate,serviceLatencySeconds].every(Number.isFinite)&&
  rate>0&&rate<serviceRate&&burst>=1&&serviceLatencySeconds>=0)
  return {rate,burst,serviceRate,serviceLatencySeconds};
}

export function createAdmission(raw:string){
 const limits={...defaults};
 if(raw){
  try{
   const configured=JSON.parse(raw) as Partial<Record<Lane,Limits>>;
   for(const lane of Object.keys(defaults) as Lane[]){
    const setting=configured[lane];
    if(setting&&Number.isSafeInteger(setting.active)&&setting.active>=1&&setting.active<=32&&
     Number.isSafeInteger(setting.perGroup)&&setting.perGroup>=1&&setting.perGroup<=setting.active)
     limits[lane]={active:setting.active,perGroup:setting.perGroup,envelope:measuredEnvelope(setting.envelope)};
   }
  }catch{/* Fall back to bounded per-isolate concurrency. */}
 }
 // Conservative, bounded *waiting* capacity; active concurrency and token envelopes
 // are unchanged. These are initial Alpha guardrails, not certified throughput.
 const maxWaitMs=2000,maxLaneWaiting=32,maxGroupWaiting=28,maxActorWaiting=2;
 type Release=()=>void;
 type Waiter={group:string;actor:string;deadline:number;signal?:AbortSignal;
  timer:ReturnType<typeof setTimeout>;cancel:()=>void;resolve:(release:Release)=>void;reject:(error:Error)=>void};
 const active:Record<Lane,number>={solver:0,factory:0,runtime:0};
 const queues:Record<Lane,Waiter[]>={solver:[],factory:[],runtime:[]};
 const buckets=new Map<Lane,{tokens:number;last:number}>();
 const groups=new Map<string,number>();
 const groupKey=(lane:Lane,group:string)=>lane+':'+group;
 const count=(lane:Lane,group:string)=>groups.get(groupKey(lane,group))??0;
 function reason(lane:Lane,group:string){
  if(active[lane]>=limits[lane].active)return 'lane_capacity';
  if(group!=='unscoped'&&count(lane,group)>=limits[lane].perGroup)return 'group_capacity';
  return null;
 }
 function denial(lane:Lane,group:string,why:string){
  // Bounded operational metadata only. Never log group keys, actor or payload.
  console.info(JSON.stringify({metric:'runtime_rate_limit',reason:why,lane,active:active[lane],
   activeLimit:limits[lane].active,groupActive:count(lane,group),groupLimit:limits[lane].perGroup,
   waiting:queues[lane].length}));
  return new Error('RATE_LIMITED');
 }
 function takeToken(lane:Lane){
  const envelope=limits[lane].envelope;
  if(!envelope)return true;
  const now=performance.now();
  const bucket=buckets.get(lane)??{tokens:envelope.burst,last:now};
  bucket.tokens=Math.min(envelope.burst,bucket.tokens+(now-bucket.last)*envelope.rate/1000);
  bucket.last=now;buckets.set(lane,bucket);
  if(bucket.tokens<1)return false;
  bucket.tokens--;return true;
 }
 function acquire(lane:Lane,group:string):Release{
  const key=groupKey(lane,group);
  active[lane]++;groups.set(key,count(lane,group)+1);
  let released=false;
  return ()=>{
   if(released)return;
   released=true;
   active[lane]--;
   const remaining=count(lane,group)-1;
   if(remaining>0)groups.set(key,remaining);else groups.delete(key);
   drain(lane);
  };
 }
 function remove(lane:Lane,waiter:Waiter){
  const i=queues[lane].indexOf(waiter);
  if(i<0)return false;
  queues[lane].splice(i,1);clearTimeout(waiter.timer);
  waiter.signal?.removeEventListener('abort',waiter.cancel);
  return true;
 }
 function rejectWaiter(lane:Lane,waiter:Waiter,why:string){
  if(remove(lane,waiter))waiter.reject(denial(lane,waiter.group,why));
 }
 function drain(lane:Lane){
  // FIFO among eligible requests; a saturated group cannot block other groups.
  // A new arrival cannot overtake an older eligible waiter in the same lane.
  for(const waiter of [...queues[lane]]){
   if(waiter.signal?.aborted||performance.now()>=waiter.deadline){
    rejectWaiter(lane,waiter,waiter.signal?.aborted?'queue_cancelled':'queue_timeout');continue;
   }
   if(reason(lane,waiter.group))continue;
   if(!takeToken(lane)){rejectWaiter(lane,waiter,'token_bucket');continue;}
   if(!remove(lane,waiter))continue;
   const waitMs=Math.max(0,maxWaitMs-(waiter.deadline-performance.now()));
   console.info(JSON.stringify({metric:'runtime_admission_wait',lane,waitMs:Math.round(waitMs)}));
   waiter.resolve(acquire(lane,waiter.group));
  }
 }
 return async (action:string,group:string,actor:string,signal?:AbortSignal):Promise<Release>=>{
  const lane=action==='round'?'solver':action==='factory'||action==='analysis'?'factory':'runtime';
  if(signal?.aborted)throw denial(lane,group,'queue_cancelled');
  drain(lane);
  if(!reason(lane,group)){
   if(!takeToken(lane))throw denial(lane,group,'token_bucket');
   return acquire(lane,group);
  }
  const queue=queues[lane];
  if(queue.length>=maxLaneWaiting||queue.filter(w=>w.group===group).length>=maxGroupWaiting||
   queue.filter(w=>w.actor===actor).length>=maxActorWaiting)throw denial(lane,group,'queue_capacity');
  return new Promise<Release>((resolve,reject)=>{
   const waiter:Waiter={group,actor,deadline:performance.now()+maxWaitMs,signal,resolve,reject,
    timer:setTimeout(()=>rejectWaiter(lane,waiter,'queue_timeout'),maxWaitMs),
    cancel:()=>rejectWaiter(lane,waiter,'queue_cancelled')};
   queue.push(waiter);
   signal?.addEventListener('abort',waiter.cancel,{once:true});
   if(signal?.aborted)waiter.cancel();
  });
 };
}
