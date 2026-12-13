import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {createIsolatedPostgres} from './alpha13-test-postgres.mjs';
import {verifiedReservationOperator} from '../packages/cooperation-intelligence/reservation-operator.ts';
import {createFixtureControls} from './alpha13-fixture-controls.mjs';

const moduleUrl=process.env.IFWEE_ALPHA_TEST_PGLITE_MODULE;
if(!moduleUrl?.startsWith('file:'))throw new Error('IFWEE_ALPHA_TEST_PGLITE_MODULE 必須指向本機 PostgreSQL 測試模組。');
const db=await createIsolatedPostgres(moduleUrl);
const accounts=[...'ABCDEFGHIJKLMNOPQRST'].map((alias,index)=>({
 id:`00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,
 email:`${alias.toLowerCase()}@alpha13.test`,password:'ifwee-local-acceptance',
 aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-12-13T00:00:00Z',
}));
for(const {id} of accounts)await db.query('insert into auth.users values($1) on conflict do nothing',[id]);
await db.exec(`
 alter table realtime.messages add column ordinal bigint generated always as identity, add column event text;
 grant select (ordinal,event) on realtime.messages to authenticated;
 create or replace function realtime.send(payload jsonb,event text,topic text,private boolean) returns void
 language sql as $$ insert into realtime.messages(topic,extension,payload,event) values(topic,'broadcast',payload,event) $$;
`);

const knowledgeSpec={semanticVersion:'ifwee-promise-zh-Hant-1',maxQuestions:4,questionCost:2,openOptions:3,
 minRemainingMinutes:0,bundle:{semantic:{freePickupAliases:['可以免費接送']},
 function:{discoveryTargets:'resources-and-tasks'},interaction:{entry:'statement-first'},operator:{reservation:verifiedReservationOperator}}};
const [{id:knowledgeId,content_hash:knowledgeHash}]=(await db.query(
 `insert into ifwee_private.cooperation_discovery_versions(id,goal_kind,version,spec,source_hash)
  values(gen_random_uuid(),'composition',9001,$1,$2) returning id,content_hash`,
 [knowledgeSpec,'a'.repeat(64)])).rows;
await db.query('select ifwee_private.approve_cooperation_discovery($1,$2,$3,$4,$5)',
 [knowledgeId,'a'.repeat(64),knowledgeHash,'b'.repeat(64),'隔離驗收']);

const sessions=new Map();
const authTokens=new Map();
const port=Number(process.env.IFWEE_ALPHA13_LOCAL_PORT??4195);
const origin=`http://127.0.0.1:${port}`;
const site=resolve('apps/web/dist-alpha13-acceptance');
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
 'Access-Control-Allow-Headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile'};
const respond=(res,status,body)=>res.writeHead(status,{'Content-Type':'application/json',...cors}).end(JSON.stringify(body));
const userFor=req=>sessions.get(req.headers.authorization?.replace(/^Bearer /,''));
const groupRPCs=new Set(['ifwee_create_group','ifwee_create_invite','ifwee_preview_invite','ifwee_redeem_invite',
 'ifwee_revoke_invite','ifwee_leave_group','ifwee_list_messages','ifwee_send_message']);
const runtimeRPCs=new Set(['ifwee_cooperation','ifwee_cooperation_round','ifwee_cooperation_analysis','ifwee_runtime',
 'ifwee_graph_factory','ifwee_graph_batch','ifwee_typed_runtime','ifwee_runtime_catalog','ifwee_runtime_create',
 'ifwee_runtime_create_derived','ifwee_runtime_load','ifwee_runtime_commit']);
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function sql(role,actor,query,args=[],topic){
 return db.transaction(async tx=>{
  await tx.exec(role==='authenticated'?'set local role authenticated':'set local role service_role');
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
  if(topic)await tx.query("select set_config('ifwee.test.topic',$1,true)",[topic]);
  return (await tx.query(query,args)).rows;
 });
}

async function rpc(role,actor,name,args){
 if(!(role==='authenticated'?groupRPCs:runtimeRPCs).has(name))throw new Error('NOT_FOUND');
 const entries=Object.entries(args);
 if(entries.some(([key])=>!/^p_[a-z_]+$/.test(key)))throw new Error('INVALID_INPUT');
 const bindings=entries.map(([key],index)=>`${key} => $${index+1}`);
 const [result]=await sql(role,actor,`select public.${name}(${bindings.join(',')}) as result`,entries.map(([,value])=>value));
 return result?.result??null;
}

function signIn(account){
 const expires=Math.floor(Date.now()/1000)+3600;
 const claims=Buffer.from(JSON.stringify({sub:account.id,exp:expires,role:'authenticated'})).toString('base64url');
 const access=`eyJhbGciOiJIUzI1NiJ9.${claims}.${randomUUID()}`;
 const refresh=randomUUID();
 const {password:_,...user}=account;
 sessions.set(access,user);
 authTokens.set(refresh,account);
 return {access_token:access,refresh_token:refresh,expires_at:expires,expires_in:3600,token_type:'bearer',user};
}

async function json(req){
 let size=0;
 const data=[];
 for await(const chunk of req){
  size+=chunk.length;
  if(size>65536)throw new Error('INVALID_INPUT');
  data.push(chunk);
 }
 return JSON.parse(Buffer.concat(data).toString('utf8'));
}
const codes={FORBIDDEN:403,UNAUTHENTICATED:401,NOT_FOUND:404,REVISION_CONFLICT:409,OPERATION_CONFLICT:409,
 EXPIRED:410,INVALID_INPUT:400,INVITE_INVALID:400,OWNER_CANNOT_LEAVE:400,RATE_LIMITED:429};

const {edge,controlRequest}=await createFixtureControls({db,sql,rpc,userFor,respond,json,uuid,accounts});

async function dispatch(req,res){
 const url=new URL(req.url,origin);
 const {pathname}=url;
 if(req.headers.host!==`127.0.0.1:${port}`||url.origin!==origin)return respond(res,403,{});
 if(req.method==='OPTIONS')return res.writeHead(204,cors).end();
 if(pathname==='/_fixture/ready')return respond(res,200,{fixture:'alpha13-local',instance:process.env.IFWEE_ALPHA13_INSTANCE});
 if(pathname==='/_fixture/control')return controlRequest(req,res);
 if(pathname==='/auth/v1/token'&&req.method==='POST'){
  const input=await json(req);
  const account=url.searchParams.get('grant_type')==='refresh_token'?authTokens.get(input.refresh_token):
   accounts.find(row=>row.email===input.email&&row.password===input.password);
  return account?respond(res,200,signIn(account)):respond(res,400,{message:'Invalid login credentials'});
 }
 if(pathname==='/auth/v1/logout'){
  sessions.delete(req.headers.authorization?.replace(/^Bearer /,''));
  return res.writeHead(204,cors).end();
 }
 const user=userFor(req);
 if(pathname==='/auth/v1/user')return user?respond(res,200,user):respond(res,401,{message:'UNAUTHENTICATED'});
 if(pathname==='/functions/v1/ifwee-runtime'&&req.method==='POST'){
  const response=await edge(new Request(url,{method:'POST',
   headers:{authorization:req.headers.authorization??''},body:JSON.stringify(await json(req))}));
  return respond(res,response.status,await response.json());
 }
 if(pathname==='/rest/v1/groups'||pathname.startsWith('/rest/v1/rpc/')||pathname==='/_fixture/events'){
  if(!user)return respond(res,401,{message:'UNAUTHENTICATED'});
  if(pathname==='/rest/v1/groups')return respond(res,200,
   await sql('authenticated',user.id,'select id,name,owner_id,created_at from public.groups order by created_at desc'));
  if(pathname.startsWith('/rest/v1/rpc/')&&req.method==='POST')
   return respond(res,200,await rpc('authenticated',user.id,pathname.split('/').at(-1),await json(req)));
  const topic=url.searchParams.get('topic');
  const after=Number(url.searchParams.get('after'));
  if(!topic?.startsWith('group:')||!uuid.test(topic.slice(6))||!Number.isSafeInteger(after)||after<0)
   return respond(res,400,{message:'INVALID_INPUT'});
  const rows=await sql('authenticated',user.id,
   'select ordinal, event, payload from realtime.messages where topic=$1 and ordinal>$2 order by ordinal limit 100',
   [topic,after],topic);
  return respond(res,200,rows.map(row=>({...row,ordinal:Number(row.ordinal)})));
 }
 if(req.method!=='GET')return respond(res,404,{});
 const file=resolve(site,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(site+sep))return respond(res,404,{});
 const content=await readFile(file).catch(()=>null);
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
 return content?res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(content):respond(res,404,{});
}
createServer((req,res)=>void dispatch(req,res).catch(error=>{
 const code=error.code==='42501'?'FORBIDDEN':error.code==='40001'?'REVISION_CONFLICT':error.message;
 if(!codes[code]&&error.code)console.error('SQL 測試錯誤',error.code,code);
 if(!res.headersSent)respond(res,codes[code]??500,{message:codes[code]?code:'INTERNAL_ERROR'});
})).listen(port,'127.0.0.1',()=>console.log('Alpha 1.3 隔離瀏覽器測試：'+origin));
