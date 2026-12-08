import {test,expect} from '@playwright/test';
test('Sunshine brand chrome, manifest and yellow controls retain dark text',async({page,request})=>{
 await page.setViewportSize({width:390,height:840});await page.goto('/');
 await expect(page.locator('.brand')).toHaveCSS('background-color','rgb(255, 216, 77)');
 await expect(page.locator('.brand')).toHaveCSS('color','rgb(41, 37, 30)');
 await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content','#ffd84d');
 const manifest=await request.get('/manifest.webmanifest');expect((await manifest.json()).theme_color).toBe('#ffd84d');
 await page.goto('http://127.0.0.1:4174/test-fixtures/graph-factory.html?theme=light');
 const button=page.locator('.graph-card').getByRole('button',{name:'加入',exact:true});
 await expect(button).toHaveCSS('background-color','rgb(255, 216, 77)');
 await expect(button).toHaveCSS('color','rgb(41, 37, 30)');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
