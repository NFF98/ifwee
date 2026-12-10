import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePromise, receiptAlternatives } from '../../packages/cooperation-intelligence/promise-semantics.ts';

test('參與意願的主體、條件及費用各自保留，按目標綁定免費服務', () => {
  const resources = [{label:'主站接送',service:'free-pickup'}, {label:'候補車位'}];
  for (const [source, implication] of [
    ['如果有人免費接送，我就參加', 'willing-if'],
    ['只有我能免費搭車，我才出席。', 'necessary'],
    ['若有人免費接送我，那麼我願意參加', 'willing-if'],
  ]) {
    const {status,spec} = compilePromise(source, resources);
    assert.equal(status, 'understood', source);
    assert.equal(spec.implication, implication);
    assert.equal(spec.actions[0].kind, 'participate');
    assert.equal(spec.when.maximumCharge, 0);
    assert.deepEqual(receiptAlternatives(spec.when), [[{item:0,count:1}]]);
    assert.match(source.slice(...spec.when.span), /免費/u);
  }
  assert.equal(compilePromise('如果有人免費接送，我就參加',['主站接送']).status,'unsupported');
  assert.equal(compilePromise('如果有人免費接送，我就參加',[...resources,{label:'備用接送',service:'free-pickup'}]).status,'ambiguous');
  assert.equal(compilePromise('如果沒有人免費接送，我就參加',resources).status,'unsupported');
  assert.equal(compilePromise('如果有人免費接送，他就參加',resources).status,'unsupported');
  assert.equal(compilePromise('若我的分攤不超過０元，我就出席',[]).spec.when.amount,0);
  const time='若我從2026-12-10T18:00+08:00到2026-12-10T20:00+08:00都有空，我就出席';
  const interval=compilePromise(time,[]).spec.when;
  assert.equal(interval.kind,'available-between');
  assert.equal(interval.start,Date.parse('2026-12-10T10:00Z')/60000);
  assert.equal(interval.end-interval.start,120);
  assert.equal(compilePromise(time.replaceAll('12-10','02-30'),[]).status,'unsupported');
  const source='若有同伴免費載我一程，我就參加';
  assert.equal(compilePromise(source, resources).status, 'unsupported');
  assert.equal(compilePromise(source, resources,{freePickupAliases:['有同伴免費載我一程']}).status, 'understood');
});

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
