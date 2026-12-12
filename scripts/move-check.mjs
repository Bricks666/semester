import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();
 const id=new URL(page.url()).pathname.split('/')[2],base=`http://localhost:4173/programs/${id}/canvas`;
 const plan=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('semester.workspace.v1')).programs[0]);
 const semesters=p=>p.raw.modules.flatMap(m=>m.groups.flatMap(g=>g.books)).find(b=>String(b.book.id)==='10799').semesters;
 await page.goto(`${base}?course=6104`);await page.getByRole('button',{name:'Move to semester…',exact:true}).click();
 assert.ok(await page.locator('[data-move-target="1"]').isDisabled());assert.ok(await page.locator('[data-move-target="3"]').isDisabled());assert.match(await page.locator('[data-move-target="1"]').innerText(),/must finish before/);
 await page.keyboard.press('Escape');await page.locator('#move-dialog').waitFor({state:'detached'});
 await page.goto(`${base}?course=10799`);
 // Reset Ongoing status while moving, and persist after reloading.
 await page.locator('#details [data-course-status]').selectOption('ongoing');
 const before=await plan();await page.getByRole('button',{name:'Move to semester…',exact:true}).click();await page.locator('[data-move-target="4"]').click();await page.locator('[data-confirm-move]').click();await page.locator('#move-dialog').waitFor({state:'detached'});
 assert.deepEqual(semesters(await plan()),[4]);assert.deepEqual((await plan()).statuses,{...before.statuses,10799:'selected'});assert.deepEqual((await plan()).scores,before.scores);
 assert.equal(await page.locator('[data-card="10799"][data-semester="4"]').count(),1);assert.match(await page.locator('#details').innerText(),/Semester 4/);
 await page.reload();assert.equal(await page.locator('[data-card="10799"][data-semester="4"]').count(),1);
 // Move the entire optional block, including choices not shown on the canvas.
 await page.goto(`${base}`);const group=page.locator('[data-move-group="2898"][data-move-from="8"]');await group.scrollIntoViewIfNeeded();await group.click();
 assert.match(await page.locator('.move-summary').innerText(),/4 slots/);
 await page.locator('[data-move-target="6"]').click();await page.locator('[data-confirm-move]').click();await page.locator('#move-dialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-group="2898"][data-group-semester="6"]').count(),1);assert.equal(await page.locator('[data-group="2898"][data-group-semester="8"]').count(),0);
 assert.ok((await plan()).raw.modules.flatMap(m=>m.groups).find(g=>String(g.id)==='2898').plannerSlots.every(s=>s.length===1&&s[0]===6));
 await page.locator('[data-slot-group="2898"]').first().click();assert.equal(await page.locator('[data-pick-course]').count(),10);await page.keyboard.press('Escape');await page.locator('#course-picker').waitFor({state:'detached'});
 // Course graph and overview use the edited schedule too.
 await page.goto(`${base}?course=10799`);await page.getByRole('button',{name:'View full graph'}).click();assert.equal(await page.locator('[data-graph-semester="4"]').count(),1);await page.keyboard.press('Escape');await page.locator('#course-graph-dialog').waitFor({state:'detached'});
 await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);await page.reload();assert.equal(await page.locator('[data-card="10799"][data-semester="4"]').count(),1);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Move to semester…',exact:true}).click();const box=await page.locator('#move-dialog').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=390&&box.y+box.height<=844);
 await page.screenshot({path:'/tmp/semester-move-mobile.png',fullPage:true});await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('#move-dialog').waitFor({state:'detached'});assert.deepEqual(semesters(await plan()),[4]);
 assert.deepEqual(errors,[]);console.log('PASS: blocked prerequisite/dependent moves, course and optional block moves, status/score preservation, autosave/reload, optional picker, graph, offline and mobile cancellation.');
}finally{await browser.close();}
