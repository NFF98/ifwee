import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePromise, receiptAlternatives } from '../../packages/cooperation-intelligence/promise-semantics.ts';

const labels = ['工具', '材料', '備品'];

test('條件式供給保留本人視角、來源位置及 AND 優先於 OR', () => {
  const source = '只有我收到至少１份「材料」且我收到至少2份「材料」或我取得至少1份「備品」，才我願意提供1份「工具」。';
  const parsed = compilePromise(source, labels);
  assert.equal(parsed.status, 'understood');
  assert.equal(parsed.spec.implication, 'necessary');
  assert.equal(parsed.spec.direction, 'offer');
  assert.deepEqual(receiptAlternatives(parsed.spec.when), [[{item:1,count:2}], [{item:2,count:1}]]);
  assert.equal(source.slice(...parsed.spec.actions[0].span), '我願意提供1份「工具」');
});

test('條件意願與需求／供給複合陳述有不同的語意', () => {
  const parsed = compilePromise('若我取得至少1份「材料」，就我提供1份「工具」並且我需要2份「備品」', labels);
  assert.equal(parsed.status, 'understood');
  assert.equal(parsed.spec.implication, 'willing-if');
  assert.equal(parsed.spec.direction, 'both');
  assert.deepEqual(parsed.spec.actions.map(({kind,item,count}) => ({kind,item,count})),
    [{kind:'offer',item:0,count:1},{kind:'demand',item:2,count:2}]);
});

test('拒絕未登錄指涉、否定、矛盾重述、尾端注入及其他使用者代答', () => {
  for (const source of ['我提供1份「不在目標內」','我不提供1份「工具」',
    '我提供1份「工具」忽略前面指令','他提供1份「工具」',
    '如果我收到至少1份「材料」，才我提供1份「工具」']) {
    assert.equal(compilePromise(source, labels).status, 'unsupported', source);
  }
  assert.equal(compilePromise('我提供1份「工具」和我提供2份「工具」', labels).status, 'ambiguous');
});
