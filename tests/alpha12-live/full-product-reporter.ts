import type {FullConfig,FullResult,Reporter,Suite,TestCase,TestResult,TestError} from '@playwright/test/reporter';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {loadAccounts,releaseSource,alpha14Live,releaseVersion} from './accounts';
import {runDirectory} from './run-paths';
type Row={id:string;title:string;status:string;actual:string;durationMs:number|null;evidence:string[];measurements:unknown[];diagnostics?:unknown[];rateLimited?:number;serviceErrorCount?:number};
export default class FullProductReporter implements Reporter{
 rows=new Map<string,Row>();error=false;
 safe(s:string){
  try{for(const a of loadAccounts().accounts)for(const v of [a.email,a.password])s=s.replaceAll(v,'[redacted]').replaceAll(encodeURIComponent(v),'[redacted]');}catch{}
  return s.replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g,'[redacted]').replace(/(?:#|%23)invite(?:=|%3D)[^\s"<>]+/gi,'[redacted]').replace(/\b[^\s"<>]+@[^\s"<>]+\.[^\s"<>]+/g,'[redacted]').replace(/\x1b\[[0-9;]*m/g,'').slice(0,1600);
 }
 onBegin(_c:FullConfig,s:Suite){for(const t of s.allTests()){const id=t.title.split(' ')[0];this.rows.set(id,{id,title:t.title,status:'NOT RUN',actual:'本輪未執行',durationMs:null,evidence:[],measurements:[]});}}
 onError(_e:TestError){this.error=true;}
 onTestEnd(t:TestCase,r:TestResult){
  const id=t.title.split(' ')[0],row=this.rows.get(id);if(!row)return;
  const annotation=r.annotations.find(a=>a.type==='BLOCKED')??t.annotations.find(a=>a.type==='BLOCKED');
  row.status=r.status==='passed'?'PASS':r.status==='skipped'?(annotation?'BLOCKED':'NOT RUN'):r.status==='interrupted'?'BLOCKED':'FAIL';
  row.actual=this.safe(r.status==='passed'?'所有本案自動斷言通過；不代表真人履行。':annotation?.description??r.error?.message??'無完整結果');
  row.durationMs=r.duration;
  row.evidence=r.attachments.flatMap(a=>a.path?[relative(runDirectory,a.path).replaceAll('\\','/')]:[]);
  const traces=r.attachments.filter(a=>a.name==='已淨化操作追蹤'&&a.path);
  if(traces.length)try{
   const payloads=traces.map(t=>JSON.parse(readFileSync(t.path!,'utf8')));
   const events=payloads.flatMap(p=>p.events??[]);
   row.measurements=payloads.flatMap(p=>p.measurements??[]);
   row.rateLimited=events.filter((e:{status?:number})=>e.status===429).length;
   row.serviceErrorCount=events.filter((e:{status?:number;event?:string})=>e.status===429||(typeof e.status==='number'&&e.status>=500)||/NETWORK_IO_SUSPENDED/.test(e.event??'')).length;
   row.diagnostics=events.filter((e:{event:string;status?:number;state?:string})=>e.state==='中斷'||e.event.includes('requestfailed:')||(typeof e.status==='number'&&e.status>=400)).slice(-30).map((e:{user:string;event:string;status?:number;ms:number})=>({user:this.safe(e.user),event:this.safe(e.event),status:e.status,ms:e.ms}));
  }catch{}
 }
 onEnd(result:FullResult){
  const receipt=spawnSync(process.execPath,['scripts/alpha12-acceptance-preflight.mjs'],{timeout:20000});
  const deploymentVerified=receipt.status===0&&!this.error;
  const rows=[...this.rows.values()];
  const counts=(rs:Row[])=>Object.fromEntries(['PASS','FAIL','BLOCKED','NOT RUN'].map(k=>[k,rs.filter(r=>r.status===k).length]));
  const capacity=(alpha14Live?[2,3,5,8,12,20,30]:[2,3,5,8,12,20,30,50,100]).map(n=>{const rs=rows.filter(r=>r.id.startsWith('Q06-'+String(n).padStart(3,'0')+'-'));return {members:n,selected:rs.length,...counts(rs),formalSamplePass:deploymentVerified&&rs.length===30&&counts(rs).PASS>=29&&(alpha14Live||counts(rs).FAIL===0)};});
  // Samples of selected browser scenarios do not satisfy all Q06 safety / solver / human gates.
  const report={version:releaseVersion,source:releaseSource,finishedAt:new Date().toISOString(),deploymentVerified,runStatus:result.status,mode:Number(process.env.IFWEE_FULL_TRIALS??1)===30?'30-case-tier':'smoke',account:counts(rows.filter(r=>r.id.startsWith('FP-A'))),messenger:counts(rows.filter(r=>r.id.startsWith('FP-M'))),capacity,additional:counts(rows.filter(r=>r.id.startsWith('A14-'))),rows,formalAcceptance:false};
  mkdirSync(runDirectory,{recursive:true});writeFileSync(join(runDirectory,'full-product-results.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Full product scope: '+JSON.stringify({account:report.account,messenger:report.messenger,capacity,deploy:deploymentVerified}));
  if(!deploymentVerified)return {status:'failed' as const};
 }
}
