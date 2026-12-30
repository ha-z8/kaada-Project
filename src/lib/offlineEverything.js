import {OFFLINE_VOICE_EVENT,OFFLINE_VOICE_PACKS} from './voiceManifest.js';
import {downloadIntroVideo,savedIntroVideo} from './introVideo.js';
import {localTranslationReady,prepareLocalTranslation} from './localTranslation.js';
import {prepareIndependentVoice,readPreparedVoiceFlags,refreshPreparedVoices} from './speech.js';

const studio=OFFLINE_VOICE_PACKS.filter(p=>p.quality==='studio');
const prepared=id=>Boolean(readPreparedVoiceFlags()[id]);
/** Everything the site shell does not already save by itself. Sizes are rounded megabytes. */
export function offlineSteps(phone=globalThis.matchMedia?.('(pointer:coarse)').matches){
 return [
  {id:'video',label:'الفيديو التعريفي',size:25,ready:async()=>Boolean(await savedIntroVideo()),
   run:async report=>{await downloadIntroVideo(undefined,report);if(!await savedIntroVideo())throw Error('لا تكفي مساحة المتصفح لحفظ الفيديو.')}},
  {id:'translator',label:'المترجم',size:250,ready:localTranslationReady,run:()=>prepareLocalTranslation()},
  ...OFFLINE_VOICE_PACKS.filter(p=>p.quality!=='studio').map(p=>({id:p.id,label:'صوت '+p.label,size:65,ready:async()=>prepared(p.id),run:()=>prepareIndependentVoice(p.id)})),
  // The high-quality voices share one model that is too heavy for phones.
  ...(phone?[]:[{id:'studio',label:'الأصوات العالية الجودة',size:400,ready:async()=>studio.every(p=>prepared(p.id)),run:()=>prepareIndependentVoice(studio[0].id)}]),
 ];
}
// Kept outside the component, so closing the storage window does not stop the work.
let state={running:false,step:'',progress:null,failed:[]};
const listeners=new Set();
const update=next=>{state={...state,...next};listeners.forEach(listener=>listener())};
export const offlineEverythingState=()=>state;
export const onOfflineEverything=listener=>{listeners.add(listener);return()=>listeners.delete(listener)};
/** Prepares whatever is missing, one item at a time. A failed item never blocks the others. */
export async function prepareEverything(steps=offlineSteps(),retryDelay=4000){
 if(state.running)return state.failed;
 update({running:true,step:'',progress:null,failed:[]});
 const report=progress=>{const whole=Math.floor(progress);if(whole!==state.progress)update({progress:whole})};
 const onVoice=event=>{if(event.detail?.total)report(Math.min(99,event.detail.loaded/event.detail.total*100))};
 globalThis.addEventListener?.(OFFLINE_VOICE_EVENT,onVoice);
 try{
  await refreshPreparedVoices().catch(()=>{});
  for(const step of steps){
   if(await step.ready())continue;
   update({step:step.label,progress:null});
   // The voice source sometimes refuses a request for a moment, so one more try is worth it.
   try{await step.run(report).catch(async()=>{await new Promise(done=>setTimeout(done,retryDelay));await step.run(report)})}catch(error){update({failed:[...state.failed,{label:step.label,message:String(error?.message||error)}]})}
  }
 }finally{globalThis.removeEventListener?.(OFFLINE_VOICE_EVENT,onVoice);update({running:false,step:'',progress:null})}
 return state.failed;
}
