import {defineConfig} from '@playwright/test';
import {join} from 'node:path';
import {runDirectory} from './tests/alpha12-live/run-paths';

if(process.env.IFWEE_ALPHA13_LOCAL!=='1')throw new Error('Alpha 1.3 驗收必須使用隔離本機 API。');

export default defineConfig({
 testDir:'tests/alpha12-live',
 fullyParallel:true,
 workers:2,
 retries:0,
 timeout:90_000,
 expect:{timeout:8_000},
 outputDir:join(runDirectory,'media'),
 reporter:[['list'],['html',{outputFolder:join(runDirectory,'playwright'),open:'never'}],['./tests/alpha12-live/reporter.ts']],
 projects:[{name:'alpha13-local',testMatch:'**/acceptance.spec.ts'}],
 use:{baseURL:'http://127.0.0.1:4195/',browserName:'chromium',headless:true,viewport:{width:390,height:844}},
});
