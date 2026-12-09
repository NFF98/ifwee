import { test, expect } from '@playwright/test';

test('cooperation lab uses real search for all twelve cases', async ({ page }) => {
  await page.goto('http://127.0.0.1:4174/cooperation-lab.html');
  const scenarios = page.locator('#scenario');
  await expect(scenarios.locator('option')).toHaveCount(12);
  const values = await scenarios.locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value));
  for (const value of values) {
    await scenarios.selectOption(value);
    await expect(page.locator('.status')).toHaveText('找到可行合作方案');
    await expect(page.locator('.steps').first()).toBeVisible();
  }
});

test('removing an offer and answering an unknown condition changes actual result', async ({ page }) => {
  await page.goto('http://127.0.0.1:4174/cooperation-lab.html');
  await expect(page.locator('.status')).toHaveText('找到可行合作方案');
  await page.getByRole('checkbox').first().uncheck();
  await page.getByRole('button', {name:'發現合作方案'}).click();
  await expect(page.locator('.status')).toHaveText('已知範圍內無解');
  await page.getByRole('button', {name:'重置案例'}).click();
  await page.getByLabel('朋友 A · lab-willing-0').selectOption('unknown');
  await page.getByRole('button', {name:'發現合作方案'}).click();
  await expect(page.locator('.status')).toHaveText('可能有解，尚待條件確認');
  await page.getByRole('button', {name:'是',exact:true}).click();
  await expect(page.locator('.status')).toHaveText('找到可行合作方案');
});
