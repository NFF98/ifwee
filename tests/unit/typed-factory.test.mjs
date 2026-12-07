import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewTypedCandidate,planTypedProduction,previewTypedProduction,projectReviewedTypedOutputs} from '../../packages/batch-factory/typed-factory.ts';
const reviewer='00000000-0000-4000-8000-000000000001',policy={reviewers:[reviewer],now:20};
const p=(id,kind,unit)=>({id,kind,unit});
const node=(id,op,...args)=>({id,op:op+'@1',args});
const val=(kind,value)=>({kind,value});
const signature={functionKey:'common_choice',inputs:[p('a','set','option'),p('b','set','option')],outputs:[p('r','set','option')]};
const spec={...signature,version:'0.1',graph:[node('r','intersect','a','b')]};
const input=(a,b)=>({a:val('set',a),b:val('set',b)});
const fixture=(a,b,r)=>({inputs:input(a,b),expected:{r:{...val('set',r),unit:'option'}}});
const fixtures=[fixture(['x','y'],['y','z'],['y']),fixture(['x'],['z'],[])];
const bindings={a:{unit:'option',source:'member_a'},b:{unit:'option',source:'member_b'}};
const approve=async(s=spec,f=fixtures)=>{const review=await reviewTypedCandidate(s,f);return {spec:review.spec,approval:{hash:review.hash,reviewerId:reviewer,approvedAt:10,scope:'global'}};};
test('independent fixtures to approved reuse to actual deterministic preview',async()=>{
 const rec=await approve();
 assert.equal((await planTypedProduction(signature,[],policy)).status,'needs_batch');
 const plan=await planTypedProduction(signature,[rec],policy);assert.equal(plan.status,'ready_for_review');
 const preview=await previewTypedProduction(signature,plan.matches[0],[rec],policy,input(['p','q'],['q','r']),bindings);
 assert.deepEqual(preview.result.r,{kind:'set',value:['q'],unit:'option',sources:['member_a','member_b']});
 assert.equal(preview.status,'needs_instance_review');
});
test('oracle rejects wrong output, no variation, and false output type',async()=>{
 await assert.rejects(reviewTypedCandidate(spec,[fixtures[0],fixture(['x'],['z'],['x'])]),/ORACLE_MISMATCH/);
 await assert.rejects(reviewTypedCandidate(spec,[fixtures[0],fixtures[0]]),/ORACLE_VARIATION/);
 await assert.rejects(reviewTypedCandidate({...spec,outputs:[p('r','integer','count:option')]},fixtures),/OUTPUT_PORT_MISMATCH/);
});
test('oracle variation is measured on normalized sets and time intervals',async()=>{
 await assert.rejects(
  reviewTypedCandidate(spec,[fixtures[0],fixture(['y','x'],['z','y'],['y'])]),
  /ORACLE_VARIATION_REQUIRED/,
 );

 const intervalSpec={
  version:'0.1',functionKey:'common_time',
  inputs:[p('a','intervals','utc_minute'),p('b','intervals','utc_minute')],
  outputs:[p('r','intervals','utc_minute')],
  graph:[node('r','overlap','a','b')],
 };
 const intervalFixture=(a,b)=>({
  inputs:{a:val('intervals',a),b:val('intervals',b)},
  expected:{r:{...val('intervals',[[3,4]]),unit:'utc_minute'}},
 });
 const original=intervalFixture([[1,4]],[[3,5]]);
 const equivalent=intervalFixture([[2,4],[1,2]],[[3,4],[3,5]]);
 await assert.rejects(reviewTypedCandidate(intervalSpec,[original,equivalent]),/ORACLE_VARIATION_REQUIRED/);
 const different=intervalFixture([[2,4]],[[3,5]]);
 assert.equal((await reviewTypedCandidate(intervalSpec,[original,different])).fixtureCount,2);
});
test('typed hard gate rejects mismatches; revoked, mutated or forged approval rejects',async()=>{
 const rec=await approve();
 assert.equal((await planTypedProduction({...signature,functionKey:'other'},[rec],policy)).status,'needs_batch');
 await assert.rejects(planTypedProduction(signature,[{...rec,approval:{...rec.approval,revoked:true}}],policy),/UNAPPROVED/);
 await assert.rejects(planTypedProduction(signature,[{...rec,spec:{...spec,graph:[node('r','union','a','b')]}}],policy),/UNAPPROVED/);
 await assert.rejects(previewTypedProduction(signature,'fake',[rec],policy,input([],[]),bindings),/UNAPPROVED/);
 await assert.rejects(previewTypedProduction(signature,rec.approval.hash,[rec],policy,input([],[]),{...bindings,b:{unit:'member',source:'b'}}),/PORT_MISMATCH/);
});
test('different approved DAGs with same interface require clarification',async()=>{
 const a=await approve(),b=await approve({...spec,graph:[node('r','union','a','b')]},[fixture(['x'],['y'],['x','y']),fixture([],[],[])]);
 assert.equal((await planTypedProduction(signature,[a,b],policy)).status,'clarify');
});
test('same factory handles time and cost without new application rules',async()=>{
 const s={version:'0.1',functionKey:'joint_constraints',inputs:[p('a','intervals','utc_minute'),p('b','intervals','utc_minute'),p('cost','integer','quantity:jpy'),p('budget','integer','quantity:jpy')],outputs:[p('time','intervals','utc_minute'),p('ok','boolean',null)],graph:[node('time','overlap','a','b'),node('ok','lte','cost','budget')]};
 const f=(a,b,c,d,time,ok)=>({inputs:{a:val('intervals',a),b:val('intervals',b),cost:val('integer',c),budget:val('integer',d)},expected:{time:{...val('intervals',time),unit:'utc_minute'},ok:{...val('boolean',ok),unit:null}}});
 const vectors=[f([[1,4]],[[3,5]],100,100,[[3,4]],true),f([[1,2]],[[3,4]],200,100,[],false)];
 const rec=await approve(s,vectors),sig={functionKey:s.functionKey,inputs:s.inputs,outputs:s.outputs};
 const plan=await planTypedProduction(sig,[rec],policy);assert.equal(plan.status,'ready_for_review');
 const b=Object.fromEntries(s.inputs.map(p=>[p.id,{unit:p.unit,source:p.id}]));
 const res=await previewTypedProduction(sig,plan.matches[0],[rec],policy,vectors[1].inputs,b);assert.deepEqual(res.result.time.value,[]);assert.equal(res.result.ok.value,false);
});

