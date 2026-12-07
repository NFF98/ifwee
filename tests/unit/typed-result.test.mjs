import test from 'node:test';
import assert from 'node:assert/strict';
import {compileTypedResult} from '../../packages/a2ui-adapter/typed-result.ts';
import {parseSurface} from '../../packages/a2ui-adapter/surface.ts';
const labels={title:'共同條件',outputs:{choice:'共同選項',time:'共同時間',cost:'總費用',ok:'預算限制'},options:{option:{x:'滑雪',y:'聚餐'}},units:{'quantity:jpy':'日圓'}};
const result={revision:2,total:2,submitted:2,myPending:[],status:'ready_for_review',results:{choice:{kind:'set',unit:'option',value:['x']},time:{kind:'intervals',unit:'utc_minute',value:[[60,120]]},cost:{kind:'integer',unit:'quantity:jpy',value:1000},ok:{kind:'boolean',unit:null,value:false}}};
const texts=p=>[...parseSurface(compileTypedResult('sample',p,labels),'graph').components.values()].filter(c=>c.component==='Text').map(c=>c.text);
test('one semantic compiler for all four kinds, no actions or internal metadata',()=>{
 const wire=compileTypedResult('sample',result,labels);
 const t=texts(result);
 for(const s of ['滑雪','1,000 日圓','不符合條件','1970-01-01 01:00 UTC ～ 1970-01-01 02:00 UTC'])assert.ok(t.includes(s),s);
 assert.ok(!JSON.stringify(wire).includes('myPending'));
 assert.ok([...parseSurface(wire,'graph').components.values()].every(c=>c.component==='Column'||c.component==='Text'));
});
test('awaiting input never emits result and empty sets are explicit',()=>{
 assert.ok(texts({...result,status:'awaiting_inputs',submitted:1,results:null}).includes('等待成員提交條件'));
 assert.ok(texts({...result,results:{choice:{kind:'set',unit:'option',value:[]}}}).includes('沒有共同選項'));
 assert.throws(()=>compileTypedResult('sample',{...result,status:'awaiting_inputs',submitted:1},labels),/INVALID_TYPED_EXPERIENCE/);
});
test('UTC display preserves minutes in extended ISO years',()=>{
 const start=Date.parse('+010000-01-01T01:23:00.000Z')/60000;
 const end=start+45;
 const time={kind:'intervals',unit:'utc_minute',value:[[start,end]]};
 assert.ok(texts({...result,results:{time}}).includes('+010000-01-01 01:23 UTC ～ +010000-01-01 02:08 UTC'));
});
test('withheld projections explain the state without rendering any result',()=>{
 const withheld={...result,status:'withheld',results:null};
 assert.ok(texts(withheld).includes('尚無可公開的共同結果'));
 assert.throws(()=>texts({...withheld,results:result.results}),/INVALID_TYPED_EXPERIENCE/);
});
test('missing reviewed labels and invalid units reject',()=>{
 assert.throws(()=>compileTypedResult('sample',{...result,results:{choice:{kind:'set',unit:'option',value:['private_id']}}},labels),/INVALID_TYPED_EXPERIENCE/);
 assert.throws(()=>compileTypedResult('sample',result,{...labels,units:{}}),/INVALID_TYPED_EXPERIENCE/);
});
