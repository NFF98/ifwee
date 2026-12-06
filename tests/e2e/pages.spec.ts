import {test,expect} from '@playwright/test';
const home='http://127.0.0.1:4175/ifwee/';
test('Pages 子路徑：PWA 資源、manifest、service worker、邀請 fragment',async({page,request})=>{
 await page.goto(home+'#invite='+'a'.repeat(64));
 await expect(page.getByRole('heading',{name:'IFWEE 尚未連接後端'})).toBeVisible();
 await expect(page).toHaveURL(home);
 expect(await page.evaluate(()=>sessionStorage.getItem('ifwee-invite'))).toBe('a'.repeat(64));
 const manifest=await page.locator('link[rel=manifest]').getAttribute('href');
 expect(manifest).toBe('/ifwee/manifest.webmanifest');
 const res=await request.get(new URL(manifest!,home).href);
 expect(res.ok()).toBe(true);
 const m=await res.json();expect(new URL(m.start_url,res.url()).href).toBe(home);expect(new URL(m.scope,res.url()).href).toBe(home);
 const icon=await request.get(new URL(m.icons[0].src,res.url()).href);expect(icon.ok()).toBe(true);
 const scope=await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;return reg.scope;});
 expect(scope).toBe(home);
 const offline=await request.get(home+'offline.html');expect(offline.ok()).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
