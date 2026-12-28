import {useEffect,useState} from 'react';
import {BookOpen,Plus,Settings2,Trash2,ChevronLeft,ChevronDown,Search,Upload,Eye,EyeOff,FileText,CheckSquare,X} from 'lucide-react';
import {splitBilingualDescription,curriculumStats} from '../lib/subjectDescription.js';
import {countAr} from '../lib/countAr.js';
import {selectedLibraryIds,chapterVisibilityCounts,groupedLibrary} from '../lib/libraryManagement.js';
function SelectionTools({rows,visible,selected,setSelected,busy,onDelete,kind}){
 const chosen=selectedLibraryIds(selected,rows),allVisible=visible.length>0&&visible.every(r=>chosen.includes(r.id));
 const label=kind==='subjects'?'المواد':'الشابترات';
 return <div className="library-selection-tools"><label><input type="checkbox" checked={allVisible} disabled={busy||!visible.length} onChange={()=>setSelected(old=>allVisible?old.filter(id=>!visible.some(r=>r.id===id)):[...new Set([...old,...visible.map(r=>r.id)])])}/> تحديد الظاهر ({visible.length})</label><span>{chosen.length} محدد من {rows.length}</span><button className="outline-btn" disabled={busy||!rows.length} onClick={()=>setSelected(rows.map(r=>r.id))}>تحديد جميع {label}</button><button className="outline-btn danger-btn" disabled={busy||!chosen.length} onClick={()=>onDelete(chosen)}><Trash2 size={15}/> حذف المحدد</button><button className="outline-btn danger-btn" disabled={busy||!rows.length} onClick={()=>onDelete(rows.map(r=>r.id))}>حذف جميع {label}</button></div>;
}
function ActionButton({label,onClick,icon:Icon,busy,danger=false}){return <button type="button" className={'library-action-btn '+(danger?'is-danger':'')} title={label} aria-label={label} onClick={onClick} disabled={busy}><Icon size={17}/></button>;}
function SearchBox({label,value,onChange}){return <label className="library-search"><Search size={17}/><input aria-label={label} placeholder={label+'…'} value={value} onChange={e=>onChange(e.target.value)}/></label>}
export function SubjectLibrary({library,subjectId,focus,isStaff,isAdmin,canReview,busy,visibilityBusy,onCreate,onSettings,onDelete,onImport,onOpen,onChapterSettings,onVisibility,onDeleteChapters}){
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[open,setOpen]=useState({}),[selecting,setSelecting]=useState(false),[selected,setSelected]=useState([]);
 const total=library.subjects.length,chosen=selectedLibraryIds(selected,library.subjects),counts=chapterVisibilityCounts(library.lessons);
 const groups=groupedLibrary(library,{query:search,visibility:isStaff?filter:'all'});
 const isOpen=id=>Boolean(search.trim())||(open[id]??(total<=3||id===subjectId));
 useEffect(()=>{if(!focus?.id)return;setOpen(o=>({...o,[focus.id]:true}));requestAnimationFrame(()=>document.getElementById('subject-'+focus.id)?.scrollIntoView({block:'start'}));},[focus]);
 return <section className="library-management-block" aria-label="المواد الدراسية">
 {(isStaff||total>1)&&<header className="library-bar"><div><h2>المواد الدراسية</h2><small>{countAr(total,'مادة واحدة','مادتان','مواد','مادة')}، {countAr(library.lessons.length,'شابتر واحد','شابتران','شابترات','شابتر')}</small></div>
  {(isStaff||total>1||library.lessons.length>5)&&<SearchBox label="ابحث عن مادة أو شابتر" value={search} onChange={setSearch}/>}
  {isStaff&&<label className="library-filter"><Eye size={16} aria-hidden="true"/><select aria-label="حالة نشر الشابترات" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">كل الشابترات ({counts.all})</option><option value="published">المنشورة ({counts.published})</option><option value="hidden">المخفية ({counts.hidden})</option></select></label>}
  {isAdmin&&<div className="library-header-actions"><button className="outline-btn" disabled={busy||!total} aria-pressed={selecting} onClick={()=>{setSelecting(!selecting);setSelected([])}}>{selecting?<X size={16}/>:<CheckSquare size={16}/>} {selecting?'إنهاء التحديد':'تحديد المواد'}</button><button className="primary-btn" disabled={busy} onClick={onCreate}><Plus size={17}/> مادة جديدة</button></div>}
 </header>}
 {isAdmin&&selecting&&<SelectionTools rows={library.subjects} visible={groups.map(g=>g.subject)} selected={chosen} setSelected={setSelected} busy={busy} kind="subjects" onDelete={onDelete}/>}
 {groups.map(({subject,all,rows})=><SubjectPanel key={subject.id} subject={subject} all={all} rows={rows} sections={library.sections} progress={library.progress} open={total===1||isOpen(subject.id)} onToggle={total>1&&!search.trim()?()=>setOpen(o=>({...o,[subject.id]:!isOpen(subject.id)})):null}
  check={isAdmin&&selecting&&<input type="checkbox" className="chapter-checkbox" aria-label={'تحديد '+subject.title} checked={chosen.includes(subject.id)} disabled={busy} onChange={()=>setSelected(old=>old.includes(subject.id)?old.filter(id=>id!==subject.id):[...old,subject.id])}/>}
  isStaff={isStaff} isAdmin={isAdmin} canReview={canReview} busy={busy} visibilityBusy={visibilityBusy} onOpen={onOpen} onImport={()=>onImport(subject.id)} onSettings={()=>onSettings(subject)} onDelete={()=>onDelete([subject.id])} onChapterSettings={onChapterSettings} onVisibility={onVisibility} onDeleteChapters={ids=>onDeleteChapters(ids,subject.id)}/>)}
 {!groups.length&&<div className="no-lessons"><FileText size={32}/><strong>{total?'لا توجد نتائج مطابقة':'لا توجد مواد بعد'}</strong><p>{total?'غيّر كلمة البحث أو حالة النشر.':isAdmin?'أضف أول مادة، ثم استورد شابتراتها.':'ستظهر هنا المواد بعد نشرها.'}</p></div>}
 </section>;
}
function SubjectPanel({subject,all,rows,sections,progress,open,onToggle,check,isStaff,isAdmin,canReview,busy,visibilityBusy,onOpen,onImport,onSettings,onDelete,onChapterSettings,onVisibility,onDeleteChapters}){
 const [selecting,setSelecting]=useState(false),[selected,setSelected]=useState([]);
 const chosen=selectedLibraryIds(selected,all),about=splitBilingualDescription(subject.description).ar,body='subject-body-'+subject.id;
 const title=<><span className="library-heading-icon"><BookOpen size={21}/></span><span className="subject-panel-title"><strong dir="auto">{subject.title}</strong><small>{countAr(all.length,'شابتر واحد','شابتران','شابترات','شابتر')}</small></span></>;
 return <article className="subject-panel" id={'subject-'+subject.id} aria-label={subject.title}>
 <header className="subject-panel-head">{check}
  {onToggle?<button type="button" className="subject-panel-toggle" aria-expanded={open} aria-controls={body} onClick={onToggle}>{title}<ChevronDown size={19} className="subject-panel-chevron" aria-hidden="true"/></button>:<div className="subject-panel-toggle">{title}</div>}
  {canReview&&<div className="subject-panel-actions">{isAdmin&&<button className="outline-btn" disabled={busy} onClick={onImport}><Upload size={16}/> استيراد شابتر</button>}{isAdmin&&all.length>1&&<ActionButton label={selecting?'إنهاء تحديد الشابترات':'تحديد شابترات '+subject.title} icon={selecting?X:CheckSquare} busy={busy} onClick={()=>{setSelecting(!selecting);setSelected([])}}/>}<ActionButton label={'إعدادات مادة '+subject.title} icon={Settings2} busy={busy} onClick={onSettings}/>{isAdmin&&<ActionButton label={'حذف مادة '+subject.title} icon={Trash2} busy={busy} danger onClick={onDelete}/>}</div>}
 </header>
 {open&&<div className="subject-panel-body" id={body}>
 {about&&<p className="subject-panel-about">{about}</p>}
 {isAdmin&&selecting&&<SelectionTools rows={all} visible={rows} selected={chosen} setSelected={setSelected} busy={busy} kind="lessons" onDelete={onDeleteChapters}/>}
 {rows.length?<div className="chapter-list">{rows.map(l=>{const stats=isStaff&&curriculumStats(sections.filter(s=>s.lesson_id===l.id)),started=progress.some(p=>p.lesson_id===l.id);return <div className={'chapter-row '+(selecting&&chosen.includes(l.id)?'is-selected':'')} key={l.id}>
 {isAdmin&&selecting&&<input className="chapter-checkbox" type="checkbox" aria-label={'تحديد '+l.title} checked={chosen.includes(l.id)} disabled={busy} onChange={()=>setSelected(old=>old.includes(l.id)?old.filter(id=>id!==l.id):[...old,l.id])}/>}
 <button className="lesson-item" onClick={()=>onOpen(l.id)}><span className="lesson-number">{String(all.findIndex(r=>r.id===l.id)+1).padStart(2,'0')}</span><span className="lesson-details"><strong dir="auto">{l.title}</strong><small>{isStaff?(l.is_published?'منشور':'مخفي')+'، '+stats.total+' فقرة، ترجم منها '+stats.translated+' واعتُمد '+stats.approved:started?'آخر موضع محفوظ':'لم تبدأ بعد'}</small></span><span className="lesson-read">{started?'متابعة':'ابدأ الدراسة'} <ChevronLeft size={16}/></span></button>
 {canReview&&<div className="chapter-row-actions"><ActionButton label={'إعدادات الشابتر '+l.title} icon={Settings2} busy={busy} onClick={()=>onChapterSettings(l)}/>{isAdmin&&<><ActionButton label={l.is_published?'إخفاء '+l.title:'نشر '+l.title} icon={l.is_published?EyeOff:Eye} busy={busy||!!visibilityBusy} onClick={()=>onVisibility(l)}/>{!selecting&&<ActionButton label={'حذف '+l.title} icon={Trash2} busy={busy} danger onClick={()=>onDeleteChapters([l.id])}/>}</>}</div>}</div>})}</div>:<p className="subject-panel-empty">{isAdmin?'لا توجد شابترات بعد. استورد ملف المنهج لإضافة أول شابتر.':'لم يُنشر محتوى لهذه المادة بعد.'}</p>}
 </div>}
 </article>;
}
