import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { expect, type Browser, type BrowserContext, type Locator, type Page, type Response, type TestInfo } from '@playwright/test';
import { alphaApi, alphaUrl, type Account } from './accounts';
import type { RoundView } from '../../packages/social-function-runtime/cooperation-round-host';
import type { ProposalCard } from '../../packages/social-function-runtime/cooperation-host';

type Storage = Awaited<ReturnType<BrowserContext['storageState']>>;
export type User = { account: Account; page: Page; context: BrowserContext; timezone: string; width: number };
type TraceEvent = { ms: number; user: string; event: string; status?: number };
export const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole('button', { name, exact: typeof name === 'string' });

export function isRuntime(response: Response, action: string, roundId?: string) {
  if (response.url() !== `${alphaApi}/functions/v1/ifwee-runtime` || response.request().method() !== 'POST') return false;
  const payload = response.request().postDataJSON();
  return payload?.action === action && (!roundId || payload.roundId === roundId);
}

async function runtimeData<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok() || body?.ok !== true) {
    const code = typeof body?.code === 'string' && /^[A-Z_]+$/.test(body.code) ? body.code : '未提供代碼';
    throw new Error(`Alpha Runtime 拒絕操作（HTTP ${response.status()}／${code}）。`);
  }
  return body.data;
}

export class Blocked extends Error {}

const safeActions = new Set([
  'cooperation_list', 'cooperation_propose', 'cooperation_respond', 'cooperation_round_get',
  'cooperation_round_input', 'cooperation_round_select', 'cooperation_round_confirm',
  'cooperation_round_fulfill', 'cooperation_round_answer', 'cooperation_round_defer', 'graph_batch_submit',
]);

export class Live {
  users: User[] = [];
  private contexts = new Set<BrowserContext>();
  private recordings: User[] = [];
  private secrets = new Set<string>();
  private readonly started = performance.now();
  private readonly events: TraceEvent[] = [];
  private readonly groupNames: string[] = [];
  private readonly actors = new Map<string, string>();
  private readonly measurements: { label: string; values: Record<string, number> }[] = [];
  private readonly broadcasts = new Map<string, number>();

  constructor(private browser: Browser, private info: TestInfo, private accounts: Account[]) {
    for (const { email, password } of accounts) { this.secrets.add(email); this.secrets.add(password); }
  }

  get a() { return this.users[0]; }
  get b() { return this.users[1]; }
  get c() { return this.users[2]; }
  get group() { return this.groupNames.at(-1)!; }
  actor(user: User) { return this.actors.get(user.account.alias)!; }
  realtime(user: User, event: 'message' | 'cooperation') { return this.broadcasts.get(`${user.account.alias}:${event}`) ?? 0; }
  marks() { return this.events.length; }
  measure(label: string, values: Record<string, number>) { this.measurements.push({ label, values }); }
  metrics(since: number) {
    const events = this.events.slice(since);
    return { clicks: events.filter(event => ['click', 'answer', 'discovery'].includes(event.event)).length,
      answerClicks: events.filter(event => event.event === 'answer').length,
      discoveryClicks: events.filter(event => event.event === 'discovery').length };
  }

  record(user: User, event: string, status?: number) {
    this.events.push({ ms: Math.round(performance.now() - this.started), user: user.account.alias, event, status });
  }

