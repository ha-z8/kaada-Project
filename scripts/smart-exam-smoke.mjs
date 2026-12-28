import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4177',shots=process.env.HSA_SHOTS;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break;}catch{}await delay(250);}
 browser=await chromium.launch();
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['phone',{width:390,height:844}]]){
  const phone=name==='phone',page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const shot=async label=>{if(!shots)return;await page.waitForTimeout(400);await page.screenshot({path:shots+'/exam-'+name+'-'+label+'.png'});};
  const fits=async()=>assert.ok(await page.locator('.exam').evaluate(e=>{const r=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+1&&r.top===0&&r.height===innerHeight&&r.width===innerWidth;}),'the exam must fill the screen without horizontal overflow');
  const exam=page.getByRole('dialog',{name:'مركز الاختبارات'}),chip=label=>exam.locator('.exam-chip').filter({hasText:label});
  const arabic=/\p{Script=Arabic}/u;
  await page.goto(origin);await page.locator('main.page-content').waitFor({timeout:30000});
  if(phone)await page.getByRole('button',{name:'فتح القائمة'}).click();
  await page.locator('button.subject-link').first().click();await page.locator('button.lesson-item').first().click();
  // Highlight two real sentences in the PDF and give each its own category.
  await page.locator('.document-sheet canvas').first().waitFor({timeout:40000});
  const mark=async(pageNo,text,category)=>{
   const input=page.getByLabel('رقم الصفحة');await input.fill(String(pageNo));await input.press('Enter');
   const span=page.locator('.textLayer span').filter({hasText:text}).first();await span.waitFor({timeout:10000});
   await span.evaluate(e=>{const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new Event('selectionchange'));});
   if(phone)await page.getByRole('button',{name:'أدوات المحدد'}).click();
   await page.locator('.document-annotation-tools select').first().selectOption({label:category});await page.getByRole('button',{name:'حفظ التحديد',exact:true}).click();
  };
  await mark(7,'fundamentally based on quantitative','غير مفهوم');await mark(6,'Charles Babbage','مهم');
  if(phone)await page.locator('.studio-tool').filter({hasText:'التحديدات'}).click();
  else await page.getByRole('group',{name:'لوحة الأدوات'}).getByRole('button',{name:'التحديدات',exact:true}).click();
  await page.getByRole('button',{name:'توليد اختبار',exact:true}).click();await exam.waitFor();
  await chip('غير مفهوم (1)').click();await fits();await shot('setup');
  await exam.getByRole('button',{name:'توليد اختبار',exact:true}).click();
  assert.equal(await exam.locator('.exam-tag').innerText(),'Not understood');
  const stem=await exam.locator('.exam-question h3').innerText();assert.match(stem,/analysis/i);assert.doesNotMatch(await exam.locator('.exam-question').innerText(),arabic);
  await page.keyboard.press('Escape');await exam.waitFor({state:'detached'});
  // Whole-chapter exam: English by default, Arabic on request, answer with the keyboard.
  await page.locator('.chapter-quiz-trigger').click();await chip('20').click();await exam.getByRole('button',{name:'توليد اختبار',exact:true}).click();
  assert.equal(await exam.locator('.exam-grid button').count(),20);
  for(let i=0;i<20;i++){assert.doesNotMatch(await exam.locator('.exam-question').innerText(),arabic);assert.equal(await exam.locator('.exam-options button').count(),4);if(i===2){await fits();await shot('question');}await page.keyboard.press('1');await page.keyboard.press('ArrowRight');}
  assert.equal(await exam.locator('.exam-grid .is-answered').count(),20);
  await exam.getByRole('button',{name:'العربية'}).click();assert.match(await exam.locator('.exam-question h3').innerText(),arabic);await fits();await shot('arabic');await exam.getByRole('button',{name:'English'}).click();
  await exam.getByRole('button',{name:'Finish'}).click();await exam.getByText('Your result').waitFor();assert.equal(await exam.locator('.exam-review').count(),20);await fits();await shot('result');
  const saved=await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('hsa-quiz:account:public:stats'))).length);assert.equal(saved,20);
  await exam.getByRole('button',{name:'New exam, same settings'}).click();assert.equal(await exam.locator('.exam-grid button').count(),20);
  await page.keyboard.press('Escape');await exam.waitFor({state:'detached'});
  // A newly added chapter behaves like the first one, and the exam follows the site theme.
  const second='1. Queueing Systems\nQueueing Theory: This field studies how waiting lines form and how service can be organised. A customer refers to any unit that arrives and asks for service. A server is defined as the person or machine that provides the service. Arrival Rate: The average number of customers who reach the system in one hour. Service Rate: The average number of customers who can be served in one hour. Managers add more servers to reduce the average waiting time. Engineers study arrivals to determine the busiest hours of the day. Banks open extra windows to improve customer satisfaction. Hospitals record every visit to identify the causes of delay. Examples of queues include airports, banks, hospitals, and toll gates. The first queueing paper was published in 1909 by a Danish engineer.';
  if(phone)await page.getByRole('button',{name:'فتح القائمة'}).click();
  await page.getByRole('button',{name:'مكتبتي المحلية'}).click();await page.locator('.device-study input[type=file]:enabled').waitFor({state:'attached'});
  await page.locator('.device-study input[type=file]').setInputFiles({name:'Chapter 2.txt',mimeType:'text/plain',buffer:Buffer.from(second)});
  await page.locator('.device-reader h2').filter({hasText:'Chapter 2'}).waitFor();await page.getByRole('button',{name:'الاختبار الذكي'}).click();
  await exam.getByRole('button',{name:'توليد اختبار',exact:true}).click();assert.ok(await exam.locator('.exam-grid button').count()>=8);
  assert.doesNotMatch(await exam.locator('.exam-question').innerText(),arabic);await exam.getByRole('button',{name:'Listen'}).waitFor();await shot('second');
  await exam.getByRole('button',{name:'العربية'}).click();await exam.getByRole('button',{name:'تنزيل المترجم'}).waitFor();
  const paint=()=>exam.evaluate(e=>getComputedStyle(e).backgroundColor===getComputedStyle(document.body).backgroundColor);assert.ok(await paint(),'light theme');
  await page.evaluate(()=>{document.documentElement.dataset.theme='dark';});assert.ok(await paint(),'dark theme');await shot('dark');
  assert.deepEqual(errors,[]);await page.close();console.log('PASS smart exam on '+name);
 }
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.kill('SIGTERM');}
