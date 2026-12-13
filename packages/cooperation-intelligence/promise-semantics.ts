import type {ReservationOperator} from './reservation-operator.ts';

export const promiseSemanticVersion = 'ifwee-promise-zh-Hant-1' as const;

type Span = readonly [start: number, end: number];
type Quantity = { item: number; count: number; span: Span };
export type PromiseResource = { label: string; service?: 'free-pickup' };
export type PromiseKnowledge = {
  semantic: { freePickupAliases: string[] };
  function: { discoveryTargets: 'resources' | 'resources-and-tasks' };
  interaction: { entry: 'statement-first' | 'fields-first' };
  operator?: { reservation: ReservationOperator };
};
export type PromisePredicate =
  | ({ kind: 'receives-at-least' } & Quantity)
  | { kind: 'receives-service'; item: number; maximumCharge: 0; span: Span }
  | { kind: 'cost-at-most'; amount: number; span: Span }
  | { kind: 'available-between'; start: number; end: number; span: Span }
  | { kind: 'task-completion'; label:string; member?:number; duration:number; span:Span }
  | { kind: 'not'; operand: PromisePredicate; span: Span }
  | { kind: 'all' | 'any'; left: PromisePredicate; right: PromisePredicate; span: Span };

export type CompiledPromise = {
  semanticVersion: typeof promiseSemanticVersion;
  direction: 'demand' | 'offer' | 'both';
  implication: 'necessary' | 'willing-if' | 'unconditional';
  actions: Array<(Quantity & { kind: 'offer' | 'demand' }) | { kind: 'participate'; span: Span }>;
  when: PromisePredicate | null;
};

type Token = { kind: string; span: Span; value: string };
const tokenPattern = /\s+|「[^「」\r\n]+」|\d{4}-\d\d-\d\dT\d\d:\d\d(?:Z|[+-]\d\d:\d\d)|[0-9０-９]+|只有|才|如果|要是|若|那麼|就|我願意提供|我可以提供|我能提供|我提供|我需要|我希望取得|我收到|我取得|我有免費接送|有人免費接送(?:我)?|我能免費搭車|不用付車錢|不用出車錢|不用付車費|免車費|有人載我一程|有人載我|有人接送我|我(?:願意)?(?:參加|出席)|我就|我才|(?:願意)?(?:參加|出席)|我從|都有空|我(?:可以|能夠|能)使用[\p{L}]{1,30}|第[一二三四五六七八九十0-9]{1,3}位成員|已完成|完成|分鐘|到|(?:我的費用|我的分攤)(?:不超過|至多)|元|至少|份|不是|並非|不滿足|並且|而且|且|或者|或|同時|和|與|[，,。()（）]/uy;

function explicitMinute(value: string): number | undefined {
  const time = Date.parse(value);
  const civilTime = Date.parse(`${value.slice(0,16)}Z`);
  if (!Number.isFinite(time)||!Number.isFinite(civilTime)||new Date(civilTime).toISOString().slice(0,16)!==value.slice(0,16))return;
  if (Math.abs(civilTime-time)>14*3600000||time<0||time/60000>100_000_000)return;
  return time/60000;
}

export function compileResourceIdea(source:string):
  | { status:'understood'; goal:{kind:'resource';name:string;amount:number}; span:Span }
  | { status:'unsupported' } {
  if(source.length>400)return {status:'unsupported'};
  const match=/^\s*(?:(?:我們)|(?:[\p{L}]{1,18}(?:活動|行程|聚會|計畫|安排)))?(?:共同需要|一共需要|需要)\s*(?:至少\s*)?([0-9０-９]+)\s*(?:份|個|位|件|張|本|輛|台|組|席)\s*(?:「([^「」\r\n\u0000]{1,50})」|([\p{L}][\p{L}\p{N} -]{0,49}))[。]?\s*$/u.exec(source);
  if(!match||/(?:不需要|沒有|如果|若|取消|或許|不要)/u.test(source.split(match[1]!)[0]!))return {status:'unsupported'};
  const amount=Number(match[1]!.normalize('NFKC'));
  const name=(match[2]??match[3]!).trim();
  if (/(?:或者|以及|否則|而且|如果|可能|還要|加上|並且|不夠)/u.test(name)) return {status:'unsupported'};
  if(!name||!Number.isSafeInteger(amount)||amount<1||amount>1_000_000)return {status:'unsupported'};
  return {status:'understood',goal:{kind:'resource',name,amount},span:[source.lastIndexOf(name),source.lastIndexOf(name)+name.length]};
}

