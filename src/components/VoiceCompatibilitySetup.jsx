import {useState,useEffect,useRef} from 'react';
import {Download,Headphones,Play,Square,CheckCircle2} from 'lucide-react';
import {OFFLINE_VOICE_PACKS,OFFLINE_VOICE_EVENT} from '../lib/voiceManifest.js';
import {prepareIndependentVoice,readPreparedVoiceFlags,refreshPreparedVoices,PREPARED_VOICE_EVENT,speakAdaptiveParts,unlockSpeechAudio,voiceTestText} from '../lib/speech.js';
import {notifyUser} from '../lib/notifications.js';
import HsaLoader from './HsaLoader.jsx';
export default function VoiceCompatibilitySetup({languages=['ar','en'],onPrepared}){
 const [busy,setBusy]=useState(''),[ready,setReady]=useState(readPreparedVoiceFlags),[playing,setPlaying]=useState(''),[progress,setProgress]=useState(0),[online,setOnline]=useState(()=>navigator.onLine!==false);
 const cancel=useRef(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;const update=()=>setReady(readPreparedVoiceFlags());const connection=()=>setOnline(navigator.onLine!==false);const report=e=>{if(e.detail?.total)setProgress(Math.min(99,Math.round(e.detail.loaded/e.detail.total*100)));};window.addEventListener(PREPARED_VOICE_EVENT,update);window.addEventListener(OFFLINE_VOICE_EVENT,report);window.addEventListener('online',connection);window.addEventListener('offline',connection);refreshPreparedVoices().catch(()=>{});return()=>{mounted.current=false;window.removeEventListener(PREPARED_VOICE_EVENT,update);window.removeEventListener(OFFLINE_VOICE_EVENT,report);window.removeEventListener('online',connection);window.removeEventListener('offline',connection);cancel.current?.();};},[]);
 const packs=OFFLINE_VOICE_PACKS.filter(v=>languages.includes(v.lang));
 const prepare=async list=>{if(busy||playing||!online)return;setBusy('initial');setProgress(0);try{try{await navigator.storage?.persist?.()}catch{}for(const p of list){if(!mounted.current)return;setBusy(p.id);setProgress(0);await prepareIndependentVoice(p.id);onPrepared?.(p.lang,p.id);}notifyUser('تم حفظ نماذج الأصوات واختبار توليد عينة.','success')}catch(e){notifyUser(e?.message||'تعذّر تجهيز الصوت.','error')}finally{if(mounted.current){setBusy('');setReady(readPreparedVoiceFlags());}}};
 const preview=p=>{if(playing){cancel.current?.();cancel.current=null;setPlaying('');return;}unlockSpeechAudio();setPlaying(p.id);cancel.current=speakAdaptiveParts([{lang:p.lang==='ar'?'ar-SA':'en-US',text:voiceTestText(p.lang)}],1,()=>{},()=>{setPlaying('');cancel.current=null;},e=>{setPlaying('');cancel.current=null;notifyUser(e,'error')},{[p.lang]:p.id},undefined,1,undefined,{strictPreview:true});};
 const light=packs.filter(p=>p.quality!=='studio'),studio=packs.filter(p=>p.quality==='studio');
 const lightMissing=light.filter(p=>!ready[p.id]),studioReady=studio.length>0&&studio.every(p=>ready[p.id]);
 const studioBusy=studio.some(p=>p.id===busy);
 // One download prepares every high-quality voice, so select one per language.
 const prepareStudio=async()=>{await prepare(studio.slice(0,1));const flags=readPreparedVoiceFlags();for(const lang of languages){const pick=studio.find(p=>p.lang===lang&&flags[p.id]);if(pick)onPrepared?.(lang,pick.id);}};
 const card=(p,action)=><section key={p.id} className="hsa-local-voice-card"><div className="hsa-local-header"><span className="hsa-local-avatar">{p.label[0]}</span><span><strong dir="auto">{p.label}</strong><small>{p.accent} · {p.gender==='female'?'نسائي':'رجالي'}</small><small>{ready[p.id]?'مجهّز على الجهاز':'غير محمّل'}</small></span></div>{action}<button type="button" className="outline-btn" disabled={!ready[p.id]||!!busy||!!playing&&playing!==p.id} onClick={()=>preview(p)}>{playing===p.id?<Square size={15}/>:<Play size={15}/>} {playing===p.id?'إيقاف':'تجربة'}</button></section>;
 return <div className="compat-voice-setup">
  <div className="hsa-local-header"><span className="hsa-local-avatar"><Headphones size={17}/></span><span><strong>أصوات بجودة عالية</strong><small>نطق أوضح، نحو 400 ميجابايت. الأنسب للكمبيوتر.</small></span></div>
  <button type="button" className="primary-btn" disabled={!!busy||!!playing||!online||studioReady} onClick={prepareStudio}>{studioBusy?<HsaLoader size={16}/>:studioReady?<CheckCircle2 size={16}/>:<Download size={16}/>} {studioBusy?'جاري التجهيز '+(progress?progress+'%':''):studioReady?'الأصوات العالية جاهزة':'تنزيل الأصوات العالية'}</button>
  <details className="voice-list"><summary>تجربة الأصوات العالية ({studio.length})</summary><div className="voice-new-grid">{studio.map(p=>card(p))}</div></details>
  <details className="voice-list"><summary>أصوات خفيفة للجوال ({light.length})</summary><small>نحو 65 ميجابايت لكل صوت، بالإضافة للمحرك.</small>
  <div className="voice-new-grid">{light.map(p=>card(p,<button type="button" className="outline-btn" disabled={!!busy||!!playing||!online||ready[p.id]} onClick={()=>prepare([p])}>{busy===p.id?<HsaLoader size={15}/>:ready[p.id]?<CheckCircle2 size={15}/>:<Download size={15}/>} {busy===p.id?'جاري التجهيز '+(progress?progress+'%':''):ready[p.id]?'جاهز':'تنزيل الصوت'}</button>))}</div>
  {lightMissing.length>1&&<button type="button" className="outline-btn" disabled={!!busy||!!playing||!online} onClick={()=>prepare(lightMissing)}><Download size={16}/> تجهيز الأصوات الخفيفة</button>}</details>
  <small>لا تُرسل نصوص المناهج إلى مزوّد الصوت. النطق الآلي يحتاج مراجعة المصطلحات المتخصصة. الأصوات العالية من <a href="https://huggingface.co/Supertone/supertonic-3" target="_blank" rel="noreferrer">Supertonic 3</a> وتُستخدم وفق <a href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE" target="_blank" rel="noreferrer">رخصتها وقيود الاستخدام</a>.</small>
 </div>;
}
