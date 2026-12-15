import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
const source='5e55822d75cc91d06f65c58e8e698d24e45e5e6f';
const repo='NFF98/ifwee-test-reports';
const selected=['TC001','TC006','TC007'];
const prior=resolve('test-results/alpha14-live-runs/a14-20261215152718503-4008/bundle.json');
const run='upl-regression-'+new Date().toISOString().replace(/\D/g,'')+'-'+process.pid;
const dir=resolve('test-results/alpha14-live-runs',run);
mkdirSync(dir,{recursive:true});
function gh(...args){
 const p=spawnSync('gh',args,{encoding:'utf8',timeout:60000,windowsHide:true,maxBuffer:1024*1024});
 if(p.status!==0)throw Error('PRIVATE_REPORT_COMMAND_FAILED');
 return p.stdout.trim();
}
function upload(name,obj){
 const file=join(dir,name+'.json');writeFileSync(file,JSON.stringify(obj,null,2)+'\n','utf8');
 if(gh('repo','view',repo,'--json','visibility','--jq','.visibility')!=='PRIVATE')throw Error('PRIVATE_REPORT_DESTINATION_REQUIRED');
 console.log(gh('issue','comment','1','-R',repo,'-F',file));
}
// Actual fields have already been sanitized by the original reporter. Strip
// credentials, identifiers, paths and raw payload/header lines again. Retain
// only short error descriptions, not media, logs, request bodies or accounts.
function safeError(raw){
 const lines=String(raw??'').split(/\r?\n/).map(x=>x.replace(/\x1b\[[0-9;]*m/g,'').trim())
  .filter(x=>x&&!/authorization|apikey|password|secret|credential|access.token|refresh.token|cookie|request.body|headers|invite=|https?:\/\/|@example\.com/i.test(x))
  .filter(x=>!/^\s*at\s|^Call log:|^[-=]{5,}|^[{[]/.test(x))
  .slice(0,5);
 return lines.join('\n')
  .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g,'[JWT]')
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[EMAIL]')
  .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi,'[UUID]')
  .replace(/(?:[A-Za-z]:\\|\/(?:home|Users|mnt|tmp)\/)[^\r\n"'<>]*/g,'[PATH]')
  .replace(/\b[A-Za-z0-9_-]{32,}\b/g,'[OPAQUE]')
  .replace(/\bQA-[A-Za-z0-9_-]+\b/g,'[QA]')
  .slice(0,320);
}
function groups(rows){
 const out=new Map();
 for(const row of rows??[]){
  if(!/^(?:TC\d{3}|A1[34]-\d{3}|FP-[AM]\d{2}|Q06-\d{3}-\d{2})$/.test(row.id)||!['FAIL','BLOCKED'].includes(row.status))continue;
  const error=safeError(row.actual)||'NO_SAFE_ERROR_EXCERPT';
  const k=row.status+'|'+error;
  if(!out.has(k))out.set(k,{status:row.status,error,ids:[]});
  out.get(k).ids.push(row.id);
 }
 return [...out.values()].sort((a,b)=>b.ids.length-a.ids.length);
}
const old=JSON.parse(readFileSync(prior,'utf8'));
if(old.source!==source||old.runId!=='a14-20261215152718503-4008')throw Error('PRIOR_BUNDLE_MISMATCH');
upload('prior-diagnostics',{kind:'upl-regression-root-cause-evidence',source,runId:old.runId,
 phases:old.phases.map(p=>({name:p.name,groups:groups([...(p.report?.rows??[]),...(p.report?.supplemental??[])])})),formalAcceptance:false});
const env={...process.env,IFWEE_ALPHA13_LIVE:'1',IFWEE_RELEASE_VERSION:'alpha-1.4',
 IFWEE_ALPHA13_RELEASE_SHA:source,IFWEE_ALPHA12_RUN_ID:run,PYTHONUTF8:'1',
 DEBUG:'',PWDEBUG:'',PLAYWRIGHT_HTML_OPEN:'never',
 IFWEE_ALPHA13_ACCOUNTS_FILE:join(process.env.LOCALAPPDATA,'IFWEE','Alpha13-full-product-private','accounts.env')};
for(const k of ['IFWEE_ALPHA13_LOCAL','IFWEE_ALPHA13_CONTROL','IFWEE_TEST_ADMIN_KEY','IFWEE_FULL_PRODUCT','IFWEE_FULL_CAPACITY_ONLY','IFWEE_FULL_TIER','IFWEE_FULL_TRIALS','IFWEE_ALPHA14_MODULES_ONLY'])delete env[k];
if(!existsSync(env.IFWEE_ALPHA13_ACCOUNTS_FILE))throw Error('QA_POOL_MISSING');
const require=createRequire(import.meta.url);
if(!env.PLAYWRIGHT_BROWSERS_PATH&&!existsSync(require('@playwright/test').chromium.executablePath())){
 const cache=join(process.env.TEMP??process.env.TMP,'ifwee-alpha12-browsers');
 if(existsSync(cache))env.PLAYWRIGHT_BROWSERS_PATH=cache;
}
console.log('Targeted regression probe only: '+selected.join(', '));
const p=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test',
 '--config=playwright.alpha13-live.config.ts','--grep','\\bTC(?:001|006|007)\\b'],
 {env,stdio:'inherit',timeout:900000,windowsHide:false});
const resultPath=join(dir,'alpha13-result','results.json');
const result=existsSync(resultPath)?JSON.parse(readFileSync(resultPath,'utf8')):null;
const rows=selected.map(id=>{const row=result?.rows?.find(r=>r.id===id);return {id,status:row?.status??'NOT RUN',error:row&&row.status!=='PASS'?safeError(row.actual):undefined};});
upload('probe-receipt',{kind:'upl-regression-probe',source,runId:run,exitCode:p.status,
 gate:result?.gate?.status??'NOT RUN',deploymentVerified:!!result&&!result.deploymentError&&result.source===source,
 rows,formalAcceptance:false,original352Unchanged:true});
console.log(JSON.stringify(rows,null,2));
process.exit(rows.every(r=>r.status==='PASS')&&p.status===0?0:1);
