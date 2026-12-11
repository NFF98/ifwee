import {test,expect} from '@playwright/test';
const host='http://127.0.0.1:4174/test-fixtures/factory-confirmation.html';

test('聊天入口送出完整需求並連續確認規則',async({page})=>{
 await page.setViewportSize({width:320,height:840});
 await page.goto(host+'?refinement=direct');
 await page.getByRole('button',{name:'核對需求與規則'}).click();
 const question=page.getByRole('region',{name:'必要確認'});
 for(const limit of [101,301,401]){
  await expect(question.getByRole('heading')).toContainText(String(limit)+' km');
  await expect(question.getByRole('radio',{name:'接受這筆紀錄'})).not.toBeChecked();
  await question.getByRole('radio',{name:'接受這筆紀錄'}).check();
  await question.getByRole('button',{name:'確認這個選擇'}).click();
 }
 await question.getByLabel('本次目標數值').fill('25');
 await question.getByRole('button',{name:'確認這個選擇'}).click();
 await question.getByLabel('本次截止時間').fill('2090-01-01T12:00');
 await question.getByRole('button',{name:'確認這個選擇'}).click();
 const preview=page.getByRole('region',{name:'本次功能預覽'});
 await expect(preview.getByText(/每筆上限 500 km/)).toBeVisible();
 await expect(preview.getByRole('button',{name:'確認建立功能'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('缺少完整規則時提供可審規格及私人原句不外送的批次入口',async({page})=>{
 await page.setViewportSize({width:320,height:840});
 await page.goto(host+'?refinement=custom');
 await page.getByRole('button',{name:'檢查可否客製'}).click();
 const download=page.getByRole('link',{name:'下載待審規格'});
 await expect(download).toBeVisible();
 const uri=await download.getAttribute('href');
 const spec=JSON.parse(decodeURIComponent(uri!.split(',')[1]!)).spec;
 expect(spec.results.map((result:{semantic:string})=>result.semantic)).toEqual(['ranking']);
 await expect(page.getByRole('button',{name:'確認建立功能'})).toHaveCount(0);
 await page.goto(host+'?refinement=batch');
 await page.getByRole('button',{name:'填寫批次需求'}).click();
 await expect(page.getByLabel('新功能規則')).toHaveValue('');
 await expect(page.getByRole('button',{name:'提交新玩法申請'})).toBeDisabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('generic question UI round trip to actual graph runtime on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto(host);
 await expect(page.getByRole('heading',{name:/101 km/})).toBeVisible();
 await expect(page.getByRole('button',{name:'確認這個選擇'})).toBeDisabled();
 await page.getByRole('radio',{name:'接受這筆紀錄'}).check();
 await page.getByRole('button',{name:'確認這個選擇'}).click();
 await page.getByLabel('本次目標數值').fill('240');
 await page.getByRole('button',{name:'確認這個選擇'}).click();
 await page.getByLabel('本次截止時間').fill('2030-01-01T12:00');
 await page.getByRole('button',{name:'確認這個選擇'}).click();
 await expect(page.getByText('單筆上限 500 km')).toBeVisible();
 await expect(page.getByText('本次目標 240 km')).toBeVisible();
 await page.getByRole('button',{name:'確認建立功能'}).click();
 await expect(page.getByRole('button',{name:'加入',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'加入',exact:true}).click();
 await page.getByLabel('紀錄距離（km）',{exact:true}).fill('200');
 await page.getByRole('button',{name:'提交紀錄'}).click();
 await expect(page.getByText('200 / 240 km',{exact:true})).toBeVisible();
 await expect(page.getByRole('progressbar',{name:'共同目標'})).toHaveAttribute('value','200');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
