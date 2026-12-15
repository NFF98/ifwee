import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
function collect352(bundle,source){
 const statuses=["PASS","FAIL","BLOCKED","NOT RUN"];
 const seq=(p,n,w)=>Array.from({length:n},(_,i)=>p+String(i+1).padStart(w,"0"));
 const tiers=[2,3,5,8,12,20,30];
 const ids=[...seq("TC",100,3),...seq("A13-",5,3),...seq("FP-A",14,2),...seq("FP-M",18,2),...tiers.flatMap(n=>seq("Q06-"+String(n).padStart(3,"0")+"-",30,2)),...seq("A14-",5,3)];
 const rows=new Map(ids.map(id=>[id,{id,status:"NOT RUN",actual:"本輪未執行",title:"",priority:"",module:"",durationMs:null,evidence:[],human:""}]));
 const seen=new Set();
 const flags=[];
 const phaseReports=[];
 if(bundle && (bundle.source!==source||bundle.version!=="alpha-1.4"))throw Error("Wrong deployment in bundle");
 for(const phase of bundle?.phases??[]){
  const name=phase.name;
  if(!["original-100-plus-5","account-messenger","new-guards",...tiers.map(n=>"capacity-30x-"+n)].includes(name))continue;
  const report=phase.report;
  if(!report){flags.push(name+": no report");continue}
  if(report.source!==source||(report.version&&report.version!=="alpha-1.4"))throw Error("Wrong deployment in "+name);
  const verified=phase.original?report.gate?.status==="PASS"&&!report.deploymentError:report.deploymentVerified===true;
  if(!verified)flags.push(name+": deployment/infrastructure gate not verified");
  phaseReports.push({name,output:phase.output,original:!!phase.original,verified,phaseStatus:phase.status});
  for(const row of [...(report.rows??[]),...(report.supplemental??[])]){
   if(!rows.has(row.id))throw Error("Unexpected case: "+row.id);
   const expected=name==="original-100-plus-5"?/^(TC|A13-)/:name==="account-messenger"?/^FP-[AM]/:name==="new-guards"?/^A14-/:new RegExp("^Q06-"+String(Number(name.slice("capacity-30x-".length))).padStart(3,"0")+"-");
   if(!expected.test(row.id)||seen.has(row.id))throw Error("Unexpected/duplicate case in formal phase: "+row.id);
   seen.add(row.id);
   const observed=statuses.includes(row.status)?row.status:"BLOCKED";
   const status=!verified&&observed==="PASS"?"BLOCKED":observed;
   rows.set(row.id,{...rows.get(row.id),title:row.title??"",priority:row.priority??"",module:row.module??"",status,observed,actual:(!verified&&observed==="PASS"?"部署或閘門未驗證；原觀察不計為 PASS。 ":"")+(row.actual??""),durationMs:row.durationMs??null,evidence:Array.isArray(row.evidence)?row.evidence:[],human:row.human??"",phase:name,phaseOutput:phase.output,original:!!phase.original});
  }
 }
 const list=[...rows.values()];
 const count=r=>Object.fromEntries(statuses.map(s=>[s,r.filter(x=>x.status===s).length]));
 const groups={original100:count(list.filter(x=>x.id.startsWith("TC"))),alpha13:count(list.filter(x=>x.id.startsWith("A13-"))),accounts:count(list.filter(x=>x.id.startsWith("FP-A"))),messenger:count(list.filter(x=>x.id.startsWith("FP-M"))),alpha14:count(list.filter(x=>x.id.startsWith("A14-"))),capacity:tiers.map(n=>({members:n,...count(list.filter(x=>x.id.startsWith("Q06-"+String(n).padStart(3,"0")+"-")))}))};
 const counts=count(list);
 const p0=list.filter(r=>r.priority==="P0"&&r.status!=="PASS").map(r=>r.id);
 const safety=list.filter(r=>(r.module==="SAFE"||["FP-M05","FP-A14","FP-M10","A14-001","A14-002","A14-003"].includes(r.id))&&r.status!=="PASS").map(r=>r.id);
 if(list.length!==352||Object.values(counts).reduce((a,b)=>a+b,0)!==352)throw Error("Invalid fixed inventory");
 return {rows:list,counts,groups,p0Pending:p0,safetyPending:safety,flags,phaseReports,thresholds:{original100:groups.original100.PASS>=95,all352:counts.PASS>=335,eachTier:groups.capacity.every(x=>x.PASS>=29),knownP0AndSafety:p0.length===0&&safety.length===0,allCasesExecuted:counts["NOT RUN"]===0&&counts.BLOCKED===0},formalAcceptance:false};
}

