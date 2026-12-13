import { defineConfig, devices } from '@playwright/test';
export default defineConfig({testDir:'tests/e2e',use:{...devices['Desktop Chrome'],baseURL:'http://127.0.0.1:4173'},webServer:process.env.IFWEE_PLAYWRIGHT_EXTERNAL_SERVERS==='1'?undefined:[
 {command:'npm run preview',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:30000},
 {command:'npm run build -- --mode browser-verification --outDir dist-browser-test && npm run preview -- --outDir dist-browser-test --port 4174',
  url:'http://127.0.0.1:4174/test-fixtures/renderer.html',reuseExistingServer:false,timeout:60000,
  env:{VITE_SUPABASE_URL:'https://alpha-browser.test',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_browser_fixture'}},
 {command:'npm run preview -- --outDir dist-browser-test --port 4176',url:'http://127.0.0.1:4176/',reuseExistingServer:false,timeout:30000},
 {command:'npm run build -- --base /ifwee/ --outDir dist-pages-test && npm run preview -- --base /ifwee/ --outDir dist-pages-test --port 4175',url:'http://127.0.0.1:4175/ifwee/',reuseExistingServer:false,timeout:60000}
]});
