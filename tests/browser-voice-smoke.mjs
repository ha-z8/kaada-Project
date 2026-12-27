import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {OFFLINE_VOICE_PACKS} from '../src/lib/voiceManifest.js';
const pack=OFFLINE_VOICE_PACKS.find(v=>v.id===process.env.HSA_VOICE_ID);
assert.ok(pack,'Set HSA_VOICE_ID to one of the four registered voices');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({serviceWorkers:'allow'});const page=await context.newPage();
 await page.addInitScript(()=>{window.__playback=[];const orig=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){const data=this.buffer?.getChannelData(0);let sum=0;for(const sample of data||[])sum+=sample*sample;const result={duration:this.buffer?.duration||0,rms:data?Math.sqrt(sum/data.length):0,ended:false};this.addEventListener('ended',()=>result.ended=true,{once:true});window.__playback.push(result);return orig.apply(this,args);};});
 await page.goto(process.env.HSA_TEST_URL||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'فتح القائمة'}).click();await page.getByRole('button',{name:'التخزين المحلي',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'التخزين المحلي'});
 await dialog.waitFor({timeout:30000});
 const light=()=>page.getByText(/أصوات خفيفة للجوال/).click();await light();
 const card=dialog.locator('.hsa-local-voice-card').filter({has:page.getByText(pack.label,{exact:true})});
 await card.getByRole('button',{name:'تنزيل الصوت',exact:true}).click();
 await card.getByRole('button',{name:'جاهز',exact:true}).waitFor({timeout:240000});
 const bytes=await page.evaluate(async key=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('hsa-compat-voices-v1');return (await (await dir.getFileHandle(key+'.onnx')).getFile()).size;},pack.modelKey);
 assert.ok(bytes>1024*1024,'Voice model was not persisted');
 console.log('Prepared and stored '+pack.id+' ('+bytes+' bytes)');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;await new Promise(resolve=>navigator.serviceWorker.controller?resolve():navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}))});
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'فتح القائمة'}).click();await page.getByRole('button',{name:'التخزين المحلي',exact:true}).click();
 await dialog.waitFor({timeout:30000});await light();await card.getByRole('button',{name:'تجربة',exact:true}).click();
 await page.waitForFunction(()=>window.__playback.some(p=>p.ended&&p.duration>0&&p.rms>.0001),{},{timeout:150000});
 console.log('PASS offline reload with real non-silent neural playback: '+pack.id);
}finally{await browser.close();}
