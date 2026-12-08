import {test,expect} from '@playwright/test';
test('Soft Lemon neutral canvas, wordmark, reduced motion and card accent',async({page,request})=>{
 await page.setViewportSize({width:390,height:840});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await expect(page.locator('.logo')).toHaveText('ifwee');
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(250, 250, 247)');
 await expect(page.locator('.brand')).toHaveCSS('color','rgb(37, 38, 34)');
 await expect(page.locator('.brand')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const glow=await page.locator('.brand').evaluate(el=>({background:getComputedStyle(el,'::before').backgroundImage,animation:getComputedStyle(el,'::before').animationName}));
 expect(glow.background).toContain('radial-gradient');expect(glow.animation).toBe('none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 expect(await page.locator('.brand').evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('lemon-drift');
 await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content','#f5efad');
 const manifest=await request.get('/manifest.webmanifest');expect((await manifest.json()).theme_color).toBe('#f5efad');
 await page.goto('http://127.0.0.1:4174/test-fixtures/graph-factory.html?theme=light');
 const button=page.locator('.graph-card').getByRole('button',{name:'加入',exact:true});
 await expect(button).toHaveCSS('background-color','rgb(245, 239, 173)');
 await expect(button).toHaveCSS('color','rgb(37, 38, 34)');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
