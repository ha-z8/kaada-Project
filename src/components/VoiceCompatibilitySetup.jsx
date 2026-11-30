import {useState} from 'react';
import {Download,Headphones} from 'lucide-react';
import {prepareIndependentVoice,readPreparedVoiceFlags} from '../lib/speech.js';
import {notifyUser} from '../lib/notifications.js';
import HsaLoader from './HsaLoader.jsx';
export default function VoiceCompatibilitySetup({languages=['en'],onPrepared}){
 const [busy,setBusy]=useState(''),[confirm,setConfirm]=useState(''),[ready,setReady]=useState(readPreparedVoiceFlags);
 const prepare=async lang=>{if(busy)return;setConfirm('');setBusy(lang);try{const id=await prepareIndependentVoice(lang);setReady(readPreparedVoiceFlags());onPrepared?.(lang,id);notifyUser('تم تجهيز الصوت الإنجليزي واجتاز اختبار التوليد. جرّبه من المشغل.','success')}catch(e){setReady(readPreparedVoiceFlags());notifyUser(e?.message||'تعذّر تجهيز الصوت.','error')}finally{setBusy('')}};
 if(!languages.includes('en'))return null;
 return <div className="compat-voice-setup"><strong><Headphones size={15}/> Noah — صوت إنجليزي محلي</strong>{['en'].map(lang=><button key={lang} className="outline-btn" disabled={!!busy} onClick={()=>setConfirm(lang)}>{busy===lang?<HsaLoader size={17}/>:<Download size={15}/>} {ready[lang]?'إعادة تجهيز الصوت':'تجهيز الصوت'} {lang==='ar'?'العربي':'الإنجليزي'}</button>)}{confirm&&<div className="compat-voice-confirm" role="dialog" aria-label="تأكيد تجهيز الصوت"><p>يُحفظ نموذج Noah وملفات التشغيل على جهازك. يتم اختبار توليد الصوت قبل إتاحته للقراءة دون اتصال. قد يتطلب التنزيل نحو 64 ميجابايت بالإضافة إلى ملفات التشغيل.</p><button className="primary-btn" onClick={()=>prepare(confirm)}>تأكيد التنزيل</button><button className="outline-btn" onClick={()=>setConfirm('')}>إلغاء</button></div>}</div>;
}
