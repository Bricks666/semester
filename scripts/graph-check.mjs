import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();
 const id=new URL(page.url()).pathname.split('/')[2],base=`http://localhost:4173/programs/${id}/canvas`;
 await page.goto(`${base}?course=6104`);await page.locator('[data-open-course-graph]').waitFor();
 await page.locator('.planner-scroll').evaluate(el=>{el.scrollLeft=120;el.scrollTop=200;});
 const state=await page.evaluate(()=>({storage:localStorage.getItem('semester.workspace.v1'),url:location.href,x:document.querySelector('.planner-scroll').scrollLeft,y:document.querySelector('.planner-scroll').scrollTop}));
 await page.getByRole('button',{name:'View full graph'}).click();
 assert.equal(await page.locator('#course-graph-dialog').evaluate(d=>d.open),true);
 assert.equal(await page.locator('[data-graph-course="6103"]').count(),1);assert.equal(await page.locator('[data-graph-course="6104"].graph-root').count(),1);assert.equal(await page.locator('[data-graph-course="10782"]').count(),1);assert.equal(await page.locator('[data-graph-course="9101"]').count(),0);
 assert.ok(await page.locator('[data-graph-source="6103"][data-graph-target="6104"]').count()>0);
 assert.ok(await page.locator('.graph-course.status-unselected').count()>0);
 assert.ok(await page.locator('.graph-semester-row').count()>=4);assert.ok(await page.locator('.graph-choice-group').count()>0);
 const initial=await page.locator('.graph-zoom-level').innerText();await page.getByRole('button',{name:'Zoom in course graph',exact:true}).click();assert.notEqual(await page.locator('.graph-zoom-level').innerText(),initial);
 await page.getByRole('button',{name:'Fit graph',exact:true}).click();await page.getByRole('button',{name:'Center course',exact:true}).click();
 const rootVisible=await page.locator('[data-graph-course="6104"]').evaluate(el=>{const r=el.getBoundingClientRect(),v=document.querySelector('.course-graph-scroll').getBoundingClientRect();return r.left>=v.left&&r.right<=v.right&&r.top>=v.top&&r.bottom<=v.bottom;});assert.ok(rootVisible);
 await page.screenshot({path:'/tmp/semester-full-course-graph.png',fullPage:true});
 await page.keyboard.press('Escape');await page.locator('#course-graph-dialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-open-course-graph]').evaluate(el=>document.activeElement===el),true);
 assert.deepEqual(await page.evaluate(()=>({storage:localStorage.getItem('semester.workspace.v1'),url:location.href,x:document.querySelector('.planner-scroll').scrollLeft,y:document.querySelector('.planner-scroll').scrollTop})),state);
 await page.getByRole('button',{name:'View full graph'}).click();await page.locator('[data-graph-course="6103"]').click();await page.locator('#course-graph-dialog').waitFor({state:'detached'});assert.equal(new URL(page.url()).searchParams.get('course'),'6103');assert.equal(await page.locator('#course-graph-dialog').count(),0);
 // Alternative edges and external references are represented explicitly.
 await page.goto(`${base}?course=10776`);await page.getByRole('button',{name:'View full graph'}).click();assert.match(await page.locator('.graph-missing').innerText(),/#10873/);assert.equal(await page.locator('[data-graph-target="10776"]').first().getAttribute('stroke-dasharray'),'5 4');
 await page.getByRole('button',{name:'Close course graph',exact:true}).click();
 await page.goto(`${base}?course=5769`);await page.getByRole('button',{name:'View full graph'}).click();assert.equal(await page.locator('.graph-semester-row').count(),1);assert.equal(await page.locator('.graph-semester-row').getAttribute('data-graph-semester'),'8');await page.getByRole('button',{name:'Close course graph',exact:true}).click();
 await page.goto(`${base}?course=10780`);await page.getByRole('button',{name:'View full graph'}).click();
 const python=await page.locator('[data-graph-course="10780"]').evaluateAll(nodes=>nodes.map(n=>n.style.left));assert.equal(python.length,2);assert.equal(python[0],python[1]);
 await page.getByRole('button',{name:'Close course graph',exact:true}).click();
 await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);await page.reload();await page.getByRole('button',{name:'View full graph'}).click();assert.equal(await page.locator('#course-graph-dialog').evaluate(d=>d.open),true);await page.keyboard.press('Escape');await context.setOffline(false);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'View full graph'}).click();const box=await page.locator('#course-graph-dialog').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=390&&box.y+box.height<=844);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/tmp/semester-full-course-graph-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: transitive graph, semester/group layout, statuses, root highlight, zoom/fit/center, read-only state/viewport, Escape/focus, node navigation, OR/missing references, repeated courses, offline and mobile dialog.');
}finally{await browser.close();}
