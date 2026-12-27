import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import bcrypt from 'bcryptjs';
const storage=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();
const {localDb:db}=await import('../src/lib/localDb.js');
const {startQuiz,gradeQuiz,updateMistakes,validateQuestion}=await import('../src/lib/quizEngine.js');
const {exportBrowserBackup,inspectBackup,restoreBrowserBackup}=await import('../src/lib/browserBackup.js');
const rows=async q=>{const {data,error}=await q;if(error)throw error;return data;};
test('local account, staff permissions, published curriculum, storage and encrypted restore',async()=>{
 await db.ready();assert.equal(await db.hasAccounts(),false);
 await db.setupOwner({username:'hazzaa-test',display_name:'Owner',password:'Example-strong-123'});
 assert.equal(await db.hasAccounts(),true);
 assert.ok((await db.auth.signInWithPassword({email:'hazzaa-test@accounts.kaada.invalid',password:'incorrect'})).error);
 const login=await db.auth.signInWithPassword({email:'hazzaa-test@accounts.kaada.invalid',password:'Example-strong-123'});assert.ifError(login.error);
 const uid=login.data.user.id;assert.equal(await rows(db.rpc('is_site_owner')),true);
 const subject=await rows(db.from('subjects').insert({title:'Biology'}).select().single());
 const lesson=await rows(db.from('lessons').insert({subject_id:subject.id,title:'Cellular respiration'}).select().single());
 const part=await rows(db.from('sections').insert({lesson_id:lesson.id,position:0,content_en:'Cells contain DNA.',content_ar:'تحتوي الخلايا على الحمض النووي.'}).select().single());
 assert.equal((await rows(db.from('sections').select('*'))).length,1);
 assert.equal((await rows(db.from('public_catalog_lessons').select('*'))).length,0);
 await rows(db.from('lessons').update({is_published:true}).eq('id',lesson.id));
 const path=uid+'/unit/source.pdf';assert.ifError((await db.storage.from('study-source').upload(path,new Blob(['%PDF-1.7 test'],{type:'application/pdf'}))).error);
 await rows(db.from('study_document_publications').insert({lesson_id:lesson.id,source_path:path}));
 await db.account('create',{username:'teacher-test',display_name:'Teacher',role:'teacher',password:'Another-example-123'});
 assert.equal((await db.account('list')).accounts.length,2);
 // Legacy bcrypt hashes remain compatible with the new login.
 const snapshot=await db.snapshot();assert.equal(await bcrypt.compare('Example-strong-123',snapshot.state.users[0].encrypted_password),true);
 localStorage.setItem('hsa-mark-categories:public',JSON.stringify({'custom:one':'Exam'}));
 const encrypted=await exportBrowserBackup('backup-passphrase-2026');
 assert.ok(!encrypted.includes('Biology'));assert.ok(!encrypted.includes('Example-strong-123'));
 await assert.rejects(inspectBackup(encrypted,'wrong-password-123'));
 const inspected=await inspectBackup(encrypted,'backup-passphrase-2026');assert.equal(inspected.manifest.accounts,2);assert.equal(inspected.manifest.files,1);assert.equal(inspected.manifest.tables.sections,1);
 await db.auth.signOut();
 assert.equal((await rows(db.from('sections').select('*'))).length,0);
 assert.equal((await rows(db.from('public_catalog_sections').select('*')))[0].id,part.id);
 assert.ok((await db.from('subjects').insert({title:'blocked'})).error);
 assert.equal(await (await db.storage.from('study-source').download(path)).data.text(),'%PDF-1.7 test');
 await db.auth.signInWithPassword({email:'teacher-test@accounts.kaada.invalid',password:'Another-example-123'});
 assert.equal(await db.canBackup(),false);
 assert.ok((await db.from('subjects').insert({title:'blocked'})).error);
 await rows(db.from('sections').update({content_ar:'ترجمة مراجعة'}).eq('id',part.id));
 await db.auth.signOut();
 await db.auth.signInWithPassword({email:'hazzaa-test@accounts.kaada.invalid',password:'Example-strong-123'});
 await restoreBrowserBackup(inspected);assert.equal((await db.auth.getSession()).data.session,null);
 await db.auth.signInWithPassword({email:'hazzaa-test@accounts.kaada.invalid',password:'Example-strong-123'});
 assert.equal((await rows(db.from('sections').select('*').eq('id',part.id).single())).content_ar,'تحتوي الخلايا على الحمض النووي.');
 const profile=await db.updateOwnProfile({username:'owner-new',display_name:'New owner'});assert.equal(profile.username,'owner-new');
 await db.auth.signOut();assert.ifError((await db.auth.signInWithPassword({email:'owner-new@accounts.kaada.invalid',password:'Example-strong-123'})).error);
});
test('quiz covers every mark, preserves correct answer after shuffle, and tracks mistakes',async()=>{
 const marks=[{id:'a',page:1,spans:[{text:'Cellular respiration converts glucose into energy.'}]},{id:'b',page:2,spans:[{text:'Photosynthesis uses sunlight to produce oxygen and sugar.'}]},{id:'c',page:3,spans:[{text:'Mitochondria'}]}];
 const {analyseMarks,pickExam}=await import('../src/lib/smartQuiz.js');
 const plan=analyseMarks(marks,{bank:[]});assert.equal(plan.groups.length+plan.uncovered.length,marks.length);assert.deepEqual(plan.uncovered.map(m=>m.id),['c']);
 const picked=pickExam(plan,{count:2});assert.deepEqual(picked.map(q=>q.page).sort(),[1,2]);
 const quiz=startQuiz(picked);assert.ok(quiz.every(q=>validateQuestion(q)&&q.source.includes(q.answer)));
 const grade=gradeQuiz(quiz,{[quiz[0].id]:quiz[0].answer});assert.equal(grade.correct,1);assert.equal(grade.percent,50);assert.equal(updateMistakes([],grade.results).length,1);
});

