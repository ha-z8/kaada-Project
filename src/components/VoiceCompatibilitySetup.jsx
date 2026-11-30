import {useState,useEffect,useRef} from 'react';
import {Download,Headphones,Play,Square} from 'lucide-react';
import {prepareIndependentVoice,readPreparedVoiceFlags,PREPARED_VOICE_EVENT,speakAdaptiveParts,unlockSpeechAudio} from '../lib/speech.js';
import {notifyUser} from '../lib/notifications.js';
import HsaLoader from './HsaLoader.jsx';
export default function VoiceCompatibilitySetup({languages=['en'],onPrepared}){
 const [busy,setBusy]=useState(''),[confirm,setConfirm]=useState(false),[ready,setReady]=useState(readPreparedVoiceFlags),[playing,setPlaying]=useState(false);
 const cancel=useRef(null);
 useEffect(()=>{const update=()=>setReady(readPreparedVoiceFlags());window.addEventListener(PREPARED_VOICE_EVENT,update);return()=>{window.removeEventListener(PREPARED_VOICE_EVENT,update);cancel.current?.();};},[]);
 const prepare=async()=>{if(busy)return;setConfirm(false);setBusy('en');try{const id=await prepareIndependentVoice('en');setReady(readPreparedVoiceFlags());onPrepared?.('en',id);notifyUser('تم تجهيز Noah. اضغط تجربة الصوت للتأكد من سماعه.','success')}catch(e){setReady(readPreparedVoiceFlags());notifyUser(e?.message||'تعذّر تجهيز الصوت.','error')}finally{setBusy('')}};
 const preview=()=>{
  if(playing){cancel.current?.();cancel.current=null;setPlaying(false);return;}
  unlockSpeechAudio();setPlaying(true);
  cancel.current=speakAdaptiveParts([{lang:'en-GB',text:'The objective function identifies the optimal solution.'}],1,()=>{},()=>{setPlaying(false);cancel.current=null;notifyUser('اكتمل تشغيل Noah المحلي.','success')},error=>{setPlaying(false);cancel.current=null;notifyUser(error,'error')},{en:'compat:en:independent'},undefined,1,undefined,{strictPreview:true});
 };
 if(!languages.includes('en'))return null;
 return <div className="compat-voice-setup"><div className="hsa-local-header"><span className="hsa-local-avatar">N</span><span><strong>Noah</strong><small>{ready.en?'مجهّز على الجهاز':'صوت بريطاني · يحتاج تجهيزًا أوليًا'}</small></span></div><button className={ready.en?'outline-btn':'primary-btn'} disabled={!!busy||playing||navigator.onLine===false} onClick={()=>setConfirm(true)}>{busy?<HsaLoader size={17}/>:<Download size={15}/>} {ready.en?'إعادة تجهيز الصوت':'تجهيز الصوت'} الإنجليزي</button>{ready.en&&<button className="outline-btn" disabled={!!busy} onClick={preview}>{playing?<Square size={15}/>:<Play size={15}/>} {playing?'إيقاف تجربة Noah':'تجربة Noah المحلي'}</button>}{confirm&&<div className="compat-voice-confirm" role="dialog" aria-label="تأكيد تجهيز الصوت"><p>يُحفظ نموذج Noah وملفات التشغيل على جهازك. قد يتطلب التنزيل نحو 64 ميجابايت بالإضافة إلى ملفات التشغيل.</p><button className="primary-btn" onClick={prepare}>تأكيد التنزيل</button><button className="outline-btn" onClick={()=>setConfirm(false)}>إلغاء</button></div>}</div>;
}
