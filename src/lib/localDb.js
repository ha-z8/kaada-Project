// Authoritative per-origin database. The only network call confirms an original
// staff account on its first sign-in; permissions are application
// controls on a trusted local device, not a security boundary against its owner.
import bcrypt from 'bcryptjs';
import {PUBLIC_SEED_VERSION,loadPublicSeed,mergePublicSeed,needsPublicSeed} from './publicSeed.js';
import {verifyPreviousAccount} from './previousAccounts.js';
import {normalizeUsername,validUsername,usernameLoginEmail} from './username.js';
const DB='hsa-browser-local-v1', SESSION='hsa-local-session';
const tableNames=['subjects','lessons','sections','study_progress','app_roles','user_profiles','account_signup_attempts','site_settings','site_owners','site_edit_permissions','offline_edit_receipts','platform_incidents','study_document_publications','study_document_attachments','site_feedback_form','site_feedback_responses'];
const now=()=>new Date().toISOString();
const initial=()=>({users:[],tables:{...Object.fromEntries(tableNames.map(t=>[t,[]])),site_settings:[{id:1,content:{}}],site_edit_permissions:[{id:1,allow_admin_identity:false,allow_admin_team:false}],site_feedback_form:[{id:1,title:'تقييم المنصة',description:'',published:false,questions:[],version:1,revision:1,cycle_nonce:crypto.randomUUID()}]}});
let opening,readyPromise;
const urls=new Map(), listeners=new Set();
const uid=()=>sessionStorage.getItem(SESSION);
const fail=message=>Object.assign(Error(message),{code:'LOCAL_DB',status:403});
const owner=(s,id=uid())=>s.tables.site_owners.some(r=>r.user_id===id);
const role=(s,id=uid())=>owner(s,id)?'admin':s.tables.app_roles.find(r=>r.user_id===id)?.role||'user';
const isAdmin=s=>role(s)==='admin', isStaff=s=>['admin','teacher'].includes(role(s));
const cleanUser=u=>u?{id:u.id,email:u.email,user_metadata:u.raw_user_meta_data||{},created_at:u.created_at}:null;
const session=s=>{const user=cleanUser(s.users.find(u=>u.id===uid()));return user?{user,access_token:'local-session',expires_at:Math.floor(Date.now()/1000)+86400}:null};
function open(){if(!opening)opening=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('state');r.result.createObjectStore('assets',{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return opening;}
async function stateOperation(write,fn){const db=await open();return new Promise((resolve,reject)=>{let value,reason;const tx=db.transaction('state',write?'readwrite':'readonly'),store=tx.objectStore('state'),r=store.get('main');r.onsuccess=()=>{try{const s=r.result||initial();value=fn(s);if(write)store.put(s,'main');}catch(e){reason=e;tx.abort();}};tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(reason||tx.error||Error('تعذّر حفظ البيانات المحلية.'));});}
async function assetOp(mode,fn){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('assets',mode),store=tx.objectStore('assets');let req,value;try{req=fn(store);if(req)req.onsuccess=()=>value=req.result;}catch(e){tx.abort();reject(e);}tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(tx.error||Error('تعذّر حفظ الملف.'));});}
const key=(bucket,path)=>bucket+'/'+path;
// Safari private browsing cannot keep Blobs in IndexedDB (the transaction never
// ends and the site stays on its loading screen), so files are stored as bytes.
// Rows saved by earlier versions still hold a Blob and stay readable.
const packAsset=async({key,bucket,path,blob})=>({key,bucket,path,bytes:await blob.arrayBuffer(),type:blob.type});
const unpackAsset=a=>a?.bytes?{key:a.key,bucket:a.bucket,path:a.path,blob:new Blob([a.bytes],{type:a.type})}:a;
function registerUrl(asset){if(urls.has(asset.key))URL.revokeObjectURL(urls.get(asset.key));urls.set(asset.key,URL.createObjectURL(asset.blob));}
let seedError='';
async function installPublicSeed(){
 if(typeof window==='undefined'||!await stateOperation(false,needsPublicSeed))return;
 const loaded=await loadPublicSeed(),seed=loaded.seed,assets=await Promise.all(loaded.assets.map(packAsset)),db=await open();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','assets'],'readwrite'),state=tx.objectStore('state'),files=tx.objectStore('assets');
  let reason;const r=state.get('main');
  r.onsuccess=()=>{try{
   const s=r.result||initial();if(!mergePublicSeed(s,seed))return;
   for(const asset of assets){const check=files.get(asset.key);check.onsuccess=()=>{if(!check.result)files.put(asset);};}
   state.put(s,'main');
  }catch(e){reason=e;tx.abort();}};
  tx.oncomplete=resolve;tx.onabort=()=>reject(reason||tx.error||Error('تعذّرت استعادة المنهج.'));
 });
}
async function ready(){if(!readyPromise)readyPromise=(async()=>{await stateOperation(true,()=>null);try{await installPublicSeed();}catch(e){seedError='تعذّرت تهيئة المنهج الأصلي. أعد الاتصال بالإنترنت ثم حدّث الصفحة.';console.warn('HSA initial catalog:',e.message);}for(const a of await assetOp('readonly',s=>s.getAll()))if(a.key.startsWith('team-avatars/'))registerUrl(unpackAsset(a));})();return readyPromise;}
const eq=(a,b)=>a===b||a!=null&&b!=null&&String(a)===String(b);
function rowsFor(s,name){const t=s.tables;const pub=t.lessons.filter(x=>x.is_published===true),published=new Set(pub.map(x=>x.id));
 if(name==='public_catalog_subjects')return t.subjects.filter(x=>pub.some(l=>l.subject_id===x.id));
 if(name==='public_catalog_lessons')return pub;
 if(name==='public_catalog_sections')return t.sections.filter(x=>published.has(x.lesson_id));
 if(name==='study_document_publications')return t[name];
 if(name==='site_settings'||name==='site_feedback_form')return t[name];
 if(name==='user_profiles'||name==='app_roles'||name==='study_progress')return isAdmin(s)?t[name]:t[name].filter(x=>x.user_id===uid());
 if(name==='site_edit_permissions')return isStaff(s)?t[name]:[];
 if(name==='site_feedback_responses'||name==='platform_incidents')return isAdmin(s)?t[name]:[];
 return isStaff(s)?(t[name]||[]):[];
}
function canWrite(s,name,op,row){if(name==='site_feedback_responses'&&op==='insert'){const f=s.tables.site_feedback_form[0];return f?.published&&eq(f.version,row.form_version)&&JSON.stringify(f.questions)===JSON.stringify(row.questions);}
 if(name==='user_profiles'&&op==='update')return row.user_id===uid()||isAdmin(s)&&!owner(s,row.user_id);
 if(name==='study_progress')return !!uid()&&row.user_id===uid();
 if(name==='site_edit_permissions')return owner(s);
 if(name==='sections')return isStaff(s)&&(op==='update'||op==='delete'||isAdmin(s));
 return isAdmin(s)&&!['app_roles','site_owners','account_signup_attempts','offline_edit_receipts','user_profiles'].includes(name);
}
const pk=t=>['app_roles','user_profiles','site_owners'].includes(t)?['user_id']:['study_document_publications','study_document_attachments'].includes(t)?['lesson_id']:t==='study_progress'?['user_id','lesson_id']:['id'];
function removeRows(s,t,rows){const set=new Set(rows),ids=new Set(rows.map(r=>r.id));s.tables[t]=s.tables[t].filter(r=>!set.has(r));if(t==='subjects')removeRows(s,'lessons',s.tables.lessons.filter(r=>ids.has(r.subject_id)));if(t==='lessons'){removeRows(s,'sections',s.tables.sections.filter(r=>ids.has(r.lesson_id)));for(const k of ['study_progress','study_document_publications','study_document_attachments'])s.tables[k]=s.tables[k].filter(r=>!ids.has(r.lesson_id));}if(t==='sections')s.tables.study_progress=s.tables.study_progress.filter(r=>!ids.has(r.section_id));}
class Query{
 constructor(name){this.name=name;this.op='select';this.filters=[];this.sort=[];this.fields='*';this.returning=false;}
 select(fields='*'){this.fields=fields;this.returning=true;return this;}
 eq(k,v){this.filters.push(r=>eq(r[k],v));return this;}
 gt(k,v){this.filters.push(r=>r[k]>v);return this;}
 order(k,{ascending=true}={}){this.sort.push([k,ascending]);return this;}
 range(a,b){this.start=a;this.end=b+1;return this;}
 limit(n){this.start=0;this.end=n;return this;}
 insert(v){this.op='insert';this.values=v;return this;}
 upsert(v,o={}){this.op='upsert';this.values=v;this.conflict=o.onConflict?.split(',');return this;}
 update(v){this.op='update';this.values=v;return this;}
 delete(){this.op='delete';return this;}
 single(){this.one='required';return this;}
 maybeSingle(){this.one='optional';return this;}
 then(a,b){return this.run().then(a,b);}
 async run(){try{const data=await stateOperation(this.op!=='select',s=>{let rows=rowsFor(s,this.name).filter(r=>this.filters.every(f=>f(r)));const table=s.tables[this.name];
 if(this.op!=='select'){if(!table)throw fail('جدول غير متاح للتعديل.');if(['insert','upsert'].includes(this.op)){rows=[];for(const raw of Array.isArray(this.values)?this.values:[this.values]){const row={created_at:now(),...(['subjects','lessons','sections'].includes(this.name)?{user_id:uid()}:{}),...raw};if(pk(this.name).includes('id')&&!row.id)row.id=crypto.randomUUID();if(this.name==='lessons'){row.position??=table.filter(x=>x.subject_id===row.subject_id).length;row.is_published??=false;}if(!canWrite(s,this.name,this.op,row))throw fail('لا تملك صلاحية الحفظ.');const keys=this.conflict||pk(this.name);const existing=table.find(x=>keys.every(k=>eq(x[k],row[k])));if(existing){if(this.op==='insert')throw Object.assign(Error('السجل موجود مسبقًا.'),{code:'23505'});Object.assign(existing,raw);rows.push(existing);}else{table.push(row);rows.push(row);}}}
 else{if(!rows.length&&this.one==='required')throw fail('السجل غير موجود.');for(const row of rows)if(!canWrite(s,this.name,this.op,row))throw fail('لا تملك صلاحية التعديل.');if(this.op==='update')for(const row of rows)Object.assign(row,this.values);else removeRows(s,this.name,rows);}
 if(!this.returning)return null;}
 rows=rows.slice().sort((a,b)=>{for(const [k,asc] of this.sort){if(eq(a[k],b[k]))continue;return (a[k]==null?-1:b[k]==null?1:a[k]>b[k]?1:-1)*(asc?1:-1);}return 0;}).slice(this.start||0,this.end);
 if(this.fields!=='*')rows=rows.map(r=>Object.fromEntries(this.fields.split(',').map(k=>[k.trim(),r[k.trim()]])));
 if(this.one){if(rows.length>1||(!rows.length&&this.one==='required'))throw Error('لم يتم العثور على سجل واحد.');return rows[0]||null;}return rows;});return {data,error:null};}catch(error){return {data:null,error};}}
}
async function notify(event){const s=await stateOperation(false,session);for(const cb of listeners)cb(event,s);return s;}
async function passwordHash(password){if(typeof password!=='string'||password.length<8||new TextEncoder().encode(password).length>72)throw Error('كلمة المرور يجب أن تكون بين 8 و72 بايت.');return bcrypt.hash(password,12);}
async function setupOwner(fields){const hash=await passwordHash(fields.password);await stateOperation(true,s=>{if(s.users.length)throw fail('توجد حسابات بالفعل.'); // synchronous mutation
 const name=normalizeUsername(fields.username);if(!validUsername(name))throw fail('اسم المستخدم غير صالح.');const id=crypto.randomUUID(),created_at=now(),display_name=String(fields.display_name||name);s.users.push({id,email:usernameLoginEmail(name),encrypted_password:hash,created_at,raw_user_meta_data:{username:name,display_name}});s.tables.user_profiles.push({user_id:id,username:name,display_name,avatar_path:'',created_at});s.tables.app_roles.push({user_id:id,role:'admin'});s.tables.site_owners.push({user_id:id});});}
