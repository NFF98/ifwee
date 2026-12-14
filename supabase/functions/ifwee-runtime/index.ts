// Deno Edge host。每個 request 以 Auth /user 驗證使用者；service key 永遠不回傳或傳到瀏覽器。
import {handleRuntimeRequest} from '../../../packages/social-function-runtime/server.ts';
import {createAdmission} from './admission.ts';
const env=(name:string)=>Deno.env.get(name)??'';
const admit=createAdmission(env('IFWEE_RUNTIME_ADMISSION'));
function getKey(name:string,legacy:string):string{
 const raw=env(name);
 if(raw){try{const keys=JSON.parse(raw);if(typeof keys.default==='string'&&keys.default)return keys.default;}catch{/* fallback */}}
 return env(legacy);
}
Deno.serve(async req=>{
 const url=env('SUPABASE_URL');
 const publishable=getKey('SUPABASE_PUBLISHABLE_KEYS','SUPABASE_ANON_KEY');
 const service=getKey('SUPABASE_SECRET_KEYS','SUPABASE_SERVICE_ROLE_KEY');
 return handleRuntimeRequest(req,{
  admit,
  trace(sample){
   // Always retain the bounded timings of failures; exclude request and operation IDs.
   if(sample.outcome==='429'||Number(sample.outcome)>=500||sample.totalMs>=12000){
    const {action,authMs,admissionMs,dbMs,dbCalls,totalMs,outcome}=sample;
    console.info(JSON.stringify({metric:'runtime_failure_timing',action,authMs,admissionMs,dbMs,dbCalls,totalMs,outcome}));
   }
   if(env('IFWEE_RUNTIME_TIMING')==='1')console.info(JSON.stringify({metric:'runtime_request',...sample}));
  },
  async identify(token){
   if(!url||!publishable)return null;
   const res=await fetch(url+'/auth/v1/user',{headers:{apikey:publishable,Authorization:'Bearer '+token}});
   if(!res.ok)return null;
   const user=await res.json();return typeof user.id==='string'&&user.is_anonymous!==true?user.id:null;
  },
  async rpc(name,args){
   if(!url||!service)throw new Error('INTERNAL_ERROR');
   const headers:Record<string,string>={apikey:service,'Content-Type':'application/json'};
   if(!service.startsWith('sb_secret_'))headers.Authorization='Bearer '+service;
   const res=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(args)});
   if(!res.ok){
    let code='INTERNAL_ERROR';try{const e=await res.json();
    if(['INVALID_INPUT','FORBIDDEN','NOT_FOUND','REVISION_CONFLICT','OPERATION_CONFLICT','EXPIRED','TEMPLATE_REVOKED','LIMIT_EXCEEDED','RATE_LIMITED'].includes(e.message))code=e.message;
    else if(e.code==='42501')code='FORBIDDEN';else if(e.code==='40001')code='REVISION_CONFLICT';}catch{/* no details */}
    throw new Error(code);
   }
   return res.json();
  }
 });
});
