import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateMetricCandidate,validateSavingsContract} from '../../packages/batch-factory/validate.ts';
const b=JSON.parse(readFileSync(new URL('../../fixtures/templates/sport-challenge.json',import.meta.url),'utf8'));
// 非 AI 輸出：獨立固定測試向量，不得當成 Function C 產品證據。
function candidate(){const t=structuredClone(b);t.templateKey='test_metric';return t;}
test('獨立工廠測試通過通用 metric、但不自動發布',()=>{
 const r=validateMetricCandidate(candidate());assert.equal(r.status,'needs_review');assert.equal(r.checks.length,6);
});
test('拒絕保留 key、未知原語、無 UI、重複 UI、隱藏按鈕、私人識別、零係數',()=>{
 for(const change of [
 t=>t.templateKey='sport_challenge',t=>t.program.submit_entry=['eval'],
 t=>t.ui=t.ui.filter(x=>x.type!=='metric_form'),t=>t.ui.push(t.ui.find(x=>x.type==='metric_form')),
 t=>t.ui.push({type:'button',event:'submit_entry',label:'bad'}),
 t=>t.title='https://example.com',t=>t.title='person@example.com',
 t=>t.config.metrics[0].weight=0
 ]){const t=candidate();change(t);assert.throws(()=>validateMetricCandidate(t));}
});
test('獨立省錢需求：1000/1500 分、順序正確；錯誤係數拒絕',()=>{
 const t=candidate();t.config={metrics:[{key:'test_savings',label:'測試金額',maxValue:100000,weight:1}],displayDivisor:1,displayUnit:'分'};
 assert.deepEqual(validateSavingsContract(validateMetricCandidate(t).template),{scores:[1000,1500],ranks:[2,1]});
 t.config.metrics[0].weight=2;assert.throws(()=>validateSavingsContract(validateMetricCandidate(t).template));
});
