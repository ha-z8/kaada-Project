// Local, extractive curriculum description. Never invent content from a subject name.
const clean=v=>String(v||'').replace(/\s+/gu,' ').trim();
const bad=/^(?:restricted|confidential|copyright|all rights reserved|table of contents|contents|فهرس المحتويات|حقوق النشر|مقيد|سري|صفحة\s*\d+|page\s*\d+|\d+)$/iu;
const chapter=/^(?:#{1,4}\s*)?(?:chapter|unit|module|lecture|section|الفصل|الوحدة|المحاضرة|الباب)\s+[0-9٠-٩IVXLCDM]+\s*[:.\-–—]?\s*(.*)$/iu;
const isUseful=s=>s.length>=12&&s.length<=145&&!bad.test(s)&&!/\.{3,}|https?:\/\/|@/iu.test(s)&&/\p{L}/u.test(s);
function topicFromTitle(s){const title=clean(s),hit=title.match(chapter);return hit?clean(hit[1]):'';}
export function describeCurriculum({chapters=[],sections=[]}={}){
 const topics=[],seen=new Set(),add=s=>{s=clean(s).replace(/^[•#\-]+\s*/u,'').replace(/[.،؛:]+$/u,'');const k=s.toLowerCase();if(isUseful(s)&&!seen.has(k)){seen.add(k);topics.push(s);}};
 // Read all supplied sections, prioritizing actual headings and explicit objectives.
 const passages=[...sections,...chapters.flatMap(c=>c.sections||[])].map(v=>typeof v==='string'?v:(v?.content_en||v?.text||''));
 for(const c of chapters)add(topicFromTitle(c.title));
 const samples=[];
 for(const raw of passages){
  const lines=String(raw).split(/\n/u).map(clean).filter(Boolean);
  for(let i=0;i<lines.length;i++){
   const line=lines[i],hit=line.match(chapter);
   if(hit){add(hit[1]||lines[i+1]);continue;}
   const heading=line.match(/^(?:learning objectives?|objectives?|topics?|أهداف التعلم|موضوعات|محاور)\s*[:：]\s*(.+)$/iu);if(heading)add(heading[1]);
   if(/^#{1,4}\s+/u.test(line))add(line.replace(/^#+\s+/u,''));
   if(line.length>=45&&line.length<=200&&!bad.test(line)&&!/@|https?:\/\//iu.test(line)&&/\p{L}/u.test(line))samples.push(line);
  }
 }
 if(topics.length)return 'يتناول المنهج موضوعات من محتواه الدراسي، أبرزها: '+topics.slice(0,4).map(s=>'«'+s+'»').join('، ')+'.';
 // Only quote a real source excerpt if headings could not be detected.
 const excerpt=samples.find(s=>/\p{Script=Arabic}/u.test(s))||samples[0];
 if(excerpt)return 'من موضوعات المنهج كما وردت في النص الدراسي: «'+excerpt+'».';
 return '';
}
export function subjectCurriculum(library,id,extra=[]){
 const lessons=(library.lessons||[]).filter(l=>l.subject_id===id),ids=new Set(lessons.map(l=>l.id));
 return {chapters:[...lessons.map(l=>({title:l.title,sections:[]})),...extra],sections:(library.sections||[]).filter(s=>ids.has(s.lesson_id))};
}
export function curriculumStats(sections){const list=sections||[],total=list.length,translated=list.filter(s=>s.content_ar?.trim()).length,approved=list.filter(s=>s.english_reviewed_at&&s.translation_reviewed_at).length;return {total,translated,approved,missing:total-translated,percent:total?Math.round(approved/total*100):0};}

export function splitBilingualDescription(value){const text=String(value||'').trim();const parts=text.split(/\n\s*\n/u);if(parts.length===2&&/[\u0600-\u06ff]/u.test(parts[0])&&/[a-z]{3,}/i.test(parts[1])&&!/[\u0600-\u06ff]/u.test(parts[1]))return {ar:parts[0],en:parts[1]};return /[\u0600-\u06ff]/u.test(text)?{ar:text,en:''}:{ar:'',en:text};}
export function joinBilingualDescription(ar,en){return [String(ar||'').trim(),String(en||'').trim()].filter(Boolean).join('\n\n');}
export function isLegacyExtractiveDescription(value){return /^يتناول المنهج موضوعات من محتواه الدراسي، أبرزها:|^من موضوعات المنهج كما وردت في النص الدراسي:/u.test(String(value||'').trim());}
