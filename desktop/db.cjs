const {DatabaseSync}=require('node:sqlite');
const {randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash}=require('node:crypto');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const now=()=>new Date().toISOString();
const str=(v,max=100000)=>String(v??'').trim().slice(0,max);
const required=(v,max=100000)=>{const s=str(v,max);if(!s)throw Error('أكمل الحقول المطلوبة.');return s;};
const json=v=>JSON.stringify(v??null);
const parse=(v,fallback)=>{try{return JSON.parse(v)??fallback}catch{return fallback}};
const norm=s=>str(s).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي');
const roles=['owner','admin','reviewer','student'];
const states=['pending','machine','review','edit','approved','removed'];
function passwordHash(password){if(typeof password!=='string'||password.length<8||password.length>256)throw Error('كلمة المرور من 8 إلى 256 حرفًا.');const salt=randomBytes(16);return 'scrypt:'+salt.toString('hex')+':'+scryptSync(password,salt,64).toString('hex');}
function verifyPassword(password,hash){if(typeof password!=='string'||password.length>256||!hash)return false;try{if(/^\$2[aby]\$/.test(hash))return require('bcryptjs').compareSync(password,hash.replace(/^\$2y\$/,'$2b$'));const [kind,salt,key]=hash.split(':');if(kind!=='scrypt'||!salt||!key)return false;return timingSafeEqual(scryptSync(password,Buffer.from(salt,'hex'),64),Buffer.from(key,'hex'));}catch{return false;}}
function assess(source,target,terms=[]){
 const a=str(source),b=str(target),issues=[];
 if(!b)return {status:'pending',issues:['لا توجد ترجمة']};
 const nums=t=>(t.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).match(/\d+(?:[.,]\d+)*/g)||[]).sort().join('|');
 if(nums(a)!==nums(b))issues.push('اختلاف الأرقام');
 if(!/\p{Script=Arabic}/u.test(b))issues.push('النص ليس عربيًا');
 if(b.length<Math.min(15,a.length*.18)||b.length>a.length*3.5+60)issues.push('طول غير معتاد');
 if(norm(a)===norm(b))issues.push('مطابقة الأصل دون ترجمة');
 const symbols=t=>(t.match(/[=±≤≥×÷%]/g)||[]).sort().join('');
 if(symbols(a)!==symbols(b))issues.push('اختلاف الرموز');
 for(const term of terms)if(norm(a).includes(norm(term.en))&&!norm(b).includes(norm(term.ar)))issues.push('تحقق من المصطلح: '+term.en+' ← '+term.ar);
 return {status:issues.length?'review':'machine',issues};
}
function createStore(dir){
 mkdirSync(dir,{recursive:true});
 const db=new DatabaseSync(path.join(dir,'study.sqlite'));
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,name TEXT NOT NULL,role TEXT NOT NULL,hash TEXT NOT NULL,avatar TEXT,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS subjects(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT DEFAULT '',created TEXT);
 CREATE TABLE IF NOT EXISTS lessons(id TEXT PRIMARY KEY,subject_id TEXT NOT NULL REFERENCES subjects(id),title TEXT NOT NULL,file_name TEXT,source_key TEXT,total_pages INTEGER DEFAULT 0,created TEXT,published INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sections(id TEXT PRIMARY KEY,lesson_id TEXT NOT NULL REFERENCES lessons(id),position INTEGER NOT NULL,page INTEGER,source TEXT NOT NULL,target TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'pending',issues TEXT DEFAULT '[]',updated TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS section_lesson ON sections(lesson_id,position);
 CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY,section_id TEXT,actor TEXT,previous TEXT,action TEXT,created TEXT);
 CREATE TABLE IF NOT EXISTS assets(key TEXT PRIMARY KEY,mime TEXT,bytes BLOB NOT NULL,meta TEXT);
 CREATE TABLE IF NOT EXISTS audio(key TEXT PRIMARY KEY,section_id TEXT NOT NULL,voice TEXT NOT NULL,bytes BLOB NOT NULL,created TEXT);
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE IF NOT EXISTS progress(user_id TEXT,lesson_id TEXT,section_id TEXT,updated TEXT,PRIMARY KEY(user_id,lesson_id));
 CREATE TABLE IF NOT EXISTS forms(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT,questions TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created TEXT,updated TEXT);
 CREATE TABLE IF NOT EXISTS responses(id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),questions TEXT,answers TEXT,created TEXT,user_id TEXT);
 CREATE TABLE IF NOT EXISTS legacy_rows(table_name TEXT,seq INTEGER,row_json TEXT,PRIMARY KEY(table_name,seq));
 CREATE TABLE IF NOT EXISTS terms(id TEXT PRIMARY KEY,en TEXT NOT NULL COLLATE NOCASE UNIQUE,ar TEXT NOT NULL);
 `);
 const q=(sql,...args)=>db.prepare(sql).all(...args),one=(sql,...args)=>db.prepare(sql).get(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
 const publicUser=u=>u&&({id:u.id,username:u.username,name:u.name,role:u.role,avatar:u.avatar});
 const user=id=>one('SELECT * FROM accounts WHERE id=?',id);
 const editor=u=>{if(!u||!['owner','admin','reviewer'].includes(u.role))throw Error('لا تملك صلاحية التحرير.');};
 const admin=u=>{if(!u||!['owner','admin'].includes(u.role))throw Error('تحتاج صلاحية الإدارة.');};
 const section=id=>one('SELECT * FROM sections WHERE id=?',id);
 const form=id=>one('SELECT * FROM forms WHERE id=?',id);
 const audit=(s,u,action)=>run('INSERT INTO history(section_id,actor,previous,action,created) VALUES(?,?,?,?,?)',s.id,u.id,json(s),action,now());
 const validAvatar=v=>{if(v==null||v==='')return null;if(typeof v!=='string'||v.length>3000000||!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v))throw Error('اختر صورة PNG أو JPEG أو WebP أو GIF بحجم مناسب.');return v;};
 const handlers={
  status:()=>({needsSetup:!one('SELECT id FROM accounts LIMIT 1')}),
  setup:(p)=>tx(()=>{if(one('SELECT id FROM accounts LIMIT 1'))throw Error('تم إعداد الحسابات مسبقًا.');const id=randomUUID();run('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)',id,required(p.username,80),required(p.name,120),'owner',passwordHash(p.password),null,now());return publicUser(user(id));}),
  login:p=>{const u=one('SELECT * FROM accounts WHERE username=? COLLATE NOCASE',str(p.username,80));if(!u||!verifyPassword(p.password,u.hash))throw Error('اسم المستخدم أو كلمة المرور غير صحيحة.');return publicUser(u);},
  overview:(p,u)=>({subjects:q('SELECT * FROM subjects ORDER BY title'),lessons:q(`SELECT l.*,count(s.id) AS sections,sum(CASE WHEN s.status='approved' THEN 1 ELSE 0 END) AS approved,sum(CASE WHEN s.status IN ('machine','review','edit') THEN 1 ELSE 0 END) AS review FROM lessons l LEFT JOIN sections s ON s.lesson_id=l.id AND s.status<>'removed' ${u.role==='student'?'WHERE l.published=1':''} GROUP BY l.id ORDER BY l.created DESC`),settings:Object.fromEntries(q("SELECT * FROM settings WHERE key NOT LIKE 'user:%'").map(x=>[x.key,parse(x.value,null)]))}),
  lesson:(p,u)=>{const l=one('SELECT * FROM lessons WHERE id=?',p.id);if(!l||(!l.published&&u.role==='student'))throw Error('المنهج غير متاح.');return {lesson:l,sections:q('SELECT * FROM sections WHERE lesson_id=? '+(u.role==='student'?"AND status<>'removed'":'')+' ORDER BY position',l.id).map(s=>({...s,issues:parse(s.issues,[])}))}},
  importLesson:(p,u)=>{editor(u);return tx(()=>{if(!Array.isArray(p.sections)||!p.sections.length||p.sections.length>50000)throw Error('الملف لا يحتوي فقرات قابلة للاستيراد.');const title=required(p.title,250),subject=required(p.subject,150);let sid=one('SELECT id FROM subjects WHERE title=?',subject)?.id;if(!sid){sid=randomUUID();run('INSERT INTO subjects VALUES(?,?,?,?)',sid,subject,'',now());}const id=randomUUID(),key='source:'+id,bytes=Buffer.from(p.bytes||[]);if(!bytes.length||bytes.length>30*1024*1024)throw Error('حد حجم الملف 30 ميجابايت.');run('INSERT INTO assets VALUES(?,?,?,?)',key,str(p.mime,100),bytes,json({name:p.fileName}));run('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?)',id,sid,title,required(p.fileName,260),key,Number(p.totalPages)||0,now(),0);
  const insert=db.prepare('INSERT INTO sections VALUES(?,?,?,?,?,?,?,?,?)');p.sections.forEach((s,i)=>insert.run(randomUUID(),id,i+1,Number(s.page)||null,required(s.text), '', 'pending','[]',now()));return id;});},
  document:(p,u)=>{const l=one('SELECT * FROM lessons WHERE id=?',p.id);if(!l||(u.role==='student'&&!l.published))throw Error('الملف غير متاح.');const a=one('SELECT mime,bytes FROM assets WHERE key=?',l.source_key);return a&&{...a,name:l.file_name};},
  updateLesson:(p,u)=>{editor(u);run('UPDATE lessons SET title=?,published=? WHERE id=?',required(p.title,250),p.published?1:0,p.id);},
  machine:(p,u)=>{editor(u);return tx(()=>{const s=section(p.id);if(!s||s.status==='approved'||s.status==='removed'||s.status==='edit')throw Error('لا يمكن استبدال الفقرة المعتمدة أو المعدّلة آليًا.');const target=required(p.target),a=assess(s.source,target,q("SELECT en,ar FROM terms"));audit(s,u,'machine');run('UPDATE sections SET target=?,status=?,issues=?,updated=? WHERE id=?',target,a.status,json(a.issues),now(),s.id);return a;});},
  review:(p,u)=>{editor(u);return tx(()=>{if(!Array.isArray(p.ids)||!p.ids.length||p.ids.length>50000)throw Error('حدد الفقرات.');if(!['review','edit','approved','removed','pending'].includes(p.status))throw Error('حالة غير صالحة.');let n=0;for(const id of new Set(p.ids)){const s=section(id);if(!s)continue;if(s.status==='removed'&&p.status!=='pending')continue;const target=p.ids.length===1&&typeof p.target==='string'?str(p.target):s.target;const source=p.ids.length===1&&typeof p.source==='string'?required(p.source):s.source;if(p.status==='approved'&&!target)throw Error('لا يمكن اعتماد فقرة بلا ترجمة.');audit(s,u,p.status);run('UPDATE sections SET source=?,target=?,status=?,issues=?,updated=? WHERE id=?',source,target,p.status,json(assess(source,target,q("SELECT en,ar FROM terms")).issues),now(),id);n++;}return n;});},
  undo:(p,u)=>{editor(u);return tx(()=>{const s=section(p.id),h=one('SELECT * FROM history WHERE section_id=? ORDER BY id DESC LIMIT 1',p.id);if(!s||!h)throw Error('لا يوجد تعديل سابق.');const old=parse(h.previous,{});run('UPDATE sections SET source=?,target=?,status=?,issues=?,updated=? WHERE id=?',old.source,old.target,old.status,old.issues,now(),p.id);run('DELETE FROM history WHERE id=?',h.id);});},
  history:(p,u)=>{editor(u);return q('SELECT h.id,h.action,h.created,a.name AS actor FROM history h LEFT JOIN accounts a ON a.id=h.actor WHERE section_id=? ORDER BY h.id DESC LIMIT 100',p.id);},
  search:(p,u)=>{const term=norm(p.query);if(!term)return [];const types=['all','source','target','title'];const match=t=>{const hay=norm(t);return p.mode==='words'?term.split(/\s+/).every(word=>hay.includes(word)):p.mode==='exact'?hay===term:hay.includes(term);};const type=types.includes(p.type)?p.type:'all';const rows=q(`SELECT s.id,s.lesson_id,s.position,s.page,s.source,s.target,s.status,l.title,sub.title AS subject FROM sections s JOIN lessons l ON l.id=s.lesson_id JOIN subjects sub ON sub.id=l.subject_id WHERE s.status<>'removed' ${u.role==='student'?'AND l.published=1':''} ORDER BY l.title,s.position`);return rows.filter(s=>(!p.status||s.status===p.status)&&(!p.lesson||s.lesson_id===p.lesson)&&match(type==='source'?s.source:type==='target'?s.target:type==='title'?s.title+' '+s.subject:[s.title,s.subject,s.source,s.target].join(' '))).slice(0,500);},
  progress:(p,u)=>{const s=section(p.sectionId);if(!s||u.role==='student'&&(s.status==='removed'||!one('SELECT published FROM lessons WHERE id=?',s.lesson_id)?.published))throw Error('فقرة غير موجودة.');run('INSERT INTO progress VALUES(?,?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET section_id=excluded.section_id,updated=excluded.updated',u.id,s.lesson_id,s.id,now());},
  lastProgress:(p,u)=>one('SELECT * FROM progress WHERE user_id=? AND lesson_id=?',u.id,p.id),
  preferences:(p,u)=>parse(one('SELECT value FROM settings WHERE key=?','user:'+u.id+':preferences')?.value,{}),
  savePreferences:(p,u)=>run('INSERT OR REPLACE INTO settings VALUES(?,?)','user:'+u.id+':preferences',json({lang:p.lang==='en'?'en':'ar',gender:p.gender==='male'?'male':'female',speed:[.75,1,1.25,1.5].includes(p.speed)?p.speed:1})),
  audioGet:(p,u)=>{const s=section(p.id);if(!s)return null;const l=one('SELECT published FROM lessons WHERE id=?',s.lesson_id);if(u.role==='student'&&(!l?.published||s.status==='removed'))throw Error('غير متاح.');return one('SELECT bytes FROM audio WHERE key=? AND section_id=?',str(p.key,128),s.id)?.bytes??null;},
  audioPut:(p,u)=>{const s=section(p.id),bytes=Buffer.from(p.bytes||[]);if(!s||bytes.length<44||bytes.length>20*1024*1024||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('ملف صوت غير صالح.');const l=one('SELECT published FROM lessons WHERE id=?',s.lesson_id);if(u.role==='student'&&(!l?.published||s.status==='removed'))throw Error('غير متاح.');run('INSERT OR REPLACE INTO audio VALUES(?,?,?,?,?)',required(p.key,128),s.id,required(p.voice,120),bytes,now());},
  profile:(p,u)=>{const current=user(u.id);if(!verifyPassword(p.currentPassword,current.hash))throw Error('أدخل كلمة المرور الحالية.');const hash=p.password?passwordHash(p.password):current.hash;run('UPDATE accounts SET username=?,name=?,avatar=?,hash=? WHERE id=?',required(p.username,80),required(p.name,120),validAvatar(p.avatar),hash,u.id);return publicUser(user(u.id));},
  accounts:(p,u)=>{admin(u);return q('SELECT id,username,name,role,avatar FROM accounts ORDER BY name');},
  accountCreate:(p,u)=>{admin(u);if(!roles.includes(p.role)||p.role==='owner'&&u.role!=='owner')throw Error('صلاحية غير متاحة.');const id=randomUUID();run('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)',id,required(p.username,80),required(p.name,120),p.role,passwordHash(p.password),null,now());return id;},
  accountReset:(p,u)=>{admin(u);const target=user(p.id);if(!target||target.role==='owner'&&u.role!=='owner')throw Error('غير مسموح.');run('UPDATE accounts SET hash=? WHERE id=?',passwordHash(p.password),target.id);},
  accountEdit:(p,u)=>{admin(u);const target=user(p.id);if(!target||target.role==='owner'&&u.role!=='owner'||!roles.includes(p.role)||p.role==='owner'&&u.role!=='owner')throw Error('غير مسموح.');if(target.role==='owner'&&p.role!=='owner'&&one("SELECT count(*) n FROM accounts WHERE role='owner'").n<2)throw Error('يجب إبقاء مالك واحد على الأقل.');run('UPDATE accounts SET username=?,name=?,role=?,avatar=? WHERE id=?',required(p.username,80),required(p.name,120),p.role,validAvatar(p.avatar),target.id);return publicUser(user(target.id));},
  accountDelete:(p,u)=>{admin(u);const target=user(p.id);if(!target||target.id===u.id||target.role==='owner'&&u.role!=='owner'||target.role==='owner'&&one("SELECT count(*) n FROM accounts WHERE role='owner'").n<2)throw Error('لا يمكن حذف الحساب.');run('DELETE FROM accounts WHERE id=?',target.id);},
  settings:(p,u)=>{admin(u);for(const key of ['platformName','theme','home','siteIdentity','defaultArabic','defaultEnglish'])if(Object.hasOwn(p,key))run('INSERT OR REPLACE INTO settings VALUES(?,?)',key,json(p[key]));},
  terms:(p,u)=>q('SELECT * FROM terms ORDER BY en'),
  termSave:(p,u)=>{editor(u);run('INSERT INTO terms VALUES(?,?,?) ON CONFLICT(en) DO UPDATE SET ar=excluded.ar',randomUUID(),required(p.en,150),required(p.ar,150));},
  termDelete:(p,u)=>{editor(u);run('DELETE FROM terms WHERE id=?',p.id);},
  forms:(p,u)=>q('SELECT * FROM forms '+(u.role==='student'?'WHERE active=1':'')+' ORDER BY created DESC').map(f=>({...f,questions:parse(f.questions,[])})),
  formSave:(p,u)=>{admin(u);const questions=Array.isArray(p.questions)?p.questions.map(x=>({id:str(x.id,80)||randomUUID(),text:required(x.text,300),type:x.type==='text'?'text':'rating'})):[];if(!questions.length||questions.length>60)throw Error('أضف من سؤال إلى 60 سؤالًا.');const id=p.id||randomUUID();run('INSERT INTO forms VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,questions=excluded.questions,active=excluded.active,updated=excluded.updated',id,required(p.title,200),str(p.description,1000),json(questions),p.active?1:0,now(),now());return id;},
  response:(p,u)=>{const f=form(p.id);if(!f?.active)throw Error('التقييم مغلق.');const questions=parse(f.questions,[]),answers={};for(const question of questions){const a=p.answers?.[question.id];if(question.type==='rating'){if(!Number.isInteger(a)||a<1||a>5)throw Error('أكمل جميع التقييمات.');answers[question.id]=a;}else answers[question.id]=str(a,4000);}run('INSERT INTO responses VALUES(?,?,?,?,?,?)',randomUUID(),f.id,f.questions,json(answers),now(),u.id);},
  results:(p,u)=>{admin(u);return q('SELECT * FROM responses WHERE form_id=? ORDER BY created DESC',p.id).map(r=>({...r,questions:parse(r.questions,[]),answers:parse(r.answers,{})}));},
  responseDelete:(p,u)=>{admin(u);run('DELETE FROM responses WHERE id=?',p.id);},
  stats:(p,u)=>({sections:one('SELECT count(*) n FROM sections').n,files:one('SELECT count(*) n FROM assets').n,audio:one('SELECT count(*) n FROM audio').n,accounts:one('SELECT count(*) n FROM accounts').n,dbBytes:one('SELECT sum(length(bytes)) n FROM assets').n||0}),
 };
 return {db,q,one,run,tx,call(action,p={},id){if(!Object.hasOwn(handlers,action))throw Error('طلب غير معروف.');const u=id?user(id):null;if(!['status','setup','login'].includes(action)&&!u)throw Error('سجّل الدخول أولًا.');return handlers[action](p,u);},close(){db.exec('PRAGMA wal_checkpoint(TRUNCATE)');db.close();}};
}
module.exports={createStore,passwordHash,verifyPassword,assess,norm,now};
