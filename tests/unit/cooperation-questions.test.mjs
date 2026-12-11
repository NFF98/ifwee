import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectQuestion } from '../../packages/cooperation-intelligence/questions.ts';
import { truthTree } from '../support/cooperation-oracle.mjs';

test('候選只剩未允許提問的私人條件時等待，且不再追問無關項', () => {
  const clauses = [['private'], ['extra', 'private']];
  assert.deepEqual(selectQuestion(clauses, { private: 'withheld', extra: 'unknown' }), { status: 'waiting' });
  assert.deepEqual(selectQuestion([['private', 'extra']], { private: 'withheld', extra: 'no' }), { status: 'impossible' });
  const useful = selectQuestion([['private', 'extra']], { private: 'withheld', extra: 'unknown' });
  assert.equal(useful.status, 'ask');
  assert.equal(useful.fact, 'extra');
});

test('十二個對稱替代及須同時成立的十二個條件都能給精確策略', () => {
  const labels = Array.from({ length: 12 }, (_, i) => 'fact-' + String(i).padStart(2, '0'));
  const states = Object.fromEntries(labels.map(id => [id, 'unknown']));
  assert.deepEqual(selectQuestion(labels.map(id => [id]), states), { status: 'ask', fact: 'fact-00', worst: 12 });
  assert.deepEqual(selectQuestion([labels], states), { status: 'ask', fact: 'fact-00', worst: 12 });
});

test('精確策略在 128 個不同問題及 4,096 個世界逐一符合獨立真值樹', () => {
  let seed = 0x799e18ef;
  const labels = ['a', 'b', 'c', 'd', 'e'];
  const worlds = Array.from({ length: 32 }, (_, mask) => ({
    facts: new Set(labels.filter((_, i) => mask & (1 << i))),
  }));
  const truthTables = new Set();
  let queries = 0;
  let baseline = 0;
  while (truthTables.size < 128) {
    const clauses = [];
    for (let j = 0; j < 3 + (seed & 3); j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const mask = (seed >>> 24) & 31;
      if (mask) clauses.push(labels.filter((_, i) => mask & (1 << i)));
    }
    const truth = worlds.map(world => ({
      ...world,
      result: clauses.some(clause => clause.every(fact => world.facts.has(fact))),
    }));
    const key = truth.map(world => Number(world.result)).join('');
    if (truthTables.has(key) || new Set(key).size < 2) continue;
    truthTables.add(key);
    const relevant = labels.filter((_, i) => truth.some((world, mask) => world.result !== truth[mask ^ (1 << i)].result));
    for (const world of truth) {
      const states = Object.fromEntries(labels.map(fact => [fact, 'unknown']));
      baseline += relevant.length;
      let compatible = truth;
      while (true) {
        const chosen = selectQuestion(clauses, states);
        if (chosen.status !== 'ask') {
          assert.equal(chosen.status, world.result ? 'feasible' : 'impossible');
          break;
        }
        assert.equal(states[chosen.fact], 'unknown');
        assert.ok(relevant.includes(chosen.fact));
        const available = labels.filter(fact => states[fact] === 'unknown');
        const yes = compatible.filter(candidate => candidate.facts.has(chosen.fact));
        const no = compatible.filter(candidate => !candidate.facts.has(chosen.fact));
        assert.ok(yes.some((y) => no.some((n) => y.result !== n.result
          && available.every(fact => fact === chosen.fact || y.facts.has(fact) === n.facts.has(fact)))));
        const remaining = available.filter(fact => fact !== chosen.fact);
        assert.equal(chosen.worst, 1 + Math.max(truthTree(yes, remaining), truthTree(no, remaining)));
        assert.equal(chosen.worst, truthTree(compatible, available));
        const answer = world.facts.has(chosen.fact);
        states[chosen.fact] = answer ? 'yes' : 'no';
        compatible = answer ? yes : no;
        queries++;
      }
    }
  }
  assert.ok(queries <= baseline * 0.7, JSON.stringify({ queries, baseline }));
  console.log(JSON.stringify({ problems: truthTables.size, worlds: truthTables.size * worlds.length, queries, baseline }));
});
