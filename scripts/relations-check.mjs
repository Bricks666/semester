import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();
 const program=new URL(page.url()).pathname.split('/')[2],base=`http://localhost:4173/programs/${program}/canvas`;
 await page.goto(`${base}?course=7485`);await page.locator('#details:not([hidden])').waitFor();
 const prerequisite=page.locator('#details [data-course-link="7450"]');assert.ok((await prerequisite.getAttribute('href')).endsWith('course=7450'));
 await prerequisite.click();assert.equal(new URL(page.url()).searchParams.get('course'),'7450');assert.equal(await page.locator('.course [data-course-status="7450"]').inputValue(),'selected');
 const visible=await page.locator('[data-card="7450"]').evaluate(el=>{const r=el.getBoundingClientRect(),box=document.querySelector('.planner-scroll').getBoundingClientRect(),progress=document.querySelector('.floating-progress').getBoundingClientRect();return r.left>=box.left&&r.right<=box.right&&r.top>=progress.bottom&&r.bottom<=box.bottom;});assert.ok(visible);
 assert.equal(await page.locator('#details .detail-dependents [data-course-link="7485"]').count(),1);
 assert.equal(await page.locator('.card-dependents').count(),0);assert.equal(await page.locator('#details').getByText('Courses that list this course as a prerequisite.').count(),0);
 await page.locator('#details .detail-dependents [data-course-link="7485"]').click();assert.equal(new URL(page.url()).searchParams.get('course'),'7485');assert.equal(await page.locator('.course [data-course-status="7485"]').inputValue(),'selected');
 await page.goBack();await page.locator('#details h3').filter({hasText:'Foreign Language'}).waitFor();assert.equal(new URL(page.url()).searchParams.get('course'),'7450');
 // Full groups are not silently replaced when following a prerequisite link.
 await page.goto(`${base}?course=9102`);await page.locator('#details [data-course-link="9101"]').click();
 assert.equal(await page.locator('[data-card="9101"]').count(),0);assert.equal(await page.locator('[data-card="7450"]').count(),1);assert.match(await page.locator('#notice').innerText(),/group is full/);
 // Existing study statuses and actual scores are unchanged by following links.
 await page.goto(`${base}?course=6103`);await page.locator('#details [data-course-status="6103"]').selectOption('finished');await page.locator('#details [data-score-course="6103"]').fill('95');
 await page.goto(`${base}?course=6104`);await page.locator('#details [data-course-link="6103"]').click();assert.equal(await page.locator('.course [data-course-status="6103"]').inputValue(),'finished');assert.equal(await page.locator('#details [data-score-course="6103"]').inputValue(),'95');
 await page.locator('#details .detail-dependents [data-course-link="6104"]').click();assert.equal(new URL(page.url()).searchParams.get('course'),'6104');
 await page.goto(`${base}?course=10776`);assert.equal(await page.locator('#details [data-course-link="10873"]').count(),0);assert.match(await page.locator('#details').innerText(),/Unavailable course #10873/);
 await page.setViewportSize({width:390,height:844});await page.goto(`${base}?course=6104`);await page.locator('#details [data-course-link="6103"]').click();assert.equal(new URL(page.url()).searchParams.get('course'),'6103');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'/tmp/semester-course-relations-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: linked prerequisites, dependent list in details only, automatic valid optional selection, canvas jump, history, full-group protection, status/score preservation, missing IDs and mobile links.');
}finally{await browser.close();}
