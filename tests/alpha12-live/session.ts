import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request, type Response, type TestInfo } from '@playwright/test';
import { alphaApi, alphaUrl, localAcceptance, alpha14Live, type Account } from './accounts';
import {bridgeLocalRealtime} from './local-realtime';
import {readUplObservation} from './upl-observation';
import type { RoundView } from '../../packages/social-function-runtime/cooperation-round-host';
import type { ProposalCard } from '../../packages/social-function-runtime/cooperation-host';

type Storage = Awaited<ReturnType<BrowserContext['storageState']>>;
export type User = { account: Account; page: Page; context: BrowserContext; timezone: string; width: number };
type TraceEvent = { ms: number; user: string; event: string; status?: number; state?: '開始' | '完成' | '中斷'; durationMs?: number };
const fullProduct = process.env.IFWEE_FULL_PRODUCT === '1';
const actionTimeout = fullProduct ? 25_000 : 8_000;
const navigationTimeout = fullProduct ? 45_000 : 12_000;
export const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const rpcActions = new Set(['ifwee_create_group', 'ifwee_create_invite', 'ifwee_preview_invite', 'ifwee_redeem_invite',
  'ifwee_revoke_invite', 'ifwee_send_message', 'ifwee_list_messages','ifwee_upl_chat_send_v2','ifwee_upl_chat_list_v2']);
const rpcPrefix = `${alphaApi}/rest/v1/rpc/`;
const alphaRealtime = alphaApi.replace('https:', 'wss:');

function realtimeEvent(frame: string | Buffer) {
  if (typeof frame === 'string') {
    const message = JSON.parse(frame);
    const [type, body] = Array.isArray(message) ? [message[3], message[4]] : [message.event, message.payload];
    if(alpha14Live){
      // Alpha 1.4 uses actual Postgres INSERT deltas, not legacy broadcast invalidations.
      // Count only allowlisted event metadata; never record row bodies or tokens.
      const data=body?.data;
      if(type==='postgres_changes'&&data?.schema==='public'){
        if((data.table==='messages'&&data.type==='INSERT')||(data.table==='ifwee_upl_chat_tip'&&['INSERT','UPDATE'].includes(data.type)))return 'message';
        if(['ifwee_cooperation_events','ifwee_upl_cooperation_notice'].includes(data.table)&&data.type==='INSERT')return 'cooperation';
      }
      return undefined;
    }
    return type === 'broadcast' ? body?.event : undefined;
  }
  if(alpha14Live)return undefined;
  // Realtime's binary broadcast header contains the topic and event lengths, followed by metadata and body.
  if (frame.length < 5 || frame[0] !== 4) return undefined;
  const start = 5 + frame[1];
  return frame.toString('utf8', start, start + frame[2]);
}

export function isRuntime(response: Response, action: string, roundId?: string) {
  if (response.url() !== `${alphaApi}/functions/v1/ifwee-runtime` || response.request().method() !== 'POST') return false;
  return isRuntimeRequest(response.request(),action,roundId);
}
function isRuntimeRequest(request:Request,action:string,roundId?:string){
  if(request.url()!==`${alphaApi}/functions/v1/ifwee-runtime`||request.method()!=='POST')return false;
  try{const payload=request.postDataJSON();return payload?.action===action&&(!roundId||payload.roundId===roundId);}
  catch{return false;}
}

async function runtimeData<T>(response: Pick<Response,'json'|'ok'|'status'>): Promise<T> {
  const body = await response.json();
  if (!response.ok() || body?.ok !== true) {
    const code = typeof body?.code === 'string' && /^[A-Z_]+$/.test(body.code) ? body.code : '未提供代碼';
    throw new Error(`Alpha Runtime 拒絕操作（HTTP ${response.status()}／${code}）。`);
  }
  return body.data;
}