const [sourceArg,bundleArg,outputArg,blockerArg='']=process.argv.slice(2);
if(!sourceArg||!bundleArg||!outputArg)throw Error('usage: summary SHA|- bundle.json|- output-dir [blocker]');
const source=sourceArg==='-'?null:sourceArg;
if(source!==null&&!/^[0-9a-f]{40}$/.test(source))throw Error('Invalid release SHA');
const folder=resolve(outputArg);mkdirSync(folder,{recursive:true});
const bundle=bundleArg==='-'?null:JSON.parse(readFileSync(bundleArg,'utf8'));
const r=collect352(bundle,source);
const summary={kind:'alpha14-final352',version:'alpha-1.4',source,runId:bundle?.runId??null,stopReason:bundle?.stopReason??(blockerArg||'Product run not started'),...r};
const html=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pathFor=(row,p)=>relative(folder,resolve(row.phaseOutput,row.original?'alpha13-result':'',p)).replaceAll('\\','/');
const matrix=[['案例','分類','名稱','優先','版本 SHA','狀態','實際觀察','執行結果','人工待辦','證據','耗時（毫秒）'],...r.rows.map(x=>[x.id,x.module,x.title,x.priority,source??'',x.status,x.observed??'',x.actual,x.human,(x.phaseOutput?x.evidence.map(p=>pathFor(x,p)):[]).join('\n'),x.durationMs??''])];
const resultFile=join(folder,'final352-results.json');
writeFileSync(resultFile,JSON.stringify(summary,null,2)+'\n','utf8');
const book=spawnSync('python',['scripts/alpha12-write-matrix.py',join(folder,'final352.xlsx')],{input:JSON.stringify({summary:[['項目','結果'],['版本',source??'未部署'],['原始100',JSON.stringify(r.groups.original100)],['完整352',JSON.stringify(r.counts)],['停止原因',summary.stopReason],['正式驗收','false']],matrix,contract:[['驗收契約','條件','結果'],['原始100','至少95 PASS',String(r.thresholds.original100)],['完整352','至少335 PASS',String(r.thresholds.all352)],['容量各30案','每級至少29 PASS',String(r.thresholds.eachTier)],['P0及安全','已辨識項目全部通過',String(r.thresholds.knownP0AndSafety)],['正式驗收','額外真人與Q閘門仍須獨立確認','false']]}),encoding:'utf8',timeout:60000});
summary.excelGenerated=book.status===0;
writeFileSync(resultFile,JSON.stringify(summary,null,2)+'\n','utf8');
const counts=x=>Object.entries(x).map(([k,v])=>html(k)+': '+v).join(' / ');
const rows=r.rows.map(x=>'<tr><td>'+html(x.id)+'</td><td>'+html(x.title)+'</td><td>'+html(x.status)+'</td><td>'+html(x.actual)+'</td><td>'+html(x.human)+'</td><td>'+(x.phaseOutput?x.evidence.map((p,i)=>'<a href="'+html(pathFor(x,p).split('/').map(encodeURIComponent).join('/'))+'">證據 '+(i+1)+'</a>').join(' '):'')+'</td></tr>').join('');
writeFileSync(join(folder,'index.html'),'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>IFWEE Alpha 1.4 - 352</title><style>body{font:15px/1.6 system-ui;margin:30px;color:#193247}table{border-collapse:collapse;width:100%}th,td{padding:8px;border-bottom:1px solid #ddd;vertical-align:top;text-align:left;overflow-wrap:anywhere}th{position:sticky;top:0;background:#edf4fa}</style><h1>IFWEE Alpha 1.4：完整352案</h1><p>版本：'+html(source??'未部署')+'</p><h2>100案：'+counts(r.groups.original100)+'</h2><h2>352案：'+counts(r.counts)+'</h2><p>停止原因：'+html(summary.stopReason)+'</p><p>正式驗收尚未核定。<a href="final352-results.json">JSON</a> '+(summary.excelGenerated?'<a href="final352.xlsx">Excel</a>':'Excel 未產生')+'</p><table><thead><tr><th>案例</th><th>名稱</th><th>結果</th><th>實際結果</th><th>人工</th><th>媒體</th></tr></thead><tbody>'+rows+'</tbody></table>','utf8');
// Only status/IDs and non-sensitive aggregate counters go to the private issue.
// Detailed assertions, screenshots, video, and logs remain on local disk.
// Export only fixed diagnostic categories, never arbitrary logs, account data or tokens.
function errorCode(actual){
 const a=String(actual??'');
 const http=/HTTP\s+(\d{3})/.exec(a);
 const runtime=/HTTP\s+\d{3}\s*[／/]\s*([A-Z_]+)\b/.exec(a);
 const action=/\b(cooperation_round_(?:input|confirm|select|fulfill|refuse|answer|defer|get))\b/.exec(a);
 return {kind:/QA_PAIR_OCCUPIED|Dedicated QA pair already has friendship history/.test(a)?'QA_PAIR_OCCUPIED':/waitForResponse|Timeout|timeout/i.test(a)?'TIMEOUT':/toBeVisible/.test(a)?'UI_VISIBILITY':http?'HTTP_ERROR':/expect\(/.test(a)?'ASSERTION':'OTHER',...(http?{http:Number(http[1])}:{}),...(runtime?{code:runtime[1]}:{}),...(action?{action:action[1]}:{})};
}
const diagnostics=(bundle?.phases??[]).map(p=>({name:p.name,status:p.status,exitCode:p.exitCode,rows:(p.report?.rows??[]).filter(r=>r.status==='FAIL'||r.status==='BLOCKED').map(r=>({id:r.id,status:r.status,...errorCode(r.actual),events:(r.diagnostics??[]).filter(e=>Number.isInteger(e.status)&&e.status>=400).map(e=>e.status).slice(-10)}))}));
const knownStop=/^Personal (2|3|5|8|12|20|30) smoke failed or blocked; no larger tier\/full load started\.$|^Capacity sample failed\/blocked at (2|3|5|8|12|20|30); larger tiers stopped\.$|^Capacity\/privacy guards not all passed; full capacity deliberately not started\.$|^Observed safety assertion failure; stop large-scale capacity testing\.$|^Account\/Messenger service or infrastructure failure; stop\.$|^Original (?:acceptance report missing or blocked|infrastructure gate failed|deployment receipt failed); stop before adding load\.$|^New guard service or infrastructure failure; stop\.$|^Automated staged execution finished; independent Q\/human\/backend evidence still required\.$/;
// Capture the safety gate even when its single smoke row passed.
const phaseVerification=(bundle?.phases??[]).map(p=>{
 const rows=p.report?.rows??[];
 const events=rows.flatMap(r=>r.diagnostics??[]);
 const serviceErrors=events.filter(e=>e.status===429||e.status>=500||/NETWORK_IO_SUSPENDED/.test(e.event??''));
 return {name:p.name,status:p.status,exitCode:p.exitCode,verified:p.original?p.report?.gate?.status==='PASS'&&!p.report?.deploymentError:p.report?.deploymentVerified===true,rowCount:rows.length,
  serviceErrorCount:rows.reduce((n,r)=>n+(r.serviceErrorCount??(r.diagnostics??[]).filter(e=>e.status===429||e.status>=500||/NETWORK_IO_SUSPENDED/.test(e.event??'')).length),0),rateLimited:rows.reduce((n,r)=>n+(r.rateLimited??(r.diagnostics??[]).filter(e=>e.status===429).length),0),
  ...(p.name.startsWith('smoke-')?{cases:rows.map(r=>({id:r.id,status:r.status})),serviceEvents:serviceErrors.map(e=>({status:e.status??null,action:/^cooperation_round_(get|input|select|confirm|fulfill|refuse|answer|defer)$/.test(e.event??'')?e.event:'OTHER'})).slice(0,30)}:{})};
});
const receipt={phaseVerification,diagnostics,stopReason:knownStop.test(summary.stopReason)?summary.stopReason:source===null?'RELEASE_NOT_VERIFIED':'SEE_LOCAL_REPORT',kind:summary.kind,version:summary.version,source,runId:summary.runId,counts:r.counts,groups:r.groups,thresholds:r.thresholds,p0Pending:r.p0Pending,safetyPending:r.safetyPending,flags:r.flags,formalAcceptance:false,excelGenerated:summary.excelGenerated,rows:r.rows.map(x=>({id:x.id,status:x.status})),blocker:source===null?(summary.stopReason.startsWith('Release gate not passed: Release stopped at ')?summary.stopReason:'Release gate not verified; no product run started'):undefined};
writeFileSync(join(folder,'private-receipt.json'),JSON.stringify(receipt,null,2)+'\n','utf8');
console.log(JSON.stringify({original100:r.groups.original100,full352:r.counts,excelGenerated:summary.excelGenerated,report:join(folder,'index.html')},null,2));