test('reviewed public projection is independent of private graph values and branch errors',async()=>{
 const money='quantity:jpy';
 const ask={functionKey:'private_cost_comparison',inputs:[p('shown','integer',money),p('private_cost','integer',money),p('public_limit','integer',money)],
  outputs:[p('shown','integer',money),p('total','integer',money),p('meets_limit','boolean',null)]};
 const value=(shown,cost,limit)=>({shown:val('integer',shown),private_cost:val('integer',cost),public_limit:val('integer',limit)});
 const vector=(shown,cost,limit,meets)=>({inputs:value(shown,cost,limit),expected:{
  shown:{...val('integer',shown),unit:money},total:{...val('integer',shown+cost),unit:money},meets_limit:{...val('boolean',meets),unit:null},
 }});
 const entry=await approve({...ask,version:'0.1',graph:[node('total','add','shown','private_cost'),node('meets_limit','lte','total','public_limit')]},[
  vector(2,4,10,true),vector(7,8,10,false),
 ]);
 const project=(shared,approved)=>projectReviewedTypedOutputs(ask,entry.approval.hash,[entry],policy,shared,approved);
 const independent={shown:{kind:'integer',value:7,unit:money}};
 assert.deepEqual(await project({shown:val('integer',7),public_limit:val('integer',100)},['total','meets_limit','shown']),independent);
 assert.deepEqual(await project(value(7,Number.MAX_SAFE_INTEGER,100),['total','meets_limit','shown']),independent);
 assert.deepEqual(await project(value(7,8,100),[]),{});
 assert.deepEqual(await project(value(7,8,100),['meets_limit']),{meets_limit:{kind:'boolean',value:true,unit:null}});
});
