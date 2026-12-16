import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,cpSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {SOURCE} from '../../scripts/upl-remaining-contract.mjs';

const hash='d89a181f2e01200dc668aeffd731601be1f736e77a23cbff498c003ddd2fcc86';
const verifier='a'.repeat(40);
const projectRoot=resolve(import.meta.dirname,'../..');
// These process simulations use POSIX executable stubs. Contract tests above
// remain platform independent; live Windows execution uses the actual tools.
const fixtureTest=(name,fn)=>test(name,{skip:process.platform==='win32'},fn);
function scenario(mode){
 const dir=mkdtempSync(join(tmpdir(),'ifwee-runner-fixture-'));
 const repo=join(dir,'repo'),bin=join(dir,'bin'),privateRoot=join(dir,'private');
 mkdirSync(join(repo,'scripts'),{recursive:true});mkdirSync(bin);mkdirSync(join(privateRoot,'IFWEE','Alpha13-full-product-private'),{recursive:true});
 writeFileSync(join(privateRoot,'IFWEE','Alpha13-full-product-private','accounts.env'),'fixture-only-no-live-accounts');
 for(const file of ['upl-remaining30.mjs','upl-remaining-contract.mjs'])cpSync(join(projectRoot,'scripts',file),join(repo,'scripts',file));
 writeFileSync(join(repo,'scripts','alpha12-acceptance-preflight.mjs'),'process.exit(0);');
 const pkg=join(repo,'node_modules','@playwright','test');mkdirSync(pkg,{recursive:true});
 writeFileSync(join(pkg,'package.json'),JSON.stringify({name:'@playwright/test',main:'index.cjs'}));
 writeFileSync(join(pkg,'index.cjs'),'exports.chromium={executablePath:()=>process.execPath};');
 const stub=`#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path');
const args=process.argv.slice(2),name=path.basename(process.argv[1]),dir=process.env.IFWEE_FIXTURE_ROOT;
const mode=process.env.IFWEE_FIXTURE_MODE,source=${JSON.stringify(SOURCE)},hash=${JSON.stringify(hash)};
if(name==='git'){
 if(args[0]==='rev-parse')console.log('${verifier}');
 process.exit(0);
}
if(name==='gh'){
 if(args[0]==='repo')console.log('PRIVATE');
 else if(args[0]==='api')console.log(JSON.stringify({body:JSON.stringify({source,deployment:'PASS',TC006:'PASS',edgeVersion:13,edgeHash:hash})}));
 else if(args[0]==='issue'){fs.copyFileSync(args[args.indexOf('-F')+1],path.join(dir,'uploaded.json'));console.log('https://github.com/NFF98/ifwee-test-reports/issues/1#issuecomment-123');}
 process.exit(0);
}
if(name==='npx'){
 const counter=path.join(dir,'edge-count');const n=(fs.existsSync(counter)?Number(fs.readFileSync(counter,'utf8')):0)+1;fs.writeFileSync(counter,String(n));
 console.log(JSON.stringify([{slug:'ifwee-runtime',status:'ACTIVE',verify_jwt:true,version:mode==='edge-changed'&&n>=3?14:13,ezbr_sha256:hash}]));
 process.exit(0);
}
process.exit(1);
`;
 for(const name of ['git','gh','npx'])writeFileSync(join(bin,name),stub,{mode:0o700});
 const fakeCli=`
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const args=process.argv.slice(2),mode=process.env.IFWEE_FIXTURE_MODE;
const ids=(args[args.indexOf('--grep')+1]??'').match(/TC[0-9]{3}|FP-[AM][0-9]{2}|A14-[0-9]{3}/g)??[];
if(args.includes('--list')){
 const selected=mode==='inventory-extra'?[...ids,'TC006']:ids;
 console.log(JSON.stringify({suites:[{specs:selected.map(id=>({title:id+' fixture',tests:[{}]}))}]}));process.exit(0);
}
const out=process.env.IFWEE_UPL_DIAGNOSTICS_DIR;
mkdirSync(join(out,'alpha13-result'),{recursive:true});
const rows=ids.map((id,i)=>{
 const fail=mode==='assertion-fail'&&id==='TC075'||mode==='rate-limited'&&i===0;
 const status=mode==='rate-limited'&&i>0?'NOT RUN':fail?'FAIL':'PASS';
 return {id,status,actual:fail?'Timeout HTTP 429':'fixture',durationMs:1,diagnostics:{httpCounts:{},oracleAttempts:0,oracleTransportFailures:0,rateLimited:mode==='rate-limited'&&i===0?1:0,serverErrors:0,transportFailures:0,failures:[]}};
});
const result={source:process.env.IFWEE_ALPHA13_RELEASE_SHA,gate:{status:'PASS'},deploymentVerified:true,rows};
const original=args.some(x=>x==='--config=playwright.alpha13-live.config.ts');
writeFileSync(original?join(out,'alpha13-result','results.json'):join(out,'full-product-results.json'),JSON.stringify(result));
writeFileSync(join(out,'observed.json'),JSON.stringify({...result,gate:'PASS',reporterErrors:0}));
for(const row of rows)console.log('IFWEE_CASE:'+row.id+':'+row.status);
if(mode==='rate-limited'){console.log('IFWEE_CONVERGENCE_STOP:RATE_LIMITED');setInterval(()=>{},1000);}
else process.exit(rows.some(x=>x.status==='FAIL')?1:0);
`;
 writeFileSync(join(pkg,'cli.js'),fakeCli);writeFileSync(join(pkg,'package.json'),JSON.stringify({name:'@playwright/test',type:'module',main:'index.cjs'}));
 const result=spawnSync(process.execPath,[join(repo,'scripts','upl-remaining30.mjs')],{
  cwd:repo,encoding:'utf8',timeout:30000,env:{...process.env,PATH:bin+':'+process.env.PATH,LOCALAPPDATA:privateRoot,
   IFWEE_FIXTURE_ROOT:dir,IFWEE_FIXTURE_MODE:mode,PLAYWRIGHT_BROWSERS_PATH:dir}});
 try{
  assert.equal(result.error,undefined,String(result.error));
  assert.equal(existsSync(join(dir,'uploaded.json')),true,result.stdout+'\n'+result.stderr);
  const summary=JSON.parse(readFileSync(join(dir,'uploaded.json'),'utf8'));
  assert.equal(summary.formalAcceptance,false);assert.equal(summary.original352Unchanged,true);assert.equal(summary.source,SOURCE);
  assert.equal(JSON.stringify(summary).includes('fixture-only-no-live-accounts'),false);
  return {status:result.status,summary};
 }finally{rmSync(dir,{recursive:true,force:true});}
}
fixtureTest('network-free runner simulation completes each of 30 selected recipes once and uploads only its diagnostic summary',()=>{
 const {status,summary}=scenario('pass');
 assert.equal(status,0);assert.equal(summary.counts.PASS,30);assert.equal(summary.phases.length,3);
 assert.deepEqual(summary.phases.map(x=>x.selected.length),[26,3,1]);
});
fixtureTest('ordinary assertion failure still collects other small-case evidence but holds the 12-member case',()=>{
 const {status,summary}=scenario('assertion-fail');
 assert.equal(status,1);assert.equal(summary.phases.length,2);assert.equal(summary.counts.FAIL,1);
 assert.equal(summary.rows.find(x=>x.id==='TC099').status,'NOT RUN');
 assert.equal(summary.stopReason,'CAPACITY_HELD_FOR_REMAINING_SMALL_CASE_FAILURES');
});
fixtureTest('a 429 stops the owned phase and prevents later test load',()=>{
 const {status,summary}=scenario('rate-limited');
 assert.equal(status,1);assert.equal(summary.phases.length,1);assert.equal(summary.stopReason,'RATE_LIMITED');
 assert.equal(summary.rows.find(x=>x.id==='TC014').status,'FAIL');
 assert.equal(summary.rows.find(x=>x.id==='TC099').status,'NOT RUN');
});
fixtureTest('a deployment change during a phase blocks its positive outcomes and stops subsequent phases',()=>{
 const {status,summary}=scenario('edge-changed');
 assert.equal(status,1);assert.equal(summary.counts.PASS,0);assert.equal(summary.counts.BLOCKED,26);
 assert.equal(summary.phases.length,1);assert.equal(summary.stopReason,'PHASE_OR_DEPLOYMENT_EVIDENCE_INCOMPLETE');
});
fixtureTest('an unexpected extra case is rejected before execution',()=>{
 const {status,summary}=scenario('inventory-extra');
 assert.equal(status,1);assert.equal(summary.counts.PASS,0);assert.equal(summary.stopReason,'SELECTED_INVENTORY_MISMATCH');
 assert.equal(summary.phases[0].status,'PREPARING');
});
