import {test,expect} from '@playwright/test';
const host='http://127.0.0.1:4174/test-fixtures/typed-result.html';
for(const width of [320,390])for(const theme of ['light','dark'])for(const font of [1,2])test('typed runtime result '+width+' '+theme+' '+font,async({page})=>{
 await page.setViewportSize({width,height:840});
 await page.goto(host+'?theme='+theme+'&font='+font);
 const card=page.locator('.graph-card');
 await expect(card.getByText('等待成員提交條件')).toBeVisible();
 await page.getByRole('button',{name:'測試成員 A 提交'}).click();
 await expect(card.getByText('已提交 1 / 2 項')).toBeVisible();
 await expect(card.getByText('聚餐',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'測試成員 B 提交'}).click();
 await expect(card.getByText('共同結果 · 待確認')).toBeVisible();
 await expect(card.getByText('聚餐',{exact:true})).toBeVisible();
 await expect(card.getByText('滑雪',{exact:true})).toHaveCount(0);
 await expect(card.getByRole('button')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
