import { _electron as electron } from 'playwright';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
import {mkdtemp,rm,readFile,cp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'hsa-model-smoke-'));
const copied=dir+'-copy';
async function message(page,expected,timeout=180000){const toast=page.getByRole('status');await toast.waitFor({timeout});const actual=await toast.innerText();console.log('Result: '+actual);assert.ok(actual.includes(expected),actual);await toast.getByRole('button',{name:'إغلاق'}).click();}
let app;
try{
 app=await electron.launch({executablePath:require('electron'),args:[resolve('desktop'),...(process.platform==='linux'?['--no-sandbox','--disable-gpu']:[])],env:{...process.env,HSA_DATA_DIR:dir,HSA_TEST_LOG:join(dir,'startup.log'),ELECTRON_ENABLE_LOGGING:'1'},timeout:60000});
 const page=await app.firstWindow();
 page.on('pageerror',e=>console.error('renderer error:',e.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('renderer '+m.type()+': '+m.text().slice(0,1000));});
 await page.getByRole('heading',{name:'إعداد حساب المالك'}).waitFor();
 await page.getByLabel('الاسم',{exact:true}).fill('Model Test');
 await page.getByLabel('اسم المستخدم',{exact:true}).fill('test');
 await page.getByLabel('كلمة المرور',{exact:true}).fill('test-password');
 await page.getByRole('button',{name:'إنشاء الحساب',exact:true}).click();
 await page.getByRole('button',{name:'النماذج والأصوات',exact:true}).click();
 for(const label of ['كريم','ريم','James','Olivia']){
  const card=page.locator('.voice').filter({has:page.getByRole('heading',{name:label,exact:true})});
  await card.getByRole('button',{name:'تنزيل',exact:true}).click();
  await message(page,'تم تنزيل النموذج واجتاز اختبار توليد عينة.',600000);
  await card.getByText('محفوظ محليًا',{exact:true}).waitFor({timeout:30000});
  await card.getByRole('button',{name:'استماع',exact:true}).click();
  await message(page,'تم تشغيل عينة من الصوت.');
  console.log('PASS installed and played real local neural voice '+label+' in Electron');
 }
 await page.getByRole('button',{name:'تنزيل وتجهيز',exact:true}).click();
 await message(page,'تم تنزيل النموذج واجتاز اختبار توليد عينة.',600000);
 await page.getByText('جاهز دون اتصال',{exact:true}).waitFor({timeout:30000});
 const id=await page.evaluate(()=>window.hsaDesktop.call('importLesson',{title:'Offline neural test',subject:'Test',fileName:'test.txt',mime:'text/plain',bytes:new TextEncoder().encode('The student reads a book.'),sections:[{text:'The student reads a book.'}]}));
 await page.getByRole('button',{name:'التدقيق والاعتماد',exact:true}).click();
 // Reload the library list following an IPC import (production UI imports and refreshes in one action).
 await page.reload();
 await page.getByRole('heading',{name:'تسجيل الدخول'}).waitFor();
 await page.getByLabel('اسم المستخدم',{exact:true}).fill('test');
 await page.getByLabel('كلمة المرور',{exact:true}).fill('test-password');
 await page.getByRole('button',{name:'دخول',exact:true}).click();
 await page.getByRole('button',{name:'تدقيق',exact:true}).click();
 await page.getByRole('button',{name:'ترجمة غير المترجم',exact:true}).click();
 await message(page,'تمت ترجمة 1 فقرة.');
 const row=await page.evaluate(id=>window.hsaDesktop.call('lesson',{id}),id);
 assert.match(row.sections[0].target,/\p{Script=Arabic}/u);
 await page.getByRole('button',{name:'حفظ الصوت',exact:true}).click();
 await message(page,'تم حفظ المقاطع الصوتية محليًا.');
 assert.ok((await page.evaluate(()=>window.hsaDesktop.call('stats'))).audio>0);
 console.log('PASS Electron offline translation and SQLite WAV generation');
 await app.close();app=null;await cp(dir,copied,{recursive:true});
 app=await electron.launch({executablePath:require('electron'),args:[resolve('desktop'),...(process.platform==='linux'?['--no-sandbox','--disable-gpu']:[])],env:{...process.env,HSA_DATA_DIR:copied,HSA_TEST_LOG:join(copied,'startup.log')},timeout:60000});
 const moved=await app.firstWindow();
 await moved.getByLabel('اسم المستخدم',{exact:true}).fill('test');
 await moved.getByLabel('كلمة المرور',{exact:true}).fill('test-password');
 await moved.getByRole('button',{name:'دخول',exact:true}).click();
 await moved.getByRole('button',{name:'النماذج والأصوات',exact:true}).click();
 await moved.getByText('جاهز دون اتصال',{exact:true}).waitFor({timeout:30000});
 for(const label of ['كريم','ريم','James','Olivia']){
   const card=moved.locator('.voice').filter({has:moved.getByRole('heading',{name:label,exact:true})});
   await card.getByText('محفوظ محليًا',{exact:true}).waitFor({timeout:30000});
 }
 assert.ok((await moved.evaluate(()=>window.hsaDesktop.call('stats'))).audio>0);
 console.log('PASS copied profile, offline models and WAV database reopen on a separate data folder');
}catch(error){try{console.error('STARTUP LOG:',await readFile(join(dir,'startup.log'),'utf8'));}catch{}throw error;}finally{await app?.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:500});await rm(copied,{recursive:true,force:true,maxRetries:5,retryDelay:500})}
