import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();
 const id=new URL(page.url()).pathname.split('/')[2],base=`http://localhost:4173/programs/${id}/canvas`;
 await page.goto(base);for(let i=0;i<4;i++)await page.getByRole('button',{name:'Zoom out',exact:true}).click();
 const snapshot=()=>page.evaluate(()=>localStorage.getItem('semester.workspace.v1'));
 const drag=async(source,to,{cancel=false}={})=>{
  await source.scrollIntoViewIfNeeded();const s=await source.boundingBox();
  await page.mouse.move(s.x+s.width/2,s.y+Math.min(30,s.height/2));await page.mouse.down();await page.mouse.move(s.x+s.width/2+12,s.y+Math.min(30,s.height/2),{steps:3});
  await page.locator('.canvas-drag-badge').waitFor();
  // Programmatic scrolling here keeps the test deterministic; real edge autoscroll is checked below.
  await page.locator('.planner-scroll').evaluate((box,to)=>{const row=document.querySelector(`[data-semester-row="${to}"]`);box.scrollTop=parseFloat(row.style.top)*.4-200;},to);
  const r=await page.locator(`[data-semester-row="${to}"]`).boundingBox();const v=await page.locator('.planner-scroll').boundingBox();
  await page.mouse.move(v.x+v.width/2,Math.max(v.y+180,r.y+Math.min(r.height/2,80)),{steps:5});
  if(cancel){await page.keyboard.press('Escape');await page.mouse.up();}else await page.mouse.up();
  await page.locator('.canvas-drag-badge').waitFor({state:'detached'});
 };
 const before=await snapshot();
 await drag(page.locator('[data-card="6104"] .card-detail'),1);assert.equal(await snapshot(),before);assert.equal(await page.locator('[data-card="6104"][data-semester="2"]').count(),1);
 await drag(page.locator('[data-card="10799"] .card-detail'),3,{cancel:true});assert.equal(await snapshot(),before);
 await drag(page.locator('[data-card="10799"] .card-detail'),3);assert.equal(await page.locator('[data-card="10799"][data-semester="3"]').count(),1);assert.equal(await page.locator('#details').evaluate(e=>e.hidden),true);
 // Entire unselected choice block moves with the same gesture.
 await drag(page.locator('[data-group="2898"][data-group-semester="8"] .block-header'),6);
 assert.equal(await page.locator('[data-group="2898"][data-group-semester="6"]').count(),1);assert.equal(await page.locator('[data-group="2898"][data-group-semester="8"]').count(),0);
 // The SVG is centered inside the button at canvas zoom.
 const icon=await page.locator('.move-group').first().evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector('svg').getBoundingClientRect();return {contained:b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom,dx:Math.abs((a.left+a.right-b.left-b.right)/2),dy:Math.abs((a.top+a.bottom-b.top-b.bottom)/2)};});assert.ok(icon.contained&&icon.dx<1&&icon.dy<1);
 // Edge scrolling during a drag reaches rows beyond the current viewport.
 await page.locator('.planner-scroll').evaluate(el=>el.scrollTop=0);const source=page.locator('[data-card="10799"] .card-detail');await source.scrollIntoViewIfNeeded();const s=await source.boundingBox(),v=await page.locator('.planner-scroll').boundingBox();await page.mouse.move(s.x+20,s.y+20);await page.mouse.down();await page.mouse.move(s.x+30,s.y+20);await page.locator('.canvas-drag-badge').waitFor();const y=await page.locator('.planner-scroll').evaluate(el=>el.scrollTop);await page.mouse.move(v.x+v.width/2,v.y+v.height-5);await page.waitForFunction(y=>document.querySelector('.planner-scroll').scrollTop>y+60,y);await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await page.locator('.canvas-drag-badge').count(),0);
 await page.reload();assert.equal(await page.locator('[data-card="10799"][data-semester="3"]').count(),1);assert.equal(await page.locator('[data-group="2898"][data-group-semester="6"]').count(),1);
 assert.deepEqual(errors,[]);console.log('PASS: mouse course/block drag, prerequisite rejection, Escape cancellation, zoom coordinates, click suppression, edge autoscroll, icon containment/centering and autosave/reload.');
}finally{await browser.close();}
