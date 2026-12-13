import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { caseHeaders, cases, readCsv } from './manifest';
import {localAcceptance} from './accounts';
import { gateProject, runDirectory } from './run-paths';

const output = resolve(runDirectory, localAcceptance?'alpha13-result':'alpha12-result');
const source = localAcceptance?(process.env.IFWEE_ALPHA13_SOURCE??'Alpha 1.3 工作副本'):'880a55ac5b0adcb9cd3948eafa9cd7ef58f4d429';
const title=localAcceptance?'IFWEE Alpha 1.3 隔離本機產品回歸':'IFWEE Alpha 1.2 驗收報告';
const allowed = ['PASS', 'FAIL', 'BLOCKED', 'NOT RUN', 'N/A'] as const;
type Status = typeof allowed[number];
export type Outcome = { status: Status; actual: string; durationMs: number | null; evidence: string[]; human: string };
type Gate = { status: 'PASS' | 'BLOCKED' | 'NOT RUN'; actual: string; evidence: string[] };

const html = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

function attachmentPaths(result: TestResult) {
  return result.attachments.flatMap(attachment => attachment.path
    ? [relative(output, attachment.path).replaceAll('\\', '/')]
    : []);
}

export function writeReports(outcomes: ReadonlyMap<string, Outcome>, deploymentError = '', directory = output,
  gate: Gate = { status: 'NOT RUN', actual: '無共用流程執行紀錄。', evidence: [] }, selected = cases.length) {
  mkdirSync(directory, { recursive: true });
  const rows = cases.map(entry => {
    const result = outcomes.get(entry.id) ?? {
      status: 'NOT RUN' as const,
      actual: '本輪未執行此案例。', durationMs: null, evidence: [], human: '',
    };
    return { id: entry.id, module: entry.module, kind: entry.kind, priority: entry.priority, method: entry.method,
      title: entry.title, input: entry.input, steps: entry.steps, expected: entry.expected, ...result };
  });
  const counts = Object.fromEntries(allowed.map(status => [status, rows.filter(row => row.status === status).length])) as Record<Status, number>;
  const p0 = rows.filter(row => row.priority === 'P0' && row.status !== 'PASS').map(row => row.id);
  const accepted = !localAcceptance && gate.status === 'PASS' && !deploymentError && counts.PASS >= 95 && p0.length === 0;
  const result = { source, finishedAt: new Date().toISOString(), scope:localAcceptance?'synthetic-auth-local-postgres':'live-alpha12', denominator: 100, selected, counts, p0Pending: p0, accepted, deploymentError, gate, rows };
  writeFileSync(resolve(directory, 'results.json'), `${JSON.stringify(result, null, 2)}\n`);

  writeFileSync(resolve(directory, 'index.html'), `<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.55 system-ui,sans-serif;max-width:1200px;margin:32px auto;padding:0 16px;color:#193247}h1{font-size:28px}a{color:#005ea2}table{border-collapse:collapse;width:100%}td,th{padding:8px 10px;text-align:left;vertical-align:top;border-bottom:1px solid #d5e0e8}th{background:#edf4fa;position:sticky;top:0}summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font:inherit}.pass{color:#176534}.fail{color:#a22c22}nav{margin:16px 0}label{display:block;margin:12px 0}select{font:inherit}</style>
<h1>${title}</h1><p>程式來源 <code>${source}</code></p>
<p>固定分母 ${result.denominator}，本輪選取 ${selected} 案。${allowed.map(status => `${status} ${counts[status]}`).join(' · ')}</p>
${localAcceptance?'<p>本機驗收使用實際 PWA 和 PostgreSQL，登入與通知傳輸使用隔離測試接線，不計入實際部署門檻。</p>':''}
<p>共用流程閘門 ${gate.status}　${html(gate.actual)}</p>
<p>驗收門檻為 95／100 且所有 P0 通過。本輪${accepted ? '已達門檻' : '未達門檻'}。</p>
${deploymentError ? `<p class="fail">${html(deploymentError)}</p>` : ''}
<p>待通過 P0　${p0.join('、') || '無'}</p>
<nav><a href="acceptance.xlsx">Excel 結果矩陣</a> · <a href="results.json">JSON 結果</a> · <a href="${localAcceptance?'../playwright/index.html':'../alpha12-html/index.html'}">Playwright 詳細報告與媒體</a></nav>
<label for="filter">依狀態篩選 <select id="filter"><option value="">全部案例</option>${allowed.map(status => `<option>${status}</option>`).join('')}</select></label>
<table><thead><tr><th scope="col">案例</th><th scope="col">狀態</th><th scope="col">實際結果／待辦</th><th scope="col">核准判準</th><th scope="col">證據</th></tr></thead><tbody>
${rows.map(row => `<tr data-state="${row.status}"><td><strong>${row.id} ${html(row.title)}</strong><br>${html(row.priority)} · ${html(row.module)}</td><td class="${row.status.toLowerCase()}">${row.status}</td><td><pre>${html(row.actual)}</pre>${row.durationMs === null ? '' : `<small>${row.durationMs} ms</small>`}</td><td><details><summary>查看判準</summary><p>${html(row.expected)}</p></details></td><td>${row.evidence.map((path, index) => `<a href="${html(path.split('/').map(encodeURIComponent).join('/'))}">檔案 ${index + 1}</a>`).join('<br>')}</td></tr>`).join('\n')}
</tbody></table><script>document.querySelector('#filter').addEventListener('change',event=>{for(const row of document.querySelectorAll('[data-state]'))row.hidden=Boolean(event.target.value&&row.dataset.state!==event.target.value);});</script></html>`);

  const matrix = [
    caseHeaders,
    ...rows.map((row, index) => {
      const fields = [...cases[index].row];
      fields[13] = row.status;
      fields[14] = row.actual;
      fields[15] = row.evidence.join('\n');
      return [...fields, row.durationMs, row.human];
    }),
  ];
  matrix[0] = [...matrix[0], '耗時（毫秒）', '人工覆核'];
  const workbook = spawnSync('python', ['scripts/alpha12-write-matrix.py', resolve(directory, 'acceptance.xlsx')], {
    input: JSON.stringify({ summary: [['結果', '案例數'], ...allowed.map(status => [status, counts[status]]), ['分母', 100],
      ['待通過 P0', p0.join('、')], ['部署來源', source], ['共用流程閘門', gate.status], ['本輪選取', selected],
      ['驗收門檻', accepted ? '已達門檻' : '未達門檻']],
    matrix, contract: readCsv('execution.csv').map(row => row.slice(1)) }), encoding: 'utf8', timeout: 30_000,
  });
  if (workbook.status !== 0) throw new Error(`Excel 矩陣未能產生。請確認 Python 3 可執行。${workbook.stderr?.trim() ? ` ${workbook.stderr.trim()}` : ''}`);
  return result;
}