test('retained historical explanations are not exposed by lesson or PDF search',async()=>{
 const {buildLessonSearchIndex,searchLessonIndex,SEARCH_FIELDS}=await import('../src/lib/lessonSearch.js');
 const {searchSavedDocumentItems}=await import('../src/lib/documentSearch.js');
 const row={id:'p',lesson_id:'l',source_page:1,content_en:'Cellular energy',content_ar:'طاقة الخلية',explanation_en:'archived-only-marker'};
 const index=buildLessonSearchIndex({subjects:[{id:'s',title:'Biology'}],lessons:[{id:'l',subject_id:'s',title:'Cells'}],sections:[row]});
 assert.ok(!SEARCH_FIELDS.some(x=>x.value==='explanation'));
 assert.equal(searchLessonIndex(index,{query:'archived-only-marker'}).length,0);
 assert.ok(searchLessonIndex(index,{query:'Cellular energy'}).length>0);
 assert.equal(searchSavedDocumentItems([], [row], 'archived-only-marker').length,0);
 assert.equal(searchSavedDocumentItems([], [row], 'Cellular energy').length,1);
});

test('original public catalog restores exactly once, without overwriting local changes or disclosing private tables',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {mergePublicSeed,validatePublicSeed}=await import('../src/lib/publicSeed.js');
 const seed=JSON.parse(await readFile(new URL('../public/initial-data/catalog.json',import.meta.url),'utf8'));
 validatePublicSeed(seed);
 const t=seed.tables;
 assert.equal(t.subjects.length,1);assert.equal(t.lessons.length,1);assert.equal(t.sections.length,105);
 assert.equal(t.sections.filter(r=>r.content_ar?.trim()).length,105);
 assert.equal(t.site_settings[0].content.team.length,3);assert.equal(t.site_feedback_form[0].questions.length,2);
 assert.ok(!('users' in seed)&&!('site_feedback_responses' in t)&&!('user_profiles' in t));
 const base={users:[],tables:{subjects:[],lessons:[],sections:[],study_document_publications:[],site_settings:[{id:1,content:{}}],site_feedback_form:[{id:1,questions:[],version:1,revision:1,published:false}]}};
 assert.equal(mergePublicSeed(base,seed),true);assert.equal(base.tables.sections.length,105);
 base.tables.sections[0].content_ar='تعديل محلي';base.tables.sections.pop();
 assert.equal(mergePublicSeed(base,seed),false);assert.equal(base.tables.sections.length,104);assert.equal(base.tables.sections[0].content_ar,'تعديل محلي');
 // Browsers that already hold the first release receive only the missing translations.
 const old={...structuredClone(base),publicSeedVersion:'public-catalog-2026-12-27-v1'};old.tables.sections[1].content_ar=null;old.tables.sections[2].content_ar='';old.tables.sections[2].content_en='locally edited';
 assert.equal(mergePublicSeed(old,seed),true);assert.equal(old.tables.sections.length,104);assert.equal(old.tables.sections[0].content_ar,'تعديل محلي');assert.ok(old.tables.sections[1].content_ar);assert.equal(old.tables.sections[2].content_ar,'');
 assert.equal(mergePublicSeed(old,seed),false);
 const edited={users:[],tables:{...structuredClone(base.tables),site_settings:[{id:1,content:{siteName:'Custom'}}],site_feedback_form:[{id:1,version:3,published:false,questions:[]}]}};mergePublicSeed(edited,seed);
 assert.equal(edited.tables.site_settings[0].content.siteName,'Custom');assert.equal(edited.tables.site_feedback_form[0].published,false);
 const manifest=JSON.parse(await readFile(new URL('../public/initial-data/asset-manifest.json',import.meta.url),'utf8'));
 const {createHash}=await import('node:crypto');
 for(const a of manifest){const bytes=await readFile(new URL('../public/initial-data/assets/'+a.file,import.meta.url));assert.equal(bytes.length,a.size);assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256);}
});
