import {chromium} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:4173');await page.getByRole('button',{name:'Explore the example program'}).click();await page.locator('.overview').waitFor();
 const first=new URL(page.url()).pathname.split('/')[2];
 assert.equal(await page.locator('.topbar .header-program + .view-switch').count(),1);assert.equal(await page.locator('.overview .program-heading').count(),0);assert.match(await page.locator('.header-program').innerText(),/2024 PROGRAM/);
 assert.equal(await page.locator('.crumb,.heading-row').count(),0);assert.equal(await page.locator('.content [data-upload]').count(),0);
 assert.equal(await page.locator('.degree-progress-panel').getByRole('button',{name:'Continue planning'}).count(),1);
 await page.locator('#upload').setInputFiles(fileURLToPath(new URL('../program-examine.json',import.meta.url)));await page.waitForFunction(id=>location.pathname.split('/')[2]!==id,first);
 await page.locator(`[data-program="${first}"]`).click();await page.locator('.program-actions-trigger').click();assert.match(await page.locator('#program-actions h3').innerText(),/example-program/);
 await page.locator('#rename').click();
 const nameInput=page.getByRole('textbox',{name:'Saved program name',exact:true});
 assert.equal(await nameInput.inputValue(),'example-program.json');assert.equal(await nameInput.evaluate(el=>document.activeElement===el),true);
 await nameInput.fill('   ');await page.getByRole('button',{name:'Save',exact:true}).click();assert.equal(await nameInput.getAttribute('aria-invalid'),'true');assert.match(await page.locator('#rename-error').innerText(),/Enter a program name/);
 await nameInput.fill('  My first plan  ');await nameInput.press('Enter');await page.locator('#rename-dialog').waitFor({state:'detached'});
 assert.equal(await page.locator('.program-actions-trigger').evaluate(el=>document.activeElement===el),true);
 assert.match(await page.locator(`[data-program="${first}"]`).innerText(),/My first plan/);assert.equal(await page.locator('.header-program h2').innerText(),'Computer Science');
 await page.locator('.program-actions-trigger').click();await page.locator('#rename').click();await nameInput.fill('Unsaved name');await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.match(await page.locator(`[data-program="${first}"]`).innerText(),/My first plan/);
 await page.locator('.program-actions-trigger').click();await page.locator('#rename').click();await nameInput.fill('Escape should cancel');await page.keyboard.press('Escape');await page.locator('#rename-dialog').waitFor({state:'detached'});assert.match(await page.locator(`[data-program="${first}"]`).innerText(),/My first plan/);

 await page.locator('.program-actions-trigger').click();const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Export',exact:true}).click();await page.getByRole('button',{name:'Download JSON backup',exact:true}).click();await page.getByRole('button',{name:'Close transfer dialog',exact:true}).click();assert.equal((await downloadPromise).suggestedFilename(),'My first plan-backup.json');
 await page.locator('.program-actions-trigger').click();page.once('dialog',dialog=>dialog.dismiss());await page.locator('#delete').click();assert.equal(await page.locator('[data-program]').count(),2);
 await page.setViewportSize({width:390,height:844});await page.locator('.program-actions-trigger').click();const menu=await page.locator('#program-actions').boundingBox();assert.ok(menu.x>=0&&menu.x+menu.width<=390);await page.screenshot({path:'/tmp/semester-program-actions-mobile.png',fullPage:true});
 await page.locator('#rename').click();const renameBox=await page.locator('#rename-dialog').boundingBox();assert.ok(renameBox.x>=0&&renameBox.x+renameBox.width<=390);await page.screenshot({path:'/tmp/semester-rename-mobile.png',fullPage:true});await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('.program-actions-trigger').click();
 page.once('dialog',dialog=>dialog.accept());await page.locator('#delete').click();assert.equal(await page.locator('[data-program]').count(),1);assert.notEqual(new URL(page.url()).pathname.split('/')[2],first);
 assert.deepEqual(errors,[]);console.log('PASS: no breadcrumbs/banner, planning link in progress panel, scoped rename/export/delete, delete cancellation and mobile action menu.');
}finally{await browser.close();}
