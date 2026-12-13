import {execFileSync,spawnSync} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const suppliedUrl=process.env.ALPHA_SUPABASE_URL??'';
const publishableKey=process.env.ALPHA_SUPABASE_PUBLISHABLE_KEY??'';
const project=/^https:\/\/([a-z]{20})\.supabase\.co\/?$/.exec(suppliedUrl)?.[1];
const excluded=new Set(['munfefvnajownwgnupgl','gemaxhjniedxfsmfgfda']);
const expectedRef=process.env.ALPHA_SUPABASE_PROJECT_REF;
const base=process.env.ALPHA_PUBLIC_BASE??'/ifwee-alpha-preview/';
if(!project||project!==expectedRef||excluded.has(project)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publishableKey)){
 throw Error('請設定 Alpha 專用 Supabase 專案與公開金鑰。');
}
if(base!=='/'&&!/^\/[a-zA-Z0-9_-]+\/$/.test(base))throw Error('Alpha 網址路徑無效。');

const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const changed=execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim();
if(changed)throw Error('請使用已提交且通過 CI 的來源版本建置 Alpha。');
const output='dist-alpha';
const result=spawnSync(process.execPath,[
 'node_modules/vite/bin/vite.js','build','--config','apps/web/vite.config.ts','--configLoader','runner','--outDir',output,
],{env:{...process.env,IFWEE_BASE_PATH:base,VITE_SUPABASE_URL:suppliedUrl,
 VITE_SUPABASE_PUBLISHABLE_KEY:publishableKey},stdio:'inherit'});
if(result.error||result.status!==0)process.exit(result.status||1);

const dest=join('apps','web',output);
for(const file of ['index.html','manifest.webmanifest','sw.js','offline.html','icon.svg']){
 if(!existsSync(join(dest,file)))throw Error('Alpha 建置缺少 '+file);
}
if(existsSync(join(dest,'test-fixtures')))throw Error('Alpha 建置含有測試程式。');
writeFileSync(join(dest,'deployment.json'),JSON.stringify({version:'alpha-1.4',source,project,base,formalAcceptance:false},null,2)+'\n');
writeFileSync(join(dest,'.nojekyll'),'');
