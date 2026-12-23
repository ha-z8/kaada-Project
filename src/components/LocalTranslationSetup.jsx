import {useState,useEffect} from 'react';
import {Languages,Download} from 'lucide-react';
import {notifyUser} from '../lib/notifications.js';
import {localTranslationReady,prepareLocalTranslation} from '../lib/localTranslation.js';
import {LOCAL_TRANSLATION_EVENT} from '../lib/localTranslationConfig.js';
import HsaLoader from './HsaLoader.jsx';
export default function LocalTranslationSetup(){
 const [ready,setReady]=useState(false),[stage,setStage]=useState(''),[confirm,setConfirm]=useState(false);
 useEffect(()=>{let alive=true;const update=()=>localTranslationReady().then(r=>{if(alive)setReady(r)});update();window.addEventListener(LOCAL_TRANSLATION_EVENT,update);return()=>{alive=false;window.removeEventListener(LOCAL_TRANSLATION_EVENT,update)}},[]);
 const prepare=async()=>{if(stage)return;setConfirm(false);setStage('runtime');try{try{await navigator.storage?.persist?.()}catch{}await prepareLocalTranslation(setStage);setReady(true);notifyUser('تم تجهيز الترجمة المحلية واختبارها.','success')}catch(e){setReady(false);notifyUser(e?.message||'تعذّر تجهيز المترجم.','error')}finally{setStage('')}};
 return <div className="compat-voice-setup"><div className="hsa-local-header"><span className="hsa-local-avatar"><Languages size={17}/></span><span><strong>المترجم المحلي</strong><small>{ready?'مجهّز على الجهاز':'الإنجليزية إلى العربية · يحتاج تجهيزًا'}</small></span></div><button className={ready?'outline-btn':'primary-btn'} disabled={!!stage||navigator.onLine===false} onClick={()=>setConfirm(v=>!v)}>{stage?<HsaLoader size={17}/>:<Download size={15}/>} {stage?({runtime:'تجهيز المحرك',model:'تنزيل نموذج الترجمة',verify:'اختبار الترجمة المحلية'}[stage]):ready?'المترجم جاهز · إعادة التحقق':'تجهيز الترجمة المحلية'}</button>{confirm&&<div className="compat-voice-confirm"><p>تنزيل مرة واحدة لمترجم إنجليزي–عربي يعمل داخل الجهاز دون إرسال نصوصك للخادم. يحتاج نحو 200–300 ميجابايت ومساحة إضافية أثناء التهيئة. الترجمة آلية وقد تحتاج مراجعة.</p><button className="primary-btn" onClick={prepare}>تأكيد التنزيل</button><button className="outline-btn" onClick={()=>setConfirm(false)}>إلغاء</button></div>}</div>
}
