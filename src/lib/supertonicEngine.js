// Supertonic 3 (Supertone, code MIT / weights OpenRAIL-M): one local model that
// speaks both Arabic and English. Runs only inside piperWorker.js.
import {ortLibrary,toWav,validateVoiceWaveform} from './piperEngine.js';
const RATE=44100,LATENT_SAMPLES=512*6,CHANNELS=24*6,PACE=1.05;
// Five steps measured as clear as eight, and stay faster than playback on one core.
const STEPS=5;
let loading=null;
/** Spoken form accepted by the model: decomposed text, known symbols only. */
export function supertonicTextIds(text,lang,indexer){
 let value=String(text||'').normalize('NFKD').replace(/[؛;]/g,lang==='ar'?'،':',')
  .replace(/[\u2010-\u2015]/g,'-').replace(/[“”«»]/g,'"').replace(/[‘’`´]/g,"'")
  .replace(/[[\]|/#_\\→←]/g,' ');
 value=Array.from(value).filter(ch=>ch===' '||indexer[ch.codePointAt(0)]>=0).join('')
  .replace(/\s+([،,.!?؟:])/g,'$1').replace(/\s+/g,' ').trim();
 if(!/[\p{L}\p{N}]/u.test(value))throw Error('النص المطلوب قراءته فارغ.');
 if(!/[.!?؟،,:'")\]}…]$/.test(value))value+='.';
 return Array.from(`<${lang}>${value}</${lang}>`,ch=>indexer[ch.codePointAt(0)]);
}
async function load(files){
 const ort=await ortLibrary();
 ort.env.wasm.wasmPaths='/tts-runtime/';
 // The runtime starts its threads from blob: scripts, which the site CSP blocks.
 ort.env.wasm.numThreads=1;
 const session=async name=>ort.InferenceSession.create(await files[name].arrayBuffer(),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 const json=async name=>JSON.parse(await files[name].text());
 // Sequential on purpose: keeps only one downloaded file in memory at a time.
 const duration=await session('duration'),text=await session('text'),vector=await session('vector'),vocoder=await session('vocoder');
 return {ort,duration,text,vector,vocoder,indexer:await json('indexer'),styles:{}};
}
function noise(length){
 const out=new Float32Array(length);
 for(let i=0;i<length;i++)out[i]=Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(2*Math.PI*Math.random());
 return out;
}
export async function synthesizeSupertonic(text,files,{lang,style}){
 loading??=load(files).catch(error=>{loading=null;throw error});
 const engine=await loading,{ort}=engine;
 const f32=(data,dims)=>new ort.Tensor('float32',data,dims);
 if(!engine.styles[style]){
  const raw=JSON.parse(await files[style].text());
  engine.styles[style]=Object.fromEntries(['style_ttl','style_dp'].map(k=>[k,f32(Float32Array.from(raw[k].data.flat(Infinity)),raw[k].dims)]));
 }
 const {style_ttl,style_dp}=engine.styles[style];
 const ids=supertonicTextIds(text,lang,engine.indexer),length=ids.length;
 const text_ids=new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,length]);
 const text_mask=f32(new Float32Array(length).fill(1),[1,1,length]);
 const seconds=(await engine.duration.run({text_ids,style_dp,text_mask})).duration.data[0]/PACE;
 if(!(seconds>0&&seconds<120))throw Error('النموذج لم يُنتج مقطعًا صوتيًا.');
 const {text_emb}=await engine.text.run({text_ids,style_ttl,text_mask});
 const frames=Math.ceil(seconds*RATE/LATENT_SAMPLES),steps=STEPS;
 const latent_mask=f32(new Float32Array(frames).fill(1),[1,1,frames]);
 let latent=f32(noise(CHANNELS*frames),[1,CHANNELS,frames]);
 for(let step=0;step<steps;step++)latent=(await engine.vector.run({
  noisy_latent:latent,text_emb,style_ttl,latent_mask,text_mask,
  current_step:f32(Float32Array.of(step),[1]),total_step:f32(Float32Array.of(steps),[1])
 })).denoised_latent;
 const wave=(await engine.vocoder.run({latent})).wav_tts.data.slice(0,Math.floor(seconds*RATE));
 validateVoiceWaveform(wave,RATE);
 return toWav(wave,RATE);
}
