import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,readFileSync,writeFileSync,createWriteStream} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SOURCE,SELECTED,PHASES,assertEnumeration,combinePhaseRows,mergeObserved,counts} from './upl-remaining-contract.mjs';

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(repo);
const reportRepo='NFF98/ifwee-test-reports';
const expectedEdgeHash='d89a181f2e01200dc668aeffd731601be1f736e77a23cbff498c003ddd2fcc86';
const runId='remaining-'+new Date().toISOString().replace(/\D/g,'')+'-'+process.pid;
const root=join(repo,'test-results','alpha14-live-runs',runId);
mkdirSync(root,{recursive:true});
const env={...process.env,GH_PROMPT_DISABLED:'1',GIT_TERMINAL_PROMPT:'0',CI:'true',PYTHONUTF8:'1',
 IFWEE_ALPHA13_LIVE:'1',IFWEE_RELEASE_VERSION:'alpha-1.4',IFWEE_ALPHA13_RELEASE_SHA:SOURCE,IFWEE_UPL_TRACE_PROBE:'1',
 PLAYWRIGHT_HTML_OPEN:'never',DEBUG:'',PWDEBUG:''};
for(const key of ['IFWEE_ALPHA13_LOCAL','IFWEE_ALPHA13_CONTROL','IFWEE_TEST_ADMIN_KEY','IFWEE_FULL_PRODUCT','IFWEE_FULL_CAPACITY_ONLY','IFWEE_FULL_TIER','IFWEE_FULL_TRIALS','IFWEE_ALPHA14_MODULES_ONLY','IFWEE_UPL_DIAGNOSTICS_DIR'])delete env[key];
if(process.env.LOCALAPPDATA)env.IFWEE_ALPHA13_ACCOUNTS_FILE=join(process.env.LOCALAPPDATA,'IFWEE','Alpha13-full-product-private','accounts.env');
const summary={kind:'alpha14-remaining30-verification',source:SOURCE,verifier:null,runId,formalAcceptance:false,original352Unchanged:true,
 previousEvidence:'7755227719',phases:[],rows:SELECTED.map(id=>({id,status:'NOT RUN'})),counts:counts([]),stopReason:null};
