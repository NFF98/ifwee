import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {failureSummary,traceSummary} from '../../scripts/upl-remaining-contract.mjs';
const root=process.env.IFWEE_UPL_DIAGNOSTICS_DIR;
export default class RemainingDiagnostics{
 rows=new Map();gate='NOT RUN';errors=0;
 onBegin(_config,suite){
  for(const test of suite.allTests()){
   const id=/^(TC\d{3}|FP-[AM]\d{2}|A14-\d{3})(?:\s|$)/.exec(test.title)?.[1];
   if(id)this.rows.set(id,{id,status:'NOT RUN'});
  }
 }
 onError(){this.errors++;}
 persist(){
  if(!root)return;
  mkdirSync(root,{recursive:true});
  const data={source:process.env.IFWEE_ALPHA13_RELEASE_SHA,gate:this.gate,reporterErrors:this.errors,rows:[...this.rows.values()]};
  writeFileSync(join(root,'observed.json'),JSON.stringify(data,null,2)+'\n');
 }
 onTestEnd(test,result){
  if(test.parent.project()?.name==='alpha12-infrastructure'){
   this.gate=result.status==='passed'?'PASS':'BLOCKED';this.persist();return;
  }
  const id=/^(TC\d{3}|FP-[AM]\d{2}|A14-\d{3})(?:\s|$)/.exec(test.title)?.[1];
  if(!id||!this.rows.has(id))return;
  const annotation=result.annotations?.find(x=>x.type==='BLOCKED')??test.annotations.find(x=>x.type==='BLOCKED');
  const status=result.status==='passed'?'PASS':result.status==='skipped'?(annotation?'BLOCKED':'NOT RUN'):result.status==='interrupted'?'BLOCKED':'FAIL';
  let payload={};
  try{
   const attachment=result.attachments.find(x=>x.name==='已淨化操作追蹤'&&x.path);
   if(attachment)payload=JSON.parse(readFileSync(attachment.path,'utf8'));
  }catch{}
  const diagnostics=traceSummary(payload);
  this.rows.set(id,{id,status,durationMs:result.duration,...(status!=='PASS'?{failure:failureSummary(annotation?.description??result.error?.message)}:{}),diagnostics});
  this.persist();
  console.log('IFWEE_CASE:'+id+':'+status);
  if(diagnostics.rateLimited>0)console.log('IFWEE_CONVERGENCE_STOP:RATE_LIMITED');
 }
 onEnd(){this.persist();}
}
