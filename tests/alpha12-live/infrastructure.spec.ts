import { expect, test } from '@playwright/test';
import { loadAccounts } from './accounts';
import { Live, sendChat } from './session';

test('共用流程閘門：真實雙帳號登入、邀請、進群及即時互傳', async ({ browser }, info) => {
  const access = loadAccounts();
  if (!access.rotated) throw new Error('Alpha 測試憑證尚未標記已輪替。');
  const live = new Live(browser, info, access.accounts.slice(0, 2));
  let failure: unknown;
  try {
    await live.start(2);
    expect(live.a.context === live.b.context, 'A、B 各自使用獨立瀏覽器環境').toBe(false);
    await test.step('A、B 連上 Alpha Realtime', async () => {
      await Promise.all(live.users.map(user => expect(user.page.getByText('即時已連線', { exact: true })).toBeVisible()));
    });
    for (const [sender, receiver] of [[live.a, live.b], [live.b, live.a]]) {
      await test.step(`${sender.account.alias} 與 ${receiver.account.alias} 驗證即時訊息`, async () => {
        const before = live.realtime(receiver, 'message');
        await sendChat(sender, receiver, `連線驗證 ${sender.account.alias}`);
        await expect.poll(() => live.realtime(receiver, 'message')).toBeGreaterThan(before);
      });
    }
  } catch (error) { failure = error; }
  finally {
    try { await live.finish(); }
    catch (error) { failure ??= error; }
  }
  if (failure) throw new Error(live.sanitize((failure as Error).message));
});
