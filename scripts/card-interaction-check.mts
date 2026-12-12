import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();await page.locator('nav [data-view="canvas"]').click();
 await page.locator('[data-slot-group="2895"]').click();await page.locator('.picker-choice').filter({has:page.locator('[data-pick-course="7450"]')}).locator('h3').dblclick();
 assert.equal(await page.locator('.course [data-course-status="7450"]').inputValue(),'selected');
 await page.getByRole('button',{name:'Close course details'}).click();
 assert.equal(await page.locator('[data-card="7450"] .card-detail').evaluate(button=>{
  const box=button.getBoundingClientRect();
  button.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:box.x+box.width/2,clientY:box.y+box.height/2}));
  return !document.querySelector<HTMLElement>('#details')!.hidden;
 }),true,'Mouse click shows details synchronously');assert.equal(new URL(page.url()).searchParams.get('course'),'7450');await page.getByRole('button',{name:'Close course details'}).click();
 await page.locator('[data-card="7450"] .card-detail').focus();await page.keyboard.press('Enter');await page.locator('#details:not([hidden])').waitFor();await page.getByRole('button',{name:'Close course details'}).click();
 await page.locator('[data-card="7450"] .card-detail').dblclick();assert.equal(await page.locator('.course [data-course-status="7450"]').inputValue(),'selected');
 assert.equal(await page.locator('#course-picker').evaluate(d=>d.open),true);assert.equal(await page.locator('[data-pick-course="9101"]').isEnabled(),true);
 await page.keyboard.press('Escape');await page.locator('.course [data-course-status="7450"]').selectOption('ongoing');await page.getByRole('button',{name:'Close course details'}).click();
 await page.locator('[data-card="7450"] .card-detail').dblclick();assert.equal(await page.locator('#course-picker').evaluate(d=>d.open),true);await page.keyboard.press('Escape');
 await page.locator('.course [data-course-status="7450"]').selectOption('finished');await page.getByRole('button',{name:'Close course details'}).click();
 await page.locator('[data-card="7450"] .card-detail').dblclick();assert.equal(await page.locator('#course-picker').count(),0);

 await page.getByRole('button',{name:'Close course details'}).click();
 assert.equal(await page.locator('[data-card="9101"]').count(),0);
 await page.locator('.course [data-course-status="6103"]').selectOption('finished');
 await page.getByRole('button',{name:'Close course details'}).click();
 await page.locator('[data-card="6103"] .card-detail').dblclick();assert.equal(await page.locator('.course [data-course-status="6103"]').inputValue(),'finished');
 assert.equal(new URL(page.url()).searchParams.get('course'),'6103');
 await page.reload();await page.locator('.course').first().waitFor();assert.equal(await page.locator('.course [data-course-status="7450"]').inputValue(),'finished');
 assert.deepEqual(errors,[]);console.log('PASS: real double-click selection, Selected/Ongoing double-click replacement, core/Finished protection, detail URLs and persistence.');
}finally{await browser.close();}
