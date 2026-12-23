const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createStore,assess,verifyPassword,passwordHash}=require('./db.cjs');
test('local storage persists accounts, files, reviews, feedback, settings, search, and WAV data after folder copy',()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'hsa-desktop-')),copy=folder+'-copy';
 let store=createStore(folder);try{
 assert.equal(store.call('status').needsSetup,true);
 const owner=store.call('setup',{username:'owner',name:'Owner',password:'secret-password'});const uid=owner.id;const call=(a,p)=>store.call(a,p,uid);
 assert.throws(()=>store.call('setup',{username:'other',name:'other',password:'secret-password'}));
 assert.equal(store.call('login',{username:'owner',password:'secret-password'}).id,uid);assert.throws(()=>store.call('login',{username:'owner',password:'wrong'}));
 const student=call('accountCreate',{username:'student',name:'Student',role:'student',password:'student-pass'});
 const id=call('importLesson',{title:'Operations',subject:'Math',fileName:'test.txt',mime:'text/plain',bytes:Buffer.from('Solve 2 problems'),sections:[{text:'Solve 2 problems'},{text:'The objective is clear.'}]});
 const lesson=call('lesson',{id});const [a,b]=lesson.sections;
 assert.throws(()=>store.call('lesson',{id},student));
 assert.equal(call('machine',{id:a.id,target:'حل مسألتين 2'}).status,'machine');
 assert.equal(call('machine',{id:b.id,target:'حل 55'}).status,'review');
 call('review',{ids:[a.id],status:'approved'});assert.throws(()=>call('machine',{id:a.id,target:'آخر'}));call('review',{ids:[b.id],status:'removed'});
 assert.equal(call('lesson',{id}).sections[1].status,'removed');call('undo',{id:b.id});assert.equal(call('lesson',{id}).sections[1].status,'review');
 call('updateLesson',{id,title:'Operations',published:true});assert.equal(store.call('lesson',{id},student).sections.length,2);assert.throws(()=>store.call('review',{ids:[a.id],status:'removed'},student));
 assert.equal(call('search',{query:'مسألتين',type:'target'}).length,1);assert.equal(call('search',{query:'Operations',type:'title'}).length,2);assert.equal(call('search',{query:'problems Solve',type:'source',mode:'words'}).length,1);
 const wav=Buffer.alloc(48);wav.write('RIFF',0);wav.write('WAVE',8);call('audioPut',{id:a.id,key:'sample',voice:'piper:test',bytes:wav});
 const fid=call('formSave',{title:'Test',active:true,questions:[{id:'q',text:'Quality?',type:'rating'}]});store.call('response',{id:fid,answers:{q:5}},student);assert.equal(call('results',{id:fid})[0].answers.q,5);
 call('settings',{platformName:'Local HSA'});call('profile',{username:'owner',name:'Updated',avatar:null,currentPassword:'secret-password',password:'new-password'});
 call('progress',{sectionId:a.id});
 assert.equal(store.one('PRAGMA integrity_check').integrity_check,'ok');
 store.close();store=null;fs.cpSync(folder,copy,{recursive:true});
 store=createStore(copy);assert.equal(store.call('login',{username:'owner',password:'new-password'}).name,'Updated');assert.equal(call('overview').settings.platformName,'Local HSA');assert.equal(call('document',{id}).bytes.length,16);assert.equal(call('audioGet',{id:a.id,key:'sample'}).length,48);assert.equal(call('lastProgress',{id}).section_id,a.id);assert.equal(call('results',{id:fid})[0].answers.q,5);assert.equal(call('lesson',{id}).sections[0].status,'approved');
 }finally{store?.close();fs.rmSync(folder,{recursive:true,force:true});fs.rmSync(copy,{recursive:true,force:true})}
});
test('translation checks identify structural issues and never auto-certify semantic accuracy',()=>{assert.equal(assess('Value = 25','القيمة = 25').status,'machine');assert.equal(assess('Value = 25','القيمة = ٢٦').status,'review');assert.equal(assess('Value','').status,'pending');assert.equal(assess('Objective function','دالة أخرى',[{en:'Objective function',ar:'دالة الهدف'}]).status,'review');assert(verifyPassword('long-password',passwordHash('long-password')));assert(!verifyPassword('wrong',passwordHash('long-password')));});