export default class AcceptanceReporter implements Reporter {
  private outcomes = new Map<string, Outcome>();
  private selected = new Map<string, TestCase>();
  private suiteError = '';
  private gate: Gate = { status: 'NOT RUN', actual: '無共用流程執行紀錄。', evidence: [] };

  onBegin(_config: FullConfig, suite: Suite) {
    for (const test of suite.allTests()) {
      const id = /^TC\d{3}/.exec(test.title)?.[0];
      if (id) this.selected.set(id, test);
    }
  }

  onError(error: TestError) {
    this.suiteError = error.message?.includes('部署預檢') ? '部署憑據或 Alpha 網路未通過執行前檢查。' : 'Playwright 執行環境中斷，請查看詳細報告。';
  }

  onTestEnd(test: TestCase, result: TestResult) {
    if (test.parent.project()?.name === gateProject) {
      const passed = result.status === 'passed';
      this.gate = { status: passed ? 'PASS' : 'BLOCKED',
        actual: passed ? '真實登入、建群、邀請及雙端即時訊息已驗證。'
          : result.error?.message?.replace(/\u001b\[[0-9;]*m/g, '')?.split('\n')[0] ?? '共用流程未完成。',
        evidence: attachmentPaths(result) };
      return;
    }
    const id = /^TC\d{3}/.exec(test.title)?.[0];
    if (!id) return;
    const annotation = result.annotations.find(item => item.type === 'BLOCKED' || item.type === 'NOT RUN')
      ?? test.annotations.find(item => item.type === 'BLOCKED' || item.type === 'NOT RUN');
    const infrastructure = /Executable doesn't exist|browserType.launch:|browser has been closed|Target page, context or browser has been closed/i.test(result.error?.message ?? '');
    let status: Status;
    let actual: string;
    if (result.status === 'passed') { status = 'PASS'; actual = '本輪已通過此案例的全部自動斷言。'; }
    else if (result.status === 'skipped') {
      status = annotation?.type === 'BLOCKED' ? 'BLOCKED' : 'NOT RUN';
      actual = annotation?.description ?? '本輪沒有執行紀錄。';
    } else if (infrastructure || result.status === 'interrupted') {
      status = 'BLOCKED'; actual = 'Chromium 環境無法啟動或執行已中斷。';
    } else {
      status = 'FAIL'; actual = result.error?.message?.replace(/\u001b\[[0-9;]*m/g, '')?.slice(0, 1600) ?? '產品斷言未通過。';
    }
    const trace = result.attachments.find(attachment => attachment.name === '已淨化操作追蹤');
    const measurements = trace?.path ? JSON.parse(readFileSync(trace.path, 'utf8')).measurements : undefined;
    if (measurements?.length) actual += `\n${measurements.map((entry: { label: string; values: object }) => `${entry.label} ${JSON.stringify(entry.values)}`).join('\n')}`;
    this.outcomes.set(id, { status, actual, durationMs: result.duration || null,
      evidence: attachmentPaths(result), human: test.annotations.some(item => item.type === '驗收方式' && item.description !== '瀏覽器')
        ? annotation?.description ?? '需要補驗原核准判準。' : '' });
  }

  async onEnd(result: FullResult) {
    if (this.gate.status === 'BLOCKED' || this.suiteError) {
      for (const [id, test] of this.selected) {
        const existing = this.outcomes.get(id);
        if (existing && existing.durationMs !== null) continue;
        const annotation = test.annotations.find(item => item.type === 'BLOCKED' || item.type === 'NOT RUN');
        this.outcomes.set(id, {
          status: annotation?.type === 'NOT RUN' ? 'NOT RUN' : 'BLOCKED',
          actual: annotation?.description ?? (this.suiteError || `共用流程閘門未通過。${this.gate.actual}`),
          durationMs: null, evidence: existing?.evidence ?? [], human: existing?.human ?? '',
        });
      }
    }
    if (this.gate.status === 'PASS') {
      const receipt = spawnSync(process.execPath, ['scripts/alpha12-acceptance-preflight.mjs'], { timeout: 20_000 });
      if (receipt.status !== 0) this.suiteError = '執行後部署憑據未通過核對。本輪結果不能計入正式驗收。';
    }
    const report = writeReports(this.outcomes, this.suiteError, output, this.gate, this.selected.size);
    console.log(`${title} ${JSON.stringify(report.counts)}，共 ${report.denominator} 案。`);
    if (result.status === 'passed' && (this.suiteError || (!localAcceptance && this.selected.size === 100 && !report.accepted))) return { status: 'failed' as const };
  }
}
