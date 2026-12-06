import { test, expect } from '@playwright/test';
test('未設定後端時不能假裝登入或建立群組',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'IFWEE 尚未連接後端'})).toBeVisible();
  await expect(page.getByRole('button',{name:'登入'})).toHaveCount(0);
  await expect(page.getByText('不會建立假帳號或假群組。',{exact:false})).toBeVisible();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  expect(overflow).toBe(false);
});
test('PWA manifest 可讀取',async({request})=>{
  const res=await request.get('/manifest.webmanifest');
  expect(res.ok()).toBeTruthy();
  expect((await res.json()).display).toBe('standalone');
});
test('邀請 token 不留在瀏覽器網址',async({page})=>{
  await page.goto('/#invite='+'a'.repeat(64));
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('ifwee-invite'))).toBe('a'.repeat(64));
});