let privateVerified=false,child=null,cancelled=false,ownedStop=null,logSequence=0;
const read=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
function persist(){
 summary.counts=counts(summary.rows);
 writeFileSync(join(root,'summary.json'),JSON.stringify(summary,null,2)+'\n',{mode:0o600});
}
function fixedRun(name,command,args,options={}){
 const result=spawnSync(command,args,{cwd:repo,env,encoding:'utf8',timeout:options.timeout??60000,maxBuffer:8*1024*1024,windowsHide:true});
 if(result.error||result.status!==0){
  writeFileSync(join(root,++logSequence+'-'+name+'.log'),String(result.stdout??'')+'\n'+String(result.stderr??''),{mode:0o600});
  throw Error(name.toUpperCase().replace(/-/g,'_')+'_FAILED');
 }
 return String(result.stdout??'').trim();
}
function jsonFrom(text){
 for(let i=0;i<text.length;i++)if(text[i]==='{'||text[i]==='[')try{return JSON.parse(text.slice(i));}catch{}
 throw Error('EDGE_METADATA_JSON_MISSING');
}
function edgeCheck(){
 let text;
 if(process.platform==='win32'){
  text=fixedRun('edge-metadata',process.env.ComSpec??'cmd.exe',['/d','/s','/c','npx --yes supabase@3.6.0 --yes functions list --project-ref qrvevcevnadlbytapakx -o json']);
 }else text=fixedRun('edge-metadata','npx',['--yes','supabase@3.6.0','--yes','functions','list','--project-ref','qrvevcevnadlbytapakx','-o','json']);
 const data=jsonFrom(text),functions=Array.isArray(data)?data:data.functions;
 const edge=functions?.find(x=>x.slug==='ifwee-runtime');
 if(edge?.status!=='ACTIVE'||edge.verify_jwt!==true||edge.version!==13||edge.ezbr_sha256!==expectedEdgeHash)throw Error('DEPLOYED_EDGE_CHANGED');
 summary.edge={version:edge.version,verifyJwt:true,hash:edge.ezbr_sha256};
}
function deploymentCheck(){
 fixedRun('deployment-preflight',process.execPath,['scripts/alpha12-acceptance-preflight.mjs'],{timeout:30000});
}
function stopOwned(reason){
 if(!child||ownedStop)return;
 ownedStop=reason;
 if(process.platform==='win32')spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:15000,windowsHide:true});
 else child.kill('SIGTERM');
}
process.once('SIGINT',()=>{cancelled=true;stopOwned('CANCELLED');});
async function stage(spec){
 deploymentCheck();edgeCheck();
 const id=runId+'-'+spec.name;
 const directory=join(repo,'test-results','alpha14-live-runs',id);
 mkdirSync(directory,{recursive:true});
 const phase={name:spec.name,selected:spec.ids,runId:id,status:'PREPARING',exitCode:null};
 summary.phases.push(phase);persist();
 const config=spec.original?'playwright.alpha13-live.config.ts':'playwright.alpha13-full.config.ts';
 const grep='\\b(?:'+spec.ids.join('|')+')\\b';
 const phaseEnv={...env,IFWEE_ALPHA12_RUN_ID:id,IFWEE_UPL_DIAGNOSTICS_DIR:directory,
  ...(spec.original?{}:{IFWEE_FULL_PRODUCT:'1',IFWEE_FULL_TRIALS:'1',IFWEE_ALPHA14_MODULES_ONLY:'1'})};
 const listed=spawnSync(process.execPath,[cli,'test','--config='+config,'--grep',grep,'--list','--reporter=json'],{
  cwd:repo,env:phaseEnv,encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024,windowsHide:true});
 if(listed.error||listed.status!==0)throw Error('CASE_ENUMERATION_FAILED');
 assertEnumeration(JSON.parse(listed.stdout),spec.ids);
 phase.status='RUNNING';persist();
 const originalReporter=spec.original?'./tests/alpha12-live/reporter.ts':'./tests/alpha12-live/full-product-reporter.ts';
 const args=[cli,'test','--config='+config,'--grep',grep,'--reporter=list,'+originalReporter+',./tests/alpha12-live/convergence-reporter.mjs'];
 ownedStop=null;
 console.log('IFWEE '+spec.name+': '+spec.ids.length+' selected cases; no retries.');
 const log=createWriteStream(join(directory,'execution.log'),{mode:0o600});
 phase.exitCode=await new Promise((done,reject)=>{
  const current=spawn(process.execPath,args,{cwd:repo,env:phaseEnv,stdio:['ignore','pipe','pipe'],windowsHide:true});
  child=current;
  let carry='';
  const pulse=setInterval(()=>console.log('IFWEE '+spec.name+': running...'),20000);
  const watchdog=setTimeout(()=>stopOwned('WATCHDOG'),spec.limitMs);
  current.stdout.on('data',data=>{
   log.write(data);carry+=data.toString('utf8');
   const lines=carry.split(/\r?\n/);carry=lines.pop()??'';
   for(const line of lines){
    const progress=/^IFWEE_CASE:(TC\d{3}|FP-[AM]\d{2}|A14-\d{3}):(PASS|FAIL|BLOCKED|NOT RUN)$/.exec(line);
    if(progress)console.log(progress[1]+': '+progress[2]);
    if(line.trim()==='IFWEE_CONVERGENCE_STOP:RATE_LIMITED')stopOwned('RATE_LIMITED');
   }
   if(carry.length>100000)carry=carry.slice(-10000);
  });
  current.stderr.on('data',data=>log.write(data));
  const finish=()=>{clearInterval(pulse);clearTimeout(watchdog);child=null;log.end();};
  current.once('error',error=>{finish();reject(error);});
  current.once('close',code=>{finish();done(code??1);});
 });
 let verified=false;
 try{deploymentCheck();edgeCheck();verified=true;}catch{phase.verificationError='DEPLOYMENT_RECHECK_FAILED';}
 const nativePath=join(directory,spec.original?'alpha13-result/results.json':'full-product-results.json');
 const observedPath=join(directory,'observed.json');
 const native=existsSync(nativePath)?read(nativePath):null,observed=existsSync(observedPath)?read(observedPath):null;
 verified=verified&&native?.source===SOURCE&&observed?.source===SOURCE&&observed.reporterErrors===0&&
  (spec.original?native.gate?.status==='PASS'&&!native.deploymentError:native.deploymentVerified===true);
 if(!native||!observed)phase.evidenceMissing=true;
 const rows=combinePhaseRows(spec.ids,native,observed,verified);
 summary.rows=mergeObserved(summary.rows,rows);
 phase.status=ownedStop?'STOPPED':rows.every(x=>x.status==='PASS')&&phase.exitCode===0?'PASS':'INCOMPLETE';
 phase.deploymentVerified=verified;phase.counts=counts(rows);
 if(ownedStop)summary.stopReason=ownedStop;
 else if(!verified)summary.stopReason='PHASE_OR_DEPLOYMENT_EVIDENCE_INCOMPLETE';
 persist();
 if(cancelled)summary.stopReason='CANCELLED';
}
let cli;
try{
 privateVerified=fixedRun('private-destination','gh',['repo','view',reportRepo,'--json','visibility','--jq','.visibility'])==='PRIVATE';
 if(!privateVerified)throw Error('PRIVATE_DESTINATION_REQUIRED');
 summary.verifier=fixedRun('verifier-sha','git',['rev-parse','HEAD']);
 if(!/^[0-9a-f]{40}$/.test(summary.verifier))throw Error('VERIFIER_SHA_INVALID');
 if(fixedRun('verifier-clean','git',['status','--porcelain','--untracked-files=no']))throw Error('VERIFIER_TRACKED_FILES_DIRTY');
 if(!env.IFWEE_ALPHA13_ACCOUNTS_FILE||!existsSync(env.IFWEE_ALPHA13_ACCOUNTS_FILE))throw Error('QA_POOL_MISSING');
 const require=createRequire(import.meta.url);
 cli=resolve(dirname(require.resolve('@playwright/test/package.json')),'cli.js');
 if(!env.PLAYWRIGHT_BROWSERS_PATH&&!existsSync(require('@playwright/test').chromium.executablePath())){
  const cache=join(process.env.TEMP??process.env.TMP??'','ifwee-alpha12-browsers');
  if(existsSync(cache))env.PLAYWRIGHT_BROWSERS_PATH=cache;
 }
 const prior=JSON.parse(fixedRun('prior-proof','gh',['api','repos/'+reportRepo+'/issues/comments/7755227719']));
 const proof=JSON.parse(prior.body.replace(/^\uFEFF/,''));
 if(proof.source!==SOURCE||proof.deployment!=='PASS'||proof.TC006!=='PASS'||proof.edgeVersion!==13||proof.edgeHash!==expectedEdgeHash)throw Error('PRIOR_FIX_PROOF_MISMATCH');
 edgeCheck();deploymentCheck();persist();
 for(const spec of PHASES){
  if(summary.stopReason||cancelled)break;
  if(spec.requiresAllPreviousPass){
   const previous=summary.rows.filter(row=>row.id!=='TC099');
   if(previous.some(row=>row.status!=='PASS')){summary.stopReason='CAPACITY_HELD_FOR_REMAINING_SMALL_CASE_FAILURES';break;}
  }
  await stage(spec);
 }
 summary.stopReason??='SELECTED_VERIFICATION_FINISHED';
}catch(error){
 const code=String(error?.message??'');
 summary.stopReason=/^[A-Z][A-Z0-9_]{1,100}$/.test(code)?code:'RUNNER_EXCEPTION';
 summary.errorType=error?.name==='Error'?'Error':'RuntimeError';
}finally{
 persist();
 if(privateVerified){
  try{
   if(fixedRun('private-destination-recheck','gh',['repo','view',reportRepo,'--json','visibility','--jq','.visibility'])!=='PRIVATE')throw Error('PRIVATE_DESTINATION_REQUIRED');
   const url=fixedRun('upload','gh',['issue','comment','1','-R',reportRepo,'-F',join(root,'summary.json')]);
   if(/^https:\/\/github\.com\/NFF98\/ifwee-test-reports\/issues\/1#issuecomment-\d+$/.test(url))console.log(url);
  }catch{console.log('PRIVATE_REPORT_UPLOAD_FAILED; local summary preserved.');process.exitCode=2;}
 }
 console.log(JSON.stringify({runId,selected:SELECTED.length,counts:summary.counts,stopReason:summary.stopReason,formalAcceptance:false}));
 if(process.exitCode!==2)process.exitCode=summary.rows.every(row=>row.status==='PASS')?0:1;
}
