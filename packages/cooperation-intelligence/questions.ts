import type { FactValue } from './planner.ts';

type AnswerStatus = 'feasible' | 'impossible' | 'waiting';

export type QuestionResult =
  | { status: AnswerStatus | 'unknown' }
  | { status: 'ask'; fact: string; worst: number };

export const questionWorkLimit = 40_000;

function uniqueMinimal(terms: Iterable<number>) {
  const sorted = [...new Set(terms)].sort((a, b) => a - b);
  const kept = new Set<number>();
  if (sorted[0] === 0) return [0];
  for (const mask of sorted) {
    let subset = (mask - 1) & mask;
    while (subset && !kept.has(subset)) subset = (subset - 1) & mask;
    if (subset === 0) kept.add(mask);
  }
  return [...kept];
}

export function selectQuestion(
  clauses: readonly (readonly string[])[],
  facts: Readonly<Record<string, FactValue>>,
): QuestionResult {
  const ids = Object.keys(facts).filter(id => facts[id] === 'unknown' || facts[id] === 'withheld').sort();
  if (ids.length > 12) return { status: 'unknown' };
  const bits = new Map(ids.map((id, i) => [id, 1 << i] as const));
  const askable = ids.reduce((mask, id, i) => facts[id] === 'unknown' ? mask | (1 << i) : mask, 0);
  const start = clauses
    .filter(clause => clause.every(id => facts[id] !== undefined && facts[id] !== 'no'))
    .map(clause => clause.reduce((mask, id) => mask | (bits.get(id) ?? 0), 0));

  // 使用所有可詢問題的全否與全是，界定單調三值結果是否已固定。
  const memo = new Map<string, { bit: number; worst: number; status: AnswerStatus | 'ask' }>();
  let work = 0;
  function visit(terms: number[]): { bit: number; worst: number; status: AnswerStatus | 'ask' } | undefined {
    const key = terms.join(',');
    const cached = memo.get(key);
    if (cached) return cached;
    const allNo: AnswerStatus = !terms.length ? 'impossible'
      : terms[0] === 0 ? 'feasible'
      : terms.some(term => (term & askable) === 0) ? 'waiting' : 'impossible';
    const allYes: AnswerStatus = !terms.length ? 'impossible'
      : terms.some(term => (term & ~askable) === 0) ? 'feasible' : 'waiting';
    if (allNo === allYes) return { bit: 0, worst: 0, status: allNo };

    let remaining = terms.reduce((mask, term) => mask | term, 0) & askable;
    // 單一合取全答「是」或單項析取全答「否」時，必須問完所有相關項。
    if (terms.length === 1 || terms.every(term => (term & (term - 1)) === 0)) {
      const worst = ids.filter((_, index) => remaining & (1 << index)).length;
      return { bit: remaining & -remaining, worst, status: 'ask' };
    }
    let best = { bit: 0, worst: Infinity, status: 'ask' as const };
    while (remaining) {
      work += terms.length + 1;
      if (work > questionWorkLimit) return undefined;
      const bit = remaining & -remaining;
      remaining ^= bit;
      const yes = visit(uniqueMinimal(terms.map(term => term & ~bit)));
      if (!yes) return undefined;
      const no = visit(terms.filter(term => (term & bit) === 0));
      if (!no) return undefined;
      if (yes.status !== 'ask' && no.status !== 'ask' && yes.status === no.status) continue;
      const worst = 1 + Math.max(yes.worst, no.worst);
      if (worst < best.worst) best = { bit, worst, status: 'ask' };
    }
    memo.set(key, best);
    return best;
  }

  const result = visit(uniqueMinimal(start));
  if (!result) return { status: 'unknown' };
  if (result.status !== 'ask') return { status: result.status };
  return { status: 'ask', fact: ids[Math.log2(result.bit)]!, worst: result.worst };
}
