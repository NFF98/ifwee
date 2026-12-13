import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export const localAcceptance=process.env.IFWEE_ALPHA13_LOCAL==='1';
export const alpha13Live=process.env.IFWEE_ALPHA13_LIVE==='1';
if(alpha13Live&&localAcceptance)throw new Error('Cannot mix live and local acceptance.');
export const alpha13Acceptance=localAcceptance||alpha13Live;
export const releaseVersion=process.env.IFWEE_RELEASE_VERSION??'alpha-1.3';
export const alpha14Live=alpha13Live&&releaseVersion==='alpha-1.4';
export const releaseSource=process.env.IFWEE_ALPHA13_RELEASE_SHA??'5ac0cdd2138c3b2873aeab09a9e609fa334e3176';
export const alphaUrl = localAcceptance?`http://127.0.0.1:${process.env.IFWEE_ALPHA13_LOCAL_PORT??4195}/`:'https://nff98.github.io/ifwee-alpha-preview/';
export const alphaApi = localAcceptance?'https://alpha-browser.test':'https://qrvevcevnadlbytapakx.supabase.co';
export const proposalEntry=alpha13Acceptance?'喬一下':'＋ 提議合作';
export const accountAliases = [...'ABCDEFGHIJKLMNOPQRST', ...Array.from({length:80},(_,i)=>`U${String(i+21).padStart(3,'0')}`)];
export type Account = { alias: string; email: string; password: string };

export function parseAccounts(text: string): Account[] {
  const values = parseEnv(text);
  const accounts: Account[] = [];
  for (const [index, alias] of accountAliases.entries()) {
    const block = new RegExp(`^成員[ \\t]+(?:${alias}|${index + 1})[ \\t]*\\r?\\n電子郵件[ \\t]+([^\\r\\n]+)\\r?\\n密碼[ \\t]+([^\\r\\n]+)`, 'm').exec(text);
    const email = values[`ALPHA12_${alias}_EMAIL`] ?? block?.[1].trim();
    const password = values[`ALPHA12_${alias}_PASSWORD`] ?? block?.[2].trim();
    if (!email && !password) continue;
    if (!email || !/^[^\s@]+@[^\s@]+$/.test(email) || !password || password.length < 8) {
      throw new Error(`成員 ${alias} 的測試帳號格式不完整。`);
    }
    accounts.push({ alias, email, password });
  }
  if (accounts.length < 2 || accounts.some(({ alias }, index) => alias !== accountAliases[index]) ||
      new Set(accounts.map(account => account.email.toLowerCase())).size !== accounts.length) {
    throw new Error('需要相異的 Alpha 成員 A、B 測試帳號。');
  }
  return accounts;
}

export function loadAccounts() {
  if(localAcceptance)return {rotated:true,accounts:[...'ABCDEFGHIJKLMNOPQRST'].map(alias=>({
    alias,email:`${alias.toLowerCase()}@alpha13.test`,password:'ifwee-local-acceptance',
  }))};
  let text: string;
  try { text = readFileSync(alpha13Live?(process.env.IFWEE_ALPHA13_ACCOUNTS_FILE??'.env.alpha12-founder'):'.env.alpha12-founder', 'utf8').replace(/^\uFEFF/, ''); }
  catch { throw new Error('無法讀取本機隔離測試帳號檔。'); }
  if (/^https:\/\//m.test(text) && !text.split(/\r?\n/).includes(alphaUrl)) {
    throw new Error('帳號檔指定的部署網址不符指定 Alpha。');
  }
  return {
    accounts: parseAccounts(text),
    rotated: parseEnv(text).ALPHA12_CREDENTIALS_ROTATED === 'true',
  };
}
