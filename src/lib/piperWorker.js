/**
 * Heavy neural synthesis MUST never run on the UI thread.
 * Vite bundles this module worker and its WASM/phonemizer dependencies
 * separately, and the PWA precaches the worker bundle for offline use.
 */
import {synthesizePiper,ortLibrary} from './piperEngine.js';
import {synthesizeSupertonic} from './supertonicEngine.js';
import {addTashkeel} from './arabicTashkeel.js';
const TASHKEEL_FILE='/tts-runtime/tashkeel-nano.onnx';
let vowelizer=null;
async function loadVowelizer(runtimeCache){
 const cache=await caches.open(runtimeCache);
 let response=await cache.match(TASHKEEL_FILE);
 if(!response){
  // Voices prepared before this file existed fetch it once when online.
  response=await fetch(TASHKEEL_FILE);
  if(!response.ok||/text\/html/.test(response.headers.get('Content-Type')||''))throw Error('tashkeel model unavailable');
  await cache.put(TASHKEEL_FILE,response.clone());
 }
 const ort=await ortLibrary();
 ort.env.wasm.wasmPaths='/tts-runtime/';
 ort.env.wasm.numThreads=1;
 const session=await ort.InferenceSession.create(await response.arrayBuffer(),{executionProviders:['wasm']});
 return async ids=>(await session.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length])})).logits.data;
}
async function vowelize(text,runtimeCache){
 try{
  vowelizer??=loadVowelizer(runtimeCache);
  return await addTashkeel(text,await vowelizer);
 }catch{
  // Vowels improve pronunciation but reading must still work without them.
  vowelizer=null;return text;
 }
}
self.onmessage=async event=>{
 const {id,text,modelKey,modelBlob,config,speakerId,supertonic,tashkeel,runtimeCache}=event.data||{};
 if(typeof id!=='number')return;
 try{
  const audio=supertonic?await synthesizeSupertonic(text,modelBlob,supertonic)
   :await synthesizePiper(tashkeel?await vowelize(text,runtimeCache):text,modelKey,modelBlob,config,speakerId);
  self.postMessage({id,ok:true,audio});
 }catch(error){
  self.postMessage({id,ok:false,error:String(error?.message||error)});
 }
};
