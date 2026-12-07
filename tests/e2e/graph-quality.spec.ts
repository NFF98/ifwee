import {test,expect,type Locator} from '@playwright/test';
const host='http://127.0.0.1:4174/test-fixtures/graph-factory.html';
async function audit(card:Locator){
 return card.evaluate(el=>{
  const errors:string[]=[];
  function rgba(s:string){const m=s.match(/rgba?\(([^)]+)\)/);return m?m[1]!.split(',').map(Number):[];}
  function luminance(c:number[]){return c.slice(0,3).map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i]!,0);}
  const bounds=el.getBoundingClientRect();let textCount=0,targetCount=0,minContrast=100;
  for(const n of Array.from(el.querySelectorAll<HTMLElement>('h2,h3,p,label,button,input,summary,progress'))){
   const r=n.getBoundingClientRect(),s=getComputedStyle(n);
   if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')continue;
   const name=n.tagName+' '+(n.textContent??'').slice(0,35);
   if(r.left<bounds.left-1||r.right>bounds.right+1)errors.push('outside card '+name);
   if(n.scrollWidth>n.clientWidth+2)errors.push('horizontal overflow '+name);
   if(n.matches('button,input,summary')){
    targetCount++;
    if(r.height<43.5||r.width<43.5)errors.push('target below 44px '+name);
    if(n.matches('button,summary')&&!n.textContent?.trim())errors.push('missing accessible label '+name);
    if(n instanceof HTMLInputElement&&!n.labels?.length&&!n.getAttribute('aria-label'))errors.push('missing input label '+name);
   }
   if(n.matches('progress')&&!n.getAttribute('aria-label'))errors.push('missing progress label');
   // Contrast on rendered text, excluding inactive controls, using nearest opaque background.
   if(n.matches('input,progress')||n.matches(':disabled')||!n.textContent?.trim())continue;
   const fg=rgba(s.color);let bg:number[]=[];
   for(let p:HTMLElement|null=n;p;p=p.parentElement){const c=rgba(getComputedStyle(p).backgroundColor);if(c.length===3||c[3]===1){bg=c;break;}}
   if(fg.length<3||bg.length<3){errors.push('unmeasured contrast '+name);continue;}
   const l1=luminance(fg),l2=luminance(bg),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
   minContrast=Math.min(minContrast,ratio);textCount++;
   const large=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&parseFloat(s.fontWeight)>=700);
   if(ratio<(large?3:4.5))errors.push('contrast '+ratio.toFixed(2)+' '+name);
  }
  if(document.documentElement.scrollWidth>innerWidth+1)errors.push('document overflow');
  return {errors,textCount,targetCount,minContrast};
 });
}
for(const width of [320,360,390,430])for(const theme of ['light','dark'])for(const font of [1,2])test('independent graph quality '+width+' '+theme+' '+font,async({page},info)=>{
 await page.setViewportSize({width,height:840});
 const results=[];
 for(const kind of ['progress','ranking','mixed']){
  await page.goto(host+'?theme='+theme+'&font='+font+'&kind='+kind+'&stress=1');
  const card=page.locator('.graph-card');
  await expect(card.getByRole('button',{name:'提交紀錄'})).toBeVisible();
  const inline=await audit(card);expect(inline.textCount).toBeGreaterThan(2);expect(inline.targetCount).toBeGreaterThanOrEqual(2);expect(inline.errors).toEqual([]);
  const field=card.getByRole('textbox');await field.fill('1');await field.focus();
  await page.getByRole('button',{name:'模擬另一成員更新'}).evaluate((el:HTMLButtonElement)=>el.click());
  await expect(field).toHaveValue('1');await expect(field).toBeFocused();
  await page.keyboard.press('Tab');await expect(card.getByRole('button',{name:'提交紀錄'})).toBeFocused();
  if(kind!=='progress'){
   await expect(card.getByText('查看完整排名')).toBeVisible();await card.getByText('查看完整排名').click();
   expect((await audit(card)).errors).toEqual([]);
  }
  await page.getByRole('button',{name:'切換摘要詳情'}).click();
  const expanded=await audit(card);expect(expanded.errors).toEqual([]);await expect(field).toHaveValue('1');
  if(kind!=='progress')await expect(card.locator('.graph-rank-row')).toHaveCount(12);
  await card.getByRole('button',{name:'提交紀錄'}).click();
  await page.getByRole('button',{name:'模擬截止'}).click();await expect(card.getByRole('button')).toHaveCount(0);
  const expired=await audit(card);expect(expired.errors).toEqual([]);
  results.push({kind,width,theme,font,inline,expanded,expired});
  if(width===390&&font===1&&kind==='mixed')await info.attach('mixed-'+theme,{body:await card.screenshot(),contentType:'image/png'});
 }
 await info.attach('quality-measurements',{body:JSON.stringify(results,null,2),contentType:'application/json'});
});
