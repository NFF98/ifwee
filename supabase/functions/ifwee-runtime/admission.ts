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
 const active:Record<Lane,number>={solver:0,factory:0,runtime:0};
 const buckets=new Map<Lane,{tokens:number;last:number}>();
 const groups=new Map<string,number>();
 return (action:string,group:string)=>{
  const lane=action==='round'?'solver':action==='factory'||action==='analysis'?'factory':'runtime';
  const key=lane+':'+group;
  const count=groups.get(key)??0;
  if(active[lane]>=limits[lane].active||(group!=='unscoped'&&count>=limits[lane].perGroup))
   throw new Error('RATE_LIMITED');
  const envelope=limits[lane].envelope;
  if(envelope){
   const now=performance.now();
   const bucket=buckets.get(lane)??{tokens:envelope.burst,last:now};
   bucket.tokens=Math.min(envelope.burst,bucket.tokens+(now-bucket.last)*envelope.rate/1000);
   bucket.last=now;
   buckets.set(lane,bucket);
   if(bucket.tokens<1)throw new Error('RATE_LIMITED');
   bucket.tokens--;
  }
  active[lane]++;
  groups.set(key,count+1);
  return ()=>{
   active[lane]--;
   const remaining=(groups.get(key)??1)-1;
   if(remaining)groups.set(key,remaining);
   else groups.delete(key);
  };
 };
}
