const team = ['aki', 'bo', 'chi', 'dee'];
const account = (id, owner, type, unit, amount, reserve = 0) => ({ id, owner, type, unit, amount, reserve });
const amount = (id, quantity) => ({ id, amount: quantity });
const transfer = (id, from, to, quantity, repairCost = 0) => ({
  id, kind: 'transfer', legs: [{ from, to, amount: quantity }], repairCost, requires: [], needs: [],
});
const convert = (id, inputs, outputs, recipe, needs = []) => ({
  id, kind: 'convert', inputs, outputs, recipe, repairCost: 0, requires: [], needs,
});
const reserve = (id, result, slots) => ({ id, kind: 'reserve', result, slots, repairCost: 0, requires: [], needs: [] });
const slot = (asset, start, end) => ({ asset, start, end });
const asset = (id, owner, ...available) => ({ id, owner, available });
const recipe = (id, type, output, unit = 'unit') => ({
  id, inputs: [{ type, unit, amount: 1 }], outputs: [{ type: output, unit, amount: 1 }],
});

function scenario(id, approach, model, expected, removed, reviewed = []) {
  return {
    id, approach, expected, removed, reviewed,
    model: { version: '1', members: team, depth: 8, assets: [], facts: [], ...model },
  };
}

export const cooperationCases = [
  scenario('room-distribution', '分工', {
    accounts: [
      account('host', 'aki', 'kit', 'unit', 2),
      account('entrance', 'bo', 'kit', 'unit', 0),
      account('stage', 'chi', 'kit', 'unit', 0),
    ],
    offers: [transfer('supply-entrance', 'host', 'entrance', 1), transfer('supply-stage', 'host', 'stage', 1)],
    goal: [amount('entrance', 1), amount('stage', 1)],
  }, [0, 2], 'supply-stage'),
  scenario('care-coverage', '分工', {
    accounts: [
      account('early-helper', 'aki', 'coverage', 'unit', 1),
      account('late-helper', 'bo', 'coverage', 'unit', 1),
      account('early-shift', 'chi', 'coverage', 'unit', 0),
      account('late-shift', 'chi', 'coverage', 'unit', 0),
    ],
    offers: [transfer('cover-first', 'early-helper', 'early-shift', 1), transfer('cover-last', 'late-helper', 'late-shift', 1)],
    goal: [amount('early-shift', 1), amount('late-shift', 1)],
  }, [0, 2], 'cover-first'),
  scenario('three-party-exchange', '互惠交換', {
    accounts: [
      account('camera', 'aki', 'camera', 'unit', 1), account('camera-next', 'bo', 'camera', 'unit', 0),
      account('jacket', 'bo', 'jacket', 'unit', 1), account('jacket-next', 'chi', 'jacket', 'unit', 0),
      account('tablet', 'chi', 'tablet', 'unit', 1), account('tablet-next', 'aki', 'tablet', 'unit', 0),
    ],
    offers: [
      transfer('bring-camera', 'camera', 'camera-next', 1), transfer('bring-jacket', 'jacket', 'jacket-next', 1),
      transfer('bring-tablet', 'tablet', 'tablet-next', 1),
    ],
    goal: [amount('camera-next', 1), amount('jacket-next', 1), amount('tablet-next', 1)],
  }, [0, 3], 'bring-camera'),
  scenario('exchange-with-custody', '互惠交換', {
    accounts: [
      account('blue', 'aki', 'blue', 'unit', 1), account('blue-held', 'chi', 'blue', 'unit', 0), account('blue-next', 'bo', 'blue', 'unit', 0),
      account('red', 'bo', 'red', 'unit', 1), account('red-next', 'aki', 'red', 'unit', 0),
    ],
    offers: [
      transfer('send-blue', 'blue', 'blue-held', 1), transfer('forward-blue', 'blue-held', 'blue-next', 1),
      transfer('send-red', 'red', 'red-next', 1),
    ],
    goal: [amount('blue-next', 1), amount('red-next', 1)],
  }, [0, 3], 'send-blue'),
  scenario('transport-capacity', '容量共享', {
    accounts: [
      account('car-a', 'aki', 'transport', 'seat', 4, 1), account('car-b', 'bo', 'transport', 'seat', 3),
      account('outgoing', 'chi', 'transport', 'seat', 0),
    ],
    offers: [transfer('use-car-a', 'car-a', 'outgoing', 3), transfer('use-car-b', 'car-b', 'outgoing', 3)],
    goal: [amount('outgoing', 6)],
  }, [0, 2], 'use-car-b'),
  scenario('venue-and-materials', '容量共享', {
    accounts: [
      account('table-a', 'aki', 'space', 'seat', 4), account('table-b', 'bo', 'space', 'seat', 6),
      account('group-seats', 'chi', 'space', 'seat', 0),
    ],
    offers: [transfer('join-a', 'table-a', 'group-seats', 4), transfer('join-b', 'table-b', 'group-seats', 6)],
    goal: [amount('group-seats', 10)],
  }, [0, 2], 'join-a'),
  scenario('room-handover', '時段交接', {
    accounts: [account('morning', 'aki', 'reservation', 'flag', 0), account('late', 'bo', 'reservation', 'flag', 0)],
    assets: [asset('room', 'chi', [100, 300])],
    offers: [reserve('arrive', 'morning', [slot('room', 100, 200)]), reserve('handover', 'late', [slot('room', 200, 300)])],
    goal: [amount('morning', 1), amount('late', 1)],
  }, [0, 2], 'handover'),
  scenario('synchronized-stations', '時段交接', {
    accounts: [account('testing', 'aki', 'reservation', 'flag', 0), account('certifying', 'bo', 'reservation', 'flag', 0)],
    assets: [asset('tester', 'chi', [300, 450]), asset('operator', 'dee', [330, 400])],
    offers: [
      reserve('test', 'testing', [slot('tester', 300, 330)]),
      { ...reserve('certify', 'certifying', [slot('tester', 330, 390), slot('operator', 330, 390)]), needs: [amount('testing', 1)] },
    ],
    goal: [amount('certifying', 1)],
  }, [0, 2], 'test'),
  scenario('creative-pipeline', '共創依賴', {
    accounts: [
      account('notes', 'aki', 'notes', 'unit', 1), account('text', 'bo', 'draft', 'unit', 0),
      account('published', 'chi', 'approved', 'unit', 0),
    ],
    offers: [convert('draft', ['notes'], ['text'], 'compose'), convert('review', ['text'], ['published'], 'review')],
    goal: [amount('published', 1)],
  }, [0, 2], 'draft', [recipe('compose', 'notes', 'draft'), recipe('review', 'draft', 'approved')]),
  scenario('tool-and-approval', '共創依賴', {
    accounts: [
      account('stock', 'aki', 'material', 'unit', 1), account('spare', 'bo', 'tool', 'unit', 1),
      account('station', 'chi', 'tool', 'unit', 0), account('ready', 'chi', 'artifact', 'unit', 0),
    ],
    offers: [
      transfer('prepare-tool', 'spare', 'station', 1),
      convert('assemble', ['stock'], ['ready'], 'manufacture', [amount('station', 1)]),
    ],
    goal: [amount('ready', 1)],
  }, [0, 2], 'prepare-tool', [recipe('manufacture', 'material', 'artifact')]),
  scenario('budget-restoration', '替代修復', {
    accounts: [
      account('base', 'aki', 'funds', 'yen', 5), account('reserve', 'bo', 'funds', 'yen', 4),
      account('pool', 'chi', 'funds', 'yen', 0),
    ],
    offers: [
      transfer('contribute-fixed', 'base', 'pool', 5),
      transfer('restore-budget', 'reserve', 'pool', 3, 1),
    ],
    goal: [amount('pool', 8)],
  }, [1, 2], 'restore-budget'),
  scenario('replacement-outlet', '替代修復', {
    accounts: [
      account('old', 'aki', 'fixture', 'unit', 1), account('backup', 'bo', 'fixture', 'unit', 1),
      account('repaired', 'chi', 'fixture', 'unit', 0), account('placed', 'dee', 'fixture', 'unit', 0),
    ],
    offers: [
      transfer('route-old', 'old', 'repaired', 1, 3), transfer('route-backup', 'backup', 'repaired', 1, 1),
      transfer('install', 'repaired', 'placed', 1),
    ],
    goal: [amount('placed', 1), amount('old', 1)],
  }, [1, 2], 'route-backup'),
];
