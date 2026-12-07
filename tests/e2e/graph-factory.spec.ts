import {test,expect} from '@playwright/test';
const host='http://127.0.0.1:4174/test-fixtures/graph-factory.html';
for(const width of [320,360,390,430])for(const theme of ['light','dark'])test('factory graph mobile '+width+' '+theme,async({page})=>{
 await page.setViewportSize({width,height:840});
 await page.goto(host+'?theme='+theme);
 const card=page.locator('.graph-card');
 await expect(card.getByRole('button',{name:'加入',exact:true})).toBeVisible();
 expect((await card.getByRole('button',{name:'加入',exact:true}).boundingBox())!.height).toBeGreaterThanOrEqual(44);
 await card.getByRole('button',{name:'加入',exact:true}).click();
 await page.getByRole('button',{name:'切換測試成員'}).click();
 await card.getByRole('button',{name:'加入',exact:true}).click();
 await page.getByRole('button',{name:'切換測試成員'}).click();
 const field=card.getByLabel('紀錄距離（km）',{exact:true});
 await field.fill('60');await card.getByRole('button',{name:'提交紀錄'}).click();
 await expect(card.getByText('60 / 100 km',{exact:true})).toBeVisible();
 await expect(card.getByRole('progressbar',{name:'共同目標'})).toHaveAttribute('value','60');
 await field.fill('5');await field.focus();
 await page.getByRole('button',{name:'模擬另一成員更新'}).evaluate((el:HTMLButtonElement)=>el.click());
 await expect(field).toHaveValue('5');
 await expect(field).toBeFocused();
 await expect(card.getByText('62 / 100 km',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'切換摘要詳情'}).click();
 await expect(field).toHaveValue('5');
 await page.getByRole('button',{name:'模擬截止'}).click();
 await expect(card.getByRole('button')).toHaveCount(0);
 await expect(card.getByText('已截止 · 成果回顧')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('factory 200 percent and distinct graphs',async({page})=>{
 await page.setViewportSize({width:320,height:800});
 for(const kind of ['progress','ranking','mixed']){
  await page.goto(host+'?kind='+kind+'&font=2&theme=dark');
  const c=page.locator('.graph-card');await expect(c.getByRole('button',{name:'加入',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await c.getByRole('button',{name:'加入',exact:true}).click();
  await expect(c.getByRole('button',{name:'提交紀錄'})).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 }
});