  sanitize(value: string) {
    for (const secret of this.secrets) {
      value = value.replaceAll(secret, '[已遮蔽]').replaceAll(encodeURIComponent(secret), '[已遮蔽]');
    }
    return value.replace(/(?:#|%23)invite(?:=|%3D)[^\s"'<>]+/gi, '#invite=[已遮蔽]')
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, '[已遮蔽]')
      .replace(/\b[^\s"'<>]+@[^\s"'<>]+\.[^\s"'<>]+/g, '[已遮蔽]');
  }

  private async open(account: Account, width: number, timezone: string, storageState?: Storage, record = false): Promise<User> {
    const context = await this.browser.newContext({
      viewport: { width, height: 844 }, timezoneId: timezone, storageState, serviceWorkers: 'block',
      ...(record ? { recordVideo: { dir: this.info.outputPath('video'), size: { width, height: 844 } } } : {}),
    });
    this.contexts.add(context);
    // Permit only the deployed Pages path and the pinned Alpha project. Never record headers or bodies.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.href.startsWith(alphaUrl) || url.origin === alphaApi ? route.continue() : route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', socket => {
      if (new URL(socket.url()).origin === alphaApi.replace('https:', 'wss:')) socket.connectToServer();
      else void socket.close();
    });
    if (record) {
      // Fail closed for auth/invite screens in recorded contexts, even if auth expires mid-case.
      await context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('form:has(#email,#password,#new-password), .invite-box, .group-row:not([data-acceptance-group]) { visibility: hidden !important; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        const hideUnrelated = () => {
          for (const row of document.querySelectorAll('.group-row')) {
            const name = row.querySelector('.avatar + span')?.firstChild?.textContent ?? '';
            if (/^驗收 TC\d{3} [a-f\d-]+$/.test(name)) row.setAttribute('data-acceptance-group', '');
          }
        };
        new MutationObserver(hideUnrelated).observe(document, { childList: true, subtree: true });
      });
    }
    const page = await context.newPage();
    const user = { account, page, context, timezone, width };
    if (record) {
      this.recordings.push(user);
      page.on('websocket', socket => {
        if (new URL(socket.url()).origin !== alphaApi.replace('https:', 'wss:')) return;
        socket.on('framereceived', ({ payload }) => {
          if (typeof payload !== 'string') return;
          try {
            const message = JSON.parse(payload);
            const [type, body] = Array.isArray(message) ? [message[3], message[4]] : [message.event, message.payload];
            const event = body?.event;
            if (type !== 'broadcast' || !['message', 'cooperation'].includes(event)) return;
            const key = `${account.alias}:${event}`;
            this.broadcasts.set(key, (this.broadcasts.get(key) ?? 0) + 1);
            this.record(user, `realtime-${event}`);
          } catch { /* Heartbeats and other frame formats carry no acceptance evidence. */ }
        });
      });
      page.on('response', response => {
        if (response.url() !== `${alphaApi}/functions/v1/ifwee-runtime` || response.request().method() !== 'POST') return;
        const action = response.request().postDataJSON()?.action;
        if (safeActions.has(action)) this.record(user, action, response.status());
      });
      // Counts actual trusted pointer clicks. Only allowlisted inquiry controls receive a specific label.
      await page.exposeFunction('alpha12Click', (kind: 'answer' | 'discovery' | 'click') => {
        if (['answer', 'discovery', 'click'].includes(kind)) this.record(user, kind);
      });
      await page.addInitScript(() => {
        addEventListener('click', event => {
          if (!event.isTrusted) return;
          const target = (event.target as Element | null)?.closest('button');
          const kind = target?.closest('[aria-label="需要你確認"]') ? 'answer'
            : target?.closest('[aria-label="自願協助"]') ? 'discovery' : 'click';
          void (window as unknown as { alpha12Click(kind: string): Promise<void> }).alpha12Click(kind);
        }, true);
      });
    }
    return user;
  }

  private async authenticate(user: User) {
    try {
      await user.page.goto(alphaUrl);
      // Keep credential strings out of Playwright API step arguments and call logs.
      await user.page.locator('#email').waitFor({ state: 'visible' });
      await user.page.evaluate(({ email, password }) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        for (const [id, value] of [['email', email], ['password', password]]) {
          const input = document.getElementById(id) as HTMLInputElement;
          set.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, user.account);
      const [response] = await Promise.all([
        user.page.waitForResponse(response => response.url().startsWith(`${alphaApi}/auth/v1/token?grant_type=password`), { timeout: 15_000 }),
        button(user.page, '登入').click(),
      ]);
      const { user: actor } = await response.json();
      if (!response.ok() || typeof actor?.id !== 'string') throw new Error('登入失敗。');
      this.actors.set(user.account.alias, actor.id);
      await expect(user.page.getByRole('heading', { name: '我的群組' })).toBeVisible();
    } catch {
      throw new Blocked(`成員 ${user.account.alias} 無法完成 Alpha 真實登入。請核對帳號、憑證與部署連線。`);
    }
    this.record(user, 'login');
  }

  async start(count: number, options: { widths?: number[]; zones?: string[] } = {}) {
    // Authenticate sequentially to stay within the isolated project's Auth limits.
    for (const [index, account] of this.accounts.slice(0, count).entries()) {
      const user = await this.open(account, options.widths?.[index] ?? 390, options.zones?.[index] ?? 'Asia/Tokyo');
      await this.authenticate(user);
      this.users.push(user);
    }
    return this.newGroup(this.users);
  }

  private async switchToRecorded(user: User, group: string) {
    const storage = await user.context.storageState();
    const next = await this.open(user.account, user.width, user.timezone, storage, true);
    await next.page.goto(alphaUrl);
    await this.enter(next, group);
    return next;
  }

  async enter(user: User, group: string) {
    if (await button(user.page, '‹ 群組').isVisible()) await button(user.page, '‹ 群組').click();
    await user.page.getByRole('button').filter({ has: user.page.getByText(group, { exact: true }) }).click();
    await expect(user.page.getByRole('heading', { name: group, exact: true })).toBeVisible();
  }

  async newGroup(active: User[] = this.users, members = active.length) {
    const setupUsers: User[] = [];
    const name = `驗收 ${this.info.title.split(' ')[0]} ${randomUUID().slice(0, 12)}`;
    this.groupNames.push(name);
    for (const user of active) setupUsers.push(await this.open(user.account, user.width, user.timezone, await user.context.storageState()));
    try {
      const [owner, ...others] = setupUsers.slice(0, members);
      await owner.page.goto(alphaUrl);
      await owner.page.getByLabel('群組名稱').fill(name);
      await button(owner.page, '建立').click();
      await expect(owner.page.getByRole('heading', { name, exact: true })).toBeVisible();
      this.record(owner, 'group-created');
      for (const guest of others) {
        await button(owner.page, '設定').click();
        await button(owner.page, '建立 24 小時邀請連結').click();
        const invite = owner.page.locator('#invite-link');
        await expect(invite).toBeVisible();
        const value = await invite.inputValue();
        const match = /^https:\/\/nff98\.github\.io\/ifwee-alpha-preview\/#invite=([a-f0-9]{64})$/.exec(value);
        if (!match) throw new Error('部署未回傳合法 Alpha 邀請。');
        this.secrets.add(match[1]);
        try {
          await guest.page.goto(alphaUrl);
          await expect(guest.page.getByRole('heading', { name: '我的群組' })).toBeVisible();
          // Keep the URL fragment out of instrumented navigation calls and their reports.
          await guest.page.evaluate(token => { location.hash = `invite=${token}`; }, match[1]);
          await button(guest.page, '確認加入').click();
          await expect(guest.page.getByRole('heading', { name, exact: true })).toBeVisible();
          this.record(guest, 'invite-accepted');
        } finally {
          await button(owner.page, '撤銷此邀請').click();
          await expect(invite).toBeHidden();
          await button(owner.page, '返回聊天').click();
        }
      }
      const next = await Promise.all(setupUsers.slice(0, members).map(user => this.switchToRecorded(user, name)));
      this.users = [...next, ...active.slice(members)];
      await Promise.all(active.slice(0, members).map(user => this.close(user)));
      return name;
    } finally {
      await Promise.all(setupUsers.map(user => this.close(user)));
    }
  }

  async relogin(user: User, group: string, whileSignedOut?: () => Promise<unknown>) {
    const index = this.users.indexOf(user);
    await button(user.page, '‹ 群組').click();
    await button(user.page, '登出').click();
    await expect(user.page.getByRole('heading', { name: '歡迎回來' })).toBeVisible();
    await this.close(user);
    await whileSignedOut?.();
    const setup = await this.open(user.account, user.width, user.timezone);
    try {
      await this.authenticate(setup);
      this.users[index] = await this.switchToRecorded(setup, group);
      return this.users[index];
    } finally { await this.close(setup); }
  }

  async finish() {
    await Promise.allSettled(this.recordings.filter(user => !user.page.isClosed()).map(user => this.close(user)));
    await Promise.allSettled([...this.contexts].map(context => context.close()));
    const path = this.info.outputPath('sanitized-trace.json');
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify({ groups: this.groupNames, events: this.events, measurements: this.measurements }, null, 2));
    await this.info.attach('已淨化操作追蹤', { path, contentType: 'application/json' });
  }

  private async close(user: User) {
    if (!this.contexts.delete(user.context)) return;
    const { page, context } = user;
    const video = page.video();
    try {
      if (video && !page.isClosed() && page.url().startsWith(alphaUrl) && !page.url().includes('#')) {
        const body = await page.screenshot({ timeout: 3000, mask: [page.locator('#email,#password,#new-password,#invite-link'), page.getByText(/[^\s]+@[^\s]+\.[^\s]+/)] });
        await this.info.attach(`${user.account.alias} 截圖`, { body, contentType: 'image/png' });
      }
    } catch { this.record(user, 'screenshot-unavailable'); }
    finally { await context.close(); }
    if (video) {
      try { await this.info.attach(`${user.account.alias} 錄影`, { path: await video.path(), contentType: 'video/webm' }); }
      catch { this.record(user, 'video-unavailable'); }
    }
  }
}

