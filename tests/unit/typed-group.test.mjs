import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewTypedCandidate} from '../../packages/batch-factory/typed-factory.ts';
import {createTypedGroupState,submitTypedGroupValue,readTypedGroup} from '../../packages/social-function-runtime/typed-group.ts';
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=uid(1),b=uid(2),g=uid(3),outsider=uid(4),reviewer=uid(5);
const ctx=(actor=a,now=10,members=[a,b],groupId=g)=>({actor,now,members,groupId});
const policy=(now=10)=>({reviewers:[reviewer],now});
const port=id=>({id,kind:'set',unit:'option'}),v=value=>({kind:'set',value});
const sig={functionKey:'common_choice',inputs:[port('a'),port('b')],outputs:[port('r')]};
const spec={...sig,version:'0.1',graph:[{id:'r',op:'intersect@1',args:['a','b']}]};
const fixture=(a,b,r)=>({inputs:{a:v(a),b:v(b)},expected:{r:{...v(r),unit:'option'}}});
async function setup(){
 const reviewed=await reviewTypedCandidate(spec,[fixture(['x'],['x'],['x']),fixture(['x'],['y'],[])]);
 const registry=[{spec:reviewed.spec,approval:{hash:reviewed.hash,reviewerId:reviewer,approvedAt:1,scope:'global'}}];
 const state=await createTypedGroupState(sig,reviewed.hash,{a,b},100,ctx(),registry,policy());
 return {registry,state};
}
const cmd=(portId,value,expectedRevision)=>({portId,value:v(value),expectedRevision,consentToGroupResult:true});
test('two members complete same group preview without leaking incomplete values',async()=>{
 const {registry,state}=await setup();
 const s1=await submitTypedGroupValue(state,cmd('a',['x','y'],0),ctx(),registry,policy());
 assert.deepEqual(await readTypedGroup(s1,ctx(b),registry,policy()),{revision:1,total:2,submitted:1,myPending:['b'],status:'awaiting_inputs',results:null});
 const s2=await submitTypedGroupValue(s1,cmd('b',['y','z'],1),ctx(b),registry,policy());
 assert.deepEqual(await readTypedGroup(s2,ctx(),registry,policy(),['r']),{revision:2,total:2,submitted:2,myPending:[],status:'ready_for_review',results:{r:{kind:'set',value:['y'],unit:'option'}}});
 assert.deepEqual(state.values,{});
});
test('outsider, wrong group, changed roster and wrong owner fail closed',async()=>{
 const {registry,state}=await setup();
 await assert.rejects(readTypedGroup(state,ctx(outsider),registry,policy()),/FORBIDDEN/);
 await assert.rejects(readTypedGroup(state,ctx(a,10,[a,b],uid(8)),registry,policy()),/FORBIDDEN/);
 await assert.rejects(readTypedGroup(state,ctx(a,10,[a]),registry,policy()),/ROSTER_CHANGED/);
 await assert.rejects(submitTypedGroupValue(state,cmd('b',['x'],0),ctx(),registry,policy()),/FORBIDDEN_PORT/);
});
test('consent, stale revision, injected identity, expired or revoked reject',async()=>{
 const {registry,state}=await setup(),good=cmd('a',['x'],0);
 for(const bad of [{...good,consentToGroupResult:'yes'},{...good,actor:b}])await assert.rejects(submitTypedGroupValue(state,bad,ctx(),registry,policy()),/INVALID_COMMAND/);
 await assert.rejects(submitTypedGroupValue(state,{...good,expectedRevision:1},ctx(),registry,policy()),/REVISION_CONFLICT/);
 await assert.rejects(readTypedGroup(state,ctx(a,100),registry,policy(100)),/EXPIRED/);
 await assert.rejects(readTypedGroup(state,ctx(),registry,policy(11)),/STALE_POLICY/);
 const revoked=registry.map(r=>({...r,approval:{...r.approval,revoked:true}}));
 await assert.rejects(readTypedGroup(state,ctx(),revoked,policy()),/UNAPPROVED/);
});

test('private values cannot influence even an approved derived result, and withdrawal removes old disclosure',async()=>{
 const {registry,state}=await setup();
 const first=await submitTypedGroupValue(state,cmd('a',['x'],0),ctx(),registry,policy());
 const privateCommand=value=>({...cmd('b',value,1),consentToGroupResult:false});
 const one=await submitTypedGroupValue(first,privateCommand(['x']),ctx(b),registry,policy());
 const two=await submitTypedGroupValue(first,privateCommand(['y']),ctx(b),registry,policy());
 const read=(s,approved=['r'])=>readTypedGroup(s,ctx(),registry,policy(),approved);
 assert.deepEqual(await read(one),await read(two));
 assert.equal((await read(one)).status,'withheld');
 assert.equal((await read(one)).results,null);
 const shared=await submitTypedGroupValue(one,cmd('b',['x'],2),ctx(b),registry,policy());
 assert.equal((await read(shared,[])).status,'withheld');
 assert.deepEqual((await read(shared)).results,{r:{kind:'set',value:['x'],unit:'option'}});
 const withdrawn=await submitTypedGroupValue(shared,{portId:'b',expectedRevision:3,withdrawSharing:true},ctx(b),registry,policy());
 assert.equal((await read(withdrawn)).status,'withheld');
 assert.deepEqual(withdrawn.values.b,v(['x']));
});
