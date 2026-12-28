import {useEffect,useState} from 'react';
import {CheckCircle2,CircleAlert,HardDrive} from 'lucide-react';
import {PERSIST_EVENT,requestPersistentStorage,storageStatus} from '../lib/persistentStorage.js';
import {notifyUser} from '../lib/notifications.js';
const shellReady=async()=>'serviceWorker' in navigator&&Boolean((await navigator.serviceWorker.getRegistration())?.active)&&Boolean(await caches.match('/index.html'));
// What this browser really holds: never claims more than it can check.
export default function OfflineStatus(){
 const [state,setState]=useState(null);
 useEffect(()=>{let alive=true;
  const read=()=>Promise.all([storageStatus(),shellReady().catch(()=>false)]).then(([storage,offline])=>{if(alive)setState({...storage,offline});});
  read();window.addEventListener(PERSIST_EVENT,read);navigator.serviceWorker?.addEventListener('controllerchange',read);
  return()=>{alive=false;window.removeEventListener(PERSIST_EVENT,read);navigator.serviceWorker?.removeEventListener('controllerchange',read);};
 },[]);
 if(!state)return null;
 const ask=async()=>{if(await requestPersistentStorage())notifyUser('تم تفعيل التخزين الدائم.','success');
  else notifyUser(/firefox/i.test(navigator.userAgent)?'لم يُسمح بالتخزين الدائم. اضغط «تفعيل» مرة أخرى واختر «سماح» من نافذة فايرفوكس.':'لم يفعّله المتصفح بعد. ثبّت الموقع على جهازك أو أضفه إلى المفضلة ثم أعد المحاولة.','warning');};
 const Mark=({ok})=>ok?<CheckCircle2 size={22} className="is-ok" aria-label="جاهز"/>:<CircleAlert size={22} aria-label="غير مكتمل"/>;
 return <ul className="offline-status">
  <li><Mark ok={state.offline}/><span><strong>الموقع والمناهج</strong><small>{state.offline?'محفوظة على جهازك وتعمل دون إنترنت':'أعد فتح الموقع مع اتصال بالإنترنت ليكتمل الحفظ'}</small></span></li>
  <li><Mark ok={state.persisted}/><span><strong>التخزين الدائم</strong><small>{state.persisted?'مفعّل، ولن يحذف المتصفح بياناتك تلقائيًا':state.supported?'غير مفعّل، وقد يحذف المتصفح بياناتك إذا امتلأ الجهاز':'هذا المتصفح لا يدعمه'}</small></span>{state.supported&&!state.persisted&&<button type="button" className="primary-btn" onClick={ask}>تفعيل</button>}</li>
  {state.used>0&&<li><HardDrive size={22} className="is-ok" aria-hidden="true"/><span><strong>المساحة المستخدمة</strong><small>{Math.max(1,Math.round(state.used/1048576))} ميجابايت على هذا الجهاز</small></span></li>}
 </ul>;
}
