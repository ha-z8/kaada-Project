import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CHAPTER_QUIZZES} from '../src/data/chapterQuizzes.js';
import {startQuiz,validateQuestion,gradeQuiz} from '../src/lib/quizEngine.js';
import {studySections} from '../src/lib/studySections.js';
const {tables}=JSON.parse(await readFile(new URL('../public/initial-data/catalog.json',import.meta.url),'utf8'));
test('every ready quiz belongs to a published chapter and every answer is supported by its source',()=>{
 for(const [lesson,questions] of Object.entries(CHAPTER_QUIZZES)){
  assert.ok(tables.lessons.some(l=>l.id===lesson));
  const pages=new Set(tables.sections.filter(s=>s.lesson_id===lesson).map(s=>s.source_page));
  assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
  for(const q of questions){assert.ok(validateQuestion(q),q.question);assert.ok(pages.has(q.page),q.question);assert.equal(q.options.length,4);}
  const run=startQuiz(questions);
  assert.equal(gradeQuiz(run,Object.fromEntries(run.map(q=>[q.id,q.answer]))).percent,100);
 }
});
test('learners skip running headers and page numbers but keep every real paragraph',()=>{
 const kept=studySections(tables.sections),dropped=tables.sections.filter(s=>!kept.includes(s)).map(s=>s.content_en.trim());
 assert.ok(dropped.length>0&&dropped.every(t=>t==='Restricted'||/^\d+$/.test(t)));
 assert.ok(kept.every(s=>s.content_ar?.trim()));
 const only=[{content_en:'7'}];assert.deepEqual(studySections(only),only);
});
