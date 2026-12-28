/**
 * Optional genuine sound-generation smoke: boots the built Piper Web Worker
 * in Chromium, downloads just one public voice, checks WAV synthesis, then
 * turns the network off and synthesizes again with the same local model.
 *
 * This is one engine/voice smoke, NOT proof that all 12 speak on all devices.
 */
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {findOfflineVoice} from '../src/lib/voiceManifest.js';

const origin='http://127.0.0.1:4174';
const files=await readdir('dist/assets');
const workerFile=files.find(name=>/^piperWorker-[\w-]+\.js$/.test(name));
assert.ok(workerFile,'Missing compiled Piper Web Worker asset');
const language=process.env.HSA_VOICE_LANGUAGE==='ar'?'ar':'en';
const voice=findOfflineVoice(process.env.HSA_VOICE_ID||(language==='ar'?'piper:ar_JO-kareem-medium':'piper:en_US-joe-medium'));
assert.ok(voice);
const prepareLabel='تنزيل الصوت';
const previewLabel='تجربة';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview',
 '--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'ignore'});
let browser,context;
// The voices sit in collapsed lists, as a visitor sees them.
const openVoiceLists=async page=>{await page.locator('.storage-panel .voice-list').first().waitFor();for(const list of await page.locator('.storage-panel .voice-list>summary').all())await list.click();};
try{
 let ready=false;
 for(let i=0;i<60;i++){
  try{const r=await fetch(origin,{signal:AbortSignal.timeout(1000)});
   if(r.ok){ready=true;break}
  }catch{}
  await delay(250);
 }
 assert.ok(ready,'Vite preview failed');
 browser=await chromium.launch({headless:true});
 context=await browser.newContext();
 const page=await context.newPage();
 await page.addInitScript(()=>{
  window.__localPlayback=[];
  if(typeof AudioBufferSourceNode!=='undefined'){
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    const data=this.buffer?.getChannelData(0);let sum=0;
    if(data)for(const sample of data)sum+=sample*sample;
    const result={state:this.context.state,duration:this.buffer?.duration||0,rms:data?Math.sqrt(sum/data.length):0,ended:false};
    const out=start.apply(this,args);window.__localPlayback.push(result);
    this.addEventListener('ended',()=>{result.ended=true},{once:true});return out;
   };
  }
 });
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:35000});
 await page.locator('main.page-content').waitFor({timeout:25000});
 await page.evaluate(async()=>{
  await navigator.serviceWorker.ready;
  const response=await fetch('/tts-runtime/manifest.json');
  if(!response.ok)throw Error('Local WASM manifest not found');
  const data=await response.clone().json();
  const c=await caches.open('hsa-compat-runtime-v1');
  await c.put('/tts-runtime/manifest.json',response);
  for(const path of data.files){
   const asset=await fetch(path);
   if(!asset.ok)throw Error('Missing runtime '+path);
   await c.put(path,asset);
  }
 });
 console.log('READY local ONNX/phonemizer WASM assets cached');
 // The model stays in this browser only, using a user-independent public voice.
 const model=await page.evaluate(async pack=>{
  const configResponse=await fetch(pack.configUrl);
  if(!configResponse.ok)throw Error('Config request '+configResponse.status);
  const config=await configResponse.json();
  let response;let last;for(const url of [pack.modelUrl,pack.modelUrl+'?download=true',...(pack.modelFallbackUrls||[])]){try{response=await fetch(url);if(!response.ok)throw Error('Model request '+response.status);window.__voiceModel=await response.blob();break;}catch(e){last=e;}}
  if(!window.__voiceModel)throw last||Error('Model unavailable');
  window.__voiceConfig=config;
  return {bytes:window.__voiceModel.size,phonemeType:config.phoneme_type};
 },voice);
 assert.ok(model.bytes>1024*1024);
 assert.equal(model.phonemeType,'espeak');
 console.log('READY model '+voice.modelKey+' size='+model.bytes);

 const run=async(offline=false)=>page.evaluate(({url,pack})=>new Promise((resolve,reject)=>{
  const worker=new Worker(url,{type:'module'});
  const timer=setTimeout(()=>{worker.terminate();reject(Error('Neural synthesis exceeded 120s'))},120000);
  worker.onmessage=async event=>{
   clearTimeout(timer);worker.terminate();
   const d=event.data;
   if(!d?.ok)return reject(Error(d?.error||'Worker failed'));
   try{
    const audio=d.audio;
    const bytes=await audio.arrayBuffer();
    const header=new TextDecoder().decode(bytes.slice(0,4));
    const view=new DataView(bytes);let sum=0,peak=0;for(let i=44;i+1<bytes.byteLength;i+=2){const sample=view.getInt16(i,true)/32768;sum+=sample*sample;peak=Math.max(peak,Math.abs(sample));}resolve({size:bytes.byteLength,header,rms:Math.sqrt(sum/((bytes.byteLength-44)/2)),peak});
   }catch(error){reject(error)}
  };
  worker.onerror=event=>{
   clearTimeout(timer);worker.terminate();
   reject(Error('Worker runtime error: '+String(event.message||'unknown')));
  };
  worker.postMessage({id:1,text:pack.lang==='ar'?'تساعد بحوث العمليات على اتخاذ القرارات.':'Operations research helps us make better decisions.',
   modelKey:pack.modelKey,modelBlob:window.__voiceModel,
   config:window.__voiceConfig,speakerId:pack.speakerId});
 }),{url:'/assets/'+workerFile,pack:voice});
 {
  // Exercise the actual preparation flow, including model download, OPFS writes and synthesis.
  await page.getByRole('button',{name:'التخزين المحلي'}).click();
  await openVoiceLists(page);
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(voice.label,{exact:true})}).getByRole('button',{name:prepareLabel,exact:true}).click();
  await page.waitForFunction(id=>JSON.parse(localStorage.getItem('hsa-four-neural-voices-v1')||'{}')[id]===true,voice.id,{timeout:150000});
  const stored=await page.evaluate(async key=>{const root=await navigator.storage.getDirectory();const dir=await root.getDirectoryHandle('hsa-compat-voices-v1');const file=await (await dir.getFileHandle(key+'.onnx')).getFile();return file.size;},voice.modelKey);
  assert.equal(stored,model.bytes);console.log('PASS '+language+' independent voice prepared through actual UI and stored in OPFS');
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(voice.label,{exact:true})}).getByRole('button',{name:previewLabel,exact:true}).click();
  await page.waitForFunction(()=>window.__localPlayback.some(p=>p.ended&&p.state==='running'&&p.duration>0&&p.rms>.0001),{},{timeout:150000});
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(voice.label,{exact:true})}).getByRole('button',{name:previewLabel,exact:true}).waitFor({timeout:30000});
  console.log('PASS '+language+' local voice actual Web Audio playback from UI');
 }
 const online=await run(false);
 assert.equal(online.header,'RIFF');
 assert.ok(online.size>5000);assert.ok(online.rms>.0001&&online.peak>.001,'Silent output');
 console.log('PASS real online Piper inference, WAV bytes='+online.size);
 await context.setOffline(true);
 const offline=await run(true);
 assert.equal(offline.header,'RIFF');
 assert.ok(offline.size>5000);assert.ok(offline.rms>.0001&&offline.peak>.001,'Silent offline output');
 console.log('PASS offline Piper inference, same voice, WAV bytes='+offline.size);
 {
  await page.reload({waitUntil:'domcontentloaded',timeout:35000});
  await page.getByRole('button',{name:'التخزين المحلي'}).click({timeout:25000});
  await openVoiceLists(page);
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(voice.label,{exact:true})}).getByRole('button',{name:previewLabel,exact:true}).click();
  await page.waitForFunction(()=>window.__localPlayback.some(p=>p.ended&&p.state==='running'&&p.duration>0&&p.rms>.0001),{},{timeout:150000});
  await page.locator('.hsa-local-voice-card').filter({has:page.getByText(voice.label,{exact:true})}).getByRole('button',{name:previewLabel,exact:true}).waitFor({timeout:30000});
  console.log('PASS '+language+' local voice actual playback after offline reload');
 }
}catch(error){
 console.error('VOICE INFERENCE SMOKE FAILED:',error.stack||error);
 process.exitCode=1;
}finally{
 await context?.close().catch(()=>{});
 await browser?.close().catch(()=>{});
 server.kill('SIGTERM');
}

