import test from 'node:test';
import assert from 'node:assert/strict';
import { decideInquiry } from '../../packages/cooperation-intelligence/inquiry-policy.ts';

// 逐一列舉完整世界和決策樹。這裡不使用生產版的 bitmask、合取化簡或快取。
function oracle(terms, questions, budget) {
  const worlds = [''];
  for (const _ of questions) worlds.push(...worlds.splice(0).flatMap(world => [world + '0', world + '1']));
  const feasible = world => terms.some(term => term.every(id => world[Number(id)] === '1'));
  function visit(remaining, available, left) {
    if (remaining.every(feasible) || remaining.every(world => !feasible(world))) return 0;
    if (!left) return 100;
    return Math.min(100, ...available.map(q => q.cost + Math.max(...['0', '1'].map(answer =>
      visit(remaining.filter(world => world[Number(q.id)] === answer), available.filter(candidate => candidate !== q), left - 1)))));
  }
  return visit(worlds, questions, budget);
}

const questions = [0, 1, 2].map(id => ({id:String(id),actor:'actor-'+id,cost:id+1,availableAt:0}));
const input = {questions, now:0, deadline:10, budget:3, selectedWitness:false};

test('127 個小域與三種問題預算對照獨立世界及樹枚舉', () => {
  const terms = [1,2,3,4,5,6,7].map(bits => questions.filter(q => bits & (1 << Number(q.id))).map(q => q.id));
  for (let subset = 1; subset < 128; subset++) {
    const clauses = terms.filter((_, i) => subset & (1 << i));
    for (const budget of [1,2,3]) {
      const actual = decideInquiry({...input, budget, clauses});
      assert.equal(actual.kind === 'ask' ? actual.responsiveLoss : 100, oracle(clauses, questions, budget));
      if (actual.kind === 'ask') assert.equal(actual.robustLoss,100);
    }
  }
});

test('本人已驗證、時間未到、全部拒答仍未知、超限互不混同', () => {
  const clauses = [['0']];
  assert.equal(decideInquiry({...input, clauses, selectedWitness:true}).reason, 'verified');
  const wait=decideInquiry({...input, clauses, questions:questions.map(q=>({...q, availableAt:2}))});
  assert.equal(wait.kind,'wait');
  assert.equal(wait.until,2);
  assert.equal(decideInquiry({...input, clauses, now:10}).reason, 'deadline');
  assert.equal(decideInquiry({...input, clauses, questions:[]}).kind, 'unknown');
  assert.equal(decideInquiry({...input, clauses, budget:13}).kind, 'unknown');
  assert.equal(decideInquiry({...input, clauses:[]}).reason, 'ruled-out');
});

test('對稱成員中可能要問完十二人，純保守損失維持停止值',()=>{
  const roster=Array.from({length:12},(_,index)=>({id:String(index).padStart(2,'0'),actor:'actor-'+index,cost:1,availableAt:0}));
  const result=decideInquiry({...input,budget:12,questions:roster,clauses:roster.map(({id})=>[id])});
  assert.equal(result.kind,'ask');
  assert.equal(result.question.actor,'actor-0');
  assert.equal(result.responsiveLoss,12);
  assert.equal(result.robustLoss,100);
});

test('waiting requires a reachable strict decision improvement within budget', () => {
  const question = (id, cost, availableAt) => ({id,actor:'actor-'+id,cost,availableAt});
  const staggered = [question('0',1,0),question('1',1,2),question('2',1,4)];
  const base={...input,questions:staggered,clauses:[['0','1','2']]};
  assert.equal(decideInquiry({...base,budget:2}).reason,'no-gain');
  const useful = decideInquiry({...base,budget:3});
  assert.equal(useful.kind,'ask');
  assert.equal(useful.question.id,'0');
  const waitsForFirst=decideInquiry({...base,questions:[question('0',1,1),...staggered.slice(1)]});
  assert.equal(waitsForFirst.kind,'wait');
  assert.equal(waitsForFirst.until,1);
  assert.equal(decideInquiry({...base,budget:3,deadline:4}).reason,'no-gain');
  const costly=decideInquiry({...input,questions:[question('0',100,2)],clauses:[['0']]});
  assert.equal(costly.reason,'no-gain');
  const disjoint=[{...question('0',1,0),availableUntil:2},question('1',1,2)];
  assert.equal(decideInquiry({...input,questions:disjoint,clauses:[['0','1']]}).question.id,'0');
  assert.equal(decideInquiry({...input,now:2,questions:disjoint,clauses:[['0'],['1']]}).reason,'no-gain');
});
