import {useState,useEffect,useRef} from 'react';
import {Download,Play,Square,Check} from 'lucide-react';
import {prepareIndependentVoice,readPreparedVoiceFlags,PREPARED_VOICE_EVENT,speakAdaptiveParts,unlockSpeechAudio} from '../lib/speech.js';
import {notifyUser} from '../lib/notifications.js';
import HsaLoader from './HsaLoader.jsx';
const choices={ar:{name:'كريم',letter:'ك',language:'العربي',locale:'ar-JO',description:'صوت رجالي عربي · نموذج أردني',sample:'تساعد بحوث العمليات على اتخاذ القرارات. النموذج الرياضي يحدد الحل الأمثل.'},en:{name:'Noah',letter:'N',language:'الإنجليزي',locale:'en-GB',description:'صوت رجالي بريطاني',sample:'The objective function identifies the optimal solution.'}};
export default function VoiceCompatibilitySetup({languages=['ar','en'],onPrepared,selected={},onBeforePreview,onPreview,previewing='',disabled=false}){
 const [busy,setBusy]=useState(''),[confirm,setConfirm]=useState(''),[ready,setReady]=useState(readPreparedVoiceFlags),[playing,setPlaying]=useState('');
 const [online,setOnline]=useState(()=>navigator.onLine!==false);
 const cancel=useRef(null);
 useEffect(()=>{const update=()=>setReady(readPreparedVoiceFlags());const connection=()=>setOnline(navigator.onLine!==false);window.addEventListener(PREPARED_VOICE_EVENT,update);window.addEventListener('online',connection);window.addEventListener('offline',connection);return()=>{window.removeEventListener(PREPARED_VOICE_EVENT,update);window.removeEventListener('online',connection);window.removeEventListener('offline',connection);cancel.current?.();};},[]);
 const prepare=async lang=>{if(busy||playing||!online||disabled)return;setConfirm('');setBusy(lang);try{const id=await prepareIndependentVoice(lang);setReady(readPreparedVoiceFlags());onPrepared?.(lang,id);notifyUser('تم تجهيز '+choices[lang].name+'. اضغط تجربة الصوت للتأكد من سماعه.','success')}catch(e){setReady(readPreparedVoiceFlags());notifyUser(e?.message||'تعذّر تجهيز الصوت.','error')}finally{setBusy('')}};
 const preview=lang=>{
  if(onPreview){if(!disabled)onPreview(lang,'compat:'+lang+':independent');return;}
  if(playing){cancel.current?.();cancel.current=null;setPlaying('');return;}
  if(disabled)return;onBeforePreview?.();unlockSpeechAudio();setPlaying(lang);
  cancel.current=speakAdaptiveParts([{lang:choices[lang].locale,text:choices[lang].sample}],1,()=>{},()=>{setPlaying('');cancel.current=null;notifyUser('اكتمل تشغيل '+choices[lang].name+' المحلي.','success')},error=>{setPlaying('');cancel.current=null;notifyUser(error,'error')},{[lang]:'compat:'+lang+':independent'},undefined,1,undefined,{strictPreview:true});
 };
 const active=onPreview?languages.find(lang=>previewing===lang+':compat:'+lang+':independent')||'':playing;
 return <div className="compat-voice-setup"><small className="hsa-help">تُنزّل ملفات الصوت مرة واحدة. جرّب النطق قبل الاعتماد عليه؛ يمكن تغيير الصوت دون حذف النموذج.</small>{languages.filter(lang=>choices[lang]).map(lang=>{const c=choices[lang];return <section key={lang} className="hsa-local-voice-card"><div className="hsa-local-header"><span className="hsa-local-avatar">{c.letter}</span><span><strong>{c.name}</strong><small>{ready[lang]?'مجهّز على الجهاز':c.description+' · يحتاج تجهيزًا'}</small></span></div>
 <button className={ready[lang]?'outline-btn':'primary-btn'} disabled={disabled||!!busy||!!active||!online} onClick={()=>setConfirm(lang)}>{busy===lang?<HsaLoader size={17}/>:<Download size={15}/>} {ready[lang]?'إعادة تجهيز الصوت':'تجهيز الصوت'} {c.language}</button>
 {ready[lang]&&<button type="button" className="outline-btn hsa-local-select" aria-pressed={selected[lang]==='compat:'+lang+':independent'} disabled={disabled||!!busy||!!active} onClick={()=>onPrepared?.(lang,'compat:'+lang+':independent')}>{selected[lang]==='compat:'+lang+':independent'?<><Check size={15}/> الصوت المختار</>:'اختيار '+c.name}</button>}
 {ready[lang]&&<button className="outline-btn" disabled={disabled||!!busy||!!active&&active!==lang} onClick={()=>preview(lang)}>{active===lang?<Square size={15} fill="currentColor"/>:<Play size={15}/>} {active===lang?'إيقاف تجربة '+c.name:'تجربة '+c.name+' المحلي'}</button>}
 {confirm===lang&&<div className="compat-voice-confirm" role="dialog" aria-label="تأكيد تجهيز الصوت"><p>يُحفظ نموذج {c.name} وملفات التشغيل على جهازك. قد يتطلب التنزيل نحو 64 ميجابايت بالإضافة إلى ملفات التشغيل. لا يُعد نجاح التجهيز ضمانًا لصحة نطق كل كلمة.</p><button className="primary-btn" onClick={()=>prepare(lang)}>تأكيد التنزيل</button><button className="outline-btn" onClick={()=>setConfirm('')}>إلغاء</button></div>}
 </section>})}</div>;
}
