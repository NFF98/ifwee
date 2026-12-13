import {defineConfig} from '@playwright/test';
import {join} from 'node:path';
import {alpha13Live,alphaUrl} from './tests/alpha12-live/accounts';
import {runDirectory,gateProject,acceptanceProject} from './tests/alpha12-live/run-paths';
if(!alpha13Live)throw new Error('Use scripts/alpha13-live-acceptance.ps1');
export default defineConfig({
 testDir:'tests/alpha12-live',globalSetup:'./tests/alpha12-live/setup.ts',
 fullyParallel:false,workers:1,retries:0,timeout:180_000,expect:{timeout:15_000},
 outputDir:join(runDirectory,'media'),
 reporter:[['list'],['html',{outputFolder:join(runDirectory,'alpha13-html'),open:'never'}],['./tests/alpha12-live/reporter.ts']],
 projects:[
  {name:gateProject,testMatch:'**/infrastructure.spec.ts',timeout:90_000},
  {name:acceptanceProject,testMatch:['**/acceptance.spec.ts','**/alpha13-mechanisms.spec.ts','**/alpha13-live-extra.spec.ts'],dependencies:[gateProject]}
 ],
 use:{baseURL:alphaUrl,browserName:'chromium',headless:true,viewport:{width:390,height:844},actionTimeout:8000,navigationTimeout:12000,screenshot:'off',video:'off',trace:'off'}
});
