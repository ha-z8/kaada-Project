import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Play,X} from 'lucide-react';
import VideoPlayer from './VideoPlayer.jsx';
import {INTRO_VIDEO,downloadIntroVideo,savedIntroVideo} from '../lib/introVideo.js';

function IntroVideoDialog({onClose}){
 const ref=useRef(null);
 const [src,setSrc]=useState('');
 const [status,setStatus]=useState('');
 const [progress,setProgress]=useState(0);
 // Layout effect: the dialog must close while still in the page, or focus is lost.
 useLayoutEffect(()=>{
  const dialog=ref.current,overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  dialog.showModal();
  return()=>{dialog.close();document.body.style.overflow=overflow};
 },[]);
 useEffect(()=>{
  let alive=true;
  savedIntroVideo().then(blob=>{if(alive)setSrc(blob?URL.createObjectURL(blob):INTRO_VIDEO.src)});
  return()=>{alive=false};
 },[]);
 useEffect(()=>{
  if(status!=='downloading')return undefined;
  const controller=new AbortController();
  downloadIntroVideo(controller.signal,setProgress).then(blob=>{
   if(controller.signal.aborted)return;
   setSrc(URL.createObjectURL(blob));setStatus('downloaded');
  }).catch(()=>{if(!controller.signal.aborted)setStatus('failed')});
  return()=>controller.abort();
 },[status]);
 useEffect(()=>()=>{if(src.startsWith('blob:'))URL.revokeObjectURL(src)},[src]);
 return createPortal(
  <dialog ref={ref} className="team-image-lightbox-backdrop intro-video-dialog" aria-label="الفيديو التعريفي" dir="rtl"
   onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
   <button type="button" className="team-image-lightbox-close" onClick={onClose} aria-label="إغلاق الفيديو" title="إغلاق الفيديو"><X size={22}/></button>
   {status==='failed'
    ?<p className="intro-video-error" role="alert">تعذّر تشغيل الفيديو. اتصل بالإنترنت مرة واحدة ليُحفظ على جهازك، ثم افتحه من جديد.</p>
    :<VideoPlayer src={status==='downloading'||!src?undefined:src} poster={INTRO_VIDEO.poster} width={INTRO_VIDEO.width} height={INTRO_VIDEO.height}
      label="الفيديو التعريفي" downloading={status==='downloading'} progress={progress} onClose={onClose}
      onError={()=>setStatus(current=>current?'failed':'downloading')}/>}
  </dialog>,
  document.body
 );
}
/** Poster card. Plays the copy saved on the device, or streams it, and stops when it is closed. */
export default function IntroVideo({open,onOpen,onClose}){
 return <section className="about-section intro-video-card" aria-labelledby="about-video">
  <button type="button" className="intro-video-poster" onClick={onOpen} aria-label="تشغيل الفيديو التعريفي">
   <img src={INTRO_VIDEO.poster} width={INTRO_VIDEO.width} height={INTRO_VIDEO.height} alt="" decoding="async"/>
   <span className="intro-video-play" aria-hidden="true"><Play size={30} fill="currentColor"/></span>
   <span className="intro-video-time" dir="ltr" aria-hidden="true">{INTRO_VIDEO.duration}</span>
  </button>
  <div className="intro-video-text">
   <h2 id="about-video">شاهد المنصة في دقيقتين</h2>
   <p>جولة سريعة داخل الموقع: فتح المنهج الأصلي، وقراءة النص مع ترجمته، والاستماع، وتحديد الفقرات، ثم الاختبار ومراجعة النتيجة.</p>
   <button type="button" className="primary-btn" onClick={onOpen}><Play size={17}/> شاهد الفيديو</button>
  </div>
  {open&&<IntroVideoDialog onClose={onClose}/>}
 </section>;
}
