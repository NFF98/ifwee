import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {resolve} from 'node:path';

const manual=process.argv.includes('--manual');
const port=process.env.IFWEE_ALPHA13_LOCAL_PORT??'4195';
if(!/^\d{4,5}$/.test(port)||Number(port)>65535)throw new Error('連接埠無效。');
const origin='http://127.0.0.1:'+port;
const instance=randomUUID();
const control=randomUUID();
const env={...process.env,IFWEE_ALPHA13_LOCAL:'1',IFWEE_ALPHA13_LOCAL_PORT:port,IFWEE_ALPHA13_INSTANCE:instance,...(manual?{}:{IFWEE_ALPHA13_CONTROL:control}),
 VITE_SUPABASE_URL:manual?origin:'https://alpha-browser.test',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_browser_fixture'};
if(!env.IFWEE_ALPHA_TEST_PGLITE_MODULE?.startsWith('file:'))throw new Error('請先設定本機 PostgreSQL 測試模組。');
const node=process.execPath;
const launch=(args)=>spawn(node,args,{env,cwd:process.cwd(),stdio:'inherit'});
const done=child=>new Promise((resolve,reject)=>{
 child.once('error',reject);
 child.once('exit',code=>resolve(code??1));
});
const build=await done(launch(['node_modules/vite/bin/vite.js','build','--config','apps/web/vite.config.ts','--configLoader','runner',
 '--outDir','dist-alpha13-acceptance','--mode',manual?'alpha13-local':'browser-verification']));
if(build)process.exit(build);
const server=launch(['--experimental-strip-types',resolve('scripts/alpha13-local-api.mjs')]);
let exit=1;
try{
 let ready=false;
 const startupDeadline=Date.now()+90_000;
 while(Date.now()<startupDeadline&&!ready){
  if(server.exitCode!==null)throw new Error('隔離 API 啟動失敗。');
  try{
   const response=await fetch(origin+'/_fixture/ready',{signal:AbortSignal.timeout(1000)});
   ready=response.ok&&(await response.json()).instance===instance;
  }catch{/* 等待資料庫遷移完成。 */}
  if(!ready)await sleep(250);
 }
 if(!ready)throw new Error('隔離 API 未在時間內就緒。');
 if(manual){
  console.log(`開啟 ${origin}/，使用 a@alpha13.test 與 b@alpha13.test。合成帳號密碼為 ifwee-local-acceptance。`);
  exit=await done(server);
 }else exit=await done(launch(['node_modules/@playwright/test/cli.js','test','--config=playwright.alpha13.config.ts',...process.argv.slice(2)]));
}finally{server.kill();}
process.exitCode=exit;
