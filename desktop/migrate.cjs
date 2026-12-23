/* Run once on the user's machine. Never commit credentials, database, or exported files. */
const {Client}=require('pg');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {createStore,assess,now}=require('./db.cjs');
const quote=s=>'"'+s.replace(/"/g,'""')+'"';
const asJson=(v,f)=>{if(typeof v==='string')try{return JSON.parse(v)}catch{return f}return v??f;};
const questions=(v,version)=>asJson(v,[]).map((q,i)=>({id:String(q?.id||version+'-'+i),text:String(typeof q==='string'?q:q?.text||q?.label||q?.question||'سؤال '+(i+1)),type:q?.type==='text'?'text':'rating'}));
async function migrate(){
 const raw=process.env.HSA_SUPABASE_DB_URL,storage=process.env.HSA_SUPABASE_SERVICE_ROLE_KEY,origin=process.env.HSA_SUPABASE_URL;
 const out=process.env.HSA_DATA_DIR;
 if(!raw||!storage||!origin||!out)throw Error('اضبط HSA_SUPABASE_DB_URL و HSA_SUPABASE_SERVICE_ROLE_KEY و HSA_SUPABASE_URL و HSA_DATA_DIR محليًا.');
 const dir=path.resolve(out);
 if(fs.existsSync(dir))throw Error('اختر مجلد بيانات جديدًا غير موجود؛ لن تُستبدل بيانات حالية.');
 const url=new URL(raw);for(const k of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(k);
 const base=new URL(origin);if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co'))throw Error('عنوان Supabase غير صالح.');
 const stage=dir+'.import-'+randomUUID();let local,client;
 try{
  client=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true,...(process.env.HSA_PG_CA_FILE?{ca:fs.readFileSync(process.env.HSA_PG_CA_FILE,'utf8')}:{})},connectionTimeoutMillis:30000});
  await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const fetchRows=async sql=>(await client.query(sql)).rows;
  const tables=await fetchRows("SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname='public' ORDER BY tablename");
  const legacy={};for(const {tablename} of tables){legacy[tablename]=await fetchRows('SELECT * FROM public.'+quote(tablename));console.log(tablename+': '+legacy[tablename].length);}
  const users=await fetchRows('SELECT id,email,encrypted_password,raw_user_meta_data,created_at FROM auth.users');
  const objects=await fetchRows('SELECT bucket_id,name,metadata FROM storage.objects ORDER BY bucket_id,name');
  const buckets=await fetchRows('SELECT id,name,public FROM storage.buckets');await client.query('COMMIT');await client.end();client=null;
  local=createStore(stage);const {run,tx}=local;
  const j=JSON.stringify,files=new Map();
  for(const o of objects){
   const u=new URL('/storage/v1/object/authenticated/'+encodeURIComponent(o.bucket_id)+'/'+o.name.split('/').map(encodeURIComponent).join('/'),base);
   const response=await fetch(u,{headers:{Authorization:'Bearer '+storage,apikey:storage},redirect:'error',signal:AbortSignal.timeout(180000)});
   if(!response.ok)throw Error('تعذر تنزيل أحد ملفات التخزين: HTTP '+response.status);
   const bytes=Buffer.from(await response.arrayBuffer()),mime=o.metadata?.mimetype||response.headers.get('content-type')||'application/octet-stream',key=o.bucket_id+'/'+o.name;
   if(o.metadata?.size!=null&&Number(o.metadata.size)!==bytes.length)throw Error('حجم ملف التخزين غير مطابق.');
   run('INSERT INTO assets VALUES(?,?,?,?)',key,mime,bytes,j(o.metadata||{}));files.set(key,{mime,bytes});
  }
  const find=(name,bucket)=>{if(!name)return null;const s=String(name).replace(/^\//,'');if(files.has(s))return s;if(files.has(bucket+'/'+s))return bucket+'/'+s;const match=[...files.keys()].filter(k=>k.endsWith('/'+s));return match.length===1?match[0]:null;};
  const roster=legacy.user_profiles||[],owners=new Set((legacy.site_owners||[]).map(x=>x.user_id));
  const roleFor=id=>{const rs=(legacy.app_roles||[]).filter(r=>r.user_id===id).map(r=>r.role);return owners.has(id)?'owner':rs.includes('admin')?'admin':rs.includes('teacher')?'reviewer':'student';};
  tx(()=>{
   for(const [table,rows] of Object.entries(legacy))rows.forEach((row,i)=>run('INSERT INTO legacy_rows VALUES(?,?,?)',table,i,j(row)));
   buckets.forEach((row,i)=>run('INSERT INTO legacy_rows VALUES(?,?,?)','storage.buckets',i,j(row)));
   objects.forEach((row,i)=>run('INSERT INTO legacy_rows VALUES(?,?,?)','storage.objects',i,j(row)));
   const usernames=new Set();for(const u of users){const p=roster.find(x=>x.user_id===u.id)||{},key=find(p.avatar_path,'team-avatars'),file=files.get(key);let username=String(p.username||u.raw_user_meta_data?.username||u.email?.split('@')[0]||u.id);if(usernames.has(username.toLowerCase()))username+='-'+u.id.slice(0,6);usernames.add(username.toLowerCase());const avatar=file&&/^image\/(png|jpeg|webp|gif)$/.test(file.mime)&&file.bytes.length<2*1024*1024?'data:'+file.mime+';base64,'+file.bytes.toString('base64'):null;
   run('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)',u.id,username,p.display_name||u.raw_user_meta_data?.display_name||username,roleFor(u.id),u.encrypted_password||'',avatar,String(u.created_at||now()));}
   if(users.length&&!local.one("SELECT id FROM accounts WHERE role='owner'")){const a=local.one("SELECT id FROM accounts WHERE role='admin' ORDER BY created LIMIT 1");if(!a)throw Error('لا يوجد مالك أو مشرف قابل للنقل.');run("UPDATE accounts SET role='owner' WHERE id=?",a.id);}
   for(const s of legacy.subjects||[])run('INSERT INTO subjects VALUES(?,?,?,?)',s.id,s.title,s.description||'',String(s.created_at||now()));
   for(const l of legacy.lessons||[]){const attachment=(legacy.study_document_attachments||[]).find(x=>x.lesson_id===l.id),publication=(legacy.study_document_publications||[]).find(x=>x.lesson_id===l.id);const name=l.source_path||attachment?.source_path||publication?.source_path;
    run('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?)',l.id,l.subject_id,l.title,l.source_filename||'ملف المنهج',find(name,'study-source'),0,String(l.created_at||now()),l.is_published?1:0);}
   for(const s of legacy.sections||[]){const source=s.content_en||'',target=s.content_ar||'',result=assess(source,target),status=s.translation_reviewed_at&&target?'approved':result.status;run('INSERT INTO sections VALUES(?,?,?,?,?,?,?,?,?)',s.id,s.lesson_id,s.position||0,s.source_page||null,source,target,status,j(result.issues),String(s.translated_at||s.created_at||now()));}
   for(const s of legacy.study_progress||[])run('INSERT OR REPLACE INTO progress VALUES(?,?,?,?)',s.user_id,s.lesson_id,s.section_id,String(s.updated_at||now()));
   for(const s of legacy.site_settings||[]){const identity=asJson(s.content,{});run('INSERT OR REPLACE INTO settings VALUES(?,?)','siteIdentity',j(identity));if(identity.siteName)run('INSERT OR REPLACE INTO settings VALUES(?,?)','platformName',j(identity.siteName));}
   const byVersion=new Map();for(const f of legacy.site_feedback_form||[]){const version=String(f.version??'current'),id=String(f.id);byVersion.set(version,id);run('INSERT INTO forms VALUES(?,?,?,?,?,?,?)',id,f.title||'تقييم المنصة',f.description||'',j(questions(f.questions,version)),f.published?1:0,String(f.updated_at||now()),String(f.updated_at||now()));}
   for(const r of legacy.site_feedback_responses||[]){const version=String(r.form_version??'legacy');let id=byVersion.get(version);if(!id){id='legacy-form-'+version;byVersion.set(version,id);run('INSERT INTO forms VALUES(?,?,?,?,?,?,?)',id,'تقييم سابق '+version,'',j(questions(r.questions,version)),0,String(r.created_at||now()),now());}const qs=questions(r.questions,version),rawAnswers=asJson(r.answers,[]),answers={};qs.forEach((q,i)=>{const a=Array.isArray(rawAnswers)?rawAnswers[i]:rawAnswers[q.id];answers[q.id]=q.type==='text'?String(a?.note??a??''):Number(a?.rating??a??0);if(a?.note)answers[q.id+'_note']=String(a.note);});run('INSERT INTO responses VALUES(?,?,?,?,?,?)',r.id,id,j(qs),j(answers),String(r.created_at||now()),null);}
   run('INSERT OR REPLACE INTO settings VALUES(?,?)','migration',j({date:now(),tables:tables.length,users:users.length,files:objects.length}));
  });
  if(local.one('PRAGMA integrity_check').integrity_check!=='ok')throw Error('فشل التحقق من سلامة قاعدة البيانات.');
  console.log('Transferred: '+users.length+' accounts, '+objects.length+' files, '+(legacy.sections||[]).length+' sections.');
  local.close();local=null;fs.renameSync(stage,dir);console.log('Migration complete. Open desktop with HSA_DATA_DIR pointing to '+dir);
 }catch(error){try{local?.close()}catch{}try{await client?.end()}catch{}fs.rmSync(stage,{recursive:true,force:true});throw error;}
}
migrate().catch(e=>{console.error('Migration failed: '+String(e.message).replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[connection redacted]'));process.exitCode=1;});
