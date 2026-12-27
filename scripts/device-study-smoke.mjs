import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4176';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4176','--strictPort'],{stdio:'ignore'});
let browser,context;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break;}catch{}await delay(250);}
 browser=await chromium.launch();context=await browser.newContext();const page=await context.newPage();
 await page.goto(origin);await page.locator('main.page-content').waitFor({timeout:30000});await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.getByRole('button',{name:'ملفاتي'}).click();
 const upload=async(name,text)=>{await page.locator('.device-study input[type=file]:enabled').waitFor({state:'attached'});await page.locator('.device-study input[type=file]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});await page.locator('.device-reader h2').filter({hasText:name.replace('.txt','')}).waitFor({timeout:30000});};
 await upload('Offline first.txt','The optimal solution is 25 units.');await page.getByRole('button',{name:'تعديل الترجمة'}).click();await page.locator('.device-passage textarea').fill('الحل الأمثل هو ٢٥ وحدة.');await page.getByRole('button',{name:'حفظ التصحيح'}).click();await page.getByText('الحل الأمثل هو ٢٥ وحدة.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'كل الملفات'}).click();await upload('Offline second.txt','The second file contains another lesson.');
 await page.reload();await page.getByRole('button',{name:'ملفاتي'}).click();await page.locator('.device-course').filter({hasText:'Offline first'}).waitFor();assert.equal(await page.locator('.device-course').count(),2);await page.locator('.device-course').filter({hasText:'Offline first'}).click();await page.getByText('الحل الأمثل هو ٢٥ وحدة.',{exact:true}).waitFor();
 await page.getByText('إعدادات الملف').click();await page.getByRole('button',{name:'حذف المنهج'}).click();await page.getByRole('button',{name:'تأكيد الحذف'}).click();await page.locator('.device-course').filter({hasText:'Offline second'}).waitFor();assert.equal(await page.locator('.device-course').count(),1);
 console.log('PASS local course import, durable translation, multiple courses, offline reload and isolated deletion');
}catch(e){console.error(e);process.exitCode=1;}finally{await context?.close();await browser?.close();server.kill('SIGTERM');}
