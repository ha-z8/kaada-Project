export function selectedLibraryIds(selected,rows){const valid=new Set(rows.map(r=>r.id));return [...new Set(selected)].filter(id=>valid.has(id));}
export function librarySelectionCount(library,kind,ids){const selected=new Set(ids);const lessons=library.lessons.filter(l=>kind==='subjects'?selected.has(l.subject_id):selected.has(l.id));const lessonIds=new Set(lessons.map(l=>l.id));return {subjects:kind==='subjects'?ids.length:0,lessons:lessons.length,sections:library.sections.filter(s=>lessonIds.has(s.lesson_id)).length};}
export function chapterVisibilityCounts(rows){const published=rows.filter(r=>r.is_published).length;return {all:rows.length,published,hidden:rows.length-published};}
export function chaptersOf(library,subjectId){return library.lessons.filter(l=>l.subject_id===subjectId).sort((a,b)=>(a.position??0)-(b.position??0)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));}
// Every subject keeps its own chapters. A search hit on the subject shows all of them; otherwise only the chapters that match.
export function groupedLibrary(library,{query='',visibility='all'}={}){
 const q=query.trim().toLocaleLowerCase(),has=text=>String(text||'').toLocaleLowerCase().includes(q);
 return library.subjects.map(subject=>{const all=chaptersOf(library,subject.id),whole=!q||has(subject.title)||has(subject.description);
  return {subject,all,whole,rows:all.filter(l=>(whole||has(l.title))&&(visibility==='all'||Boolean(l.is_published)===(visibility==='published')))};
 }).filter(g=>(g.whole&&visibility==='all')||g.rows.length);
}
