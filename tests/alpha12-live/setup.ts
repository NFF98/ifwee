import { spawnSync } from 'node:child_process';

export default function setup() {
  const receipt = spawnSync(process.execPath, ['scripts/alpha12-acceptance-preflight.mjs'], { encoding: 'utf8', timeout: 20_000 });
  if (receipt.status !== 0) throw new Error('Alpha 部署預檢未通過。請核對公開部署憑據與網路連線。');
}
