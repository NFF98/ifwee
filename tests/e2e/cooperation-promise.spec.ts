import {expect,test} from '@playwright/test';

test('手機直接表達免費接送條件，核對後仍須明示分享',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('http://127.0.0.1:4174/test-fixtures/cooperation-promise.html');
 const source=page.getByLabel('什麼情況下你願意提供或需要資源？');
 await source.fill('如果有人免費接送，我就參加');
 await page.getByRole('button',{name:'預覽我說的條件'}).click();
 await expect(page.getByRole('group',{name:'符合下列條件，我願意參加'})).toContainText('無須支付乘車費');
 await expect(page.getByLabel('我有多少？').first()).toBeHidden();
 const consent=page.getByRole('checkbox',{name:'分享以上條件，供群組產生方案'});
 await expect(consent).not.toBeChecked();
 await page.getByRole('button',{name:'僅保存給自己'}).click();
 const receipt=page.getByLabel('測試回執');
 await expect(receipt).toContainText('"mode":"private"');
 await consent.check();
 await page.getByRole('button',{name:'確認分享'}).click();
 await expect(receipt).toContainText('"mode":"share"');
 expect(JSON.parse(await receipt.textContent()??'').value.condition).toMatchObject({participation:true,implication:'willing-if',
  alternatives:[[{item:3,count:1}]]});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('手機表單核對原句及 OR 條件後可私存或主動分享',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4174/test-fixtures/cooperation-promise.html');
 const source=page.getByLabel('什麼情況下你願意提供或需要資源？');
 await source.fill('我可能有投影幕');
 await page.getByRole('button',{name:'預覽我說的條件'}).click();
 await expect(page.getByText('目前無法辨識這句話。',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'僅保存給自己'})).toBeDisabled();
 await source.fill('如果我收到至少1份「轉接頭」或我取得至少1份「備用線」，就我提供1份「投影幕」');
 await page.getByRole('button',{name:'預覽我說的條件'}).click();
 await expect(page.getByText('我收到至少 1 份「轉接頭」')).toBeVisible();
 await expect(page.getByText('我收到至少 1 份「備用線」')).toBeVisible();
 const group=page.getByRole('group',{name:'投影幕',exact:true});
 await expect(group.getByLabel('我有多少？')).toHaveValue('1');
 await group.getByLabel('我有多少？').fill('2');
 const consent=page.getByRole('checkbox',{name:'分享以上條件，供群組產生方案'});
 await expect(consent).not.toBeChecked();
 await page.getByRole('button',{name:'僅保存給自己'}).click();
 const receipt=page.getByLabel('測試回執');
 await expect(receipt).toContainText('"mode":"private"');
 await consent.check();
 await page.getByRole('button',{name:'確認分享'}).click();
 await expect(receipt).toContainText('"mode":"share"');
 const {value}=JSON.parse(await receipt.textContent()??'');
 expect(value.supplies[0]).toMatchObject({item:0,count:2,divisible:false});
 expect(value.condition.alternatives).toEqual([[{item:1,count:1}],[{item:2,count:1}]]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
