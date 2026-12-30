import {useEffect,useState} from 'react';
import {Download,X} from 'lucide-react';
import {hasInstallPrompt,installAnswer,isAppInstalled,installFromBrowser,installationGuide,installsByHand,rememberInstallAnswer,PWA_INSTALL_EVENT} from '../lib/pwaInstall.js';

function useInstall(){
 const read=()=>({installed:isAppInstalled()||installAnswer()==='installed',answer:installAnswer(),available:hasInstallPrompt()});
 const [state,setState]=useState(read),[guide,setGuide]=useState(false);
 useEffect(()=>{const update=()=>setState(read());window.addEventListener(PWA_INSTALL_EVENT,update);update();return()=>window.removeEventListener(PWA_INSTALL_EVENT,update);},[]);
 const install=async()=>{
  if(!state.available){setGuide(true);return;}
  try{if(await installFromBrowser()==='dismissed')rememberInstallAnswer('declined');}catch{setGuide(true);}
 };
 return {...state,guide,install};
}
/** Asks once in a small card, then never again after installing or declining. */
export function InstallOffer(){
 const {installed,answer,available,guide,install}=useInstall();
 const [waited,setWaited]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setWaited(true),4000);return()=>clearTimeout(timer)},[]);
 if(!waited||installed||answer||!available&&!guide&&!installsByHand())return null;
 const decline=()=>rememberInstallAnswer('declined');
 return <aside className="install-offer" dir="rtl" aria-label="تثبيت التطبيق">
  <img src="/hsa-icon-192.png" alt="" width="40" height="40"/>
  <p role="status">{guide?installationGuide():'ثبّت الموقع كتطبيق على جهازك؟'}</p>
  {guide?<button type="button" className="icon-btn" onClick={decline} aria-label="إغلاق"><X size={18}/></button>
   :<><button type="button" className="primary-btn" onClick={install}>تثبيت</button><button type="button" className="install-later" onClick={decline}>ليس الآن</button></>}
 </aside>;
}
/** Stays in the storage window for anyone who declined and changed their mind. */
export default function InstallStudyApp(){
 const {installed,guide,install}=useInstall();
 if(installed)return null;
 return <div className="study-install">{guide?<p role="status">{installationGuide()}</p>:<button className="outline-btn" type="button" onClick={install}><Download size={16}/> تثبيت التطبيق</button>}</div>;
}
