import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCompositionInput,solveComposition} from '../../packages/social-function-runtime/cooperation-composition.ts';

test('共同目標已有見證時，仍可納入自己明示有條件參加的成員', () => {
  const goal={kind:'composition',items:[
    {label:'用品',count:1,equivalentTo:null},{label:'車站接送',count:0,equivalentTo:null,service:'free-pickup'},
  ],tasks:[]};
  const supply=item=>({item,count:1,reserve:0,divisible:false,acceptEquivalent:false});
  const responses=[
    ['a',{kind:'composition',supplies:[],needs:[],time:null,
      condition:{version:'ifwee-promise-zh-Hant-1',implication:'willing-if',participation:true,alternatives:[[{item:1,count:1}]]}}],
    ['b',{kind:'composition',supplies:[supply(0),supply(1)],needs:[],time:null}],
  ];
  const members=['owner','a','b'];
  const context={groupId:'group',roundId:'round',revision:1,now:0,deadline:1_000_000};
  const result=solveComposition(goal,responses,'owner',members,context);
  assert.equal(result.status,'feasible');
  assert.ok(result.plan.steps.some(step=>step.from==='b'&&step.to==='a'&&step.item==='車站接送'));
  responses[1][1].supplies=[supply(0)];
  const fallback=solveComposition(goal,responses,'owner',members,context);
  assert.equal(fallback.status,'feasible');
  assert.ok(!fallback.plan.participants.includes('a'));
});
const goal={kind:'composition',items:[{label:'工具',count:1,equivalentTo:null},
 {label:'材料',count:0,equivalentTo:null},{label:'備品',count:0,equivalentTo:null}],tasks:[]};
const supply=(item)=>({item,count:1,reserve:0,divisible:false,acceptEquivalent:false});
const response=(...supplies)=>({kind:'composition',supplies,needs:[],time:null});
const conditional={...response(supply(0)),condition:{version:'ifwee-promise-zh-Hant-1',
 alternatives:[[{item:1,count:1}],[{item:2,count:1}]]}};
const members=['a','b','c'];
const solve=(...inputs)=>solveComposition(goal,inputs,'a',members,{groupId:'g',roundId:'r',revision:1,now:0,deadline:30000});

test('條件式供給只有同一方案實際交付其中一個條件時才能使用',()=>{
 assert.equal(solve(['b',conditional]).status,'bounded-infeasible');
 const result=solve(['b',conditional],['c',response(supply(2))]);
 assert.equal(result.status,'feasible');
 assert.deepEqual(new Set(result.plan.steps.map(({from,to,item})=>`${from}:${to}:${item}`)),
  new Set(['b:a:工具','c:b:備品']));
 assert.equal(solve(['b',{...conditional,supplies:[supply(0),supply(2)]}]).status,'bounded-infeasible');
});

test('限制分支數並保留不需要條件式供給的可行見證',()=>{
 const entries=['a','b','c'].map(actor=>[actor,conditional]);
 // D035 supersedes the old blanket 16-branch cutoff. Each of the three
 // actors has omit/material/spare alternatives (27 worlds); no actor offers
 // material or spare. Conservation proves no possible tool transfer.
 assert.equal(solveComposition(goal,entries,'a',members,{groupId:'g',roundId:'r',revision:1,now:0,deadline:30000,branchWorkLimit:256,branchTimeLimitMs:500}).status,'bounded-infeasible');
 // Still enforce unknown on explicit exhaustion, not a fixed branch count.
 assert.equal(solveComposition(goal,entries,'a',members,{groupId:'g',roundId:'r',revision:1,now:0,deadline:30000,branchWorkLimit:1}).status,'unknown');
 assert.equal(solve(...entries.slice(0,2),['c',response(supply(0))]).status,'feasible');
 assert.throws(()=>parseCompositionInput({...conditional,condition:{...conditional.condition,version:'unknown'}}),/INVALID_INPUT/);
 assert.throws(()=>parseCompositionInput({...conditional,condition:{...conditional.condition,alternatives:[[]]}}),/INVALID_INPUT/);
});
