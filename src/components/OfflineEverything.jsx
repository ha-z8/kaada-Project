import {useEffect,useState,useSyncExternalStore} from 'react';
import {CheckCircle2,Download} from 'lucide-react';
import {offlineEverythingState,offlineSteps,onOfflineEverything,prepareEverything} from '../lib/offlineEverything.js';
import {VIDEO_SAVED_EVENT} from '../lib/introVideo.js';
import {LOCAL_TRANSLATION_EVENT} from '../lib/localTranslationConfig.js';
import {PREPARED_VOICE_EVENT} from '../lib/speech.js';
import {requestPersistentStorage} from '../lib/persistentStorage.js';
import {notifyUser} from '../lib/notifications.js';
import HsaLoader from './HsaLoader.jsx';

const EVENTS=[VIDEO_SAVED_EVENT,LOCAL_TRANSLATION_EVENT,PREPARED_VOICE_EVENT];
const sizeLabel=mb=>mb>=1000?'1 جيجابايت':mb+' ميجابايت';
/** One button for everything that still needs the internet on this device. */
export default function OfflineEverything(){
 const work=useSyncExternalStore(onOfflineEverything,offlineEverythingState);
 const [missing,setMissing]=useState(null);
 useEffect(()=>{
  let alive=true;
  const read=async()=>{const steps=offlineSteps(),ready=await Promise.all(steps.map(s=>s.ready()));if(alive)setMissing(steps.filter((_,i)=>!ready[i]))};
  read();for(const name of EVENTS)window.addEventListener(name,read);
  return()=>{alive=false;for(const name of EVENTS)window.removeEventListener(name,read)};
 },[work.running]);
 if(!missing)return null;
 const start=async()=>{
  await requestPersistentStorage().catch(()=>{});
  const failed=await prepareEverything();
  notifyUser(failed.length?'لم يكتمل تجهيز: '+failed.map(f=>f.label).join('، ')+'. اضغط الزر مرة أخرى لإكماله.':'كل شيء محفوظ على جهازك ويعمل دون إنترنت.',failed.length?'warning':'success');
 };
 const done=!missing.length&&!work.running;
 return <section className="offline-everything" aria-label="كل شيء دون إنترنت">
  <div><strong>كل شيء دون إنترنت</strong>
   <small role="status">{work.running?'جارٍ تجهيز '+(work.step||'الملفات')+(work.progress===null?'':' '+work.progress+'%')+'. اترك الموقع مفتوحًا.'
    :done?'الموقع والفيديو والمترجم والأصوات محفوظة على جهازك.'
    :'باقي على جهازك: '+missing.map(s=>s.label).join('، ')+'. نحو '+sizeLabel(missing.reduce((sum,s)=>sum+s.size,0))+'، مرة واحدة.'}</small>
   {!work.running&&work.failed.length>0&&!done&&<small role="alert">{work.failed[0].message}</small>}</div>
  {done?<CheckCircle2 size={26} className="is-ok" aria-label="جاهز"/>
   :<button type="button" className="primary-btn" disabled={work.running||navigator.onLine===false} onClick={start}>{work.running?<HsaLoader size={20}/>:<Download size={17}/>} {work.running?'جارٍ التجهيز':'تجهيز كل شيء'}</button>}
 </section>;
}
