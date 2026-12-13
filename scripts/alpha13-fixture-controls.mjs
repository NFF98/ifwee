import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {reviewCandidate} from '../packages/batch-factory/card-factory.ts';

const hash=input=>createHash('sha256').update(input).digest('hex');

export async function createFixtureControls({db,sql,rpc,userFor,respond,json,uuid,accounts}){
 const control=process.env.IFWEE_ALPHA13_CONTROL;
 const clocks=new Map();
 const backend='https://isolated-alpha-db.test';
 const key='sb_secret_alpha13_fixture_only';
 let outsideRequests=0;
 let edge;
 globalThis.Deno={
  env:{get:name=>({SUPABASE_URL:backend,SUPABASE_ANON_KEY:'sb_publishable_alpha13_fixture_only',SUPABASE_SERVICE_ROLE_KEY:key})[name]},
  serve:handler=>{edge=handler;},
 };
 globalThis.fetch=async (input,init)=>{
  const request=new Request(input,init);
  const target=new URL(request.url);
  const reply=(data,status=200)=>Response.json(data,{status});
  if(target.origin===backend){
   if(target.pathname==='/auth/v1/user'){
    const user=userFor({headers:{authorization:request.headers.get('authorization')}});
    return user?reply({id:user.id}):reply({},401);
   }
   if(target.pathname.startsWith('/rest/v1/rpc/')&&request.headers.get('apikey')===key){
    const name=target.pathname.split('/').at(-1);
    const args=await request.json();
    try{
     const data=await rpc('service_role',args.p_actor,name,args);
     if(name==='ifwee_cooperation_round'&&args.p_action==='load'&&clocks.has(args.p_args.roundId))
      return reply({...data,now:clocks.get(args.p_args.roundId)});
     return reply(data);
    }catch(error){return reply({code:error.code,message:error.message},400);}
   }
  }
  outsideRequests++;
  throw new Error('EXTERNAL_NETWORK_DISABLED');
 };
 await import('../supabase/functions/ifwee-runtime/index.ts');

 async function controlRequest(req,res){
  if(req.method!=='POST'||!control||req.headers['x-ifwee-test-control']!==control)return respond(res,404,{});
  const input=await json(req);
  if(input.action==='clock'&&uuid.test(input.roundId)&&Number.isSafeInteger(input.now)){
   clocks.set(input.roundId,input.now);
   return respond(res,200,{updated:true});
  }
  if(input.action==='outbound')return respond(res,200,{outsideRequests});
  if(input.action==='malformed-graph'){
   const candidate=JSON.parse(await readFile('fixtures/factory-holdout/manual-batch.raw.json','utf8'));
   const count=async()=> (await db.query('select count(*)::text as count from ifwee_private.graph_versions')).rows[0].count;
   const baseline=await count();
   const legal=await reviewCandidate(candidate);
   const errors=[];
   for(const value of [-1,'12']){
    candidate.spec.metric.maxValue=value;
    try{await reviewCandidate(candidate);errors.push(false);}catch{errors.push(true);}
   }
   return respond(res,200,{legal:typeof legal.hash==='string',errors,baseline,after:await count()});
  }
  if(input.action==='candidate'){
   const spec={semanticVersion:'ifwee-promise-zh-Hant-1',maxQuestions:12,questionCost:1,openOptions:3,minRemainingMinutes:0};
   const source=JSON.stringify(spec);
   const {rows:[row]}=await db.query(
    "insert into ifwee_private.cooperation_discovery_versions(goal_kind,version,spec,source_hash) values('resource',$1,$2,$3) returning id,version,source_hash,content_hash,spec::text",
    [input.version,spec,hash(source)]);
   return respond(res,200,{...row,source,verificationHash:hash('隔離測試核對內容雜湊')});
  }
  if(input.action==='approval'&&uuid.test(input.id)){
   const params=[input.id,input.sourceHash,input.contentHash,input.verificationHash,'隔離工程驗收'];
   const statement='select ifwee_private.approve_cooperation_discovery($1,$2,$3,$4,$5)';
   try{
    if(input.as==='ordinary')await sql('authenticated',accounts[0].id,statement,params);
    else await db.query(statement,params);
    return respond(res,200,{approved:true});
   }catch(error){return respond(res,400,{approved:false,code:error.code});}
  }
  if(input.action==='registry'&&uuid.test(input.id)){
   const {rows:[row]}=await db.query(`
    select v.source_hash,v.content_hash,v.spec::text,a.verification_hash,a.revoked_at,
     exists(select from ifwee_private.cooperation_discovery_channels c where c.version_id=v.id) as active
     from ifwee_private.cooperation_discovery_versions v
     left join ifwee_private.cooperation_discovery_approvals a on a.version_id=v.id where v.id=$1`,[input.id]);
   return respond(res,200,row);
  }
  if(input.action==='revoke'&&uuid.test(input.id)){
   await db.transaction(async tx=>{
    await tx.query('update ifwee_private.cooperation_discovery_approvals set revoked_at=now() where version_id=$1',[input.id]);
    await tx.query('delete from ifwee_private.cooperation_discovery_channels where version_id=$1',[input.id]);
   });
   return respond(res,200,{revoked:true});
  }
  return respond(res,400,{});
 }
 return {edge,controlRequest};
}
