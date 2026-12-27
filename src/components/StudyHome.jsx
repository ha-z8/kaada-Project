import {ChevronLeft} from 'lucide-react';
import {splitBilingualDescription} from '../lib/subjectDescription.js';
import {readLastPage} from '../lib/lastPage.js';
import ChapterCover from './ChapterCover.jsx';
// The learner's library: one subject at a time, one clear next step.
export default function StudyHome({subjects,subjectId,lessons,progress,onSelect,onOpen}){
 const subject=subjects.find(s=>s.id===subjectId);
 if(!subject)return <div className="no-lessons"><h1>لا توجد مواد بعد</h1><p>ستظهر المواد هنا عندما ينشرها المشرف.</p></div>;
 const started=id=>progress.some(p=>p.lesson_id===id);
 const latest=progress.filter(p=>lessons.some(l=>l.id===p.lesson_id)).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)))[0];
 const next=lessons.find(l=>l.id===latest?.lesson_id)||lessons[0],page=next?readLastPage(next.id):1;
 const {ar}=splitBilingualDescription(subject.description);
 return <div className="study-home">
  {subjects.length>1&&<div className="segmented study-subjects" role="group" aria-label="المواد">{subjects.map(s=><button key={s.id} type="button" className={'subject-link'+(s.id===subjectId?' is-active':'')} aria-pressed={s.id===subjectId} onClick={()=>onSelect(s.id)}>{s.title}</button>)}</div>}
  {next?<section className="study-next">
   <button type="button" className="study-next-cover" onClick={()=>onOpen(next.id)} aria-label={'فتح '+next.title}><ChapterCover lesson={next} width={300}/></button>
   <div><h1 dir="auto">{subject.title}</h1>{ar&&<p>{ar}</p>}
    <button type="button" className={'primary-btn study-start'+(lessons.length===1?' lesson-open':'')} onClick={()=>onOpen(next.id)}>{started(next.id)?'متابعة القراءة':'ابدأ الدراسة'}</button>
    <small dir="auto">{next.title}{started(next.id)&&page>1?'، صفحة '+page:''}</small></div>
  </section>:<h1 dir="auto">{subject.title}</h1>}
  {lessons.length>1&&<section className="study-chapters"><h2>الشابترات</h2>
   {lessons.map(l=><button key={l.id} type="button" className="lesson-open study-chapter" onClick={()=>onOpen(l.id)}><ChapterCover lesson={l} width={64}/><span><strong dir="auto">{l.title}</strong>{started(l.id)&&<small>توقفت عند صفحة {readLastPage(l.id)}</small>}</span><ChevronLeft size={20}/></button>)}</section>}
  {!lessons.length&&<p>لم يُنشر محتوى لهذه المادة بعد.</p>}
 </div>;
}
