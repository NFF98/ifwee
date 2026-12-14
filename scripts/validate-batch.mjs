// 用法：node --experimental-strip-types scripts/validate-batch.mjs candidate.json [--savings]
// 型別化候選：node --experimental-strip-types scripts/validate-batch.mjs candidate.json --typed reviewer-cases.json
// 僅讀模型輸出，印出 hash / checks / needs_review；不發布。額外 Python JSON Schema 閘門見下方。
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateMetricCandidate,validateSavingsContract} from '../packages/batch-factory/validate.ts';
import {reviewCandidate} from '../packages/batch-factory/card-factory.ts';
import {reviewTypedCandidate,searchTypedCandidates} from '../packages/batch-factory/typed-factory.ts';
import {assessCompositionGoal} from '../packages/social-function-runtime/cooperation-composition.ts';
const [file,mode,...rest]=process.argv.slice(2);
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const decode=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
try {
 const typed=mode==='--typed'||mode==='--typed-search';
 if(!file||![undefined,'--savings','--typed','--typed-search','--composition-goal'].includes(mode)||rest.length!==(typed?1:0))throw Error('USAGE');
 const raw=readFileSync(file);if(raw.byteLength>65536)throw Error('LIMIT_EXCEEDED');
 const input=JSON.parse(decode.decode(raw));
 if(mode==='--composition-goal'){
  const result=assessCompositionGoal(input);
  console.log(JSON.stringify({...result,sourceSha256:sha256(raw)},null,2));
  if(result.status==='unsupported')process.exitCode=2;
 }else if(typed){
  const oracle=readFileSync(rest[0]);
  if(oracle.byteLength>65536)throw Error('LIMIT_EXCEEDED');
  const cases=JSON.parse(decode.decode(oracle));
  if(mode==='--typed-search'&&(!input||Object.keys(input).sort().join(',')!=='budget,candidates,signature'))throw Error('INVALID_SEARCH_REQUEST');
  const review=mode==='--typed-search'
   ?await searchTypedCandidates(input.signature,input.candidates,cases,input.budget)
   :await reviewTypedCandidate(input,cases);
  console.log(JSON.stringify({...review,sourceSha256:sha256(raw),oracleSha256:sha256(oracle)},null,2));
  if(review.status!=='needs_review')process.exitCode=2;
 }else if(input?.spec?.schemaVersion==='0.2'){
  if(mode!==undefined)throw Error('GRAPH_MODE_UNSUPPORTED');
  const r=await reviewCandidate(input);
  console.log(JSON.stringify({...r,sourceSha256:sha256(raw)},null,2));
 }else{
 const r=validateMetricCandidate(input);
 const canonical=JSON.stringify(r.template);
 console.log(JSON.stringify({status:'needs_review',sourceSha256:sha256(raw),templateSha256:sha256(canonical),checks:r.checks,savings:mode==='--savings'?validateSavingsContract(r.template):null,template:r.template},null,2));
 }
}catch(e){console.error('rejected: '+(e instanceof Error?e.message:'INVALID_INPUT'));process.exitCode=1;}
