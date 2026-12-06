import { defineConfig, devices } from '@playwright/test';
export default defineConfig({testDir:'tests/e2e',use:{...devices['Desktop Chrome'],baseURL:'http://127.0.0.1:4173'},webServer:[
 {command:'npm run preview',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:30000},
 {command:'npm run dev -- --port 4174',url:'http://127.0.0.1:4174/test-fixtures/renderer.html',reuseExistingServer:false,timeout:30000},
 {command:'npm run build -- --base /ifwee/ --outDir dist-pages-test && npm run preview -- --base /ifwee/ --outDir dist-pages-test --port 4175',url:'http://127.0.0.1:4175/ifwee/',reuseExistingServer:false,timeout:60000}
]});
