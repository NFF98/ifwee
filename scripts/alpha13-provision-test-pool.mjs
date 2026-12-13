import {createClient} from '@supabase/supabase-js';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const ref='qrvevcevnadlbytapakx',url='https://'+ref+'.supabase.co';
const folder=process.argv[2];
if(!folder)throw Error('Private pool directory is required');
const key=process.env.IFWEE_TEST_ADMIN_KEY;
if(!key)throw Error('Local Alpha Auth Admin access required');
delete process.env.IFWEE_TEST_ADMIN_KEY;
const receipt=await fetch('https://nff98.github.io/ifwee-alpha-preview/deployment.json',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
const deployment=await receipt.json();
if(!receipt.ok||deployment.project!==ref||deployment.version!=='alpha-1.3'||deployment.source!=='5ac0cdd2138c3b2873aeab09a9e609fa334e3176')throw Error('Deployment mismatch; no accounts created');
const root=resolve(folder),file=resolve(root,'pool.json'),out=resolve(root,'accounts.env');
await mkdir(root,{recursive:true});
const atomic=async(path,text)=>{const temp=path+'.tmp';await writeFile(temp,text,{mode:0o600});await rename(temp,path);};
const aliases=[...'ABCDEFGHIJKLMNOPQRST',...Array.from({length:80},(_,i)=>'U'+String(i+21).padStart(3,'0'))];
let pool;
try{pool=JSON.parse(await readFile(file,'utf8'));}catch(e){
 if(e.code!=='ENOENT')throw Error('Existing private pool unreadable; no changes');
 const run=randomUUID().replaceAll('-','');
 pool={project:ref,run,users:aliases.map((alias,i)=>({alias,email:'ifwee-qa-'+run+'-'+String(i+1).padStart(3,'0')+'@example.com',password:'Qa!'+randomBytes(24).toString('base64url'),id:null}))};
 await atomic(file,JSON.stringify(pool));
}
if(pool.project!==ref||!(/^[a-f0-9]{32}$/.test(pool.run))||pool.users.length!==100||pool.users.some((u,i)=>u.alias!==aliases[i]||u.email!=='ifwee-qa-'+pool.run+'-'+String(i+1).padStart(3,'0')+'@example.com'||typeof u.password!=='string'||u.password.length<24))throw Error('Pool validation failed');
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const registered=new Map();
for(let page=1;page<=100;page++){
 const {data,error}=await admin.auth.admin.listUsers({page,perPage:1000});
 if(error)throw Error('Admin list failed: HTTP '+(error.status??'unknown'));
 for(const u of data.users)if(u.email?.startsWith('ifwee-qa-'+pool.run+'-'))registered.set(u.email,u.id);
 if(data.users.length<1000)break;
 if(page===100)throw Error('Account list exceeds safe scan limit');
}
let done=0;
for(const u of pool.users){
 if(u.id && registered.get(u.email)!==u.id)throw Error('Existing pool account changed; no destructive recovery');
 if(!u.id){
  if(registered.has(u.email)){
   // An earlier create may have succeeded before checkpoint. Never reset an existing password.
   u.id=registered.get(u.email);
  }else{
   const {data,error}=await admin.auth.admin.createUser({email:u.email,password:u.password,email_confirm:true,user_metadata:{display_name:'QA '+u.alias}});
   if(error||!data.user?.id)throw Error('Provisioning stopped at '+u.alias+'; HTTP '+(error?.status??'unknown')+'. Existing checkpoints preserved.');
   u.id=data.user.id;
  }
  await atomic(file,JSON.stringify(pool));
 }
 done++;
 if(done%10===0)console.log('Verified/provisioned test identities: '+done+'/100');
}
if(new Set(pool.users.map(u=>u.id)).size!==100)throw Error('Distinct account verification failed');
await atomic(out,'ALPHA12_CREDENTIALS_ROTATED=true\n'+pool.users.flatMap(u=>['ALPHA12_'+u.alias+'_EMAIL='+u.email,'ALPHA12_'+u.alias+'_PASSWORD='+u.password]).join('\n')+'\n');
console.log('100 isolated synthetic identities prepared; actual login still must be tested. No passwords printed.');
