// 用法：node --experimental-strip-types scripts/validate-batch.mjs candidate.json [--savings]
// 僅讀模型輸出，印出 hash / checks / needs_review；不發布。額外 Python JSON Schema 閘門見下方。
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateMetricCandidate,validateSavingsContract} from '../packages/batch-factory/validate.ts';
import {reviewCandidate} from '../packages/batch-factory/card-factory.ts';
const [file,mode,...rest]=process.argv.slice(2);
try {
 if(!file||rest.length||(mode!==undefined&&mode!=='--savings'))throw Error('USAGE');
 const raw=readFileSync(file);if(raw.byteLength>65536)throw Error('LIMIT_EXCEEDED');
 const input=JSON.parse(raw.toString('utf8'));
 if(input?.spec?.schemaVersion==='0.2'){
  if(mode!==undefined)throw Error('GRAPH_MODE_UNSUPPORTED');
  const r=await reviewCandidate(input);
  console.log(JSON.stringify({...r,sourceSha256:createHash('sha256').update(raw).digest('hex')},null,2));
 }else{
 const r=validateMetricCandidate(input);
 const canonical=JSON.stringify(r.template);
 console.log(JSON.stringify({status:'needs_review',sourceSha256:createHash('sha256').update(raw).digest('hex'),templateSha256:createHash('sha256').update(canonical).digest('hex'),checks:r.checks,savings:mode==='--savings'?validateSavingsContract(r.template):null,template:r.template},null,2));
 }
}catch(e){console.error('rejected: '+(e instanceof Error?e.message:'INVALID_INPUT'));process.exitCode=1;}
