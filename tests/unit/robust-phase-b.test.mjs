import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchReviewedCapabilities} from '../../apps/web/src/graph-discovery.ts';
import {chooseQuestion, compileExperience, reviewCandidate} from '../../packages/batch-factory/card-factory.ts';
import {searchTypedCandidates} from '../../packages/batch-factory/typed-factory.ts';

test('檢索建議排除明確的輸出及單位衝突', () => {
 const cap = (hash, unit, result) => ({
  hash, metricKey:'climb', title:'攀登高度', metricLabel:'垂直高度', unit,
  results:[{semantic:result,label:result}], version:1, slots:[], maxValue:10,
 });
 const total = cap('a','m','total');
 const ranking = cap('b','m','ranking');
 const time = cap('c','min','total');
 const both={...ranking,hash:'d',results:[...ranking.results,...total.results]};
 assert.deepEqual(searchReviewedCapabilities('垂直高度只要總量，不排名',[time,ranking,total,both]),[total,time]);
 assert.deepEqual(searchReviewedCapabilities('用公尺記錄垂直高度總量',[time,ranking,total]),[total]);
 assert.deepEqual(searchReviewedCapabilities('垂直高度排名，不排名',[time,ranking,total]),[]);
 assert.deepEqual(searchReviewedCapabilities('攀登高度相關的交通資訊',[time,ranking,total]),[]);
});

test('選擇花費最低的多輪問題，停止昂貴的可選問題', () => {
 const hypotheses = ['a','b','c','d','e','f'];
 const questions = [
  {id:'a',answers:[['a','b','c'],['d','e','f']],cost:2},
  {id:'b',answers:[['a','b'],['c','d','e','f']],cost:1},
  {id:'c',answers:[['a','b','c','d'],['e','f']],cost:1},
 ];
 assert.equal(chooseQuestion(hypotheses,questions).id,'b');
 assert.equal(chooseQuestion(hypotheses,[{id:'costly',answers:hypotheses.map(h=>[h]),cost:9}]),null);
});

test('在全部四候選二元問題庫上與獨立決策樹比較', () => {
 const hypotheses=['a','b','c','d'];
 const questions=Array.from({length:7},(_,index)=>{
  const mask=index+1;
  return {id:String(mask),cost:index%3,answers:[
   hypotheses.filter((_,i)=>mask&(1<<i)),
   hypotheses.filter((_,i)=>!(mask&(1<<i))),
  ]};
 });
 function enumerateCosts(current, unused) {
  const costs=[current.length-1];
  for(const question of unused){
   const branches=question.answers.map(answer=>answer.filter(value=>current.includes(value))).filter(x=>x.length);
   if(branches.length<2)continue;
   const remaining=unused.filter(x=>x!==question);
   costs.push(question.cost+Math.max(...branches.map(branch=>Math.min(...enumerateCosts(branch,remaining)))));
  }
  return costs;
 }
 for(let mask=0;mask<128;mask++){
  const bank=questions.filter((_,i)=>mask&(1<<i));
  const expected=Math.min(...enumerateCosts(hypotheses,bank));
  const actual=chooseQuestion(hypotheses,bank);
  assert.equal(actual?.worstCost??3,expected,'問題庫 '+mask);
  assert.equal(actual===null,expected===3);
 }
});

test('布局扣除欄間距並驗證每欄可容納的結果標籤', () => {
 const viewerId='00000000-0000-4000-8000-000000000001';
 const projection={
  title:'成果', metric:{label:'項目', unit:'count', maxValue:100}, interaction:{label:'提交'},
  revision:1, status:'expired', allowedActions:[],
  results:['a','b'].map(id=>({id, label:'非常長的成果資料欄位需要換行顯示', semantic:'total', value:10, unit:'count'})),
 };
 assert.equal(compileExperience('test',projection,{viewerId,width:400,fontScale:1,mode:'inline'}).report.candidates.some(x=>x.pair&&x.eligible),false);
 projection.results.forEach(x=>{x.label='總量';});
 assert.match(compileExperience('test',projection,{viewerId,width:550,fontScale:1,mode:'expanded'}).plan.layout,/_pair$/);
});

test('有限域客製辨別可行、無解及預算未知，保留反例', async () => {
 const port = id=>({id,kind:'set',unit:'items'});
 const spec = op=>({version:'0.1',functionKey:'difference',inputs:[port('a'),port('b')],outputs:[port('out')],graph:[{id:'out',op,args:['a','b']}]});
 const set = (...value)=>({kind:'set',value});
 const fixtures = ['one','two'].map(n=>({inputs:{a:set(n,'shared'),b:set('shared')},expected:{out:{...set(n),unit:'items'}}}));
 const wrong=spec('union@1'), right=spec('difference@1');
 const options={functionKey:'difference',inputs:[port('a'),port('b')],outputs:[port('out')]};
 assert.equal((await searchTypedCandidates(options,[wrong,right],fixtures,1)).status,'unknown');
 assert.equal((await searchTypedCandidates(options,[wrong],fixtures,2)).status,'unsatisfiable');
 const result=await searchTypedCandidates(options,[wrong,right],fixtures,4);
 assert.equal(result.status,'needs_review');
 assert.deepEqual(result.rejections,[{candidate:0,fixture:0,reason:'ORACLE_MISMATCH'}]);
 const swapped=structuredClone(right);
 swapped.graph[0].args.reverse();
 const mutants=[wrong,spec('intersect@1'),swapped];
 const audited=await searchTypedCandidates(options,mutants,fixtures,6);
 assert.equal(audited.status,'unsatisfiable');
 assert.equal(audited.rejections.length,mutants.length);
});

test('圖表審查實測門檻等號及相鄰值', async () => {
 const fixture=JSON.parse(readFileSync(new URL('../../fixtures/graph-v02/specs.json',import.meta.url),'utf8'));
 const spec=fixture.mixed;
 const reviewed=await reviewCandidate({metricKey:'distance',spec});
 const slot=spec.slots[0];
 assert.deepEqual(reviewed.thresholdCases.filter(row=>row.target===slot.min).map(row=>row.total),
  [slot.min-1,slot.min,slot.min+1]);
});
