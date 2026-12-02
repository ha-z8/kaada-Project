import {useEffect,useRef,useState} from 'react';
import {Star,Plus,Trash2,Printer,RefreshCw,Eye,EyeOff,Send,CheckCircle2,ClipboardList,ChevronUp,ChevronDown,MessageSquare,ArrowLeft,ShieldCheck,Heart,Check,LoaderCircle,Sparkles,CalendarDays,Search,ChevronLeft,ChevronRight,Inbox} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
import {feedbackReport,fmt,normalizeFeedbackDraft,feedbackPatchMatches,feedbackDraftError,filterIndividualFeedback,feedbackReportHighlights} from '../lib/siteFeedback.js';
import {isOfflineNetworkError} from '../lib/offlineSync.js';
import {readServerFeedbackForm as loadFeedbackForm,getFeedbackDraft,saveFeedbackDraft,clearFeedbackDraft,getFeedbackSubmission,queueFeedback,syncFeedbackQueue,listFeedbackSubmissions,discardBlockedFeedback,FEEDBACK_SYNC_EVENT,readStaffFeedback,saveStaffFeedback,readStaffFeedbackDraft,saveStaffFeedbackDraft,clearStaffFeedbackDraft} from '../lib/feedbackOffline.js';
const FORM='site_feedback_form',RESP='site_feedback_responses';
const date=v=>new Date(v).toLocaleString('ar-SA',{calendar:'gregory',dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Riyadh'});
const msg=e=>e?.message||'تعذّر إتمام العملية.';
const RATING_LABELS=['لم يتم التقييم','غير راضٍ جدًا','غير راضٍ','محايد','راضٍ','راضٍ جدًا'];
function readSent(marker){try{return localStorage.getItem(marker)==='1'}catch{return false}}
function useFeedbackNetwork(){
 const [online,setOnline]=useState(()=>navigator.onLine!==false);
 useEffect(()=>{const update=()=>setOnline(navigator.onLine!==false);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[]);
 return online;
}
export function FeedbackSyncNotice(){
 const [entries,setEntries]=useState([]),[working,setWorking]=useState(false);const online=useFeedbackNetwork();
 useEffect(()=>{let active=true;const read=()=>listFeedbackSubmissions().then(v=>{if(active)setEntries(v.filter(e=>e.status!=='sent'))}).catch(()=>{});void read();window.addEventListener(FEEDBACK_SYNC_EVENT,read);return()=>{active=false;window.removeEventListener(FEEDBACK_SYNC_EVENT,read)}},[]);
 if(!entries.length)return null;
 const pending=entries.filter(e=>e.status==='pending'),blocked=entries.filter(e=>e.status==='blocked');
 return <aside className="feedback-sync-notice" role="status"><div><strong>{pending.length?'تقييمات بانتظار المزامنة':'تقييمات لم تُرسل'}</strong><p>{pending.length?pending.length+' تقييم محفوظ على الجهاز، وسيُرسل عند فتح المنصة مع الاتصال بالإنترنت.':''}{blocked.length?' '+blocked.length+' تقييم لم يُقبل بسبب تغيير النموذج أو رفض الإرسال.':''}</p></div><div className="feedback-tools">{pending.length>0&&online&&<button type="button" className="outline-btn" disabled={working} onClick={async()=>{setWorking(true);try{await syncFeedbackQueue()}finally{setWorking(false)}}}>مزامنة الآن</button>}{blocked.map(e=><button key={e.version} type="button" className="outline-btn" onClick={()=>{if(window.confirm('حذف التقييم غير المرسل من هذا الجهاز؟'))void discardBlockedFeedback(e.version)}}>حذف المسودة المرفوضة ({e.version})</button>)}</div></aside>;
}
function SurveyArtwork({complete=false}){
 return <div className={'survey-art '+(complete?'survey-art-complete':'')} aria-hidden="true">
  <span className="survey-orbit orbit-one"/><span className="survey-orbit orbit-two"/><span className="survey-orbit orbit-three"/>
  <span className="survey-art-dot dot-one"/><span className="survey-art-dot dot-two"/>
  <span className="survey-art-spark"><Sparkles size={25}/></span>
  <div className="survey-art-sheet"><div className="survey-art-mark">{complete?<Check size={36} strokeWidth={2.6}/>:<Star size={32} strokeWidth={1.7}/>}</div>
    <span className="survey-art-line"/><span className="survey-art-line short"/><div className="survey-art-stars">{[0,1,2,3,4].map(i=><Star key={i} size={14} fill="currentColor" strokeWidth={1.3}/>)}</div>
  </div>
  <span className="survey-art-float">{complete?<Heart size={22} fill="currentColor"/>:<MessageSquare size={23}/>}</span>
 </div>;
}
export function PublicFeedback({form,onRefresh,onBack}){
 const marker='hsa-feedback-sent:'+form.version;
 const [answers,setAnswers]=useState(()=>form.questions.map(()=>({rating:0,note:''})));
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(()=>readSent(marker)),[justSent,setJustSent]=useState(false);
 const [submission,setSubmission]=useState(null),[hydrated,setHydrated]=useState(false);const online=useFeedbackNetwork();
 const [expanded,setExpanded]=useState({});
 const lock=useRef(false),successHeading=useRef(null);
 const completed=answers.filter(a=>a.rating>=1&&a.rating<=5).length,total=form.questions.length,percent=total?Math.round(completed/total*100):0;
 const allRated=total>0&&completed===total;
 useEffect(()=>{if(justSent){successHeading.current?.focus({preventScroll:true});successHeading.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}},[justSent]);
 useEffect(()=>{let alive=true;const read=()=>getFeedbackSubmission(form.version).then(entry=>{if(!alive)return;setSubmission(entry);if(entry?.status==='sent'){setSent(true);setJustSent(true);}}).catch(()=>{});Promise.all([getFeedbackDraft(form.version).catch(()=>null),read()]).then(([draft])=>{if(!alive)return;if(Array.isArray(draft)&&draft.length===form.questions.length)setAnswers(draft);setHydrated(true)});window.addEventListener(FEEDBACK_SYNC_EVENT,read);return()=>{alive=false;window.removeEventListener(FEEDBACK_SYNC_EVENT,read)}},[form.version]);
 useEffect(()=>{if(hydrated&&!sent&&!submission)void saveFeedbackDraft(form.version,answers).catch(()=>{});},[answers,hydrated,sent,submission,form.version]);
 const change=(i,p)=>{setAnswers(a=>a.map((v,j)=>i===j?{...v,...p}:v));if(!busy)setError('')};
 const send=async e=>{
  e.preventDefault();if(lock.current||sent||submission||!hydrated||!allRated)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const entry=await queueFeedback(form,answers);setSubmission(entry);
   if(online)await syncFeedbackQueue();
   const latest=await getFeedbackSubmission(form.version);
   if(latest?.status==='sent'){setSent(true);setJustSent(true);}else setSubmission(latest||entry);
  }catch(e){setError(msg(e))}finally{lock.current=false;setBusy(false)}
 };
 if(!sent&&submission)return <section className="survey-page survey-success" dir="rtl"><div className="survey-success-panel"><div className="survey-success-banner"><span className="survey-brand" dir="ltr">HSA 4 Study</span><SurveyArtwork/></div><div className="survey-success-content"><div className="survey-success-mark"><ClipboardList size={31}/></div><h1>{submission.status==='blocked'?'لم يُرسل التقييم':'تم حفظ تقييمك على الجهاز'}</h1><p>{submission.status==='blocked'?'تغيّر النموذج أو لم يقبل الخادم الإرسال. لم تُحتسب الإجابة ضمن النتائج.':'شكرًا لمشاركتك. تقييمك محفوظ محليًا وسيُرسل تلقائيًا عند فتح المنصة مع اتصال بالإنترنت.'}</p><div className="survey-success-detail">{submission.status==='blocked'?'الإرسال غير مؤكد':'بانتظار المزامنة · لم يصل إلى الخادم بعد'}</div>{submission.status==='pending'&&online&&<button className="survey-primary" disabled={busy} onClick={async()=>{setBusy(true);try{await syncFeedbackQueue()}catch(e){setError(msg(e))}finally{setBusy(false)}}}>مزامنة الآن</button>}{error&&<p role="alert">{error}</p>}{onBack&&<button className="outline-btn" onClick={onBack}>العودة إلى المنصة</button>}</div></div></section>;
 if(sent)return <section className="survey-page survey-success" dir="rtl" aria-labelledby="survey-success-title">
  <div className="survey-success-panel">
   <div className="survey-success-banner"><span className="survey-brand" dir="ltr">HSA <span>4 Study</span></span><SurveyArtwork complete/></div>
   <div className="survey-success-content">
    <div className="survey-success-mark"><CheckCircle2 size={34} strokeWidth={1.8}/></div>
    <span className="survey-overline"><span/> {justSent?'تم إرسال تقييمك بنجاح':'سبق لك المشاركة في هذا النموذج'}</span>
    <h1 id="survey-success-title" ref={successHeading} tabIndex={-1}>شكرًا لك، رأيك يصنع الفرق.</h1>
    <p>نقدّر وقتك وثقتك. مشاركتك تساعدنا على فهم احتياجاتك وتطوير تجربة تعليمية أفضل لجميع مستخدمي المنصة.</p>
    <div className="survey-success-detail"><CheckCircle2 size={19}/><span>{justSent?'وصلت إجاباتك إلى نظام التقييم.':'سبق تسجيل تقييم لهذا الإصدار من هذا المتصفح.'}</span></div>
    {onBack&&<button type="button" className="survey-primary" onClick={onBack}>العودة إلى المنصة <ArrowLeft size={19}/></button>}
    <small>HSA 4 Study · كل مادة، فهم أعمق.</small>
   </div>
  </div>
 </section>;
 return <section className="survey-page" dir="rtl" aria-labelledby="survey-title">
  <header className="survey-hero">
   <div className="survey-hero-copy"><span className="survey-overline"><span/> تجربة المستخدم</span><span className="survey-brand" dir="ltr">HSA <span>4 Study</span></span><h1 id="survey-title">{form.title}</h1><p>{form.description||'نقدّر رأيك ونسعى إلى تطوير تجربتك التعليمية.'}</p><div className="survey-hero-meta"><span><ClipboardList size={16}/> {total} سؤال</span><span><ShieldCheck size={16}/> دون طلب معلومات شخصية</span></div></div>
   <SurveyArtwork/>
  </header>
  <div className="survey-progress-panel">
   <div className="survey-progress-top"><div><strong>تقدّمك في التقييم</strong><span>{completed} من {total} أسئلة مكتملة</span></div><b dir="ltr">{percent}%</b></div>
   <div className="survey-progress-track" role="progressbar" aria-label="اكتمال التقييم" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{width:percent+'%'}}/></div>
   <div className="survey-progress-bottom"><span>{allRated?'أصبح تقييمك جاهزًا للإرسال.':'اختر عدد النجوم المناسب لكل سؤال.'}</span><span>{allRated?<CheckCircle2 size={16}/>:<Star size={15}/>} {allRated?'اكتمل التقييم':'من 1 إلى 5 نجوم'}</span></div>
  </div>
  {!online&&<div className="feedback-sync-notice" role="status">وضع دون إنترنت · يمكنك تعبئة النموذج وحفظه محليًا لإرساله لاحقًا.</div>}
  <form className="survey-form" onSubmit={send} aria-busy={busy}>
   <div className="survey-section-heading"><h2>أسئلة التقييم</h2><span>الملاحظات اختيارية</span></div>
   {form.questions.map((q,i)=>{
    const a=answers[i],rated=a.rating>0,open=expanded[i]??Boolean(a.note);
    return <fieldset className={'survey-question '+(rated?'is-rated':'')} key={i} disabled={busy||!hydrated} aria-labelledby={'survey-question-'+i}>
     <legend className="survey-sr-only">{q}</legend>
     <div className="survey-question-top"><div className="survey-question-number">{String(i+1).padStart(2,'0')}</div><div className="survey-question-copy"><span>السؤال {i+1} من {total}</span><h3 id={'survey-question-'+i}>{q}</h3></div><span className={'survey-question-status '+(rated?'done':'')}>{rated?<Check size={15}/>:<span className="survey-status-dot"/>}<span>{rated?'تم التقييم':'مطلوب'}</span></span></div>
     <div className="survey-rating-panel"><div className="survey-rating-caption"><strong>اختر تقييمك</strong><span aria-live="polite" className={rated?'has-rating':''}>{rated?RATING_LABELS[a.rating]:'لم يتم الاختيار'} {rated&&<b dir="ltr">{a.rating}/5</b>}</span></div>
      <div className="survey-rating-options" role="radiogroup" aria-label={q}>
       {[1,2,3,4,5].map(n=><label key={n} className={'survey-rating-option '+(a.rating>=n?'is-filled ':'')+(a.rating===n?'is-selected':'')}>
        <input type="radio" name={'rating-'+i} value={n} checked={a.rating===n} onChange={()=>change(i,{rating:n})} required aria-label={n+' من خمس نجوم، '+RATING_LABELS[n]}/>
        <Star size={30} strokeWidth={1.5} fill={a.rating>=n?'currentColor':'none'} aria-hidden="true"/><span>{n}</span>
       </label>)}
      </div><div className="survey-rating-endpoints"><span>غير راضٍ جدًا</span><span>راضٍ جدًا</span></div>
     </div>
     <div className="survey-note-area"><button type="button" className="survey-note-toggle" aria-expanded={open} aria-controls={'survey-note-'+i} onClick={()=>setExpanded(v=>({...v,[i]:!open}))}><MessageSquare size={17}/><span>{a.note?'ملاحظاتك الإضافية':'إضافة ملاحظة'}</span><small>اختياري</small><ChevronDown size={16} className={open?'rotated':''}/></button>
      {open&&<div id={'survey-note-'+i} className="survey-note-input"><label htmlFor={'survey-text-'+i} className="survey-sr-only">ملاحظات السؤال {i+1}</label><textarea id={'survey-text-'+i} maxLength={1500} rows={3} value={a.note} onChange={e=>change(i,{note:e.target.value})} placeholder="شاركنا اقتراحك أو ما يمكن تحسينه…"/><span>{a.note.length} / 1500</span></div>}
     </div>
    </fieldset>;
   })}
   {error&&<div className="survey-error" role="alert"><p>{error}</p><button type="button" className="outline-btn" disabled={busy} onClick={onRefresh}>تحديث النموذج</button></div>}
   <footer className="survey-submit-panel"><div><strong>{allRated?'جاهز لإرسال تقييمك':'أكمل تقييم جميع الأسئلة'}</strong><p>{allRated?'بإرسال تقييمك، تساهم في تحسين المنصة.':'تبقى '+(total-completed)+' من الأسئلة.'}</p></div><button type="submit" className="survey-primary" disabled={busy||!hydrated||!allRated}>{busy?<LoaderCircle size={19} className="survey-spin"/>:<Send size={19}/>} {busy?'جارٍ حفظ التقييم…':online?'إرسال التقييم':'حفظ للإرسال لاحقًا'}</button></footer>
   <p className="survey-privacy"><ShieldCheck size={16}/> لا نطلب اسمك أو بريدك. يُرجى عدم كتابة بيانات شخصية في الملاحظات.</p>
  </form>
 </section>;
}
function ResponseStars({value}){
 return <span className="response-stars" role="img" aria-label={fmt(value,1)+' من خمس نجوم'} dir="ltr">{[1,2,3,4,5].map(n=><span className="response-star" key={n}><Star size={15} strokeWidth={1.5}/><span style={{width:Math.max(0,Math.min(1,(value??0)-n+1))*100+'%'}}><Star size={15} strokeWidth={1.5} fill="currentColor"/></span></span>)}</span>;
}
function IndividualResponses({rows,version,onDelete,busy}){
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[order,setOrder]=useState('newest'),[page,setPage]=useState(1),[open,setOpen]=useState(null);
 const [selected,setSelected]=useState([]),[confirmation,setConfirmation]=useState(null);
 const results=filterIndividualFeedback(rows,{search,filter,order});
 const pageSize=10,pages=Math.max(1,Math.ceil(results.length/pageSize)),currentPage=Math.min(page,pages);
 const visible=results.slice((currentPage-1)*pageSize,currentPage*pageSize);
 const changeView=setter=>value=>{setter(value);setPage(1);setOpen(null)};
 const ids=new Set(rows.map(r=>r.id)),chosen=selected.filter(id=>ids.has(id));
 const pageIds=visible.map(r=>r.row.id),pageSelected=pageIds.length>0&&pageIds.every(id=>chosen.includes(id));
 const toggle=id=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const togglePage=()=>setSelected(old=>pageSelected?old.filter(id=>!pageIds.includes(id)):[...new Set([...old,...pageIds])]);
 const requestDelete=(ids,count)=>setConfirmation({ids,count});
 const confirmDelete=async()=>{if(!confirmation||busy)return;const ok=await onDelete(version,confirmation.ids,confirmation.count);if(ok){setSelected([]);setOpen(null);setConfirmation(null);setPage(1);}};

 return <section className="feedback-responses response-center" aria-labelledby="individual-response-title">
  <header className="response-center-heading"><span className="response-section-icon"><ClipboardList size={22}/></span><div><h2 id="individual-response-title">الاستجابات الفردية</h2><p>استعرض تفاصيل تقييم كل مشارك وملاحظاته على الأسئلة.</p></div><span className="response-count">{rows.length} استجابة</span></header>
  {rows.length>0&&<div className="response-filterbar">
   <label className="response-search"><Search size={18}/><input type="search" aria-label="البحث في الاستجابات" placeholder="ابحث برقم الاستجابة أو الملاحظات…" value={search} onChange={e=>changeView(setSearch)(e.target.value)}/></label>
   <label className="response-select"><span>التصفية</span><select aria-label="تصفية الاستجابات" value={filter} onChange={e=>changeView(setFilter)(e.target.value)}><option value="all">جميع الاستجابات</option><option value="notes">تتضمن ملاحظات</option><option value="positive">متوسط 4 نجوم فأكثر</option><option value="low">متوسط أقل من 3 نجوم</option></select></label>
   <label className="response-select"><span>الترتيب</span><select aria-label="ترتيب الاستجابات" value={order} onChange={e=>changeView(setOrder)(e.target.value)}><option value="newest">الأحدث أولًا</option><option value="oldest">الأقدم أولًا</option><option value="highest">الأعلى تقييمًا</option><option value="lowest">الأقل تقييمًا</option></select></label>
  </div>}
  {rows.length>0&&<div className="response-selection-bar"><label><input type="checkbox" checked={pageSelected} disabled={!pageIds.length||busy} onChange={togglePage}/> تحديد استجابات الصفحة</label><span>{chosen.length} محددة</span><button type="button" className="outline-btn" disabled={busy||!chosen.length} onClick={()=>requestDelete([...chosen],chosen.length)}><Trash2 size={16}/> حذف المحدد</button><button type="button" className="outline-btn response-danger" disabled={busy} onClick={()=>requestDelete(null,rows.length)}><Trash2 size={16}/> حذف جميع استجابات هذا الإصدار</button>{chosen.length>0&&<button type="button" className="outline-btn" disabled={busy} onClick={()=>setSelected([])}>إلغاء التحديد</button>}</div>}
  {confirmation&&<div className="feedback-confirm" role="alert"><div><strong>تأكيد الحذف النهائي</strong><p>سيتم حذف {confirmation.count} استجابة من الإصدار {version} بجميع إجاباتها وملاحظاتها. لا يمكن التراجع، وستُعاد حسابات التقرير. احفظ نسخة PDF قبل الحذف إذا احتجتها.</p></div><div className="feedback-tools"><button type="button" className="feedback-danger-btn" disabled={busy} onClick={()=>void confirmDelete()}>{busy?'جارٍ الحذف…':'تأكيد الحذف النهائي'}</button><button type="button" className="outline-btn" disabled={busy} onClick={()=>setConfirmation(null)}>إلغاء</button></div></div>}
  {!visible.length?<div className="response-empty"><Inbox size={30}/><strong>{rows.length?'لا توجد نتائج مطابقة':'لا توجد استجابات حتى الآن'}</strong><p>{rows.length?'جرّب تغيير البحث أو التصفية.':'ستظهر تقييمات المستخدمين هنا فور تحميل النتائج بعد إرسالها.'}</p>{rows.length>0&&<button type="button" className="outline-btn" onClick={()=>{setSearch('');setFilter('all');setOrder('newest');setPage(1);setOpen(null)}}>مسح البحث والتصفية</button>}</div>:<><p className="response-range" aria-live="polite">عرض {(currentPage-1)*pageSize+1}–{Math.min(currentPage*pageSize,results.length)} من {results.length} استجابة</p>
   <div className="response-list">{visible.map(({row:r,number,average,percent,notes,count})=>{
    const expanded=open===r.id,ref='response-'+r.id;
    return <article className={'response-entry '+(expanded?'is-open':'')} key={r.id}>
     <div className="response-entry-header"><label className="response-pick"><input type="checkbox" aria-label={'تحديد الاستجابة '+number} checked={chosen.includes(r.id)} disabled={busy} onChange={()=>toggle(r.id)}/></label><button type="button" className="response-entry-toggle" aria-expanded={expanded} aria-controls={ref} onClick={()=>setOpen(expanded?null:r.id)}>
      <span className="response-entry-icon"><ClipboardList size={22}/></span>
      <span className="response-entry-main"><strong>استجابة رقم {String(number).padStart(3,'0')}</strong><span><CalendarDays size={13}/>{date(r.created_at)}</span><span className="response-entry-meta"><span>{count} إجابة</span><span><MessageSquare size={13}/>{notes} ملاحظة</span></span></span>
      <span className="response-entry-score"><span className="response-entry-value"><b dir="ltr">{fmt(average,1)} / 5</b><span>{fmt(percent,0,'%')}</span></span><ResponseStars value={average}/></span>
      <ChevronDown size={19} className="response-entry-chevron"/>
     </button><button type="button" className="response-delete-one icon-btn" aria-label={'حذف الاستجابة '+number} title="حذف الاستجابة" disabled={busy} onClick={()=>requestDelete([r.id],1)}><Trash2 size={17}/></button></div>
     {expanded&&<div id={ref} className="response-entry-body"><div className="response-detail-heading"><strong>تفاصيل الإجابات</strong><span>إصدار النموذج {version} · استجابة مجهولة الهوية</span></div>
     {r.questions.map((q,j)=>{const a=r.answers?.[j],rating=Number.isInteger(a?.rating)&&a.rating>=1&&a.rating<=5?a.rating:null,note=a?.note?.trim();return <div className="response-answer" key={j}><div className="response-answer-top"><span className="response-answer-number">{String(j+1).padStart(2,'0')}</span><div className="response-answer-question"><small>السؤال {j+1}</small><h3>{q}</h3></div><div className="response-answer-score"><ResponseStars value={rating}/><strong>{rating===null?'غير متاح':RATING_LABELS[rating]} {rating!==null&&<span dir="ltr">{rating}/5</span>}</strong></div></div>
      <div className={'response-answer-note '+(!note?'is-empty':'')}><MessageSquare size={16}/><div><strong>الملاحظات الإضافية</strong><p>{note||'لم تُضف ملاحظات لهذا السؤال.'}</p></div></div>
     </div>})}</div>}
    </article>;
   })}</div>
   {pages>1&&<nav className="response-pagination" aria-label="صفحات الاستجابات"><button type="button" className="outline-btn" disabled={currentPage<=1} onClick={()=>{setPage(currentPage-1);setOpen(null)}}><ChevronRight size={16}/> السابقة</button><span>صفحة {currentPage} من {pages}</span><button type="button" className="outline-btn" disabled={currentPage>=pages} onClick={()=>{setPage(currentPage+1);setOpen(null)}}>التالية <ChevronLeft size={16}/></button></nav>}
  </>}
 </section>;
}
async function loadFeedbackRows(){
 const all=[];let last=null;
 for(;;){let q=supabase.from(RESP).select('id,form_version,questions,answers,created_at').order('id',{ascending:true}).limit(250);if(last)q=q.gt('id',last);const {data,error}=await q;if(error)throw error;all.push(...data);if(data.length<250)break;last=data.at(-1).id;}
 return all;
}
export default function FeedbackAdmin({userId,onFormChange}){
 const [form,setForm]=useState(null),[draft,setDraft]=useState(null),[rows,setRows]=useState([]),[version,setVersion]=useState(0),[tab,setTab]=useState('edit'),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[notes,setNotes]=useState(false);
 const [newCycle,setNewCycle]=useState(false),[purgeAll,setPurgeAll]=useState(false),[cachedAt,setCachedAt]=useState(null),[draftRevision,setDraftRevision]=useState(null);const online=useFeedbackNetwork();
 const active=useRef(true),lock=useRef(false);
 const useForm=f=>{setForm(f);setDraftRevision(f.revision);setDraft({title:f.title,description:f.description,questions:[...f.questions]});setVersion(f.version);onFormChange?.(f)};
 const reload=async()=>{
  setLoading(true);setError('');setStatus('');setReady(false);
  try{
   let snapshot=null;
   if(navigator.onLine!==false){
    try{const f=await loadFeedbackForm();if(!f)throw Error('لا يمكن الوصول إلى النموذج.');const all=await loadFeedbackRows();snapshot={form:f,rows:all,savedAt:new Date().toISOString()};if(active.current)onFormChange?.(f);await saveStaffFeedback(userId,f,all).catch(()=>{});setCachedAt(null);}
    catch(e){if(!isOfflineNetworkError(e))throw e;}
   }
   if(!snapshot){snapshot=await readStaffFeedback(userId);if(!snapshot)throw Error('افتح إدارة التقييمات مرة متصلًا بالإنترنت لتحضير نسخة التقارير على هذا الجهاز.');setCachedAt(snapshot.savedAt);}
   if(!active.current)return;const f=snapshot.form;
   setForm(f);setVersion(f.version);setRows(snapshot.rows);setReady(true);
   const savedDraft=await readStaffFeedbackDraft(userId).catch(()=>null);
   if(!active.current)return;
   if(savedDraft){setDraftRevision(savedDraft.revision);setDraft(savedDraft.draft);if(savedDraft.revision!==f.revision)setError('هناك مسودة محلية من إصدار أقدم. راجعها قبل حفظها فوق النموذج الحالي.');else setStatus('تم استعادة المسودة المحلية. احفظها عند توفر الاتصال.');}
   else{setDraftRevision(f.revision);setDraft({title:f.title,description:f.description,questions:[...f.questions]});}
  }catch(e){if(active.current)setError(msg(e))}finally{if(active.current)setLoading(false)}
 };
 useEffect(()=>{active.current=true;void reload();return()=>{active.current=false}},[]);
 const update=async (patch,{preserveDraft=false,startCycle=false}={})=>{
  if(lock.current||!form||loading)return;
  if(navigator.onLine===false){setError('تغيير حالة النشر أو إنشاء دورة يحتاج اتصالًا بالخادم.');return;}
  lock.current=true;setBusy(true);setError('');setStatus('');
  try{
   const current=await loadFeedbackForm();
   if(!current)throw Error('تعذر الوصول إلى النموذج. تأكد من تسجيل الدخول بحساب مشرف.');
   if(!feedbackPatchMatches(current,patch)){
    if(current.revision!==form.revision)throw Error('تغيّر النموذج في جلسة أخرى. لم تُحذف تعديلاتك؛ حدّث البيانات بعد مراجعتها لتجنب الكتابة فوق نموذج آخر.');
    let writeError=null;
    try{const {error:e}=await supabase.from(FORM).update(patch).eq('id',1).eq('revision',current.revision);if(e)writeError=e;}catch(e){writeError=e;}
    // Read back the persisted row, even if the HTTP response to PATCH was lost.
    const saved=await loadFeedbackForm();
    if(!saved||!feedbackPatchMatches(saved,patch))throw writeError||Error('لم يتم تأكيد حفظ النموذج. احتُفظ بتعديلاتك؛ أعد المحاولة أو حدّث البيانات.');
    if(active.current){if(preserveDraft){setForm(saved);if(draftRevision===form.revision)setDraftRevision(saved.revision);onFormChange?.(saved);}else{useForm(saved);await clearStaffFeedbackDraft(userId).catch(()=>{});}await saveStaffFeedback(userId,saved,rows).catch(()=>{});setStatus(startCycle?'تم إنشاء دورة تقييم جديدة مخفية. أضف الأسئلة ثم انشر النموذج.':saved.published?'تم الحفظ بنجاح. النموذج ظاهر للمستخدمين.':'تم الحفظ بنجاح. النموذج مخفي عن المستخدمين.');if(startCycle){setNewCycle(false);setTab('edit');}}
   }else if(active.current){if(preserveDraft){setForm(current);if(draftRevision===form.revision)setDraftRevision(current.revision);onFormChange?.(current);}else{useForm(current);await clearStaffFeedbackDraft(userId).catch(()=>{});}await saveStaffFeedback(userId,current,rows).catch(()=>{});setStatus(current.published?'النموذج محفوظ وظاهر للمستخدمين.':'النموذج محفوظ ومخفي عن المستخدمين.');}
  }catch(e){if(active.current)setError(msg(e))}finally{lock.current=false;if(active.current)setBusy(false)}
 };
 const deleteResponses=async(scope,ids,count)=>{
  if(lock.current||!ready||loading||!count)return false;
  if(navigator.onLine===false){setError('يلزم الاتصال بالإنترنت لحذف الاستجابات.');return false;}
  lock.current=true;setBusy(true);setError('');setStatus('');
  let deleted=false;
  try{
   const {data,error:e}=await supabase.rpc('delete_site_feedback_responses',{p_version:scope,p_ids:ids,p_expected_count:count});
   if(e)throw e;
   deleted=true;setReady(false);
   const all=await loadFeedbackRows();
   if(active.current){setRows(all);await saveStaffFeedback(userId,form,all).catch(()=>{});if(version!==form?.version&&!all.some(r=>r.form_version===version))setVersion(form.version);setReady(true);setPurgeAll(false);setStatus('تم حذف '+data+' استجابة نهائيًا وتحديث الإحصائيات.');}
   return true;
  }catch(e){if(active.current){setError(deleted?'تم الحذف، ولكن تعذر تحديث النتائج. اضغط تحديث البيانات.':e?.code==='40001'?'تغير عدد الاستجابات. حدّث البيانات ثم أعد تحديد الاستجابات المطلوبة.':msg(e));}return false;}
  finally{lock.current=false;if(active.current)setBusy(false)}
 };
 const beginCycle=()=>void update({title:'تقييم المنصة',description:'نقدّر رأيك في تطوير تجربة المذاكرة.',questions:[],published:false,cycle_nonce:crypto.randomUUID()},{startCycle:true});
 const normalized=draft?normalizeFeedbackDraft(draft):null;
 const dirty=!!form&&!!normalized&&!feedbackPatchMatches(form,normalized);
 const validation=draft?feedbackDraftError(draft):'';
 const save=async publish=>{if(validation){setError(validation);return;}if(!online&&!publish){try{await saveStaffFeedbackDraft(userId,{...form,revision:draftRevision??form.revision},normalized);setStatus('حُفظت مسودة النموذج محليًا. اتصل بالإنترنت ثم اضغط حفظ لاعتمادها.');setError('');}catch(e){setError(msg(e))}return;}if(publish&&!online){setError('إظهار النموذج يتطلب اتصالًا بالإنترنت.');return;}if(draftRevision!==null&&draftRevision!==form.revision&&!window.confirm('تغيّر النموذج منذ حفظ المسودة محليًا. هل تريد اعتماد الأسئلة التي راجعتها بدل النسخة الحالية؟'))return;void update({...normalized,...(publish?{published:true}:{})});};
 const move=(i,delta)=>setDraft(d=>{const q=[...d.questions];[q[i],q[i+delta]]=[q[i+delta],q[i]];return {...d,questions:q}});
 const versions=[...new Set([form?.version,...rows.map(r=>r.form_version)].filter(Boolean))].sort((a,b)=>b-a),filtered=rows.filter(r=>r.form_version===version).sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const report=feedbackReport(filtered,filtered[0]?.questions||(version===form?.version?form?.questions:[])||[]);
 const highlights=feedbackReportHighlights(report),period=filtered.length?date(filtered[filtered.length-1].created_at)+' — '+date(filtered[0].created_at):'لا توجد استجابات';
 return <section className="feedback-page feedback-admin" dir="rtl"><header><span className="eyebrow">إدارة المنصة</span><h1>إدارة تقييم المنصة</h1><p>إدارة الأسئلة ومراجعة النتائج وطباعة التقارير.</p></header>{error&&<p className="feedback-error" role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
 <div className="feedback-tools"><div className="segmented"><button className={tab==='edit'?'is-active':''} onClick={()=>setTab('edit')}>النموذج والأسئلة</button><button className={tab==='report'?'is-active':''} onClick={()=>setTab('report')}>النتائج والتقارير</button></div><button className="outline-btn" disabled={loading||busy} onClick={()=>{if(!dirty||window.confirm('تجاهل التعديلات غير المحفوظة؟'))void reload()}}><RefreshCw size={16}/> تحديث البيانات</button></div>
 {loading&&<p role="status">جارٍ تحميل البيانات…</p>}{(!online||cachedAt)&&<div className="feedback-sync-notice" role="status"><div><strong>نسخة محلية من إدارة التقييمات</strong><p>{cachedAt?'آخر تحديث: '+date(cachedAt)+' · ':''}يمكن مراجعة التقارير وطباعتها وحفظ مسودة للأسئلة محليًا. الحذف والنشر وإنشاء دورة يتطلب اتصالًا بالخادم.</p></div></div>}
 {form&&draft&&tab==='edit'&&<div className="feedback-form"><div className="feedback-card feedback-cycle-card"><div><span className="eyebrow">دورات التقييم</span><h2>إنشاء دورة تقييم جديدة</h2><p>ابدأ نموذجًا جديدًا بأسئلة مختلفة، مع الاحتفاظ بتقارير الإصدارات التي لها استجابات سابقة.</p></div><button type="button" className="outline-btn" disabled={loading||busy||!online} onClick={()=>setNewCycle(true)}><Plus size={17}/> تقييم جديد</button></div>{newCycle&&<div className="feedback-confirm" role="alert"><div><strong>بدء دورة تقييم جديدة</strong><p>سيُخفى النموذج الحالي وتُفرغ أسئلة النموذج الجديد. تُحتفظ بالاستجابات السابقة ولا تُحذف. {dirty?'ستُستبدل تعديلاتك غير المحفوظة.':''}</p></div><div className="feedback-tools"><button type="button" className="primary-btn" disabled={busy} onClick={beginCycle}>{busy?'جارٍ الإنشاء…':'إنشاء دورة جديدة'}</button><button type="button" className="outline-btn" disabled={busy} onClick={()=>setNewCycle(false)}>إلغاء</button></div></div>}<div className="feedback-card feedback-tools"><div><strong>{form.published?'النموذج ظاهر للمستخدمين':'النموذج مخفي عن المستخدمين'}</strong><p>يمكن لأي مشرف تغيير حالة النموذج.</p></div><button className="outline-btn" disabled={busy||loading||!online} onClick={()=>{if(form.published){void update({published:false},{preserveDraft:true});}else save(true);}}>{form.published?<EyeOff size={17}/>:<Eye size={17}/>} {form.published?'إخفاء النموذج':dirty?'حفظ وإظهار النموذج':'إظهار النموذج'}</button></div>
 <div className="feedback-card"><label className="feedback-label">عنوان النموذج<input maxLength={120} value={draft.title} disabled={busy} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label><label className="feedback-label">مقدمة النموذج<textarea maxLength={1000} rows={3} value={draft.description} disabled={busy} onChange={e=>setDraft(d=>({...d,description:e.target.value}))}/></label></div>
 <div className="feedback-card"><h2>الأسئلة ({draft.questions.length} / 30)</h2><p>تعديل الأسئلة أو العنوان ينشئ إصدارًا جديدًا ويحفظ النتائج السابقة.</p>{draft.questions.map((q,i)=><div className="feedback-editor-row" key={i}><span>{i+1}</span><textarea aria-label={'السؤال '+(i+1)} rows={2} maxLength={300} value={q} disabled={busy} onChange={e=>setDraft(d=>({...d,questions:d.questions.map((v,j)=>j===i?e.target.value:v)}))}/><div className="feedback-actions"><button className="icon-btn" disabled={busy||i===0} onClick={()=>move(i,-1)} aria-label="نقل للأعلى"><ChevronUp size={17}/></button><button className="icon-btn" disabled={busy||i===draft.questions.length-1} onClick={()=>move(i,1)} aria-label="نقل للأسفل"><ChevronDown size={17}/></button><button className="icon-btn" disabled={busy} onClick={()=>setDraft(d=>({...d,questions:d.questions.filter((_,j)=>i!==j)}))} aria-label={'حذف السؤال '+(i+1)}><Trash2 size={17}/></button></div></div>)}<button className="outline-btn" disabled={busy||draft.questions.length>=30} onClick={()=>setDraft(d=>({...d,questions:[...d.questions,'']}))}><Plus size={17}/> إضافة سؤال</button></div>
 <div className="feedback-tools"><small>الإصدار الحالي: {form.version} · {dirty?'توجد تعديلات غير محفوظة':'النموذج محفوظ'}</small><button className="primary-btn" disabled={busy||loading} onClick={()=>save(false)}>{busy?'جارٍ التحقق من الحفظ…':online?'حفظ النموذج':'حفظ المسودة محليًا'}</button></div>{validation&&<p className="feedback-error" role="status">{validation}</p>}{status&&<p role="status" className="feedback-save-status">{status}</p>}</div>}
 {tab==='report'&&form&&(ready?<><div className="feedback-tools"><label className="feedback-label">إصدار النموذج<select value={version} onChange={e=>setVersion(Number(e.target.value))}>{versions.map(v=><option key={v} value={v}>{v}{v===form.version?' · الحالي':''}</option>)}</select></label><label><input type="checkbox" checked={notes} onChange={e=>setNotes(e.target.checked)}/> تضمين الملاحظات عند الطباعة</label><button className="primary-btn" disabled={busy} onClick={()=>window.print()}><Printer size={17}/> طباعة / حفظ PDF</button><button type="button" className="outline-btn response-danger" disabled={busy||!online||!rows.length} onClick={()=>setPurgeAll(true)}><Trash2 size={16}/> حذف جميع التقييمات</button></div>{purgeAll&&<div className="feedback-confirm" role="alert"><div><strong>حذف جميع التقييمات من جميع الإصدارات</strong><p>سيُحذف نهائيًا {rows.length} استجابة من جميع دورات التقييم، بما فيها الملاحظات والنتائج السابقة. لن تُحذف الأسئلة الحالية. اطبع التقارير المطلوبة قبل المتابعة.</p></div><div className="feedback-tools"><button type="button" className="feedback-danger-btn" disabled={busy} onClick={()=>void deleteResponses(null,null,rows.length)}>{busy?'جارٍ الحذف…':'تأكيد حذف جميع التقييمات'}</button><button type="button" className="outline-btn" disabled={busy} onClick={()=>setPurgeAll(false)}>إلغاء</button></div></div>}
 <article className={'feedback-report '+(notes?'with-notes':'')}><header className="feedback-report-cover"><div className="feedback-report-brand"><strong dir="ltr">HSA 4 Study</strong><span>كل مادة، فهم أعمق.</span></div><div className="feedback-report-title"><span>تقرير قياس رضا المستخدمين</span><h2>{version===form.version?form.title:'تقييم المنصة — الإصدار السابق'}</h2><p>إصدار النموذج {version} · تاريخ إعداد التقرير: {date(new Date())}</p><p>فترة الاستجابات: {period}</p></div></header><div className="feedback-metrics">{[['عدد الاستجابات',report.total],['متوسط النجوم',fmt(report.average,2,' / 5')],['التقييم العام',fmt(report.percent,1,'%')],['نسبة الرضا',fmt(report.satisfaction,1,'%')]].map(([l,v])=><div className="feedback-card" key={l}><small>{l}</small><strong>{v}</strong></div>)}</div><section className="feedback-report-insights"><h3>الملخص التنفيذي</h3><p>{report.total?`استند التقرير إلى ${report.total} استجابة، ومتوسط تقييم ${fmt(report.average,2,' من 5')}، ونسبة إجابات راضية ${fmt(report.satisfaction,1,'%')}.`:'لا توجد استجابات كافية لإعداد مؤشرات التقييم بعد.'}</p>{highlights&&<div className="feedback-highlight-grid"><div><small>أعلى الأسئلة تقييمًا</small><strong>{highlights.highest.question}</strong><span>{fmt(highlights.highest.percent,1,'%')}</span></div><div><small>أقل الأسئلة تقييمًا</small><strong>{highlights.lowest.question}</strong><span>{fmt(highlights.lowest.percent,1,'%')}</span></div></div>}</section><section className="feedback-report-table-wrap"><h3>ملخص مؤشرات الأسئلة</h3><table className="feedback-report-table"><thead><tr><th>السؤال</th><th>الإجابات</th><th>المتوسط / 5</th><th>التقييم</th><th>الرضا</th></tr></thead><tbody>{report.results.map(r=><tr key={r.index}><td>{r.index+1}. {r.question}</td><td>{r.count}</td><td>{fmt(r.average,2)}</td><td>{fmt(r.percent,1,'%')}</td><td>{fmt(r.satisfaction,1,'%')}</td></tr>)}</tbody></table></section><p className="feedback-method">المنهجية: التقييم = مجموع النجوم ÷ أقصى مجموع ممكن × 100. الرضا = نسبة الإجابات بتقييم 4 أو 5 نجوم. النتائج تخص المشاركين فقط، ولا تمثل جميع المستخدمين بالضرورة.</p><h3 className="feedback-report-detail-title">التوزيع التفصيلي للإجابات</h3>
 {report.results.map(r=><section className="feedback-card feedback-result" key={r.index}><h3>{r.index+1}. {r.question}</h3><div className="feedback-tools"><span>{r.count} إجابة</span><strong>{fmt(r.average,2,' / 5')}</strong><strong>التقييم {fmt(r.percent,1,'%')}</strong><span>الرضا {fmt(r.satisfaction,1,'%')}</span></div>{[5,4,3,2,1].map(n=><div className="feedback-distribution" key={n}><span>{n} ★</span><div className="feedback-bar"><i style={{width:(r.count?r.counts[n-1]/r.count*100:0)+'%'}}/></div><span>{r.counts[n-1]} · {r.count?fmt(r.counts[n-1]/r.count*100,1,'%'):'—'}</span></div>)}<details className="feedback-result-notes" open={notes||undefined}><summary>الملاحظات ({r.notes.length})</summary>{r.notes.length?r.notes.map(n=><div className="feedback-note" key={n.id}><small>{n.rating}/5 · {date(n.created_at)}</small><p>{n.note}</p></div>):<p>لا توجد ملاحظات.</p>}</details></section>)}
 <footer className="feedback-report-footer">HSA 4 Study · تقرير داخلي للمشرفين · الإصدار {version}</footer><IndividualResponses key={version} rows={filtered} version={version} onDelete={deleteResponses} busy={busy||!online}/></article></>:<p>لم يكتمل تحميل النتائج.</p>)}
 </section>;
}
