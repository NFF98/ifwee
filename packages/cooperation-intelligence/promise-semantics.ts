export const promiseSemanticVersion = 'ifwee-promise-zh-Hant-1' as const;

type Span = readonly [start: number, end: number];
type Quantity = { item: number; count: number; span: Span };
export type PromisePredicate =
  | ({ kind: 'receives-at-least' } & Quantity)
  | { kind: 'all' | 'any'; left: PromisePredicate; right: PromisePredicate; span: Span };

export type CompiledPromise = {
  semanticVersion: typeof promiseSemanticVersion;
  direction: 'demand' | 'offer' | 'both';
  implication: 'necessary' | 'willing-if' | 'unconditional';
  actions: Array<Quantity & { kind: 'offer' | 'demand' }>;
  when: PromisePredicate | null;
};

type Token = { kind: string; span: Span; value: string };
const tokenPattern = /\s+|「[^「」\r\n]+」|[0-9０-９]+|只有|才|如果|若|那麼|就|我願意提供|我可以提供|我能提供|我提供|我需要|我希望取得|我收到|我取得|至少|份|並且|而且|且|或者|或|同時|和|與|[，,。()（）]/uy;

export function compileResourceIdea(source:string):
  | { status:'understood'; goal:{kind:'resource';name:string;amount:number}; span:Span }
  | { status:'unsupported' } {
  if(source.length>400)return {status:'unsupported'};
  const match=/^\s*(?:我們)?(?:共同需要|一共需要)\s*(?:至少\s*)?([0-9０-９]+)\s*份\s*「([^「」\r\n\u0000]{1,50})」[。]?\s*$/u.exec(source);
  if(!match)return {status:'unsupported'};
  const amount=Number(match[1]!.normalize('NFKC'));
  const name=match[2]!.trim();
  if(!name||!Number.isSafeInteger(amount)||amount<1||amount>1_000_000)return {status:'unsupported'};
  return {status:'understood',goal:{kind:'resource',name,amount},span:[source.indexOf('「'),source.lastIndexOf('」')+1]};
}

function tokenize(source: string): Token[] | undefined {
  const reader = new RegExp(tokenPattern);
  const tokens: Token[] = [];
  while (reader.lastIndex < source.length) {
    const start = reader.lastIndex;
    const match = reader.exec(source);
    if (!match || tokens.length >= 48) return;
    if (/^\s+$/u.test(match[0])) continue;
    const value = match[0];
    const kind = value.startsWith('「') ? 'item'
      : /^[0-9０-９]+$/u.test(value) ? 'count' : value.normalize('NFKC');
    tokens.push({ kind, value, span: [start, reader.lastIndex] });
  }
  return tokens;
}

export function compilePromise(source: string, labels: readonly string[]):
  | { status: 'understood'; spec: CompiledPromise }
  | { status: 'unsupported' | 'ambiguous' } {
  if (!source.trim() || source.length > 400 || labels.length > 6) return { status: 'unsupported' };
  const names = labels.map(label => label.normalize('NFKC'));
  if (new Set(names).size !== labels.length) return { status: 'ambiguous' };
  const tokens = tokenize(source);
  if (!tokens?.length) return { status: 'unsupported' };
  let cursor = 0;
  const take = (...kinds: string[]) => {
    const token = tokens[cursor];
    if (!token || !kinds.includes(token.kind)) return;
    cursor++;
    return token;
  };
  const quantity = (start: number): Quantity | undefined => {
    const number = take('count');
    if (!number || !take('份')) return;
    const label = take('item');
    if (!label) return;
    const count = Number(number.value.normalize('NFKC'));
    const item = names.indexOf(label.value.slice(1, -1).normalize('NFKC'));
    if (item < 0 || !Number.isSafeInteger(count) || count < 1 || count > 100) return;
    return { item, count, span: [start, label.span[1]] };
  };
  function atom(depth: number): PromisePredicate | undefined {
    if (depth > 4) return;
    if (take('(')) {
      const nested = expression(depth + 1);
      return nested && take(')') ? nested : undefined;
    }
    const verb = take('我收到', '我取得');
    if (!verb || !take('至少')) return;
    const amount = quantity(verb.span[0]);
    return amount && { kind: 'receives-at-least', ...amount };
  }
  function conjunction(depth: number): PromisePredicate | undefined {
    let left = atom(depth);
    while (left && take('並且', '而且', '且')) {
      const right = atom(depth);
      left = right && { kind: 'all', left, right, span: [left.span[0], right.span[1]] };
    }
    return left;
  }
  function expression(depth: number): PromisePredicate | undefined {
    let left = conjunction(depth);
    while (left && take('或者', '或')) {
      const right = conjunction(depth);
      left = right && { kind: 'any', left, right, span: [left.span[0], right.span[1]] };
    }
    return left;
  }
  const connector = take('只有', '如果', '若');
  let when: PromisePredicate | null = null;
  let implication: CompiledPromise['implication'] = 'unconditional';
  if (connector) {
    implication = connector.kind === '只有' ? 'necessary' : 'willing-if';
    const parsed = expression(0);
    take(',', '，');
    if (!parsed || !(implication === 'necessary' ? take('才') : take('就', '那麼'))) return { status: 'unsupported' };
    when = parsed;
  }
  const actions: CompiledPromise['actions'] = [];
  do {
    const verb = take('我願意提供', '我可以提供', '我能提供', '我提供', '我需要', '我希望取得');
    if (!verb) return { status: 'unsupported' };
    const amount = quantity(verb.span[0]);
    if (!amount) return { status: 'unsupported' };
    const kind = verb.kind === '我需要' || verb.kind === '我希望取得' ? 'demand' : 'offer';
    actions.push({ kind, ...amount });
  } while (take('同時', '和', '與', '並且'));
  take('。');
  if (cursor !== tokens.length) return { status: 'unsupported' };
  const bindings = new Set(actions.map(action => action.kind + '/' + action.item));
  if (bindings.size !== actions.length) return { status: 'ambiguous' };
  const direction = actions.every(action => action.kind === actions[0]!.kind) ? actions[0]!.kind : 'both';
  return { status: 'understood', spec: { semanticVersion: promiseSemanticVersion, direction, implication, actions, when } };
}

export type Receipt = { item: number; count: number };
export const promiseBranchLimit = 8;

// 同一資源的兩個下限取最大值。累加會把重複表述誤解成額外需求。
export function mergeReceipts(requirements: readonly Receipt[]): Receipt[] {
  const counts = new Map<number, number>();
  for (const { item, count } of requirements) counts.set(item, Math.max(count, counts.get(item) ?? 0));
  return [...counts].sort(([a], [b]) => a - b).map(([item, count]) => ({ item, count }));
}

export function receiptAlternatives(predicate: PromisePredicate): Receipt[][] | undefined {
  if (predicate.kind === 'receives-at-least') return [[{ item: predicate.item, count: predicate.count }]];
  const left = receiptAlternatives(predicate.left);
  const right = receiptAlternatives(predicate.right);
  if (!left || !right) return;
  const size = predicate.kind === 'any' ? left.length + right.length : left.length * right.length;
  if (size > promiseBranchLimit) return;
  return predicate.kind === 'any' ? [...left, ...right]
    : left.flatMap(a => right.map(b => mergeReceipts([...a, ...b])));
}
