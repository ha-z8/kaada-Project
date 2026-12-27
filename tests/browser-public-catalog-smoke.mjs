import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({serviceWorkers:'allow'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=process.env.HSA_TEST_URL||'http://127.0.0.1:4173/';
 const menu=()=>page.getByRole('button',{name:'فتح القائمة',exact:true}).click();
 await page.goto(url,{waitUntil:'domcontentloaded'});
 for(const name of ['هزاع عبدالاله الهزاع','سالم عبدالوهاب الفدامه','عبدالوهاب خالد الحبابي']){
  await page.getByText(name,{exact:true}).waitFor({timeout:30000});
 }
 const photos=page.locator('.about-team-section img');await photos.first().waitFor();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.about-team-section img')).filter(i=>i.complete&&i.naturalWidth>0).length===3);
 assert.equal(await photos.count(),3);
 for(const gone of ['الشرح المبسط','الدراسة بدون حساب'])assert.equal(await page.getByText(gone).count(),0,gone);
 await menu();await page.getByRole('button',{name:'تقييم المنصة',exact:true}).click();
 await page.getByRole('heading',{name:'هل يساعد الموقع على فهم المنهج بشكل مبسط؟',exact:true}).waitFor();
 await page.getByRole('heading',{name:'هل يساعد الموقع على فهم المنهج بشكل أسرع ويوفر جهدًا أكثر؟',exact:true}).waitFor();
 const library=()=>page.getByRole('navigation').getByRole('button',{name:'المكتبة',exact:true}).click();await library();
 await page.getByRole('heading',{name:'بحوث العمليات',exact:true}).waitFor();
 for(const gone of ['الدروس المضافة','الفقرات المتاحة','دروس تابعتها','المواد الدراسية'])assert.equal(await page.getByText(gone).count(),0,gone);
 await page.locator('button.lesson-open').first().click();
 await page.locator('.document-sheet canvas').waitFor({timeout:30000});
 await page.getByRole('spinbutton',{name:'رقم الصفحة'}).fill('3');
 await page.getByRole('spinbutton',{name:'رقم الصفحة'}).press('Enter');
 await page.locator('.textLayer span').first().waitFor({timeout:30000});
 await page.getByRole('button',{name:'النص والترجمة',exact:true}).click();
 await page.getByText('الفصل 1',{exact:true}).first().waitFor();
 const snapshot=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('hsa-browser-local-v1',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction(['state','assets'],'readonly'),state=tx.objectStore('state').get('main'),files=tx.objectStore('assets').count();tx.oncomplete=()=>{const t=state.result.tables;resolve({users:state.result.users.length,subjects:t.subjects.length,sections:t.sections.length,translated:t.sections.filter(x=>x.content_ar?.trim()).length,feedback:t.site_feedback_form[0].questions.length,privateResponses:t.site_feedback_responses.length,files:files.result});db.close()};tx.onerror=()=>reject(tx.error)}}));
 const expected={users:0,subjects:1,sections:105,translated:105,feedback:2,privateResponses:0,files:4};
 assert.deepEqual(await snapshot(),expected);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;await new Promise(resolve=>{if(navigator.serviceWorker.controller)return resolve();navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})})});
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
 await page.getByText('هزاع عبدالاله الهزاع',{exact:true}).waitFor({timeout:30000});
 assert.deepEqual(await snapshot(),expected);
 await menu();await page.getByRole('button',{name:'تقييم المنصة',exact:true}).click();
 await page.getByRole('heading',{name:'هل يساعد الموقع على فهم المنهج بشكل مبسط؟',exact:true}).waitFor();
 await library();await page.locator('button.lesson-open').first().click();
 await page.locator('.document-sheet canvas').waitFor({timeout:30000});
 await page.getByRole('spinbutton',{name:'رقم الصفحة'}).fill('3');
 await page.getByRole('spinbutton',{name:'رقم الصفحة'}).press('Enter');
 await page.locator('.textLayer span').first().waitFor({timeout:30000});
 assert.equal(errors.length,0,errors.join('\n'));console.log('Verified original team/photos, feedback, 105 sections / 105 translations, original PDF and offline reload.');
}finally{await browser.close();}