async function account(action,fields={}){const hash=fields.password?await passwordHash(fields.password):null;return stateOperation(action!=='list',s=>{if(!isAdmin(s))throw fail('إدارة الحسابات للمشرف فقط.');const t=s.tables;
 if(action==='list')return {accounts:t.user_profiles.map(p=>({...p,role:role(s,p.user_id),is_owner:owner(s,p.user_id)}))};
 if(action==='create'){if(!hash)throw fail('كلمة المرور مطلوبة.');const name=normalizeUsername(fields.username);if(!validUsername(name)||t.user_profiles.some(p=>normalizeUsername(p.username)===name))throw fail('اسم المستخدم غير متاح.');const id=crypto.randomUUID(),created_at=now(),display_name=String(fields.display_name||name);s.users.push({id,email:usernameLoginEmail(name),encrypted_password:hash,created_at,raw_user_meta_data:{username:name,display_name}});t.user_profiles.push({user_id:id,username:name,display_name,avatar_path:fields.avatar_path||'',created_at});t.app_roles.push({user_id:id,role:fields.role==='admin'?'admin':'teacher'});return {ok:true,user_id:id};}
 const id=fields.user_id,p=t.user_profiles.find(x=>x.user_id===id),u=s.users.find(x=>x.id===id);if(!p||!u||owner(s,id)&&id!==uid())throw fail('الحساب غير متاح للتعديل.');
 if(action==='delete'){if(id===uid()||owner(s,id))throw fail('لا يمكن حذف حسابك أو حساب المالك.');s.users=s.users.filter(x=>x.id!==id);for(const k of ['user_profiles','app_roles','study_progress'])t[k]=t[k].filter(x=>x.user_id!==id);return {ok:true};}
 if(action==='update'){const name=normalizeUsername(fields.username||p.username);if(!validUsername(name)||t.user_profiles.some(x=>x.user_id!==id&&normalizeUsername(x.username)===name))throw fail('اسم المستخدم غير متاح.');Object.assign(p,{username:name,display_name:String(fields.display_name??p.display_name),avatar_path:fields.avatar_path??p.avatar_path});u.email=usernameLoginEmail(name);u.raw_user_meta_data={...u.raw_user_meta_data,username:name,display_name:p.display_name};if(hash)u.encrypted_password=hash;if(!owner(s,id)&&id!==uid())t.app_roles.find(x=>x.user_id===id).role=fields.role==='admin'?'admin':'teacher';return {ok:true};}throw fail('عملية غير معروفة.');});}