// The UPL browser uses v2 snapshot/delta transport. Original acceptance
// recipes require complete, authorized views, not a delta treated as an array.
// Inspect the actual UI response first. For a delta only, obtain one explicitly
// scoped fresh snapshot using that same request's authenticated session.
// This is a separately counted read-only oracle, never a UI/write substitute.
const oracleRecord=new WeakMap<Page,(event:string,status?:number)=>void>();
async function observedRead<T>(user:User,response:Response,action:string):Promise<T>{
 const data=await runtimeData<T>(response);
 if(action!=='cooperation_list'&&action!=='cooperation_round_get')return data;
 const request=response.request();
 return await readUplObservation(data,request.postDataJSON(),action,{
  headers:()=>request.allHeaders(),
  post:(payload,headers)=>user.context.request.post(alphaApi+'/functions/v1/ifwee-runtime',{
   headers,data:payload,maxRedirects:0,timeout:15000,
  }),
  record:(event,status)=>oracleRecord.get(user.page)?.(event==='response'?'oracle-'+action:'oracle-'+event+'-'+action,status),
 }) as T;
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
  rememberSecret(value:string){this.secrets.add(value);}
  networkCounts(since:number){const events=this.events.slice(since);return {oracleReadAttempts:events.filter(e=>e.event.startsWith('oracle-attempt-')).length,oracleTransportFailures:events.filter(e=>e.event.startsWith('oracle-transport-failed-')).length,oracleReads:events.filter(e=>e.event.startsWith('oracle-')&&e.status!==undefined).length,chatReads:events.filter(e=>['ifwee_list_messages','ifwee_upl_chat_list_v2'].includes(e.event)&&e.status!==undefined).length,chatWrites:events.filter(e=>['ifwee_send_message','ifwee_upl_chat_send_v2'].includes(e.event)&&e.status!==undefined).length,roundReads:events.filter(e=>e.event==='cooperation_round_get'&&e.status!==undefined).length,proposalReads:events.filter(e=>e.event==='cooperation_list'&&e.status!==undefined).length,serviceErrors:events.filter(e=>e.status!==undefined&&e.status>=500).length,rateLimited:events.filter(e=>e.status===429).length};}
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

  private async step<T>(user: string, event: string, run: () => Promise<T>, timeout = navigationTimeout): Promise<T> {
    const started = performance.now();
    const trace = (state: NonNullable<TraceEvent['state']>) => this.events.push({
      ms: Math.round(performance.now() - this.started), user, event, state,
      ...(state !== '開始' && { durationMs: Math.round(performance.now() - started) }),
    });
    trace('開始');
    try {
      const result = await test.step(`${user} ${event}`, async () => {
        try { return await run(); }
        catch (error) { throw new Error(this.sanitize((error as Error).message)); }
      }, { timeout });
      trace('完成');
      return result;
    } catch (error) {
      trace('中斷');
      throw new Blocked(`共用流程 ${user}／${event} 中斷。${this.sanitize((error as Error).message)}`);
    }
  }

  private async groupRpc(user: User, action: string, trigger: () => Promise<unknown>) {
    const [response] = await Promise.all([
      user.page.waitForResponse(response => response.url() === `${rpcPrefix}${action}` &&
        response.request().method() === 'POST', { timeout: actionTimeout }),
      trigger(),
    ]);
    if (response.ok()) return;
    const body = await response.json().catch(() => null);
    const code = typeof body?.code === 'string' && /^[A-Z0-9_]{5,24}$/.test(body.code) ? `/${body.code}` : '';
    throw new Error(`${action} HTTP ${response.status()}${code}。`);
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
    const mode = record ? '錄影' : '未錄影';
    const context = await this.step(account.alias, `建立${mode}瀏覽器環境`, () => this.browser.newContext({
      viewport: { width, height: 844 }, timezoneId: timezone, storageState, serviceWorkers: 'block',
      ...(record ? { recordVideo: { dir: this.info.outputPath('video'), size: { width, height: 844 } } } : {}),
    }));
    this.contexts.add(context);
    context.setDefaultTimeout(actionTimeout);
    context.setDefaultNavigationTimeout(navigationTimeout);
    // Permit only the deployed Pages path and the pinned Alpha project. Never record headers or bodies.
    await this.step(account.alias, '設定 Alpha 網路邊界', async () => {
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if(localAcceptance&&url.origin===alphaApi){
          try {
            const request=route.request();
            const safeRetry=request.method()==='GET'||['/ifwee_list_messages','/ifwee_upl_chat_list_v2'].some(x=>url.pathname.endsWith(x));
            const response=await route.fetch({url:new URL(url.pathname+url.search,alphaUrl).href,maxRetries:safeRetry?2:0});
            await route.fulfill({response});
          }catch{await route.abort('connectionreset').catch(()=>{});}
          return;
        }
        return url.href.startsWith(alphaUrl) || url.origin === alphaApi ? route.continue() : route.abort('blockedbyclient');
      });
      // Keep the permitted Realtime connection native so frame observation and offline behavior stay intact.
      if(localAcceptance)await context.routeWebSocket(url=>url.origin===alphaRealtime,socket=>bridgeLocalRealtime(socket,event=>{
        if(event!=='cooperation'&&event!=='message')return;
        const key=`${account.alias}:${event}`;
        this.broadcasts.set(key,(this.broadcasts.get(key)??0)+1);
      }));
      await context.routeWebSocket(url => url.origin !== alphaRealtime, socket => socket.close());
    });
    if (record) {
      // Fail closed for auth/invite screens in recorded contexts, even if auth expires mid-case.
      await this.step(account.alias, '設定錄影遮蔽', () => context.addInitScript(groups => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('form:has(#email,#password,#new-password,input[type=password],input[type=email]), .invite-box, .group-row:not([data-acceptance-group]), section.panel:has(h1) > p:has(code), section.panel:has(h1) > p:not([role=status]) { visibility: hidden !important; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        const hideUnrelated = () => {
          for (const row of document.querySelectorAll('.group-row')) {
            const name = row.querySelector('.avatar + span')?.firstChild?.textContent ?? '';
            row.toggleAttribute('data-acceptance-group', groups.includes(name));
          }
        };
        new MutationObserver(hideUnrelated).observe(document, { childList: true, subtree: true });
      }, this.groupNames));
    }
    const page = await this.step(account.alias, `建立${mode}分頁`, () => context.newPage());
    const user = { account, page, context, timezone, width };
    oracleRecord.set(page,(event,status)=>this.record(user,event,status));
    if(fullProduct){
      page.on('requestfailed', request=>{
        const url=new URL(request.url());
        if(url.origin!==alphaApi)return;
        const endpoint=url.pathname.startsWith('/auth/v1/')?'auth':url.pathname.startsWith('/rest/v1/')?'rest':url.pathname.startsWith('/functions/v1/')?'runtime':null;
        if(endpoint){
          const raw=request.failure()?.errorText??'unknown';
          const reason=/^net::ERR_[A-Z_]+$/.test(raw)?raw:'transport-error';
          this.record(user,endpoint+'-requestfailed:'+reason);
        }
      });
      page.on('response', response=>{
        const url=new URL(response.url());
        if(url.origin===alphaApi && url.pathname==='/auth/v1/token')
          this.record(user,'auth-http',response.status());
      });
    }
    page.on('response', response => {
      if (!response.url().startsWith(rpcPrefix) || response.request().method() !== 'POST') return;
      const rpc = response.url().slice(rpcPrefix.length);
      if (rpcActions.has(rpc)) this.record(user, rpc, response.status());
    });
    if (record) this.recordings.push(user);
    if (record || process.env.IFWEE_FULL_PRODUCT==='1' || alpha14Live) {
      page.on('websocket', socket => {
        if (new URL(socket.url()).origin !== alphaRealtime) return;
        if(alpha14Live){
          this.record(user,'realtime-socket-open');
          socket.on('close',()=>this.record(user,'realtime-socket-close'));
          socket.on('socketerror',()=>this.record(user,'realtime-socket-error'));
        }
        socket.on('framereceived', ({ payload }) => {
          try {
            if(alpha14Live&&typeof payload==='string'){
              const packet=JSON.parse(payload);
              const [topic,kind,body]=Array.isArray(packet)?[packet[2],packet[3],packet[4]]:[packet.topic,packet.event,packet.payload];
              // Record fixed metadata only. No topics, IDs, tokens, payloads or server error text.
              if(typeof topic==='string'&&(topic.startsWith('realtime:group:')||topic.startsWith('group:')||topic.startsWith('realtime:upl-cdc:')||topic.startsWith('upl-cdc:'))){
                if(kind==='phx_reply'){
                  const status=body?.status==='ok'?'ok':body?.status==='error'?'error':'other';
                  this.record(user,'realtime-group-reply-'+status);
                  const bindings=body?.response?.postgres_changes;
                  if(Array.isArray(bindings))for(const binding of bindings){
                    if(binding?.schema==='public'&&['messages','ifwee_upl_chat_tip'].includes(binding?.table))this.record(user,'realtime-binding-messages');
                    if(binding?.schema==='public'&&['ifwee_cooperation_events','ifwee_upl_cooperation_notice'].includes(binding?.table))this.record(user,'realtime-binding-cooperation');
                  }
                }else if(kind==='system'){
                  const status=body?.status==='ok'?'ok':body?.status==='error'?'error':'other';
                  const extension=body?.extension==='postgres_changes'?'postgres-changes':'other';
                  this.record(user,'realtime-system-'+extension+'-'+status);
                }else if(kind==='phx_error'||kind==='phx_close')this.record(user,'realtime-group-'+kind);
                else if(kind==='broadcast'&&(body?.event==='message'||body?.event==='cooperation'))this.record(user,'realtime-legacy-'+body.event);
                else if(kind==='postgres_changes')this.record(user,'realtime-postgres-frame');
              }
            }
            const event = realtimeEvent(payload);
            if (event !== 'message' && event !== 'cooperation') return;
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
        else if(response.status()===429||response.status()>=500)this.record(user,'runtime-other',response.status());
      });
    }
    if (record) {
      // Counts actual trusted pointer clicks. Only allowlisted inquiry controls receive a specific label.
      await this.step(account.alias, '設定淨化操作追蹤', async () => {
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
      });
    }
    return user;
  }

  private async authenticate(user: User) {
    const alias = user.account.alias;
    await this.step(alias, '載入登入頁', () => user.page.goto(alphaUrl, { waitUntil: 'domcontentloaded' }));
    await this.step(alias, '填寫登入表單', async () => {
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
    });
    await this.step(alias, '驗證 Alpha Auth 與登入後頁面', async () => {
      const [response] = await Promise.all([
        user.page.waitForResponse(response => response.url().startsWith(`${alphaApi}/auth/v1/token?grant_type=password`), { timeout: actionTimeout }),
        button(user.page, '登入').click(),
      ]);
      this.record(user, 'auth-response', response.status());
      const { user: actor } = await response.json();
      if (!response.ok() || typeof actor?.id !== 'string') throw new Error('登入失敗：HTTP '+response.status()+'。');
      this.actors.set(user.account.alias, actor.id);
      await expect(user.page.getByRole('heading', { name: '我的群組' })).toBeVisible({ timeout: actionTimeout });
    });
    this.record(user, 'login');
  }

  async start(count: number, options: { widths?: number[]; zones?: string[]; members?: number; recordOwner?:boolean } = {}) {
    if(fullProduct&&count>=50)return this.startLarge(count,options);
    // Authenticate sequentially to stay within the isolated project's Auth limits.
    for (const [index, account] of this.accounts.slice(0, count).entries()) {
      const user = await this.open(account, options.widths?.[index] ?? 390, options.zones?.[index] ?? 'Asia/Tokyo');
      await this.authenticate(user);
      this.users.push(user);
      if(fullProduct && index+1<count)await new Promise(resolve=>setTimeout(resolve,alpha14Live?1500:750));
    }
    if (new Set(this.actors.values()).size !== count) throw new Blocked('Alpha Auth 未建立所需的獨立帳號會話。');
    return this.newGroup(this.users,options.members??count,options.recordOwner??true);
  }

  private async switchToRecorded(user: User, group: string, recording = true) {
    const storage = await this.step(user.account.alias, '從記憶體移交登入狀態', () => user.context.storageState());
    const next = await this.open(user.account, user.width, user.timezone, storage, recording);
    await this.step(user.account.alias, '載入錄影環境的群組清單', () => next.page.goto(alphaUrl, { waitUntil: 'domcontentloaded' }));
    await this.enter(next, group);
    return next;
  }

  async enter(user: User, group: string) {
    await this.step(user.account.alias, '從群組清單進入本案群組', async () => {
      if (await button(user.page, '‹ 群組').isVisible()) await button(user.page, '‹ 群組').click();
      const name = group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const row = user.page.locator('.groups').getByRole('button', { name: new RegExp(`^\\S+\\s+${name}\\s+(建立者|成員)$`) });
      if(fullProduct){
        // A single explicit read refresh, not a write retry or a mocked group list.
        try{await row.waitFor({state:'visible',timeout:8000});}
        catch{
          const reload=button(user.page,'重新整理');
          if(await reload.isEnabled()){this.record(user,'group-list-refresh');await reload.click();}
        }
      }
      await expect(row).toBeVisible({ timeout: actionTimeout });
      await row.click();
      await expect(user.page.getByRole('heading', { name: group, exact: true })).toBeVisible({ timeout: actionTimeout });
    });
  }

  private async createGroup(owner:User,name:string){
      await this.step(owner.account.alias, '載入建群頁面', () => owner.page.goto(alphaUrl, { waitUntil: 'domcontentloaded' }));
      await this.step(owner.account.alias, '建立本案群組', async () => {
        await owner.page.getByLabel('群組名稱').fill(name);
        await this.groupRpc(owner, 'ifwee_create_group', () => button(owner.page, '建立').click());
        await expect(owner.page.getByRole('heading', { name, exact: true })).toBeVisible({ timeout: actionTimeout });
      });
      this.record(owner, 'group-created');

  }

  private async inviteGuest(owner:User,guest:User,name:string){
        const invite = owner.page.locator('#invite-link');
        const token = await this.step(owner.account.alias, `建立 ${guest.account.alias} 的專用邀請`, async () => {
          await button(owner.page, '設定').click();
          await this.groupRpc(owner, 'ifwee_create_invite', () => button(owner.page, '建立 24 小時邀請連結').click());
          await expect(invite).toBeVisible({ timeout: actionTimeout });
          const link=new URL(await invite.inputValue());
          const match=/^#invite=([a-f0-9]{64})$/.exec(link.hash);
          link.hash='';
          if(!match||link.href!==alphaUrl)throw new Error('部署未回傳合法 Alpha 邀請。');
          this.secrets.add(match[1]);
          return match[1];
        });
        try {
          await this.step(guest.account.alias, '載入接受邀請頁面', async () => {
            await guest.page.goto(alphaUrl, { waitUntil: 'domcontentloaded' });
            await expect(guest.page.getByRole('heading', { name: '我的群組' })).toBeVisible({ timeout: actionTimeout });
          });
          await this.step(guest.account.alias, '接受真實群組邀請', async () => {
            // Keep the URL fragment out of instrumented navigation calls and their reports.
            await guest.page.evaluate(secret => { location.hash = `invite=${secret}`; }, token);
            await this.groupRpc(guest, 'ifwee_redeem_invite', () => button(guest.page, '確認加入').click());
            await expect(guest.page.getByRole('heading', { name, exact: true })).toBeVisible({ timeout: actionTimeout });
          });
          this.record(guest, 'invite-accepted');
        } finally {
          await this.step(owner.account.alias, `撤銷 ${guest.account.alias} 的專用邀請`, async () => {
            await this.groupRpc(owner, 'ifwee_revoke_invite', () => button(owner.page, '撤銷此邀請').click());
            await expect(invite).toBeHidden({ timeout: actionTimeout });
            await button(owner.page, '返回聊天').click();
          });
        }

  }

  // Large tests keep only the owner and one guest open during the real UI
  // invite process. All distinct browser sessions are restored and active
  // together before any chat or cooperation assertion is executed.
  private async startLarge(count:number,options:{widths?:number[];zones?:string[];members?:number}){
    if(options.members!==undefined&&options.members!==count)throw new Blocked('Large staged setup requires all users to join.');
    const caseId=this.info.title.match(/^Q06-\d{3}-\d{2}/)?.[0]??'LARGE';
    const name=`驗收 ${caseId} ${randomUUID().slice(0,12)}`;
    this.groupNames.push(name);
    const saved:{account:Account;width:number;timezone:string;storage:Storage}[]=[];
    let owner:User|undefined;
    const started=performance.now();
    for(const [index,account] of this.accounts.slice(0,count).entries()){
      const width=options.widths?.[index]??390,timezone=options.zones?.[index]??'Asia/Tokyo';
      // A conservative pacing budget for a single IP, not a bypass of Auth limits.
      if(index>0)await new Promise(resolve=>setTimeout(resolve,5000));
      const user=await this.open(account,width,timezone);
      try{
        await this.authenticate(user);
        if(index===0){
          owner=user;
          await this.createGroup(owner,name);
        }else{
          await this.inviteGuest(owner!,user,name);
          const storage=await user.context.storageState();
          saved.push({account,width,timezone,storage});
        }
      }finally{
        if(index!==0)await this.close(user);
      }
    }
    if(!owner||new Set(this.actors.values()).size!==count)throw new Blocked('Large setup did not establish all distinct identities.');
    saved.unshift({account:owner.account,width:owner.width,timezone:owner.timezone,storage:await owner.context.storageState()});
    await this.close(owner);
    this.measure('staged real login and invitation',{participants:count,durationMs:Math.round(performance.now()-started),peakSetupContexts:2});
    for(const [i,item] of saved.entries()){
      const recording=[0,Math.floor(count/2),count-1].includes(i);
      const user=await this.open(item.account,item.width,item.timezone,item.storage,recording);
      await this.step(item.account.alias,'載入全員合作瀏覽器',()=>user.page.goto(alphaUrl,{waitUntil:'domcontentloaded'}));
      await this.enter(user,name);
      this.users.push(user);
    }
    if(this.users.length!==count)throw new Blocked('Not all participants restored into live browsers.');
    this.measure('simultaneously open independent member contexts',{participants:this.users.length});
    return name;
  }

  async newGroup(active: User[] = this.users, members = active.length, recordOwner=true) {
    const setupUsers: User[] = [];
    const caseId = this.info.title.match(/^TC\d{3}\b/)?.[0] ?? 'GATE';
    const name = `驗收 ${caseId} ${randomUUID().slice(0, 12)}`;
    this.groupNames.push(name);
    try {
      for (const [index,user] of active.entries()) {
        if(fullProduct && index>=members)continue;
        if(fullProduct && !user.page.video()){
          // Reuse actual authenticated unrecorded setup context. Never open two live pages
          // per member during large-group invitation setup.
          setupUsers.push(user);
        }else{
          const storage = await this.step(user.account.alias, '移交未錄影群組工作階段', () => user.context.storageState());
          setupUsers.push(await this.open(user.account, user.width, user.timezone, storage));
          if(fullProduct && index<members) await this.close(user);
        }
      }
      const [owner, ...others] = setupUsers.slice(0, members);
      await this.createGroup(owner,name);
      for(const guest of others)await this.inviteGuest(owner,guest,name);
      const next:User[]=[];
      const full=process.env.IFWEE_FULL_PRODUCT==='1';
      const batch=(localAcceptance||full)&&members>8?4:members;
      for(let offset=0;offset<members;offset+=batch){
        const originals=setupUsers.slice(offset,Math.min(offset+batch,members));
        next.push(...await Promise.all(originals.map((user,i)=>this.switchToRecorded(user,name,(recordOwner||offset+i!==0)&&(!full||members<=5||[0,Math.floor(members/2),members-1].includes(offset+i))))));
        await Promise.all(originals.map(user=>this.close(user)));
      }
      this.users = [...next, ...active.slice(members)];
      await Promise.all(active.slice(0, members).map(user => this.close(user)));
      return name;
    } finally {
      await Promise.all(setupUsers.map(user => this.close(user)));
    }
  }

  async relogin(user: User, group: string, whileSignedOut?: () => Promise<unknown>) {
    const index = this.users.indexOf(user);
    await this.step(user.account.alias, '登出並卸除錄影工作階段', async () => {
      await button(user.page, '‹ 群組').click();
      await button(user.page, '登出').click();
      await expect(user.page.getByRole('heading', { name: '歡迎回來' })).toBeVisible({ timeout: actionTimeout });
    });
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
    const path = this.info.outputPath('sanitized-trace.json');
    const saveTrace = async () => {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, JSON.stringify({ groups: this.groupNames, events: this.events, measurements: this.measurements }, null, 2));
    };
    let failure: unknown;
    try { await this.step('系統', '先保存淨化追蹤', saveTrace, actionTimeout); }
    catch (error) { failure = error; }
    const closed = await Promise.allSettled(this.recordings.map(user => this.close(user)));
    const remaining = await Promise.allSettled([...this.contexts].map(context =>
      this.step('系統', '關閉尚存瀏覽器環境', () => context.close(), actionTimeout)));
    await this.step('系統', '保存最終淨化追蹤', async () => {
      await saveTrace();
      await this.info.attach('已淨化操作追蹤', { path, contentType: 'application/json' });
    }, actionTimeout);
    for (const result of [...closed, ...remaining]) if (result.status === 'rejected') failure ??= result.reason;
    if (failure) throw failure;
  }

  private async close(user: User) {
    if (!this.contexts.has(user.context)) return;
    const { page, context } = user;
    const alias = user.account.alias;
    const video = page.video();
    try {
      if (video && !page.isClosed() && page.url().startsWith(alphaUrl) && !page.url().includes('#')) {
        await this.step(alias, '保存已遮蔽截圖', async () => {
          const body = await page.screenshot({ timeout: 3000, mask: [page.locator('#email,#password,#new-password,#invite-link'), page.locator('input[type=email],input[type=password],.invite-box')] });
          await this.info.attach(`${alias} 截圖`, { body, contentType: 'image/png' });
        }, actionTimeout);
      }
    } catch { this.record(user, 'screenshot-unavailable'); }
    finally {
      if(localAcceptance)await context.unrouteAll({behavior:'ignoreErrors'});
      await this.step(alias, '關閉瀏覽器環境', () => context.close(), actionTimeout);
      this.contexts.delete(context);
    }
    if (video) {
      try {
        await this.step(alias, '保存登入後錄影', async () => {
          await this.info.attach(`${alias} 錄影`, { path: await video.path(), contentType: 'video/webm' });
        }, actionTimeout);
      }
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
  const retry = polling && !alpha14Live ? setInterval(() => { void refresh(user).catch(() => {}); }, fullProduct?2500:750) : undefined;
  // Count only the matching browser request lifecycle, not request bodies or
  // credentials. The original timeout and UI assertions remain unchanged.
  let sent=0,received=0,failed=0,clickCompleted=false,lastStatus=0;
  const capture=alpha14Live&&safeActions.has(action)&&process.env.IFWEE_UPL_TRACE_PROBE==='1';
  if(capture)await user.page.evaluate((wantedAction)=>{
   type Capture={listener:EventListener;pending:boolean;complete:boolean;session:boolean;network:boolean;decode:boolean;ack:boolean};
   const w=window as unknown as {__ifweeVerifierProposalTrace?:Capture};
   if(w.__ifweeVerifierProposalTrace)window.removeEventListener('ifwee:upl-trace',w.__ifweeVerifierProposalTrace.listener);
   const trace:Capture={listener:()=>{},pending:false,complete:false,session:false,network:false,decode:false,ack:false};
   trace.listener=(event)=>{
    const detail=(event as CustomEvent).detail;
    if(detail?.action!==wantedAction)return;
    trace.pending ||= detail.event==='pending';trace.complete ||= detail.event==='complete';
    for(const phase of ['session','network','decode','ack'] as const)trace[phase] ||= typeof detail.phases?.[phase]==='number';
   };
   w.__ifweeVerifierProposalTrace=trace;
   window.addEventListener('ifwee:upl-trace',trace.listener);
  },action);
  const onRequest=(request:Request)=>{if(isRuntimeRequest(request,action,roundId))sent++;};
  const onResponse=(response:Response)=>{if(isRuntime(response,action,roundId)){received++;lastStatus=response.status();}};
  const onFailed=(request:Request)=>{if(isRuntimeRequest(request,action,roundId))failed++;};
  user.page.on('request',onRequest);user.page.on('response',onResponse);user.page.on('requestfailed',onFailed);
  try {
    const [response] = await Promise.all([user.page.waitForResponse(r => isRuntime(r, action, roundId), { timeout: fullProduct?30_000:15_000 }), trigger().then(value=>{clickCompleted=true;return value;})]);
    return await observedRead<T>(user,response,action);
  } catch(error){
    const trace=capture?await user.page.evaluate(()=>{
    const w=window as unknown as {__ifweeVerifierProposalTrace?:{listener:EventListener;pending:boolean;complete:boolean;session:boolean;network:boolean;decode:boolean;ack:boolean}};
    const t=w.__ifweeVerifierProposalTrace;
    return t?{pending:t.pending,complete:t.complete,session:t.session,network:t.network,decode:t.decode,ack:t.ack}:null;
   }).catch(()=>null):null;
   const traceLine=trace?'\nclient stages: '+Object.entries(trace).map(([key,value])=>key+'='+String(value)).join(', '):'';
   throw Error(`成員 ${user.account.alias}／${action}：${(error as Error).message}\nrequest lifecycle: sent=${sent}, response=${received}, failed=${failed}, status=${lastStatus}, triggerCompleted=${clickCompleted}${traceLine}`);
  } finally {
    user.page.off('request',onRequest);user.page.off('response',onResponse);user.page.off('requestfailed',onFailed);
    clearInterval(retry);
    if(capture)await user.page.evaluate(()=>{
     const w=window as unknown as {__ifweeVerifierProposalTrace?:{listener:EventListener}};
     if(w.__ifweeVerifierProposalTrace)window.removeEventListener('ifwee:upl-trace',w.__ifweeVerifierProposalTrace.listener);
     delete w.__ifweeVerifierProposalTrace;
    }).catch(()=>{});
  }
}

export async function list(user: User) {
  return observe<ProposalCard[]>(user, 'cooperation_list', () => refresh(user));
}

export async function snapshot(user: User, title: string) {
  const proposal = (await list(user)).find(entry => entry.title === title);
  expect(Boolean(proposal?.roundId), '合作提議有已啟動的輪次').toBe(true);
  let view=await observe<RoundView>(user, 'cooperation_round_get', () => refresh(user), proposal!.roundId!);
  if(alpha14Live){
    // Pending is a real shared-computation state, not evidence of infeasibility.
    const deadline=Date.now()+15_000;
    while(view.stage==='pending'&&Date.now()<deadline){
      await new Promise(resolve=>setTimeout(resolve,1200));
      view=await observe<RoundView>(user,'cooperation_round_get',()=>refresh(user),proposal!.roundId!);
    }
  }
  return view;
}

export async function sendChat(sender: User, receiver: User, text: string) {
  await sender.page.getByRole('textbox', { name: '訊息', exact: true }).fill(text);
  await button(sender.page, '送出').click();
  for (const user of [sender, receiver]) {
    await expect(user.page.getByRole('list', { name: '聊天訊息' }).getByText(text, { exact: true }), 'Chat visibility: '+user.account.alias+(user===sender?' sender':' receiver')).toBeVisible();
  }
}
