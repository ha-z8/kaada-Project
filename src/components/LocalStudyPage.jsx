import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ChevronLeft,ChevronRight,ClipboardList,Download,FileText,Languages,Pause,Play,Square,Trash2,Upload} from 'lucide-react';
import {extractText,extractPdfStudy,splitIntoSections,supportedImportType} from '../lib/import.js';
import {createDeviceCourse,listDeviceCourses,readDeviceParts,readDeviceFile,saveDevicePart,removeDeviceCourse,localTranslationResult} from '../lib/deviceStudy.js';
import {localTranslationReady,translateLocally,releaseLocalTranslator} from '../lib/localTranslation.js';
import {sourceLanguage,speechParts,speakAdaptiveParts,pauseSpeech,resumeSpeech,stopSpeech,unlockSpeechAudio,offlineSpeechChunks,fixedVoiceId} from '../lib/speech.js';
import {cleanVoiceText} from '../lib/voiceText.js';
import {OFFLINE_VOICE_PACKS} from '../lib/voiceManifest.js';
import {notifyUser} from '../lib/notifications.js';
import LocalTranslationSetup from './LocalTranslationSetup.jsx';
import VoiceCompatibilitySetup from './VoiceCompatibilitySetup.jsx';
import QuizStudio from './QuizStudio.jsx';
import {MARK_TYPES} from '../lib/documentReader.js';
const plan=(p,track)=>speechParts({content_en:p.source,content_ar:p.translation},track,'read');
export default function LocalStudyPage({library,isStaff=false,voices,onVoiceChange,speed=1,volume=1}){
 const [docs,setDocs]=useState([]),[doc,setDoc]=useState(null),[parts,setParts]=useState([]),[position,setPosition]=useState(0),[track,setTrack]=useState('mixed'),[busy,setBusy]=useState(''),[progress,setProgress]=useState(null),[error,setError]=useState(''),[playing,setPlaying]=useState(''),[edit,setEdit]=useState(null),[remove,setRemove]=useState(false),[copyId,setCopyId]=useState(''),[continuous,setContinuous]=useState(true);
 const [quiz,setQuiz]=useState(false),quizSections=useMemo(()=>parts.map(p=>({position:p.index,source_page:p.page??null,content_en:p.source,content_ar:p.translation})),[parts]);
 const aborted=useRef(false),mounted=useRef(true),cancel=useRef(null),job=useRef(false),playToken=useRef(0);
 const tell=e=>{if(mounted.current)setError(e?.message||String(e));};
 const refresh=async()=>{const next=await listDeviceCourses();if(mounted.current)setDocs(next);};
 const halt=()=>{playToken.current++;cancel.current?.();cancel.current=null;stopSpeech();setPlaying('');};
 useEffect(()=>{mounted.current=true;refresh().catch(tell);return()=>{mounted.current=false;aborted.current=true;playToken.current++;cancel.current?.();stopSpeech();};},[]);
 const open=async d=>{halt();setError('');setEdit(null);try{const p=await readDeviceParts(d.id);if(!mounted.current)return;setDoc(d);setParts(p);setPosition(0);setRemove(false);setProgress(null);}catch(e){tell(e);}};
 const run=async(label,fn)=>{if(job.current)return;job.current=true;aborted.current=false;setBusy(label);setError('');setProgress(null);try{try{await navigator.storage?.persist?.()}catch{}await fn();}catch(e){tell(e);}finally{job.current=false;releaseLocalTranslator();if(mounted.current)setBusy('');}};
 const add=async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;await run('استيراد المنهج',async()=>{
  if(file.size>30*1024*1024)throw Error('الحد الأقصى للملف 30 ميجابايت.');
  const pdf=supportedImportType(file)==='pdf'?await extractPdfStudy(file):null;
  const extracted=pdf?pdf.sections.map(s=>({source:s.text,page:s.page})):splitIntoSections(await extractText(file)).map(source=>({source}));
  if(!extracted.length)throw Error('لا يوجد نص قابل للاستخراج. تحتاج الملفات المصورة إلى OCR أولًا.');
  if(pdf?.unreadable.length)notifyUser('بعض صفحات PDF مصورة دون نص: '+pdf.unreadable.join('، '),'warning');
  const d=await createDeviceCourse(file.name.replace(/\.[^.]+$/,''),extracted,file);
  await refresh();if(mounted.current)await open(d);
 });};
 const copy=()=>run('حفظ نسخة محلية',async()=>{
  const lesson=library.lessons.find(l=>l.id===copyId&&(!isStaff||l.is_published===true));
  if(!lesson)throw Error('اختر منهجًا منشورًا.');
  const source=library.sections.filter(s=>s.lesson_id===lesson.id).sort((a,b)=>a.position-b.position).map(s=>({source:s.content_en,translation:s.content_ar,reviewed:!!s.translation_reviewed_at,page:s.source_page}));
  const d=await createDeviceCourse(lesson.title,source);await refresh();if(mounted.current)await open(d);
 });
 const current=parts[position],count=parts.filter(p=>p.translation||sourceLanguage(p.source)==='ar').length;
 const reflect=p=>{if(mounted.current)setParts(old=>old.map(x=>x.index===p.index?p:x));};
 const translate=()=>run('ترجمة المنهج',async()=>{
  halt();if(!await localTranslationReady())throw Error('جهّز المترجم المحلي مرة واحدة من إعدادات الجهاز.');
  let done=0,failed=0;const target=parts.filter(p=>!p.translation&&sourceLanguage(p.source)==='en');
  for(const p of target){if(aborted.current)return;try{const result=await translateLocally(p.source);if(!result)throw Error('لم تصل ترجمة.');const next=localTranslationResult(p,result);await saveDevicePart(doc.id,next);reflect(next);}catch(e){failed++;const next={...p,status:'error',error:e?.message||'تعذرت الترجمة'};await saveDevicePart(doc.id,next);reflect(next);}if(mounted.current)setProgress({done:++done,total:target.length});}
  if(failed)throw Error('تعذرت ترجمة '+failed+' مقطع. النتائج المكتملة محفوظة. اختر إكمال الترجمة للمحاولة لاحقًا.');
  notifyUser('اكتملت معالجة المقاطع. راجع الترجمة والأرقام قبل اعتمادها.','success');
 });
 const prepareAudio=()=>run('تجهيز الصوت',async()=>{
  halt();const engine=await import('../lib/offlineVoice.js');
  if(track==='mixed'&&parts.some(p=>sourceLanguage(p.source)==='en'&&!p.translation))throw Error('أكمل ترجمة المقاطع الإنجليزية قبل تجهيز الصوت المزدوج.');
  const queue=offlineSpeechChunks(parts.flatMap(p=>plan(p,track)));
  if(!queue.length)throw Error('لا يوجد نص جاهز لهذا المسار.');
  const selected=Object.fromEntries(['ar','en'].map(l=>[l,fixedVoiceId(l,voices[l])]));
  for(const lang of new Set(queue.map(q=>q.lang.slice(0,2))))if(!await engine.storedIndependentVoiceReady(selected[lang]))throw Error('جهّز الصوت المحدد أولًا.');
  let done=0;try{for(const q of queue){if(aborted.current)return;await engine.synthesizeOfflineVoice(cleanVoiceText(q.text),selected[q.lang.slice(0,2)],{offlineOnly:true,cacheScope:doc.id});if(mounted.current)setProgress({done:++done,total:queue.length});}}finally{engine.releaseIndependentInference();}
  notifyUser('تم تجهيز وحفظ الصوت لهذا المسار والصوتين المختارين.','success');
 });
 const play=()=>{
  if(playing==='playing'){pauseSpeech();setPlaying('paused');return;}
  if(playing==='paused'){resumeSpeech();setPlaying('playing');return;}
  if(playing==='starting'||!current)return;
  unlockSpeechAudio();setError('');const token=++playToken.current;
  const playPart=i=>{
   if(token!==playToken.current||!mounted.current)return;
   if(i>=parts.length){setPlaying('');cancel.current=null;return;}
   const queue=plan(parts[i],track);
   if(!queue.length){setPlaying('');cancel.current=null;tell('المقطع '+(i+1)+' غير جاهز باللغة المحددة. أكمل الترجمة أو اختر لغة أخرى.');return;}
   setPosition(i);setPlaying('starting');
   cancel.current=speakAdaptiveParts(queue,speed,()=>{if(token===playToken.current)setPlaying('playing');},()=>{
    if(token!==playToken.current)return;
    if(continuous&&i+1<parts.length)playPart(i+1);else{setPlaying('');cancel.current=null;}
   },e=>{if(token===playToken.current){setPlaying('');cancel.current=null;tell(e);}},voices,undefined,volume,undefined,{cacheScope:doc.id});
  };
  playPart(position);
 };

 const saveEdit=()=>run('حفظ الترجمة',async()=>{const text=edit.trim();if(!text)throw Error('اكتب الترجمة أولًا.');const next={...localTranslationResult(current,text),reviewed:true,status:'manual'};await saveDevicePart(doc.id,next);reflect(next);setEdit(null);});
 const download=()=>run('فتح الملف',async()=>{const bytes=await readDeviceFile(doc.id);if(!(bytes instanceof ArrayBuffer))throw Error('الملف الأصلي غير متوفر.');const url=URL.createObjectURL(new Blob([bytes],{type:doc.fileType||'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download=doc.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});
 const deleteDoc=()=>run('حذف المنهج',async()=>{halt();const engine=await import('../lib/offlineVoice.js');await engine.clearGeneratedAudio(doc.id);await removeDeviceCourse(doc.id);setDoc(null);setParts([]);setRemove(false);await refresh();});
 const upload=<label className="primary-btn device-upload"><Upload size={18}/> رفع ملف<input type="file" accept=".pdf,.docx,.txt,.md,.markdown" disabled={!!busy} onChange={add}/></label>;
 const status=<>{error&&<p className="device-error" role="alert">{error}</p>}
  {busy&&<div className="device-job" role="status"><strong>{busy}{progress?' '+progress.done+' / '+progress.total:''}</strong>{progress&&<progress value={progress.done} max={progress.total||1}/>}<button type="button" className="outline-btn" onClick={()=>{aborted.current=true}}>إيقاف بعد المقطع الحالي</button></div>}</>;
 if(!doc)return <section className="device-study" dir="rtl">
  <header className="page-head"><div><h1>ملفاتي</h1><p>ارفع ملف PDF أو Word أو نص، واقرأه مترجمًا ومسموعًا مع اختبار. يبقى الملف على جهازك.</p></div>{upload}</header>
  {status}
  {docs.length>0&&<div className="device-library">{docs.map(d=><button disabled={!!busy} type="button" onClick={()=>open(d)} key={d.id} className="device-course"><FileText size={22}/><span><strong dir="auto">{d.title}</strong><small>{d.count} مقطع</small></span><ChevronLeft size={20}/></button>)}</div>}
  <details className="plain-details"><summary>نسخ شابتر من المكتبة إلى ملفاتي</summary><select aria-label="اختر المنهج المنشور" value={copyId} onChange={e=>setCopyId(e.target.value)}><option value="">اختر الشابتر</option>{library.lessons.filter(l=>!isStaff||l.is_published===true).map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select><button type="button" className="outline-btn" disabled={!copyId||!!busy} onClick={copy}>حفظ نسخة محلية</button></details>
  <details className="plain-details"><summary>إعداد الجهاز: المترجم والأصوات</summary><LocalTranslationSetup/><VoiceCompatibilitySetup/></details>
 </section>;
 const complete=count===parts.length;
 return <section className="device-study device-reader" dir="rtl">
  <header className="page-head"><button type="button" className="icon-btn" disabled={!!busy} aria-label="كل الملفات" title="كل الملفات" onClick={()=>{halt();setDoc(null);setEdit(null);setError('');}}><ArrowRight size={22}/></button><h2 dir="auto">{doc.title}</h2>
   <button type="button" className="outline-btn" disabled={!!busy||!parts.length} onClick={()=>{halt();setQuiz(true)}}><ClipboardList size={18}/> الاختبار الذكي</button></header>
  {status}
  {quiz&&<QuizStudio lesson={doc} sections={quizSections} marks={[]} categories={MARK_TYPES} scope={'device:'+doc.id} start="chapter" voices={voices} speed={speed} volume={volume} onClose={()=>setQuiz(false)}/>}
  {!complete&&!busy&&<div className="device-translate"><span>{count} من {parts.length} مقطع مترجم</span><button type="button" className="outline-btn" disabled={!!playing} onClick={translate}><Languages size={18}/> إكمال الترجمة</button></div>}
  {current&&<article className="reading-paper device-passage">
   <p dir="auto">{current.source}</p>
   {edit!==null?<div className="reading-translation"><textarea rows={5} aria-label="الترجمة العربية" value={edit} onChange={e=>setEdit(e.target.value)}/><div className="device-actions"><button type="button" className="primary-btn" disabled={!!busy} onClick={saveEdit}>حفظ التصحيح</button><button type="button" className="outline-btn" onClick={()=>setEdit(null)}>إلغاء</button></div></div>
   :sourceLanguage(current.source)!=='ar'&&<div className="reading-translation"><p>{current.translation||'لم تترجم هذه الفقرة بعد.'}</p>{current.status==='machine'&&<small>ترجمة آلية تحتاج مراجعة</small>}{current.warnings?.map(w=><small className="device-error" key={w}>{w}</small>)}{current.error&&<small className="device-error">{current.error}</small>}<button type="button" className="text-btn" disabled={!!busy||!!playing} onClick={()=>setEdit(current.translation||'')}>تعديل الترجمة</button></div>}
  </article>}
  <details className="plain-details"><summary>إعدادات الملف</summary>
   {['ar','en'].map(lang=><label key={lang}>{lang==='ar'?'الصوت العربي':'الصوت الإنجليزي'}<select disabled={!!busy||!!playing} value={fixedVoiceId(lang,voices[lang])} onChange={e=>onVoiceChange(lang,e.target.value)}>{OFFLINE_VOICE_PACKS.filter(p=>p.lang===lang).map(p=><option key={p.id} value={p.id}>{p.label}{p.quality==='studio'?' (جودة عالية)':''}</option>)}</select></label>)}
   <label className="hsa-switch-row"><input type="checkbox" checked={continuous} disabled={!!playing||!!busy} onChange={e=>setContinuous(e.target.checked)}/><span>انتقل للمقطع التالي تلقائيًا</span></label>
   <div className="device-actions"><button type="button" className="outline-btn" disabled={!!busy||!!playing} onClick={prepareAudio}><Download size={18}/> حفظ صوت المنهج</button>{doc.fileName&&<button type="button" className="outline-btn" disabled={!!busy} onClick={download}><Download size={18}/> تنزيل الملف الأصلي</button>}<button type="button" className="outline-btn danger-btn" disabled={!!busy} onClick={()=>setRemove(v=>!v)}><Trash2 size={18}/> حذف المنهج</button></div>
   {remove&&<div className="device-error">حذف هذا المنهج وملفاته وترجماته وأصواته نهائيًا من الجهاز؟ <button type="button" className="outline-btn danger-btn" disabled={!!busy} onClick={deleteDoc}>تأكيد الحذف</button> <button type="button" className="outline-btn" onClick={()=>setRemove(false)}>إلغاء</button></div>}
  </details>
  {current&&<div className="document-reader-dock" aria-label="التنقل والاستماع"><div className="document-dock-navigation"><button type="button" className="outline-btn" disabled={position===0||!!busy} onClick={()=>{halt();setEdit(null);setPosition(i=>i-1)}}><ChevronRight size={18}/><span>السابقة</span></button><span className="dock-position">{position+1} / {parts.length}</span><button type="button" className="outline-btn" disabled={position===parts.length-1||!!busy} onClick={()=>{halt();setEdit(null);setPosition(i=>i+1)}}><span>التالية</span><ChevronLeft size={18}/></button></div>
   <div className="document-dock-audio"><select aria-label="لغة القراءة" value={track} disabled={!!busy||!!playing} onChange={e=>setTrack(e.target.value)}><option value="mixed">إنجليزي ثم عربي</option><option value="ar">العربية</option><option value="en">الإنجليزية</option></select><button type="button" className="primary-btn" disabled={!!busy||!plan(current,track).length||playing==='starting'} onClick={play}>{playing==='playing'?<Pause size={18}/>:<Play size={18}/>} {playing==='playing'?'إيقاف مؤقت':playing==='starting'?'توليد الصوت…':playing==='paused'?'متابعة':'استماع'}</button>{playing&&<button type="button" className="icon-btn" aria-label="إيقاف" onClick={halt}><Square size={18}/></button>}</div></div>}
 </section>;
}