// Keeps an account the original database has just confirmed, so later sign-ins work offline.
async function linkPreviousAccount(email,password){
 const found=await verifyPreviousAccount(email,password);if(!found)return null;
 const encrypted_password=await bcrypt.hash(password,12),username=normalizeUsername(found.profile.username),{display_name}=found.profile;
 return stateOperation(true,s=>{
  const t=s.tables,existing=t.user_profiles.find(p=>normalizeUsername(p.username)===username),id=existing?.user_id||found.id;
  const user=s.users.find(u=>u.id===id),details={encrypted_password,previous_account:true};
  if(user)Object.assign(user,details);
  else s.users.push({id,email:usernameLoginEmail(username),created_at:found.profile.created_at,raw_user_meta_data:{username,display_name},...details});
  if(!existing)t.user_profiles.push({user_id:id,username,display_name,avatar_path:urls.has(key('team-avatars',found.profile.avatar_path))?found.profile.avatar_path:'',created_at:found.profile.created_at});
  t.app_roles=[...t.app_roles.filter(r=>r.user_id!==id),{user_id:id,role:found.role}];
  if(found.isOwner&&!owner(s,id))t.site_owners.push({user_id:id});
  return s.users.find(u=>u.id===id);
 });
}
const auth={
 async signInWithPassword({email,password}){try{let user=await stateOperation(false,s=>s.users.find(u=>String(u.email).toLowerCase()===String(email).toLowerCase()||s.tables.user_profiles.some(p=>p.user_id===u.id&&normalizeUsername(p.username)+'@accounts.kaada.invalid'===email)));if(!user?.encrypted_password||!await bcrypt.compare(password,user.encrypted_password.replace(/^\$2y\$/,'$2b$')))user=user?.previous_account?null:await linkPreviousAccount(email,password);if(!user)throw Error('اسم المستخدم أو كلمة المرور غير صحيحة.');sessionStorage.setItem(SESSION,user.id);return {data:{user:cleanUser(user),session:await notify('SIGNED_IN')},error:null};}catch(error){return {data:{user:null,session:null},error};}},
 async getSession(){return {data:{session:await stateOperation(false,session)},error:null};},
 async getUser(){return {data:{user:(await stateOperation(false,session))?.user||null},error:null};},
 async refreshSession(){return auth.getSession();},
 onAuthStateChange(cb){listeners.add(cb);return {data:{subscription:{unsubscribe:()=>listeners.delete(cb)}}};},
 async signOut(){sessionStorage.removeItem(SESSION);await notify('SIGNED_OUT');return {error:null};},
 async updateUser({password}){try{const hash=await passwordHash(password);const user=await stateOperation(true,s=>{const u=s.users.find(x=>x.id===uid());if(!u)throw fail('سجّل الدخول.');u.encrypted_password=hash;return cleanUser(u);});return {data:{user},error:null};}catch(error){return {error};}}
};
const storage={from:bucket=>({
 async upload(path,file,o={}){try{await stateOperation(false,s=>{if(!isStaff(s)||!['team-avatars','study-source','study-audio'].includes(bucket))throw fail('لا تملك صلاحية رفع الملفات.');if(bucket!=='team-avatars'&&!isAdmin(s))throw fail('رفع الملفات للمشرف.');if(bucket==='team-avatars'&&path.startsWith('team/')&&!isAdmin(s))throw fail('رفع صور الفريق للمشرف.');if(bucket==='team-avatars'&&path.startsWith('staff/')&&!isAdmin(s)&&!path.startsWith('staff/'+uid()+'/'))throw fail('لا تملك صلاحية تعديل هذه الصورة.');});const a={key:key(bucket,path),bucket,path,blob:file},row=await packAsset(a);await assetOp('readwrite',s=>o.upsert?s.put(row):s.add(row));if(bucket==='team-avatars')registerUrl(a);return {data:{path},error:null};}catch(error){return {error};}},
 async download(path){try{await stateOperation(false,s=>{if(bucket==='study-source'&&!isStaff(s)&&!s.tables.study_document_publications.some(p=>p.source_path===path&&s.tables.lessons.some(l=>l.id===p.lesson_id&&l.is_published)))throw fail('الملف غير متاح.');if(bucket==='study-audio'&&!isStaff(s))throw fail('التسجيل غير متاح.');});const a=unpackAsset(await assetOp('readonly',s=>s.get(key(bucket,path))));if(!a)throw Error('الملف غير محفوظ على الجهاز.');return {data:a.blob,error:null};}catch(error){return {data:null,error};}},
 async createSignedUrl(path){const {data,error}=await storage.from(bucket).download(path);return error?{data:null,error}:{data:{signedUrl:URL.createObjectURL(data)},error:null};},
 async remove(paths){try{await stateOperation(false,s=>{if(!isAdmin(s))throw fail('الحذف للمشرف.');});for(const path of paths){await assetOp('readwrite',s=>s.delete(key(bucket,path)));const k=key(bucket,path);if(urls.has(k)){URL.revokeObjectURL(urls.get(k));urls.delete(k);}}return {data:[],error:null};}catch(error){return {error};}}
})};
async function updateOwnProfile({username,display_name}){return stateOperation(true,s=>{const p=s.tables.user_profiles.find(x=>x.user_id===uid()),u=s.users.find(x=>x.id===uid()),name=normalizeUsername(username);if(!p||!u||!validUsername(name)||s.tables.user_profiles.some(x=>x.user_id!==uid()&&normalizeUsername(x.username)===name))throw fail('اسم المستخدم غير متاح.');p.username=name;p.display_name=String(display_name||name).trim();u.email=usernameLoginEmail(name);u.raw_user_meta_data={...u.raw_user_meta_data,username:name,display_name:p.display_name};return {...p};});}
async function rpc(name,args={}){try{const data=await stateOperation(name!=='is_site_owner',s=>{if(name==='is_site_owner')return owner(s);if(name==='apply_offline_edit'){const {p_entity:t,p_record_id:id,p_patch:patch,p_expected:expected}=args;const r=s.tables[t]?.find(x=>eq(x.id,id));if(!r)return {status:'missing'};if(!canWrite(s,t,'update',r))throw fail('غير مصرح.');if(Object.entries(expected||{}).some(([k,v])=>JSON.stringify(r[k]??null)!==JSON.stringify(v??null)))return {status:'conflict',server:r};Object.assign(r,patch);return {status:'applied'};}if(!isAdmin(s))throw fail('غير مصرح.');if(name==='delete_library_items'){const t=args.p_kind;if(!['subjects','lessons'].includes(t))throw fail('نوع غير صالح.');const rows=s.tables[t].filter(r=>args.p_ids.includes(r.id)&&(!args.p_subject_id||r.subject_id===args.p_subject_id));if(rows.length!==args.p_ids.length)throw fail('لم تتطابق العناصر.');removeRows(s,t,rows);return rows.length;}if(name==='delete_site_feedback_responses'){const t='site_feedback_responses',rows=s.tables[t].filter(r=>(args.p_version==null||eq(r.form_version,args.p_version))&&(!args.p_ids||args.p_ids.includes(r.id)));if(rows.length!==args.p_expected_count)throw fail('تغير عدد الاستجابات، أعد المحاولة.');removeRows(s,t,rows);return rows.length;}throw fail('إجراء غير متاح.');});return {data,error:null};}catch(error){return {data:null,error};}}
export const localDb={available:true,ready,get seedError(){return seedError;},from:t=>new Query(t),auth,storage,rpc,account,setupOwner,updateOwnProfile,assetUrl:(b,p)=>urls.get(key(b,p))||'',hasAccounts:()=>stateOperation(false,s=>s.users.length>0),canBackup:()=>stateOperation(false,s=>!s.users.length||owner(s)),async snapshot(){if(!await this.canBackup())throw fail('النسخ الاحتياطي لمطور المنصة.');return {state:await stateOperation(false,s=>s),assets:(await assetOp('readonly',s=>s.getAll())).map(unpackAsset)};},async restore(state,assets){if(!await this.canBackup())throw fail('الاستعادة لمطور المنصة.');const db=await open(),rows=await Promise.all(assets.map(packAsset));await new Promise((resolve,reject)=>{const tx=db.transaction(['state','assets'],'readwrite');tx.objectStore('state').put({...state,publicSeedVersion:state.publicSeedVersion||PUBLIC_SEED_VERSION},'main');const a=tx.objectStore('assets');a.clear();for(const file of rows)a.put(file);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('فشلت الاستعادة.'));});sessionStorage.removeItem(SESSION);}};
export const configured=true;
