import {optimizeDecision} from '../packages/cooperation-intelligence/adaptive-policy.ts';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(new URL('../packages/cooperation-intelligence/adaptive-policy.ts',import.meta.url));
const sourceGitBlob=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
if(sourceGitBlob!=='764cb97ef9817fda5bbbd5450631595d53c101cf')throw Error('SOURCE_CHANGED_REVIEW_REQUIRED');
// Independent truth-table oracle: enumerate all possible yes/no worlds, and
// recursively partition by each possible question. A mixed leaf is unresolved.
// Domain: every authorized member replies immediately, positive costs equal.
function oracle(worlds, remaining, left, cost, budget) {
 const mixed=worlds.some(w=>w.feasible)&&worlds.some(w=>!w.feasible);
 let best=[Number(mixed),0];
 const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1];
 let actions=['stop'];
 if(!mixed||!left||budget<cost)return {score:best,actions};
 for(const i of remaining){
  const branches=[false,true].map(v=>oracle(worlds.filter(w=>Boolean(w.mask&(1<<i))===v),remaining.filter(j=>i!==j),left-1,cost,budget-cost).score);
  const worst=cmp(branches[0],branches[1])>=0?branches[0]:branches[1];
  const score=[worst[0],cost+worst[1]];
  if(cmp(score,best)<0){best=score;actions=[String(i)];}
  else if(cmp(score,best)===0)actions.push(String(i));
 }
 return {score:best,actions};
}
function sequences(n,prefix=[]){return n===0?[prefix]:[1,2,3].flatMap(c=>sequences(n-1,[...prefix,c]));}
function input(caps,target,turns,now=100,deadline=1000,cost=8){return {outcomes:[],capacity:{target,amounts:new Map(caps.map((c,i)=>[String(i),{yes:c,no:0}]))},questions:caps.map((c,i)=>({id:String(i),actor:String(i),cost,answers:['yes','no'],availableAt:now,tieOrder:i})),now,deadline,turns,costLimit:turns*cost};}
const counts={worldTables:0,decisionCases:0,exact:0,ask:0,stop:0,fail:0};const failures=[];
for(let n=1;n<=4;n++)for(const caps of sequences(n))for(let target=1;target<=caps.reduce((a,b)=>a+b,0)+1;target++){
 const worlds=Array.from({length:1<<n},(_,mask)=>({mask,feasible:caps.reduce((s,c,i)=>s+((mask&(1<<i))?c:0),0)>=target}));
 counts.worldTables++;
 for(let turns=0;turns<=4;turns++){
  const expected=oracle(worlds,caps.map((_,i)=>i),turns,8,turns*8);
  const result=optimizeDecision(input(caps,target,turns));
  counts.decisionCases++;if(result.exact)counts.exact++;counts[result.kind]??=0;counts[result.kind]++;
  const score=[result.upper.regret,result.upper.cost];const action=result.kind==='ask'?result.question.id:result.kind;
  if(!result.exact||JSON.stringify(score)!==JSON.stringify(expected.score)||!expected.actions.includes(action)){counts.fail++;if(failures.length<10)failures.push({caps,target,turns,score,action,expected,exact:result.exact});}
 }
}
const boundaries=[];
function check(name,x,kind){const r=optimizeDecision(x);boundaries.push({name,expected:kind,actual:r.kind,pass:r.kind===kind});}
check('zero remaining question budget',input([1],1,0),'stop');
check('one authorized answer determines feasibility',input([1],1,1),'ask');
check('deadline exact equality',input([1],1,4,1000,1000),'stop');
let x=input([1],1,4);x.questions[0].availableAt=200;check('before consent window',x,'wait');
x=input([1],1,4);x.questions[0].availableUntil=100;check('after consent window',x,'stop');
check('no remaining eligible supply',input([],1,4),'stop');
check('even all offers cannot meet gap',input([1,1],3,4),'stop');
const report={scope:'offline independent mathematical evidence, not product acceptance',sourceGitBlob,counts,boundaries,failures};console.log(JSON.stringify(report,null,2));if(counts.fail||boundaries.some(x=>!x.pass))process.exitCode=1;
