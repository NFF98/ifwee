import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLogic} from '../../packages/social-function-runtime/logic.ts';
test('independent discrete minute oracle for all subsets of five minutes',()=>{
 const intervals=mask=>Array.from({length:5},(_,i)=>i).filter(i=>mask&(1<<i)).map(i=>[i,i+1]);
 for(let a=0;a<32;a++)for(let b=0;b<32;b++){
  const r=evaluateLogic({a:{kind:'intervals',value:intervals(a)},b:{kind:'intervals',value:intervals(b)}},[{id:'r',op:'overlap@1',args:['a','b']}],['r']);
  const actual=r.r.value.flatMap(([start,end])=>Array.from({length:end-start},(_,i)=>start+i));
  assert.deepEqual(actual,intervals(a&b).map(x=>x[0]));
 }
});