function tokenize(source: string, aliases: readonly string[]): Token[] | undefined {
  const reader = aliases.length ? new RegExp(`${aliases.join('|')}|${tokenPattern.source}`, tokenPattern.flags) : new RegExp(tokenPattern);
  const tokens: Token[] = [];
  while (reader.lastIndex < source.length) {
    const start = reader.lastIndex;
    const match = reader.exec(source);
    if (!match || tokens.length >= 48) return;
    if (/^\s+$/u.test(match[0])) continue;
    const value = match[0];
    const kind = value.startsWith('「') ? 'item'
      : /^[0-9０-９]+$/u.test(value) ? 'count' : /^\d{4}-/u.test(value) ? 'date-time' : value.normalize('NFKC');
    tokens.push({ kind, value, span: [start, reader.lastIndex] });
  }
  return tokens;
}

export function compilePromise(source: string, labels: readonly (string | PromiseResource)[], knowledge?: PromiseKnowledge['semantic']):
  | { status: 'understood'; spec: CompiledPromise }
  | { status: 'unsupported' | 'ambiguous' } {
  if (!source.trim() || source.length > 400 || labels.length > 6) return { status: 'unsupported' };
  const names = labels.map(label => (typeof label === 'string' ? label : label.label).normalize('NFKC'));
  const freePickup = labels.flatMap((label, item) => typeof label !== 'string' && label.service === 'free-pickup' ? [item] : []);
  let ambiguous = false;
  if (new Set(names).size !== labels.length) return { status: 'ambiguous' };
  const aliases = (knowledge?.freePickupAliases ?? []).slice(0,8).filter(alias =>
    /^[一-龥]{1,10}免費[一-龥]{1,10}$/u.test(alias)).sort((a,b)=>b.length-a.length);
  const tokens = tokenize(source,aliases)??[];
  if (!tokens.length) return { status: 'unsupported' };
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
    const negative=take('不是','並非','不滿足');
    if(negative){
      const operand=atom(depth+1);
      return operand&&{kind:'not',operand,span:[negative.span[0],operand.span[1]]};
    }
    if (take('(')) {
      const nested = expression(depth + 1);
      return nested && take(')') ? nested : undefined;
    }
    const assignee=tokens[cursor];
    const useMatch=assignee&&/^我(?:可以|能夠|能)(使用[\p{L}]{1,30})$/u.exec(assignee.kind);
    if(useMatch){
      cursor++;
      const duration=take('count');
      const minutes=Number(duration?.value.normalize('NFKC'));
      const unit=take('分鐘');
      if(!unit||!Number.isSafeInteger(minutes)||minutes<1||minutes>10080)return;
      return {kind:'task-completion',label:useMatch[1]!,duration:minutes,span:[assignee.span[0],unit.span[1]]};
    }
    const memberMatch=assignee&&/^第([一二三四五六七八九十0-9]{1,3})位成員$/u.exec(assignee.kind);
    if(memberMatch){
      cursor++;
      if(!take('已完成','完成'))return;
      const duration=take('count');
      if(!duration||!take('分鐘'))return;
      const task=take('item');
      const ordinal=memberMatch[1]!;
      const member=/^[0-9]+$/u.test(ordinal)?Number(ordinal):ordinal.length===1?'一二三四五六七八九十'.indexOf(ordinal)+1:0;
      const minutes=Number(duration.value.normalize('NFKC'));
      if(!task||member<1||member>200||!Number.isSafeInteger(minutes)||minutes<1||minutes>10080)return;
      return {kind:'task-completion',label:task.value.slice(1,-1),member,duration:minutes,span:[assignee.span[0],task.span[1]]};
    }
    const freeFare=['不用付車錢','不用出車錢','不用付車費','免車費'];
    const transport=['有人載我','有人接送我','有人載我一程'];
    const directService=take('我有免費接送','有人免費接送','有人免費接送我','我能免費搭車',...aliases);
    const service=directService??take(...freeFare,...transport);
    if (service) {
      let last=service;
      if(!directService){
        if(!take('並且','而且','且'))return;
        const combined=take(...(freeFare.includes(service.kind)?transport:freeFare));
        if(!combined)return;
        last=combined;
      }
      ambiguous ||= freePickup.length > 1;
      if (freePickup.length !== 1) return;
      return { kind:'receives-service',item:freePickup[0]!,maximumCharge:0,span:[service.span[0],last.span[1]] };
    }
    const cost = take('我的費用不超過', '我的費用至多', '我的分攤不超過', '我的分攤至多');
    if (cost) {
      const number = take('count');
      const unit = take('元');
      const amount = Number(number?.value.normalize('NFKC'));
      if (!unit || !Number.isSafeInteger(amount) || amount < 0 || amount > 1_000_000_000) return;
      return { kind: 'cost-at-most', amount, span: [cost.span[0], unit.span[1]] };
    }
    const availability=take('我從');
    if (availability) {
      const first=take('date-time');
      if (!first||!take('到'))return;
      const last=take('date-time');
      const ending=take('都有空');
      const start=first&&explicitMinute(first.value);
      const end=last&&explicitMinute(last.value);
      if (!ending||start===undefined||end===undefined||end<=start)return;
      return {kind:'available-between',start,end,span:[availability.span[0],ending.span[1]]};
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
  const connector = take('只有', '如果', '要是', '若');
  let when: PromisePredicate | null = null;
  let implication: CompiledPromise['implication'] = 'unconditional';
  let infixParticipation: Token | undefined;
  if (connector) {
    const parsed = expression(0);
    take(',', '，');
    if (!parsed) return { status: ambiguous ? 'ambiguous' : 'unsupported' };
    // 「我就參加」和「就我願意參加」同義，兩者都保留本人指涉。
    const necessary=take('我才','才');
    const connectorTail=necessary??take('我就','就','那麼');
    if(!connectorTail||(connector.kind==='只有'&&!necessary)||
      (necessary&&connector.kind!=='只有'&&connector.kind!=='要是'))return {status:'unsupported'};
    implication=necessary?'necessary':'willing-if';
    if(connectorTail.kind.startsWith('我'))infixParticipation=connectorTail;
    when = parsed;
  }
  const actions: CompiledPromise['actions'] = [];
  do {
    const participant = infixParticipation ? take('願意參加', '參加', '願意出席', '出席') : take('我參加', '我願意參加', '我出席', '我願意出席');
    if (participant) {
      actions.push({ kind: 'participate', span: [infixParticipation?.span[0] ?? participant.span[0], participant.span[1]] });
      infixParticipation = undefined;
      continue;
    }
    if (infixParticipation) return { status: 'unsupported' };
    const verb = take('我願意提供', '我可以提供', '我能提供', '我提供', '我需要', '我希望取得');
    if (!verb) return { status: 'unsupported' };
    const amount = quantity(verb.span[0]);
    if (!amount) return { status: 'unsupported' };
    const kind = verb.kind === '我需要' || verb.kind === '我希望取得' ? 'demand' : 'offer';
    actions.push({ kind, ...amount });
  } while (take('同時', '和', '與', '並且'));
  take('。');
  if (cursor !== tokens.length) return { status: 'unsupported' };
  const bindings = new Set(actions.map(action => action.kind === 'participate' ? action.kind : action.kind + '/' + action.item));
  if (bindings.size !== actions.length) return { status: 'ambiguous' };
  const hasOffer = actions.some(action => action.kind === 'offer');
  const hasDemand = actions.some(action => action.kind !== 'offer');
  const direction = hasOffer && hasDemand ? 'both' : hasOffer ? 'offer' : 'demand';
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
  if (predicate.kind === 'receives-service') return [[{ item: predicate.item, count: 1 }]];
  if (predicate.kind === 'cost-at-most'||predicate.kind === 'available-between'||predicate.kind==='not'||predicate.kind==='task-completion') return;
  const left = receiptAlternatives(predicate.left);
  const right = receiptAlternatives(predicate.right);
  if (!left || !right) return;
  const size = predicate.kind === 'any' ? left.length + right.length : left.length * right.length;
  if (size > promiseBranchLimit) return;
  return predicate.kind === 'any' ? [...left, ...right]
    : left.flatMap(a => right.map(b => mergeReceipts([...a, ...b])));
}
