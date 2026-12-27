import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CHAPTER_QUIZZES,QUIZ_TOPICS} from '../src/data/chapterQuizzes.js';
import {startQuiz,validateQuestion,gradeQuiz,updateStats,breakdown} from '../src/lib/quizEngine.js';
import {analyseMarks,analyseChapter,pickExam,docsOf,compact,expandMark,sentencesOf,isArabic,translateQuestion} from '../src/lib/smartQuiz.js';
import {studySections} from '../src/lib/studySections.js';
const {tables}=JSON.parse(await readFile(new URL('../public/initial-data/catalog.json',import.meta.url),'utf8'));
const chapter=Object.keys(CHAPTER_QUIZZES)[0],sections=tables.sections.filter(s=>s.lesson_id===chapter),lesson=tables.lessons.find(l=>l.id===chapter),docs=docsOf(studySections(sections));
const mark=(id,page,text,type='normal')=>({id,page,type,spans:[{text}]});
test('every curated question is English, complete and backed by verbatim syllabus text',()=>{
 for(const [lesson,questions] of Object.entries(CHAPTER_QUIZZES)){
  assert.ok(tables.lessons.some(l=>l.id===lesson));
  const own=tables.sections.filter(s=>s.lesson_id===lesson),pages=new Set(own.map(s=>s.source_page)),text=compact(studySections(own).sort((a,b)=>a.position-b.position).map(s=>s.content_en).join(' '));
  assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
  for(const q of questions){assert.ok(validateQuestion(q),q.question);assert.ok(pages.has(q.page)&&QUIZ_TOPICS[q.topic]&&[1,2,3].includes(q.level),q.question);assert.equal(q.options.length,4);
   assert.ok(text.includes(compact(q.source)),'not in syllabus: '+q.id);assert.ok(![q.question,...q.options].some(isArabic),q.id);
   assert.ok(isArabic(q.ar.question));assert.equal(new Set(q.options.map(o=>q.ar.options[o])).size,4);assert.ok(q.options.every(o=>q.ar.options[o]));}
  const run=startQuiz(questions);assert.equal(gradeQuiz(run,Object.fromEntries(run.map(q=>[q.id,q.answer]))).percent,100);
 }
});
test('the right answer is not given away by being the longest option',()=>{
 const all=Object.values(CHAPTER_QUIZZES).flat(),longest=all.filter(q=>q.options.slice(1).every(o=>o.length<q.answer.length)).length;
 assert.ok(longest/all.length<.5,longest+' of '+all.length);
});
test('highlights select the questions written about them, per category',()=>{
 const marks=[mark('a',6,'Danish engineer A.K. Erlang, who was working for the Copenhagen Telephone Company, published research on the utili-\nzation of telephone lines','unclear'),mark('b',10,'(3) Output : These are the final results produced from processing the inputs, such as products coming out of the factory','important'),mark('c',12,'simulation','important')];
 const plan=analyseMarks(marks,{lesson,docs}),of=key=>plan.groups.find(g=>g.key===key).items.map(i=>i.id);
 assert.ok(of('a').includes('or1-en:5')&&!of('a').includes('or1-en:6'));assert.ok(of('b').includes('or1-en:44')&&!of('b').includes('or1-en:42'));assert.deepEqual(of('c'),['or1-en:56']);
 const exam=pickExam(plan,{count:3});assert.equal(exam.length,3);assert.deepEqual(new Set(exam.flatMap(q=>q.types)),new Set(['unclear','important']));
 const only=analyseMarks(marks.filter(m=>m.type==='unclear'),{docs});assert.ok([...only.questions.values()].every(q=>q.types.join()==='unclear'&&/telephone|Erlang/i.test(q.source)));
});
test('almost every syllabus paragraph and every heading yields questions',()=>{
 const rows=studySections(sections).filter(s=>s.source_page>5&&s.content_en.length>60).map(s=>mark(s.id,s.source_page,s.content_en));
 const {uncovered}=analyseMarks(rows,{docs});assert.ok(uncovered.length<=1,uncovered.map(m=>m.spans[0].text).join('\n'));
 assert.ok(analyseMarks([mark('h',9,'4. Systems Study:')],{lesson,docs}).questions.size>=10);
 assert.ok([...analyseMarks([{...mark('o',12,'simulation'),documentTitle:'Another book',context:'Flight simulation helps new pilots practise emergency landing procedures safely.'}],{lesson,docs}).questions.values()].every(q=>q.generated));
});
test('a random chapter exam covers all topics, differs between runs and favours missed questions',()=>{
 const plan=analyseChapter(chapter),one=pickExam(plan,{count:10}),two=pickExam(plan,{count:10});
 assert.equal(new Set(one.map(q=>q.topic)).size,5);assert.notDeepEqual(one.map(q=>q.id),two.map(q=>q.id));
 const seen=Object.fromEntries([...plan.questions.keys()].map(id=>[id,{seen:3,streak:3}]));seen['or1-en:47']={seen:1,streak:-1};
 assert.ok(pickExam(plan,{count:5,stats:seen}).some(q=>q.id==='or1-en:47'));
 assert.ok(pickExam(plan,{count:10,level:'hard'}).filter(q=>q.level===3).length>pickExam(plan,{count:10,level:'easy'}).filter(q=>q.level===3).length);
 assert.equal(pickExam(plan).length,plan.questions.size);
});
test('other documents get grounded questions with four distinct options; hopeless highlights are reported',()=>{
 const text='Osmosis is defined as the movement of water through a membrane. Diffusion refers to the spreading of particles from high to low concentration. Evaporation is a change of liquid into gas at the surface. Respiration means the release of energy from glucose in living cells. Examples of organs include heart, liver, kidney, and lung. Common metals are iron, copper, zinc, and silver. The cell theory was published in 1839 by two scientists. Deoxyribo Nucleic Acid (DNA) stores genetic information in cells.';
 const other=[{page:1,text}],plan=analyseMarks([{...mark('x',1,text),context:text},mark('y',1,'movement of water'),mark('z',1,'9')],{docs:other,bank:[]}),all=[...plan.questions.values()];
 assert.deepEqual(plan.uncovered.map(m=>m.id),['z']);assert.ok(plan.groups.find(g=>g.key==='y').items.length);
 assert.ok(all.every(q=>q.options.length===4&&validateQuestion(q)&&compact(text).includes(compact(q.source))));
 for(const answer of ['Osmosis','1839','DNA'])assert.ok(all.some(q=>q.answer===answer),answer);
 const not=all.find(q=>q.question.includes('NOT'));assert.ok(!not.source.includes(not.answer));
 assert.ok(all.filter(q=>q.question.includes('____')).every(q=>q.source.includes(q.answer)&&q.options.filter(o=>q.source.toLowerCase().includes(o.toLowerCase())).length===1));
 assert.equal(expandMark(mark('p',1,'spreading of particles'),other),sentencesOf(text)[1]);
});
test('results are grouped weakest first and remembered for the next exam',()=>{
 const rows=[{id:'1',correct:true,types:['important']},{id:'2',correct:false,types:['unclear']}];
 assert.deepEqual(breakdown(rows,r=>r.types).map(g=>[g.key,g.percent]),[['unclear',0],['important',100]]);
 const stats=updateStats(updateStats({},rows),rows);assert.deepEqual(stats,{1:{seen:2,streak:2},2:{seen:2,streak:-1}});
});
test('learners skip running headers and page numbers but keep every real paragraph',()=>{
 const kept=studySections(tables.sections),dropped=tables.sections.filter(s=>!kept.includes(s)).map(s=>s.content_en.trim());
 assert.ok(dropped.length>0&&dropped.every(t=>t==='Restricted'||/^\d+$/.test(t)));
 assert.ok(kept.every(s=>s.content_ar?.trim()));
 const only=[{content_en:'7'}];assert.deepEqual(studySections(only),only);
});
test('a chapter without curated questions gets topics, reasoning questions and Arabic wording',async()=>{
 const plan=analyseChapter('chapter-two',{docs:docsOf(sections)}),all=[...plan.questions.values()],leads=new Set(all.map(q=>q.lead));
 assert.ok(all.length>80);for(const lead of ['term','meaning','purpose','year','word'])assert.ok(leads.has(lead),lead);
 assert.ok(plan.groups.some(g=>g.key==='h:systemsstudy'));assert.ok(all.every(q=>q.options.length===4&&!isArabic(q.question)&&isArabic(q.topicTitle.ar)));
 const exam=pickExam(plan,{count:15});assert.ok(exam.filter(q=>q.lead!=='word').length>=6);assert.equal(new Set(exam.map(q=>q.source)).size,15);
 const heading=analyseMarks([mark('h',9,'4. Systems Study:')],{docs:docsOf(sections),bank:[]});assert.ok(heading.questions.size>10);
 const word=all.find(q=>q.lead==='word'),ar=await translateQuestion(word,async text=>text.includes('____')?'هذه ال_______ مترجمة':'كلمة');
 assert.ok(ar.question.includes(' ____ ')&&isArabic(ar.question));assert.equal(new Set(Object.values(ar.options)).size,4);
 const steps=[],partly=await translateQuestion(word,async text=>text.includes('____')||text.includes('(X)')?'ترجمة بلا فراغ':'كلمة '+text,step=>steps.push(step));
 assert.ok(partly.question.includes(word.body)&&isArabic(partly.options[word.answer]));assert.equal(steps.length,5);
 assert.ok((await translateQuestion(word,async text=>text.includes('(X)')?'جملة (X) كاملة':'لا فراغ')).question.includes('جملة ____ كاملة'));
 await assert.rejects(translateQuestion(word,async()=>'no arabic'));
 const year=all.find(q=>q.lead==='year');assert.deepEqual(Object.keys((await translateQuestion(year,async()=>'في ____ حدث')).options),Object.values((await translateQuestion(year,async()=>'في ____ حدث')).options));
});
