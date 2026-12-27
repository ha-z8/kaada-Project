import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({serviceWorkers:'allow'});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.HSA_TEST_URL||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.getByRole('dialog',{name:'التخزين المحلي'}).waitFor({timeout:30000});
 await page.getByRole('dialog',{name:'التخزين المحلي'}).getByLabel('اسم المستخدم',{exact:true}).fill('hazzaa-test');
 await page.getByRole('dialog',{name:'التخزين المحلي'}).getByLabel('الاسم',{exact:true}).fill('اختبار محلي');
 await page.getByRole('dialog',{name:'التخزين المحلي'}).getByLabel('كلمة المرور',{exact:true}).fill('Local-password-1234');
 await page.getByRole('button',{name:'إنشاء حساب المالك'}).click();
 await page.getByText('تم إنشاء الحساب. أغلق النافذة وسجل الدخول.').waitFor({timeout:30000});
 await page.getByRole('button',{name:'إغلاق',exact:true}).click();
 await page.getByRole('button',{name:'دخول المشرفين وهيئة التدريس'}).first().click();
 console.log('login inputs:',await page.locator('input').evaluateAll(es=>es.map(e=>({placeholder:e.placeholder,type:e.type,aria:e.getAttribute('aria-label')}))));
 await page.locator('input[autocomplete="username"]').fill('hazzaa-test');
 await page.locator('input[type="password"]').fill('Local-password-1234');
 await page.locator('form').filter({has:page.locator('input[type=password]')}).locator('button[type=submit],button.primary-btn').first().click();
 await page.getByText('@hazzaa-test',{exact:true}).first().waitFor({timeout:30000});
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;await new Promise(resolve=>{if(navigator.serviceWorker.controller)return resolve();navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})})});
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByText('@hazzaa-test',{exact:true}).first().waitFor({timeout:30000});
 await page.getByRole('button',{name:'التخزين المحلي'}).click();
 await page.getByRole('button',{name:'تصدير نسخة'}).waitFor();
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Chromium: owner setup, login, offline reload and backup controls passed.');
}finally{await browser.close();}
