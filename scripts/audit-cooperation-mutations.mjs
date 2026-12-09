import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repository = fileURLToPath(new URL('../', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'ifwee-cooperation-mutations-'));
const packagePath = 'packages/cooperation-intelligence';
const tests = readdirSync(join(repository, 'tests/unit'))
  .filter(file => /^cooperation-(planner|domain|privacy|commitment)\.test\.mjs$/.test(file))
  .map(file => 'tests/unit/' + file);
for (const path of ['packages', 'tests/unit', 'tests/support']) {
  mkdirSync(join(scratch, path), { recursive: true });
}
for (const path of [packagePath, 'tests/support/cooperation-oracle.mjs', 'tests/support/cooperation-cases.mjs', ...tests]) {
  cpSync(join(repository, path), join(scratch, path), { recursive: true });
}
writeFileSync(join(scratch, 'package.json'), '{"type":"module"}');

const variants = [
  ['忽略實際消耗門檻', 'planner.ts',
    'Math.max(quantity, action.spend[i]!)', 'quantity', '需要確實持有'],
  ['忽略本人否定', 'planner.ts',
    "model.facts[fact] === 'no'", "model.facts[fact] === undefined", '未知只形成提案'],
  ['優先最短而非最低修復價', 'planner.ts',
    'a.cost - b.cost || a.steps.length - b.steps.length', 'a.steps.length - b.steps.length || a.cost - b.cost', '低價多步'],
  ['重疊預留不消耗時段', 'domain.ts',
    'spend[segment.credit] = 1', 'spend[segment.credit] = 0', '重疊時段'],
  ['跳過群組共享', 'privacy.ts',
    "|| granted(owner, 'share', row)", "|| viewer.view === 'group' || granted(owner, 'share', row)", '群組及他人預覽'],
  ['提案摘要遺漏同名配方內容', 'commitment.ts',
    'sha256(proposal)', 'sha256({ ...proposal, rules: [] })', '同一步驟名稱下'],
  ['交易忽略逐筆授權有效期', 'commitment.ts',
    'validBefore: result.validBefore', 'validBefore: snapshot.closes', '提交用交易時間'],
];

function run(pattern) {
  const args = ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', '--test'];
  if (pattern) args.push('--test-name-pattern', pattern);
  const child = spawnSync(process.execPath, [...args, ...tests], {
    cwd: scratch, encoding: 'utf8', timeout: 15_000,
  });
  if (child.error) throw child.error;
  return { status: child.status, output: child.stdout + child.stderr };
}

const original = run();
if (original.status !== 0) throw Error(original.output);
const results = [];
for (const [id, filename, originalText, changedText, pattern] of variants) {
  const target = join(scratch, packagePath, filename);
  const source = readFileSync(target, 'utf8');
  if (source.split(originalText).length !== 2) throw Error('變異定位不唯一：' + id);
  writeFileSync(target, source.replace(originalText, changedText));
  const result = run(pattern);
  writeFileSync(target, source);
  const detected = result.status === 1 && /ERR_ASSERTION/.test(result.output) && /# fail 1\b/.test(result.output);
  if (!detected) console.error(result.output);
  results.push({ id, test: pattern, detected });
}
console.log(JSON.stringify({ results }, null, 2));
if (results.some(result => !result.detected)) process.exitCode = 1;
