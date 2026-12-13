import { test } from '@playwright/test';
import { loadAccounts } from './accounts';
import { closure } from './closure';
import { experience } from './experience';
import { cases } from './manifest';
import { mathematics } from './mathematics';
import { Blocked, Live } from './session';

const entries = [experience, mathematics, closure].flatMap(group => Object.entries(group));
const recipes = new Map(entries);
if (entries.length !== cases.length || recipes.size !== cases.length || cases.some(entry => !recipes.has(entry.id))) {
  throw new Error('每個核准案例必須有且只有一筆執行定義。');
}

for (const entry of cases) {
  const recipe = recipes.get(entry.id)!;
  if ((!recipe.run && !recipe.pending) || Boolean(recipe.pending) !== Boolean(recipe.reason)) {
    throw new Error(`案例 ${entry.id} 缺少斷言或未執行原因。`);
  }
  const title = `${entry.id} ${entry.title}`;
  const annotations = [{ type: '驗收方式', description: recipe.run ? recipe.pending ? '瀏覽器＋待補證據' : '瀏覽器' : '工程／人工' }];
  if (!recipe.run) {
    test.skip(title, { annotation: [...annotations, { type: recipe.pending!, description: recipe.reason }] }, () => {});
    continue;
  }
  test(title, { annotation: annotations }, async ({ browser }, info) => {
    if (recipe.timeout) test.setTimeout(recipe.timeout);
    function unavailable(reason: string) {
      info.annotations.push({ type: 'BLOCKED', description: reason });
      test.skip(true, reason);
    }
    let access: ReturnType<typeof loadAccounts>;
    try { access = loadAccounts(); }
    catch (error) { unavailable((error as Error).message); return; }
    if (!access.rotated) unavailable('需先輪替已揭露的測試憑證，並在本機帳號檔標記已輪替。');
    if (access.accounts.length < entry.accounts) unavailable(`需要 ${entry.accounts} 個已核准的隔離帳號，目前可用 ${access.accounts.length} 個。`);
    const live = new Live(browser, info, access.accounts.slice(0, entry.accounts));
    let failure: unknown;
    try {
      await live.start(entry.accounts, { widths: recipe.widths, zones: recipe.zones, members:recipe.members });
      await recipe.run!(live);
    } catch (error) { failure = error; }
    finally {
      try { await live.finish(); }
      catch (error) { failure ??= error; }
    }
    if (failure) {
      if (failure instanceof Blocked) unavailable(failure.message);
      const original = failure as Error;
      const safe = new Error(live.sanitize(original.message));
      const stack = original.stack?.split('\n').filter(line => /^\s+at /.test(line)).join('\n');
      if (stack) safe.stack = `${safe.name}: ${safe.message}\n${live.sanitize(stack)}`;
      throw safe;
    }
    if (recipe.pending) {
      info.annotations.push({ type: recipe.pending, description: recipe.reason });
      test.skip(true, recipe.reason);
    }
  });
}
