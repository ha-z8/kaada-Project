// A one-time copy of the original published catalog. Private accounts, ratings,
// draft documents and credentials must never be distributed in this seed.
export const PUBLIC_SEED_VERSION='public-catalog-2026-12-30-v4';
const tables=['subjects','lessons','sections','study_document_publications','site_settings','site_feedback_form'];
const fields={
 subjects:['id','title','description','created_at'],
 lessons:['id','subject_id','title','position','source_filename','source_path','created_at','is_published'],
 sections:['id','lesson_id','position','source_page','content_en','content_ar','created_at','translated_at','translation_reviewed_at','english_reviewed_at','reviewed_at','processed_at'],
 study_document_publications:['lesson_id','source_path','published_at'],
 site_settings:['id','content','updated_at'],
 site_feedback_form:['id','title','description','published','questions','version','revision','cycle_nonce','updated_at']
};
export function validatePublicSeed(seed){
 if(seed?.version!==PUBLIC_SEED_VERSION||!seed.tables||Object.keys(seed.tables).some(k=>!tables.includes(k)))throw Error('نسخة المنهج الابتدائية غير صالحة.');
 for(const t of tables){if(!Array.isArray(seed.tables[t]))throw Error('جدول ابتدائي مفقود.');const pk=t==='study_document_publications'?'lesson_id':'id';const ids=new Set();for(const r of seed.tables[t]){if(r?.[pk]==null||ids.has(r[pk])||Object.keys(r).some(k=>!fields[t].includes(k)))throw Error('بيانات ابتدائية غير صالحة.');ids.add(r[pk]);}}
 const t=seed.tables;
 if(t.lessons.some(l=>l.is_published!==true||!t.subjects.some(s=>s.id===l.subject_id))||t.sections.some(s=>!t.lessons.some(l=>l.id===s.lesson_id))||t.study_document_publications.some(p=>!t.lessons.some(l=>l.id===p.lesson_id&&l.source_path===p.source_path)))throw Error('ترابط المنهج الابتدائي غير صحيح.');
 if(t.site_settings.length!==1||t.site_feedback_form.length!==1||!t.site_feedback_form[0].published)throw Error('إعدادات المنصة الابتدائية ناقصة.');
 return seed;
}
export const needsPublicSeed=s=>!s.storageMetadata&&s.publicSeedVersion!==PUBLIC_SEED_VERSION;
export function mergePublicSeed(state,seed){
 validatePublicSeed(seed);
 if(!needsPublicSeed(state))return false;
 const t=state.tables;
 if(state.publicSeedVersion){
  // Upgrade: only complete translations that are still empty and whose original
  // text is unchanged. Local edits and deletions always win.
  const fresh=new Map(seed.tables.sections.map(r=>[r.id,r]));
  for(const row of t.sections){const next=fresh.get(row.id);if(next?.content_ar&&!row.content_ar?.trim()&&row.content_en===next.content_en){row.content_ar=next.content_ar;row.translated_at=next.translated_at;}}
  // The published settings follow the seed until this browser saves its own.
  const published=seed.tables.site_settings[0],settings=t.site_settings.find(r=>r.id===1);
  if(settings&&settings.updated_at===published.updated_at)settings.content=structuredClone(published.content);
  state.publicSeedVersion=PUBLIC_SEED_VERSION;
  return true;
 }
 // Do not replace local edits, or reintroduce children of an already locally
 // modified/deleted lesson. Fresh public data is copied with original UUIDs.
 const existingLessons=new Set(t.lessons.map(l=>l.id));
 const existingSubjects=new Set(t.subjects.map(s=>s.id));
 for(const row of seed.tables.subjects)if(!existingSubjects.has(row.id))t.subjects.push(structuredClone(row));
 for(const row of seed.tables.lessons)if(!existingLessons.has(row.id))t.lessons.push(structuredClone(row));
 for(const row of seed.tables.sections)if(!existingLessons.has(row.lesson_id)&&!t.sections.some(x=>x.id===row.id))t.sections.push(structuredClone(row));
 for(const row of seed.tables.study_document_publications)if(!existingLessons.has(row.lesson_id)&&!t.study_document_publications.some(x=>x.lesson_id===row.lesson_id))t.study_document_publications.push(structuredClone(row));
 const settings=t.site_settings.find(r=>r.id===1);
 if(!settings||!settings.updated_at&&!Object.keys(settings.content||{}).length)t.site_settings=[structuredClone(seed.tables.site_settings[0]),...t.site_settings.filter(r=>r.id!==1)];
 const form=t.site_feedback_form.find(r=>r.id===1);
 if(!form||!form.updated_at&&form.version===1&&form.revision===1&&!form.published&&!form.questions?.length)t.site_feedback_form=[structuredClone(seed.tables.site_feedback_form[0]),...t.site_feedback_form.filter(r=>r.id!==1)];
 state.publicSeedVersion=PUBLIC_SEED_VERSION;
 return true;
}
async function get(path){const response=await fetch(path,{credentials:'same-origin'});if(!response.ok)throw Error('تعذّر تنزيل بيانات المنهج.');return response;}
export async function loadPublicSeed(){
 const [seed,manifest]=await Promise.all([get('/initial-data/catalog.json').then(r=>r.json()),get('/initial-data/asset-manifest.json').then(r=>r.json())]);
 validatePublicSeed(seed);
 const allowed=new Set([...seed.tables.study_document_publications.map(p=>'study-source/'+p.source_path),...seed.tables.site_settings[0].content.team.filter(t=>t.avatarPath).map(t=>'team-avatars/'+t.avatarPath)]);
 if(!Array.isArray(manifest)||manifest.length!==allowed.size)throw Error('قائمة ملفات المنهج ناقصة.');
 const seen=new Set();
 const assets=await Promise.all(manifest.map(async a=>{
  const key=a.bucket+'/'+a.path;
  if(!allowed.has(key)||seen.has(key)||!/^[a-z0-9-]+\.(pdf|webp)$/.test(a.file)||! /^[a-f0-9]{64}$/.test(a.sha256)||a.mime!==(a.bucket==='study-source'?'application/pdf':'image/webp'))throw Error('ملف ابتدائي غير مسموح.');
  seen.add(key);
  const bytes=await (await get('/initial-data/assets/'+a.file)).arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(bytes.byteLength!==a.size||digest!==a.sha256)throw Error('تعذّر التحقق من سلامة ملف المنهج.');
  return {key,bucket:a.bucket,path:a.path,blob:new Blob([bytes],{type:a.mime})};
 }));
 return {seed,assets};
}
