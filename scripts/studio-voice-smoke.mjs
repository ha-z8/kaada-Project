/**
 * High-quality voice check: serves dist with the real netlify.toml headers,
 * downloads the shared model through the UI, plays Arabic and English, then
 * reloads offline and plays again. Set HSA_STUDIO_OUT to keep the WAV files.
 */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {extname,join,normalize} from 'node:path';
import {chromium} from 'playwright';
const PORT=4175,origin='http://127.0.0.1:'+PORT;
const block=(await readFile('netlify.toml','utf8')).split('[[headers]]').find(part=>/for = "\/\*"/.test(part));
const headers=Object.fromEntries([...block.matchAll(/^\s+([A-Z][\w-]+) = "(.*)"$/gm)].map(m=>[m[1],m[2]]));
// Local http has no TLS; every other production policy stays on.
delete headers['Strict-Transport-Security'];
headers['Content-Security-Policy']=headers['Content-Security-Policy'].replace(/; upgrade-insecure-requests/,'');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 const path=normalize(decodeURIComponent(new URL(req.url,origin).pathname));
 for(const name of [path,'/index.html'])try{
  const body=await readFile(join('dist',name));
  res.writeHead(200,{...headers,'Content-Type':types[extname(name)]||'application/octet-stream'});return res.end(body);
 }catch{}
 res.writeHead(404).end();
}).listen(PORT,'127.0.0.1');
const browser=await chromium.launch(),context=await browser.newContext(),page=await context.newPage();
const policy=[];page.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))policy.push(m.text());});
try{
 await page.addInitScript(()=>{
  window.__played=[];const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   const data=this.buffer?.getChannelData(0)||[];let sum=0;for(const v of data)sum+=v*v;
   const item={rms:Math.sqrt(sum/(data.length||1)),ended:false};window.__played.push(item);
   this.addEventListener('ended',()=>{item.ended=true},{once:true});return start.apply(this,args);
  };
 });
 const open=async()=>{await page.getByRole('button',{name:'التخزين المحلي'}).click({timeout:25000});await page.locator('.storage-panel .voice-list').first().waitFor();for(const list of await page.locator('.storage-panel .voice-list>summary').all())await list.click();};
 const play=async name=>{
  const count=await page.evaluate(()=>window.__played.length),t=Date.now();
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(name,{exact:true})}).getByRole('button',{name:'تجربة',exact:true}).click();
  await page.waitForFunction(n=>window.__played.length>n,count,{timeout:120000});const started=Date.now()-t;
  await page.waitForFunction(n=>window.__played[n].ended&&window.__played[n].rms>.001,count,{timeout:60000});
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(name,{exact:true})}).getByRole('button',{name:'تجربة',exact:true}).waitFor({timeout:60000});
  console.log('PASS '+name+' played; first sound after '+started+' ms');
 };
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.locator('main.page-content').waitFor({timeout:25000});
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await open();const t=Date.now();
 await page.getByRole('button',{name:'تنزيل الأصوات العالية'}).click();
 await page.waitForFunction(()=>/الأصوات العالية جاهزة|تعذّر التنفيذ/.test(document.body.innerText),{},{timeout:300000});
 assert.ok(await page.getByRole('button',{name:'الأصوات العالية جاهزة'}).count(),'Preparation failed');
 console.log('PASS shared model downloaded, verified and tested in '+(Date.now()-t)+' ms');
 const flags=await page.evaluate(()=>JSON.parse(localStorage.getItem('hsa-four-neural-voices-v1')));
 assert.equal(Object.keys(flags).filter(k=>k.startsWith('supertonic:')&&flags[k]).length,4);
 for(const name of ['نايف','نورة','George','Charlotte'])await play(name);
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('main.page-content').waitFor({timeout:25000});await open();
 await play('نورة');console.log('PASS offline after reload');
 if(process.env.HSA_STUDIO_OUT){
  const worker=(await readdir('dist/assets')).find(n=>/^piperWorker-[\w-]+\.js$/.test(n));
  const audio=await page.evaluate(async url=>{
   const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('hsa-compat-voices-v1'),files={};
   for(const n of ['duration','text','vector','vocoder','indexer','M1','F1'])files[n]=await (await dir.getFileHandle('supertonic-3.'+n)).getFile();
   const w=new Worker(url,{type:'module'}),out={};
   for(const [name,lang,style,text] of [['ar-male','ar','M1'],['ar-female','ar','F1'],['en-male','en','M1'],['en-female','en','F1']].map(v=>[...v,v[1]==='ar'?'بحوث العمليات منهج علمي يساعد متخذ القرار على اختيار أفضل البدائل المتاحة؛ وذلك باستخدام النماذج الرياضية.':'Operations research is a scientific approach that helps decision makers choose the best available alternative.'])){
    const t=Date.now(),d=await new Promise(r=>{w.onmessage=e=>r(e.data);w.postMessage({id:1,text,modelBlob:files,supertonic:{lang,style}})});
    if(!d.ok)throw Error(d.error);const b=new Uint8Array(await d.audio.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));
    out[name]={wav:btoa(s),ms:Date.now()-t,seconds:(b.length-44)/88200};
   }
   return out;
  },'/assets/'+worker);
  for(const [name,v] of Object.entries(audio)){await writeFile(join(process.env.HSA_STUDIO_OUT,name+'.wav'),Buffer.from(v.wav,'base64'));console.log(name,'generated '+v.seconds.toFixed(1)+'s of speech in '+v.ms+' ms');}
 }
 assert.deepEqual(policy,[],'Blocked by site policy');
}catch(error){console.error('STUDIO VOICE SMOKE FAILED:',error.stack||error,policy);process.exitCode=1;}
finally{await browser.close();server.close();}
