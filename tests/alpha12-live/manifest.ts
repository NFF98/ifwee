import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const directory = resolve('docs/evidence/alpha-v1.2/product-acceptance');

export function readCsv(name: string): string[][] {
  const contents = readFileSync(resolve(directory, name), 'utf8').replace(/^\uFEFF/, '');
  // The frozen files use RFC 4180 quoting, including embedded commas and escaped quotes.
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < contents.length; i++) {
    const character = contents[i];
    if (character === '"') {
      if (quoted && contents[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (character === ',' || character === '\n')) {
      row.push(field);
      field = '';
      if (character === '\n') { rows.push(row); row = []; }
    } else if (quoted || character !== '\r') field += character;
  }
  if (row.length || field) rows.push([...row, field]);
  if (quoted || rows.some(row => row.length !== rows[0].length)) throw new Error(`案例檔格式有誤：${name}`);
  return rows;
}

export const [caseHeaders, ...caseRows] = readCsv('cases.csv');
export const cases = caseRows.map(row => {
  const [id, module, , kind, priority, accounts, method, title, input, steps, expected] = row;
  return { id, module, kind, priority, accounts: Number(accounts), method, title, input, steps, expected, row };
});
if (cases.length !== 100 || cases.some(({ id }, i) => id !== `TC${String(i + 1).padStart(3, '0')}`)) {
  throw new Error('案例清冊必須依序含有 TC001–TC100 各一筆。');
}

export type AcceptanceCase = (typeof cases)[number];
