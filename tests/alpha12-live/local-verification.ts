import {createHash,randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {alphaApi,alphaUrl,alpha14Live,localAcceptance} from './accounts';
import {createClient} from '@supabase/supabase-js';
import {action,openRound,plan,resource,seats,startRound} from './flows';
import {Blocked,list,refresh,snapshot,type Live,type User} from './session';

type Candidate={id:string;version:number;source_hash:string;content_hash:string;source:string;spec:string;verificationHash:string};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');

export async function control<T>(action:string,args:Record<string,unknown>={},status=200):Promise<T>{
 const key=process.env.IFWEE_ALPHA13_CONTROL;
 if(!key||!localAcceptance)throw new Error('僅供有隔離控制憑證的測試。');
 const reply=await fetch(new URL('/_fixture/control',alphaUrl),{method:'POST',signal:AbortSignal.timeout(5000),
  headers:{'content-type':'application/json','x-ifwee-test-control':key},body:JSON.stringify({action,...args})});
 expect(reply.status).toBe(status);
 return reply.json();
}

async function attach(title:string,value:unknown){
 await test.info().attach(title,{body:JSON.stringify(value,null,2),contentType:'application/json'});
}

async function sessionToken(user:User){
 const state=await user.context.storageState();
 const stored=state.origins.flatMap(origin=>origin.localStorage).find(entry=>/^sb-.+-auth-token$/.test(entry.name));
 if(!stored)throw new Blocked('測試瀏覽器未取得登入工作階段。');
 const token=JSON.parse(stored.value).access_token;
 if(typeof token!=='string')throw new Blocked('測試工作階段不可用。');
 return token as string;
}
let appPublicKey:string|undefined;
let observedUplTransport=false;
async function publicKey(user:User){
 if(appPublicKey)return appPublicKey;
 const [response]=await Promise.all([user.page.waitForResponse(r=>[alphaApi+'/rest/v1/rpc/ifwee_list_messages',alphaApi+'/rest/v1/rpc/ifwee_upl_chat_list_v2'].includes(r.url())&&r.ok()),refresh(user)]);
 observedUplTransport=response.url().endsWith('/ifwee_upl_chat_list_v2');
 const key=(await response.request().allHeaders()).apikey;
 if(!key?.startsWith('sb_publishable_'))throw new Blocked('APP publishable key verification failed.');
 appPublicKey=key;return key;
}
export async function authenticated(user:User,path:string,body?:Record<string,unknown>){
 const token=await sessionToken(user);
 if(!alpha14Live)return fetch(new URL(path,alphaUrl),{
  method:body?'POST':'GET',signal:AbortSignal.timeout(5000),
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
  ...(body?{body:JSON.stringify(body)}:{}),
 });
 const url=new URL(path,alphaApi);
 if(url.origin!==alphaApi)throw new Error('Alpha-only request required');
 const key=await publicKey(user);
 let result:{status:number;text:string};
 try{
  result=await user.page.evaluate(async({url,key,token,body,upl})=>{
   const response=await fetch(url,{method:body?'POST':'GET',signal:AbortSignal.timeout(12000),redirect:'error',
    headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',...(upl?{'X-IFWEE-UPL':'2'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   return {status:response.status,text:await response.text()};
  },{url:url.href,key,token,body,upl:observedUplTransport&&url.pathname==='/functions/v1/ifwee-runtime'});
 }catch{throw new Blocked('Live authenticated browser request unavailable.');}
 if(result.status===429||result.status>=500)throw new Blocked('Live authenticated browser HTTP '+result.status);
 return new Response(result.text,{status:result.status,headers:{'Content-Type':'application/json'}});
}
// Read-only actual private-channel authorization probe, using only the case's
// already authenticated QA identities and existing public key, no admin access.
export async function privateChannelStatus(user:User,groupId:string){
 const token=await sessionToken(user),key=await publicKey(user);
 const client=createClient(alphaApi,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},accessToken:async()=>token});
 const channel=client.channel('group:'+groupId,{config:{private:true}}).on('broadcast',{event:'cooperation'},()=>{});
 try{
  await client.realtime.setAuth(token);
  return await new Promise<{status:string;denied:boolean}>(resolve=>{
   const timer=setTimeout(()=>resolve({status:'TIMED_OUT',denied:false}),10000);
   channel.subscribe((status,error)=>{
    clearTimeout(timer);
    resolve({status,denied:status==='CHANNEL_ERROR'&&/permission|unauthori[sz]ed|not authori[sz]ed|forbidden/i.test(error?.message??'')});
   });
  });
 }finally{client.realtime.disconnect();}
}
export const runtimeRequest=(user:User,body:Record<string,unknown>)=>authenticated(user,'/functions/v1/ifwee-runtime',body);

export async function coordinates(user:User,title:string,group:string){
 const proposal=(await list(user)).find(entry=>entry.title===title&&entry.roundId);
 if(!proposal?.roundId)throw new Error('未找到本案輪次。');
 const groups=await (await authenticated(user,alpha14Live?'/rest/v1/groups?select=id,name':'/rest/v1/groups')).json() as {name:string;id:string}[];
 const item=groups.find(entry=>entry.name===group);
 if(!item)throw new Error('未找到本案群組。');
 return {groupId:item.id,roundId:proposal.roundId};
}

const candidate=(version:number)=>control<Candidate>('candidate',{version});
const registry=(id:string)=>control<{active:boolean;revoked_at:string|null;verification_hash:string|null;source_hash:string;content_hash:string;spec:string}>('registry',{id});
const approval=(row:Candidate,as='owner',status=200,contentHash=row.content_hash)=>
 control<{approved:boolean;code?:string}>('approval',{id:row.id,sourceHash:row.source_hash,contentHash,verificationHash:row.verificationHash,as},status);

export const registryCases={
 async unapproved(live:Live){
  const title=await startRound(live,seats(1));
  const old=await snapshot(live.a,title);
  const row=await candidate(9201);
  const {groupId}=await coordinates(live.a,title,live.group);
  const result=await runtimeRequest(live.a,{action:'cooperation_propose',groupId,proposalId:randomUUID(),deadline:Date.now()+86_400_000,
   title:'要求指定待審版本',summary:'驗收候選',policy:{kind:'all'},goal:seats(1),knowledgeVersion:row.id});
  expect(result.status).toBe(400);
  expect((await list(live.a)).map(item=>item.title)).not.toContain('要求指定待審版本');
  expect(await snapshot(live.a,title)).toEqual(old);
  await attach('待審版本查核',await registry(row.id));
  expect(await registry(row.id)).toMatchObject({active:false,verification_hash:null});
 },
 async ordinary(){
  const row=await candidate(9202);
  const denied=await approval(row,'ordinary',400);
  await attach('成員角色審核請求',denied);
  expect(denied).toEqual({approved:false,code:'42501'});
  expect(await registry(row.id)).toMatchObject({active:false,verification_hash:null});
 },
 async hashes(){
  const row=await candidate(9203);
  expect(row.source_hash).toBe(hash(row.source));
  expect(row.content_hash).toBe(hash(row.spec));
  expect((await approval(row,'owner',400,'0'.repeat(64))).approved).toBe(false);
  expect((await registry(row.id)).active).toBe(false);
  expect((await approval(row)).approved).toBe(true);
  const published=await registry(row.id);
  await attach('隔離核准來源與雜湊',published);
  expect(published).toMatchObject({active:true,source_hash:row.source_hash,content_hash:row.content_hash,verification_hash:row.verificationHash});
  await control('revoke',{id:row.id});
 },
 async versions(live:Live){
  const v1=await candidate(9211);
  const v2=await candidate(9212);
  expect((await approval(v1)).approved).toBe(true);
  try{
   const old=await startRound(live,seats(1),'舊版核准輪次');
   await resource(live.b,old,1);
   await plan(live.a,old);
   await action(live.a,old,'select');
   await action(live.a,old,'confirm');
   const before=await snapshot(live.a,old);
   expect(before.knowledgeVersion?.id).toBe(v1.id);
   expect((await approval(v2)).approved).toBe(true);
   const current=await startRound(live,seats(1),'新版核准輪次');
   expect((await snapshot(live.a,current)).knowledgeVersion?.id).toBe(v2.id);
   await openRound(live.a,old);
   const after=await snapshot(live.a,old);
   expect(after.knowledgeVersion).toEqual(before.knowledgeVersion);
   expect(after.plan?.digest).toBe(before.plan?.digest);
   expect(after.confirmedCount).toBe(1);
  }finally{await control('revoke',{id:v1.id});await control('revoke',{id:v2.id});}
 },
 async malformed(){
  const evidence=await control<{legal:boolean;errors:boolean[];baseline:string;after:string}>('malformed-graph');
  await attach('值域與型別反例',evidence);
  expect(evidence).toMatchObject({legal:true,errors:[true,true],after:evidence.baseline});
 },
 async revocation(live:Live){
  const candidateVersion=await candidate(9221);
  expect((await approval(candidateVersion)).approved).toBe(true);
  const old=await startRound(live,seats(1),'待撤銷策略輪次');
  await resource(live.b,old,1);
  await plan(live.a,old);
  await action(live.a,old,'select');
  const before=await snapshot(live.a,old);
  expect(before.knowledgeVersion?.id).toBe(candidateVersion.id);
  await control('revoke',{id:candidateVersion.id});
  const newRound=await startRound(live,seats(1),'撤銷後新輪次');
  expect((await snapshot(live.a,newRound)).knowledgeVersion?.id).not.toBe(candidateVersion.id);
  await openRound(live.a,old);
  const after=await snapshot(live.a,old);
  expect(after.knowledgeVersion).toBeUndefined();
  expect(after.plan?.digest).toBe(before.plan?.digest);
  expect(after.stage).toBe('confirming');
  expect(await registry(candidateVersion.id)).toMatchObject({active:false,revoked_at:expect.any(String)});
 },
};
