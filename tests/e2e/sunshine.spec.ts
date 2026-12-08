import {test,expect} from '@playwright/test';
test('Soft Aurora branding, no trailing dot, reduced motion and warm card controls',async({page,request})=>{
 await page.setViewportSize({width:390,height:840});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await expect(page.locator('.logo')).toHaveText('ifwee');
 await expect(page.locator('.brand')).toHaveCSS('color','rgb(41, 37, 30)');
 await expect(page.locator('.brand')).toHaveCSS('background-image',/linear-gradient/);
 await expect(page.locator('.brand')).toHaveCSS('animation-name','none');
 await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content','#ffe6a5');
 const manifest=await request.get('/manifest.webmanifest');expect((await manifest.json()).theme_color).toBe('#ffe6a5');
 await page.goto('http://127.0.0.1:4174/test-fixtures/graph-factory.html?theme=light');
 const button=page.locator('.graph-card').getByRole('button',{name:'加入',exact:true});
 await expect(button).toHaveCSS('background-color','rgb(255, 230, 165)');
 await expect(button).toHaveCSS('color','rgb(41, 37, 30)');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