export function card(user: User, title: string) {
  return user.page.getByRole('article').filter({ has: user.page.getByRole('heading', { name: title, exact: true }) });
}
export const round = (user: User, title: string) => card(user, title).getByRole('region', { name: '合作詳情' });

export async function refresh(user: User) {
  await user.page.evaluate(() => window.dispatchEvent(new Event('focus')));
}

export async function observe<T>(user: User, action: string, trigger: () => Promise<unknown>, roundId?: string) {
  const polling = action === 'cooperation_list' || action === 'cooperation_round_get';
  const retry = polling ? setInterval(() => { void refresh(user).catch(() => {}); }, 750) : undefined;
  try {
    const [response] = await Promise.all([user.page.waitForResponse(r => isRuntime(r, action, roundId), { timeout: 15_000 }), trigger()]);
    return runtimeData<T>(response);
  } finally { clearInterval(retry); }
}

export async function list(user: User) {
  return observe<ProposalCard[]>(user, 'cooperation_list', () => refresh(user));
}

export async function snapshot(user: User, title: string) {
  const proposal = (await list(user)).find(entry => entry.title === title);
  expect(Boolean(proposal?.roundId), '合作提議有已啟動的輪次').toBe(true);
  return observe<RoundView>(user, 'cooperation_round_get', () => refresh(user), proposal!.roundId!);
}

export async function sendChat(sender: User, receiver: User, text: string) {
  await sender.page.getByRole('textbox', { name: '訊息', exact: true }).fill(text);
  await button(sender.page, '送出').click();
  for (const user of [sender, receiver]) {
    await expect(user.page.getByRole('list', { name: '聊天訊息' }).getByText(text, { exact: true })).toBeVisible();
  }
}
