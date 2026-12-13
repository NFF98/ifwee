import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {alpha13Acceptance} from './accounts';

// D-033 changes only incompatible trigger expectations; original CSV is immutable.
const revisions:Record<string,[string,string]>={
 TC002:['正常聊天不得自動建議；本人選訊息、預覽範圍、明示同意後採用草稿','無背景建議或輪次；草稿為座位6份；另一成員無未送出提議；不計 Gemini 語意盲測'],
 TC004:['本人選聚餐訊息，預覽範圍、明示同意後採用草稿','不自動建議；活動總費600、最少2人；不計 Gemini 語意盲測'],
 TC010:['正常聊天無建議；明示選訊息並手動選帳篷方向，送出後另一人同意','僅一個獲授權帳篷輪次，數量2；不將手動設定當成自動語意辨識'],
};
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
export const cases = caseRows.map(original => {
  const row=[...original];
  if(alpha13Acceptance&&revisions[row[0]]){[row[9],row[10]]=revisions[row[0]];row[12]='待 Founder 覆核 D-033 修訂';row[16]='原始 CSV 保留；不沿用舊 PASS';}
  const [id, module, , kind, priority, accounts, method, title, input, steps, expected] = row;
  return { id, module, kind, priority, accounts: Number(accounts), method, title, input, steps, expected, row };
});
if (cases.length !== 100 || cases.some(({ id }, i) => id !== `TC${String(i + 1).padStart(3, '0')}`)) {
  throw new Error('案例清冊必須依序含有 TC001–TC100 各一筆。');
}

export type AcceptanceCase = (typeof cases)[number];
