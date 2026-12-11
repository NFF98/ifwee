import { resolve } from 'node:path';

const runId = process.env.IFWEE_ALPHA12_RUN_ID ?? 'direct';
if (!/^[a-zA-Z0-9_-]{1,80}$/.test(runId)) throw new Error('Alpha 驗收執行識別格式無效。');

export const runDirectory = resolve('test-results/alpha12-runs', runId);
export const gateProject = 'alpha12-infrastructure';
export const acceptanceProject = 'alpha12-acceptance';
