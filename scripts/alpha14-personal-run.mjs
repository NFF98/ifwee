import {spawn,spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';

const release=process.env.IFWEE_ALPHA13_RELEASE_SHA??'cde624ac701040e75fb59372a3c466fb821294e4';
if(!/^[0-9a-f]{40}$/.test(release))throw Error('Expected exact release source SHA');
const tiers=[2,3,5,8,12,20,30];
const flags=new Set(process.argv.slice(2));
if([...flags].some(x=>!['--smoke-only','--list-only','--no-open','--gate-only'].includes(x)))throw Error('Unknown option');
const cli='node_modules/@playwright/test/cli.js';
const base={...process.env,IFWEE_ALPHA13_LIVE:'1',IFWEE_RELEASE_VERSION:'alpha-1.4',IFWEE_ALPHA13_RELEASE_SHA:release,DEBUG:'',PWDEBUG:'',PLAYWRIGHT_HTML_OPEN:'never'};
for(const x of ['IFWEE_ALPHA13_LOCAL','IFWEE_ALPHA13_CONTROL','IFWEE_FULL_PRODUCT','IFWEE_FULL_CAPACITY_ONLY','IFWEE_FULL_TIER','IFWEE_FULL_TRIALS','IFWEE_ALPHA14_MODULES_ONLY','IFWEE_TEST_ADMIN_KEY'])delete base[x];
const runId='a14-'+new Date().toISOString().replace(/[^0-9]/g,'')+'-'+process.pid;
const root=resolve('test-results/alpha14-live-runs');
const folder=join(root,runId);mkdirSync(folder,{recursive:true});
const bundle={version:'alpha-1.4',source:release,runId,formalAcceptance:false,phases:[],deferredBusiness:[50,100,200,500,1000],unverified:['Q01 independent human semantic gold','Q02 independent registry and LEGO coverage','Q03 independent math witness and quality','Q04 independent decision quality and inquiry comparison','Q05 actual batch AI and human review','Q06 backend common computation/queue measurements, legacy over-limit group preservation and full capacity proof','Q07 human UX/accessibility','Q08 actual human fulfillment and commercial value'],stopReason:null};
const download=resolve(process.env.USERPROFILE??process.env.HOME,'Downloads', 'IFWEE-Alpha14-Acceptance-'+runId+'.txt');
const statuses=['PASS','FAIL','BLOCKED','NOT RUN'];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){
 bundle.updatedAt=new Date().toISOString();
 writeFileSync(join(folder,'bundle.json'),JSON.stringify(bundle,null,2)+'\n');
 const matrix=[['階段','案例','分類','產品版本','優先','來源','方法','名稱','輸入','步驟','判準','範圍','覆核','狀態','實際結果','證據','備註','毫秒','人工']];
 const counts=Object.fromEntries(statuses.map(s=>[s,0]));
 let html='';
 for(const phase of bundle.phases){
  const rows=[...(phase.report?.rows??[]),...(phase.report?.supplemental??[])];
  for(const row of rows){
   if(row.status in counts)counts[row.status]++;
   const evidence=(row.evidence??[]).map(p=>join(phase.output,phase.original?'alpha13-result':'',p));
   matrix.push([phase.name,row.id,row.module??'',bundle.version,row.priority??'',release,'PW',row.title,row.input??'',row.steps??'',row.expected??'',phase.original?'原分母固定':'獨立追加','',row.status,row.actual,evidence.join('\n'),'',row.durationMs??'',row.human??'']);
  }
  html+='<h2>'+escape(phase.name)+'</h2><p>'+escape(phase.status)+' — '+escape(phase.note??'')+'</p>';
  const link=relative(folder,join(phase.output,phase.original?'alpha13-result/index.html':'full-html/index.html')).replaceAll('\\','/');
  if(existsSync(join(folder,link)))html+='<p><a href="'+escape(link)+'">完整報告、截圖及錄影</a></p>';
  html+='<table><thead><tr><th>案例</th><th>狀態</th><th>實際結果</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+escape(r.id+' '+r.title)+'</td><td>'+escape(r.status)+'</td><td>'+escape(r.actual)+'</td></tr>').join('')+'</tbody></table>';
 }
 // Matrix rows are phase observations, not unique test cases or a formal pass rate.
 writeFileSync(join(folder,'index.html'),'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>IFWEE Alpha 1.4</title><style>body{font:15px/1.55 system-ui;max-width:1200px;margin:30px auto;padding:0 20px;color:#193247}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}th{background:#edf4fa}</style><h1>IFWEE Alpha 1.4 獨立驗收</h1><p>來源：'+release+'</p><p>正式驗收：未完成；階段觀察不合併成通過率。</p><p>'+escape(bundle.stopReason??'執行中／未結案')+'</p><p><a href="acceptance.xlsx">Excel 矩陣</a> · <a href="bundle.json">完整 JSON</a></p>'+html+'<h2>尚須獨立證據</h2><p>'+escape(bundle.unverified.join('；'))+'</p></html>');
 const python=spawnSync('python',['scripts/alpha12-write-matrix.py',join(folder,'acceptance.xlsx')],{input:JSON.stringify({summary:[['項目','結果'],['版本',bundle.version],['來源',release],['正式驗收','false'],['階段觀察（非唯一案例）',JSON.stringify(counts)],['停止原因',bundle.stopReason??''],['Business','保留未驗收'],['待獨立證據',bundle.unverified.join('；')]],matrix,contract:[['驗收契約','範圍','判準','狀態'],['原100','固定100','95且全P0/SAFE','見原報告'],['Personal','2/3/5/8/12/20/30','每級30案≥29；安全0','見各階段'],['Q01–Q08','獨立品質及真人','不得以PW替代','尚須獨立證據']]}),encoding:'utf8',timeout:30000});
 bundle.excelGenerated=python.status===0;
 writeFileSync(join(folder,'bundle.json'),JSON.stringify(bundle,null,2)+'\n');
 if(process.env.IFWEE_FINAL352_RESULT_POINTER)writeFileSync(process.env.IFWEE_FINAL352_RESULT_POINTER,join(folder,'bundle.json'),'utf8');
 if(existsSync(resolve(download,'..')))writeFileSync(download,'\uFEFF'+JSON.stringify(bundle,null,2)+'\n');
}
async function stage(name,original,env={},extra=[],limitMs=45*60_000){
 const id=runId+'-'+name;
 const output=join(root,id);
 const phase={name,original,output,status:'RUNNING',exitCode:null,report:null};
 bundle.phases.push(phase);persist();
 console.log('\n=== '+name+' ===');
 const args=[cli,'test','--config='+ (original?'playwright.alpha13-live.config.ts':'playwright.alpha13-full.config.ts'),...extra];
 let timedOut=false;
 const code=await new Promise((done,reject)=>{
  const p=spawn(process.execPath,args,{env:{...base,...env,IFWEE_ALPHA12_RUN_ID:id},stdio:'inherit',windowsHide:false});
  const timer=setTimeout(()=>{timedOut=true;console.error('Stage watchdog exceeded; terminating only owned process tree.');if(process.platform==='win32')spawnSync('taskkill',['/PID',String(p.pid),'/T','/F'],{stdio:'ignore',timeout:15000});else p.kill('SIGTERM');},limitMs);
  p.once('error',error=>{clearTimeout(timer);reject(error);});
  p.once('close',code=>{clearTimeout(timer);done(code??1);});
 });
 phase.exitCode=code;
 const result=join(output,original?'alpha13-result/results.json':'full-product-results.json');
 if(existsSync(result)){
  const report=JSON.parse(readFileSync(result,'utf8'));
  if(report.source!==release||(report.version&&report.version!=='alpha-1.4'))throw Error('Incorrect report source/version');
  phase.report=report;
 }
 phase.status=timedOut?'BLOCKED-WATCHDOG':phase.report?(code===0?'COMPLETE':'INCOMPLETE'):'BLOCKED-NO-REPORT';
 if(timedOut)phase.note='Wall-clock watchdog; partial evidence retained, no rerun.';
 persist();return phase;
}
const severe=phase=>{
 if(!phase.report||phase.status.startsWith('BLOCKED'))return true;
 if(phase.original)return phase.report.gate?.status!=='PASS'||!!phase.report.deploymentError||(phase.report.rows??[]).filter(r=>/HTTP (429|5\d\d)|NETWORK_IO_SUSPENDED/.test(r.actual??'')).length>=3;
 if(!phase.report.deploymentVerified)return true;
 const rows=phase.report.rows??[];
 const errors=rows.flatMap(r=>r.diagnostics??[]).filter(e=>e.status===429||e.status>=500||/NETWORK_IO_SUSPENDED/.test(e.event??''));
 return rows.reduce((n,r)=>n+(r.serviceErrorCount??(r.diagnostics??[]).filter(e=>e.status===429||e.status>=500||/NETWORK_IO_SUSPENDED/.test(e.event??'')).length),0)>=3 || rows.some(r=>r.status==='BLOCKED'&&/HTTP 429|NETWORK_IO_SUSPENDED/.test(r.actual??''));
};
const normal429=phase=>(phase.report?.rows??[]).reduce((n,r)=>n+(r.rateLimited??(r.diagnostics??[]).filter(e=>e.status===429).length),0);
const fullEnv={IFWEE_FULL_PRODUCT:'1',IFWEE_FULL_TRIALS:'1',IFWEE_FULL_CAPACITY_ONLY:'1'};
try{
 if(!existsSync(cli))throw Error('Existing Playwright dependency missing; no installation performed.');
 // Enumerate and validate the full inventory before sending any live request.
 for(const [config,env,kind] of [['playwright.alpha13-live.config.ts',{},'original'],['playwright.alpha13-full.config.ts',{IFWEE_FULL_PRODUCT:'1',IFWEE_FULL_TRIALS:'30',IFWEE_FULL_TIER:'0'},'personal']]){
  const p=spawnSync(process.execPath,[cli,'test','--config='+config,'--list','--reporter=list'],{env:{...base,...env},encoding:'utf8',timeout:60000,maxBuffer:4*1024*1024});
  if(p.status!==0)throw Error('Case enumeration failed: '+config+'\n'+String(p.stderr??'').slice(0,2000));
  const out=p.stdout??'';
  const ids=[...out.matchAll(/› (TC\d{3}|A13-\d{3}|Q06-\d{3}-\d{2}|FP-[AM]\d{2}|A14-\d{3}) /g)].map(m=>m[1]);
  const expected=kind==='original'?[...Array.from({length:100},(_,i)=>'TC'+String(i+1).padStart(3,'0')),...Array.from({length:5},(_,i)=>'A13-'+String(i+1).padStart(3,'0'))]:[
   ...tiers.flatMap(n=>Array.from({length:30},(_,i)=>'Q06-'+String(n).padStart(3,'0')+'-'+String(i+1).padStart(2,'0'))),
   ...Array.from({length:14},(_,i)=>'FP-A'+String(i+1).padStart(2,'0')),
   ...Array.from({length:18},(_,i)=>'FP-M'+String(i+1).padStart(2,'0')),
   ...Array.from({length:5},(_,i)=>'A14-'+String(i+1).padStart(3,'0'))];
  if(ids.length!==expected.length||new Set(ids).size!==expected.length||expected.some(id=>!ids.includes(id))||(kind==='original'&&!out.includes('共用流程閘門')))throw Error('Unexpected '+kind+' test inventory: '+ids.length+' / '+expected.length);
  console.log('Verified '+kind+' inventory: '+ids.length+' distinct cases (enumeration only)');
  if(flags.has('--list-only'))console.log(out);
 }
 if(flags.has('--list-only')){
  bundle.stopReason='LIST ONLY; no product tested.';
 }else{
  const pre=spawnSync(process.execPath,['scripts/alpha12-acceptance-preflight.mjs'],{env:base,stdio:'inherit',timeout:20000});
  if(pre.status!==0)throw Error('Public Alpha 1.4 receipt mismatch/unreachable. No tests started.');
  if(flags.has('--gate-only')){
   const gate=await stage('realtime-gate',true,{},['--project=alpha12-infrastructure'],5*60_000);
   if(severe(gate))throw Error('Private Realtime gate did not pass; inspect sanitized trace. No full suite started.');
   bundle.stopReason='Private Realtime gate PASS; full product acceptance not run.';
  }else{
  const original=await stage('original-100-plus-5',true,{},[],60*60_000);
  if(severe(original)){
    const report=original.report;
    if(!report||original.status.startsWith('BLOCKED'))throw Error('Original acceptance report missing or blocked; stop before adding load.');
    if(report.gate?.status!=='PASS')throw Error('Original infrastructure gate failed; stop before adding load.');
    if(report.deploymentError)throw Error('Original deployment receipt failed; stop before adding load.');
    const serviceErrors=(report.rows??[]).filter(r=>/HTTP (429|5\d\d)|NETWORK_IO_SUSPENDED/.test(r.actual??'')).length;
    throw Error('Original service error threshold reached ('+serviceErrors+' affected cases); infrastructure gate PASS; stop before adding load.');
   }
  const modules=await stage('account-messenger',false,{IFWEE_FULL_PRODUCT:'1',IFWEE_FULL_TRIALS:'1',IFWEE_ALPHA14_MODULES_ONLY:'1'},['--grep','FP-[AM]'],45*60_000);
  if(severe(modules))throw Error('Account/Messenger service or infrastructure failure; stop.');
  // Run independent guard cases before capacity, even if a large tier later fails.
  const extra=await stage('new-guards',false,{IFWEE_FULL_PRODUCT:'1',IFWEE_FULL_TRIALS:'1',IFWEE_ALPHA14_MODULES_ONLY:'1'},['--grep','A14-'],55*60_000);
  if(severe(extra))throw Error('New guard service or infrastructure failure; stop.');
  const coreGuard=['A14-001','A14-002','A14-003'];
  const guardsOK=coreGuard.every(id=>extra.report?.rows?.some(r=>r.id===id&&r.status==='PASS'));
  const safetyFailed=(original.report?.rows??[]).some(r=>r.module==='SAFE'&&r.status!=='PASS')||['FP-M05','FP-A14','FP-M10'].some(id=>!modules.report?.rows?.some(r=>r.id===id&&r.status==='PASS'));
  if(!guardsOK||safetyFailed)bundle.stopReason='Required safety/privacy gates not all passed; capacity testing blocked.';
  else{
   // Finish each qualified tier before trying the next, not after every
   // larger tier passes smoke. No load added after service/safety failure.
   for(const n of tiers){
    const smoke=await stage('smoke-'+n,false,{...fullEnv,IFWEE_FULL_TIER:String(n)},[],20*60_000);
    if(severe(smoke)||(n>=20&&(normal429(smoke)>0||smoke.report?.rows?.some(r=>!Number.isInteger(r.rateLimited))))||smoke.report?.rows?.length!==1||smoke.report.rows[0].status!=='PASS'){
     bundle.stopReason='Personal '+n+' smoke failed or blocked; earlier qualified tiers retained; no larger load started.';break;
    }
    if(flags.has('--smoke-only'))continue;
    const sample=await stage('capacity-30x-'+n,false,{...fullEnv,IFWEE_FULL_TRIALS:'30',IFWEE_FULL_TIER:String(n)},['--max-failures=2'],Math.max(60,Math.min(360,n*15))*60_000);
    const rows=sample.report?.rows??[];
    if(severe(sample)||(n>=20&&(normal429(sample)>0||rows.some(r=>!Number.isInteger(r.rateLimited))))||rows.length!==30||rows.filter(r=>r.status==='PASS').length<29){bundle.stopReason='Capacity sample failed/blocked at '+n+'; earlier qualified tiers retained; larger tiers stopped.';break;}
   }
   if(!bundle.stopReason)bundle.stopReason=flags.has('--smoke-only')?'Smoke-only mode completed; formal tier sample not run.':'Automated staged execution finished; independent Q/human/backend evidence still required.';
  }
  }
 }
}catch(e){bundle.stopReason=String(e.message??e);process.exitCode=1;}
finally{
 if(flags.has('--gate-only')){if(bundle.phases.length!==1||severe(bundle.phases[0]))process.exitCode=1;}
 else if(bundle.phases.some(p=>p.status!=='COMPLETE'||p.report?.rows?.some(r=>r.status!=='PASS')||p.report?.supplemental?.some(r=>r.status!=='PASS')))process.exitCode=1;
 persist();console.log('Report: '+join(folder,'index.html'));console.log('Upload: '+download);
 if(process.platform==='win32'&&!flags.has('--no-open')&&!flags.has('--list-only'))spawnSync('explorer.exe',[join(folder,'index.html')],{stdio:'ignore',timeout:10000});
}
