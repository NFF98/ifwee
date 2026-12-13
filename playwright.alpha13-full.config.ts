import {defineConfig} from '@playwright/test';
import {join} from 'node:path';
import {alpha13Live,alphaUrl} from './tests/alpha12-live/accounts';
import {runDirectory} from './tests/alpha12-live/run-paths';
if(!alpha13Live||process.env.IFWEE_FULL_PRODUCT!=='1')throw Error('Use alpha13-full-product.ps1');
export default defineConfig({
 testDir:'tests/alpha12-live',testMatch:'**/full-product.spec.ts',
 globalSetup:'./tests/alpha12-live/setup.ts',fullyParallel:false,workers:1,retries:0,timeout:180000,expect:{timeout:15000},
 outputDir:join(runDirectory,'media'),
 reporter:[['list'],['html',{outputFolder:join(runDirectory,'full-html'),open:'never'}],['./tests/alpha12-live/full-product-reporter.ts']],
 use:{baseURL:alphaUrl,browserName:'chromium',headless:true,viewport:{width:390,height:844},actionTimeout:8000,navigationTimeout:12000,screenshot:'off',video:'off',trace:'off'}
});
