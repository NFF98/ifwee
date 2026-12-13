import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const baseline={version:'alpha-1.2',source:'880a55ac5b0adcb9cd3948eafa9cd7ef58f4d429',project:'qrvevcevnadlbytapakx',base:'/ifwee-alpha-preview/'};
if(process.env.IFWEE_ALPHA13_LIVE==='1'){
 if(process.env.IFWEE_ALPHA13_LOCAL==='1')throw Error('Local and live modes cannot mix');
 baseline.version=process.env.IFWEE_RELEASE_VERSION??'alpha-1.3';
 if(!['alpha-1.3','alpha-1.4'].includes(baseline.version))throw Error('Unsupported release version');
 baseline.source=process.env.IFWEE_ALPHA13_RELEASE_SHA??'5ac0cdd2138c3b2873aeab09a9e609fa334e3176';
 if(!/^[0-9a-f]{40}$/.test(baseline.source))throw Error('Expected full release SHA');
}
const url='https://nff98.github.io/ifwee-alpha-preview/deployment.json';
const csv=await readFile(new URL('../docs/evidence/alpha-v1.2/product-acceptance/cases.csv',import.meta.url),'utf8');
const ids=[...csv.matchAll(/^TC(\d{3}),/gm)].map(x=>x[1]);
if(ids.length!==100 || ids.some((id,i)=>id!==String(i+1).padStart(3,'0')))throw Error('Frozen case manifest must contain TC001–TC100 exactly once in order');
const caseManifestSha256=createHash('sha256').update(csv.replace(/\r\n/g,'\n')).digest('hex');
if(caseManifestSha256!=='0b488c41ad1db01a863c58ecddb7888583f33f052c3d21ca6663b43776ae8927')throw Error('Approved Alpha case manifest differs from ae2079f');
const response=await fetch(url+'?acceptance='+Date.now(),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
if(!response.ok)throw Error('Alpha deployment receipt HTTP '+response.status);
const receipt=await response.json();
for(const [key,value] of Object.entries(baseline))if(receipt[key]!==value)throw Error('Alpha deployment mismatch: '+key);
console.log(JSON.stringify({status:'PRECHECK PASS (not product acceptance)',baseline,caseCount:ids.length,caseManifestSha256},null,2));
