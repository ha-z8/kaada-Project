import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,ArrowRight,BookOpen,Check,ClipboardList,Clock,Download,Languages,Map as MapIcon,RotateCcw,Shuffle,Square,Star,Target,Volume2,X} from 'lucide-react';
import {startQuiz,gradeQuiz,updateMistakes,updateStats,breakdown} from '../lib/quizEngine.js';
import {analyseMarks,analyseChapter,pickExam,docsOf,isArabic,translateQuestion,LEADS} from '../lib/smartQuiz.js';
import {QUIZ_TOPICS} from '../data/chapterQuizzes.js';
import {translateDocumentSelection} from '../lib/selectionTranslation.js';
import {localTranslationReady,prepareLocalTranslation,releaseLocalTranslator} from '../lib/localTranslation.js';
import {readOfflineSnapshot,saveOfflineSnapshot} from '../lib/offlineStore.js';
import {speakAdaptiveParts,stopSpeech,unlockSpeechAudio} from '../lib/speech.js';
import {countAr} from '../lib/countAr.js';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}};
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
// The exam itself is English by default; learners can switch it to Arabic.
const T={
 en:{dir:'ltr',exam:'Exam',question:'Question',save:'Save',saved:'Saved',next:'Next',prev:'Previous',finish:'Finish',map:'Question map',total:'Total',current:'Current question',answered:'Answered',open:'Not answered',swap:'العربية',time:'Time left',leave:'Leave the exam? Your answers will not be saved.',unfinished:n=>n+(n===1?' question is':' questions are')+' not answered. Finish the exam?',result:'Your result',score:(a,b)=>a+' of '+b+' correct',byCategory:'Performance by category',byTopic:'Performance by topic',again:'New exam, same settings',wrong:'Retry my mistakes',setup:'Change settings',yours:'Your answer',none:'Not answered',right:'Correct answer',source:'Evidence from the text',page:'page',ok:'Correct',bad:'Incorrect',review:'Review',listen:'Listen',stop:'Stop',blank:'blank',levels:['Recall','Understanding','Application']},
 ar:{dir:'rtl',exam:'الاختبار',question:'السؤال',save:'حفظ',saved:'محفوظ',next:'التالي',prev:'السابق',finish:'إنهاء',map:'خريطة الأسئلة',total:'الإجمالي',current:'السؤال الحالي',answered:'تمت الإجابة',open:'لم تتم الإجابة',swap:'English',time:'الوقت المتبقي',leave:'الخروج من الاختبار؟ لن تُحفظ إجاباتك.',unfinished:n=>'بقي '+countAr(n,'سؤال واحد','سؤالان','أسئلة','سؤالًا')+' دون إجابة. إنهاء الاختبار؟',result:'نتيجتك',score:(a,b)=>a+' صحيحة من '+b,byCategory:'الأداء حسب التصنيف',byTopic:'الأداء حسب الموضوع',again:'اختبار جديد بنفس الإعدادات',wrong:'إعادة أخطائي',setup:'تغيير الإعدادات',yours:'إجابتك',none:'لم تتم الإجابة',right:'الإجابة الصحيحة',source:'الدليل من النص',page:'صفحة',ok:'صحيح',bad:'غير صحيح',review:'المراجعة',listen:'استماع',stop:'إيقاف',blank:'فراغ',levels:['تذكّر','فهم','تطبيق']},
};
const EN_CATEGORIES={normal:'Normal',important:'Important',review:'To review',difficult:'Difficult',unclear:'Not understood',definition:'Term'};
export default function QuizStudio({lesson,sections=[],marks=[],allMarks=marks,categories,scope,category='all',checked=[],start='marks',voices={},speed=1,volume=1,onClose}){
 const base='hsa-quiz:'+scope+':';
 const [mode,setMode]=useState(start),[across,setAcross]=useState(false),[onlyChecked,setOnlyChecked]=useState(false),[chosen,setChosen]=useState(()=>category==='all'?null:[category]);
 const [count,setCount]=useState(10),[level,setLevel]=useState('mixed'),[perQuestion,setPerQuestion]=useState(0),[lang,setLang]=useState('en');
 const [screen,setScreen]=useState('setup'),[questions,setQuestions]=useState([]),[answers,setAnswers]=useState({}),[index,setIndex]=useState(0),[deadline,setDeadline]=useState(0),[remaining,setRemaining]=useState(null),[result,setResult]=useState(null),[error,setError]=useState('');
 const [mistakes,setMistakes]=useState(()=>read(base+'mistakes',[])),[bookmarks,setBookmarks]=useState(()=>read(base+'bookmarks',[])),[history,setHistory]=useState(()=>read(base+'history',[])),[stats,setStats]=useState(()=>read(base+'stats',{}));
 // Generated questions get their Arabic wording on the device, one at a time.
 const [arabic,setArabic]=useState({}),[partial,setPartial]=useState(null),[translator,setTranslator]=useState('idle'),[speaking,setSpeaking]=useState(false),speech=useRef(null),working=useRef(false);
 const panel=useRef(null);
 const t=T[lang],q=questions[index],docs=useMemo(()=>docsOf(sections),[sections]);
 // PDF highlights and text-view highlights of the same curriculum are combined.
 const current=useMemo(()=>{const map=new Map(allMarks.filter(m=>m.documentTitle===lesson?.title).map(m=>[m.id,m]));for(const m of marks)map.set(m.id,m);return [...map.values()];},[marks,allMarks,lesson?.title]);
 const pool=(across?allMarks:current).filter(m=>!onlyChecked||checked.includes(m.id)),typeOf=m=>categories[m.type]?m.type:'normal';
 const eligible=pool.filter(m=>!chosen||chosen.includes(typeOf(m)));
 const signature=mode+across+onlyChecked+(chosen||'all')+eligible.map(m=>m.id).join();
 const plan=useMemo(()=>mode==='chapter'?analyseChapter(lesson?.id,{docs}):analyseMarks(eligible.map(m=>({...m,type:typeOf(m)})),{lesson,docs}),[signature,docs]); // eslint-disable-line react-hooks/exhaustive-deps
 const available=plan.questions.size,amount=Math.min(count,available),counts={};for(const m of pool)counts[typeOf(m)]=(counts[typeOf(m)]||0)+1;
 const save=(key,value)=>{try{localStorage.setItem(base+key,JSON.stringify(value));}catch{setError('تعذّر حفظ سجل الاختبار؛ مساحة التخزين غير كافية.');}};
 const launch=rows=>{try{const run=startQuiz(rows);setQuestions(run);setAnswers({});setIndex(0);setResult(null);setError('');setDeadline(perQuestion?Date.now()+run.length*perQuestion*1000:0);setRemaining(perQuestion?run.length*perQuestion:null);setScreen('test');}catch(e){setError(e.message);setScreen('setup');}};
 const generate=()=>launch(pickExam(plan,{count,level,stats}));
 const finish=()=>{const graded=gradeQuiz(questions,answers),nextMistakes=updateMistakes(mistakes,graded.results),nextStats=updateStats(stats,graded.results),nextHistory=[{date:new Date().toISOString(),score:graded.percent,total:graded.total,correct:graded.correct},...history].slice(0,100);setResult(graded);setMistakes(nextMistakes);setStats(nextStats);setHistory(nextHistory);save('mistakes',nextMistakes);save('stats',nextStats);save('history',nextHistory);setScreen('result');};
 const askFinish=()=>{const left=questions.length-Object.keys(answers).length;if(!left||confirm(t.unfinished(left)))finish();};
 const leave=()=>{if(screen!=='test'||confirm(t.leave))onClose();};
 const toggleSaved=()=>{const next=bookmarks.some(x=>x.id===q.id)?bookmarks.filter(x=>x.id!==q.id):[...bookmarks,q];setBookmarks(next);save('bookmarks',next);};
 const choose=option=>setAnswers(old=>({...old,[q.id]:option}));
 useEffect(()=>{if(screen!=='test'||!deadline)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);},[screen,deadline]);
 useEffect(()=>{if(screen==='test'&&deadline&&remaining===0)finish();},[remaining]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{panel.current?.scrollTo?.(0,0);panel.current?.focus({preventScroll:true});},[screen]);
 useEffect(()=>{const onKey=e=>{if(e.ctrlKey||e.metaKey||e.altKey||/^(?:INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();leave();return;}
  if(screen!=='test'||!q)return;
  const pick=/^[1-4]$/.test(e.key)?+e.key-1:'abcd'.indexOf(e.key.toLowerCase()),step={ArrowRight:lang==='en'?1:-1,ArrowLeft:lang==='en'?-1:1}[e.key];
  if(e.key.length===1&&pick>=0&&q.options[pick]){e.preventDefault();e.stopPropagation();choose(q.options[pick]);}
  else if(step){e.preventDefault();e.stopPropagation();setIndex(i=>Math.min(questions.length-1,Math.max(0,i+step)));}};
  window.addEventListener('keydown',onKey,true);return()=>window.removeEventListener('keydown',onKey,true);});
 const arOf=row=>row.ar||arabic[row.id]||(partial?.id===row.id?partial:null),shown=(row,option)=>lang==='ar'&&arOf(row)?.options[option]||option,stem=row=>lang==='ar'&&arOf(row)?.question||row.question;
 useEffect(()=>{if(lang!=='ar'||translator==='setup'||translator==='loading')return;
  const row=[q,...questions].find(r=>r&&!r.ar&&r.lead&&arabic[r.id]===undefined);if(!row)return;
  if(working.current)return;working.current=true;(async()=>{let value=null,missing=false;
   // With the downloaded model ready, skip the browser's own translator: it can stall for 25 seconds.
   const translator=await localTranslationReady()?null:globalThis.Translator;
   try{value=await translateQuestion(row,async source=>(await translateDocumentSelection({source,native:'en'},{localOnly:true,translator,readSaved:text=>readOfflineSnapshot('quiz-translation:'+text),writeSaved:(text,result)=>saveOfflineSnapshot('quiz-translation:'+text,result)})).translation,
    step=>{if(step.question!==LEADS[row.lead][1]+'\n'+row.body)setPartial({id:row.id,...step});});}
   catch{missing=!await localTranslationReady();}
   working.current=false;if(missing)setTranslator('setup');else setArabic(old=>({...old,[row.id]:value}));})();
 },[lang,q?.id,questions,arabic,translator]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>()=>{speech.current?.();releaseLocalTranslator();},[]);
 const hush=()=>{if(!speech.current)return;speech.current();speech.current=null;stopSpeech();setSpeaking(false);};
 useEffect(()=>hush,[q?.id,lang,screen]); // eslint-disable-line react-hooks/exhaustive-deps
 const listen=()=>{if(speaking){hush();return;}
  const say=text=>({lang:isArabic(text)?'ar-SA':'en-US',text:text.replace(/_{2,}/g,t.blank)}),done=()=>{speech.current=null;setSpeaking(false);};
  unlockSpeechAudio();setError('');setSpeaking(true);
  speech.current=speakAdaptiveParts([say(stem(q)),...q.options.map((o,i)=>say(String.fromCharCode(65+i)+'. '+shown(q,o)))],speed,undefined,done,e=>{done();setError(e?.message||String(e));},voices,undefined,volume);};
 const setupTranslator=async()=>{setTranslator('loading');try{await prepareLocalTranslation();setTranslator('idle');}catch(e){setTranslator('setup');setError(e?.message||'تعذّر تجهيز المترجم.');}};
 const translating=row=>lang==='ar'&&!row.ar&&row.lead&&arabic[row.id]===undefined&&translator==='idle';
 const dirOf=text=>isArabic(text)?'rtl':'ltr',categoryName=id=>lang==='en'&&EN_CATEGORIES[id]||categories[id]||categories.normal;
 const topicName=id=>QUIZ_TOPICS[id]?.[lang]||questions.find(x=>x.topic===id)?.topicTitle?.[lang]||(id?.startsWith?.('page:')?t.page+' '+id.slice(5):id);
 const toggleCategory=id=>setChosen(old=>{const list=old||[],next=list.includes(id)?list.filter(x=>x!==id):[...list,id];return next.length?next:null;});
 const choices=(label,value,set,options)=><fieldset className="exam-field"><legend>{label}</legend><div className="exam-chips">{options.map(([id,name])=><button type="button" key={id} aria-pressed={value===id} className="exam-chip" onClick={()=>set(id)}>{name}</button>)}</div></fieldset>;
 const translatable=questions.some(x=>x.ar||x.lead);
 const translatorNote=lang==='ar'&&(translator==='setup'||translator==='loading')&&<div className="exam-card exam-note" role="status"><p>{translator==='loading'?'جارٍ تنزيل المترجم. أكمل الاختبار بالإنجليزية وستظهر الترجمة عند الانتهاء.':'ترجمة أسئلة هذا الشابتر تحتاج تنزيل المترجم مرة واحدة على جهازك.'}</p>{translator==='setup'&&<button className="primary-btn" onClick={setupTranslator}><Download size={16}/> تنزيل المترجم</button>}</div>;
 // The reader's panels can be scrolled or transformed, so the exam lives outside them.
 return createPortal(<div className="exam" role="dialog" aria-modal="true" aria-label="مركز الاختبارات" dir="rtl" ref={panel} tabIndex={-1}>
 <header className="exam-top"><div className="exam-brand"><span><BookOpen size={24}/></span><div><h2>{screen==='setup'?'الاختبار الذكي':t.exam}</h2><p dir="auto">{lesson?.title}</p></div></div><button className="outline-btn" onClick={leave} aria-label="إغلاق الاختبار"><X size={17}/> خروج</button></header>
 {error&&<p role="alert" className="exam-error">{error}</p>}
 {screen==='setup'&&<main className="exam-setup">
  <section className="exam-card">
   <fieldset className="exam-field"><legend>مصدر الأسئلة</legend><div className="exam-sources">
    <button type="button" className="exam-source" aria-pressed={mode==='marks'} onClick={()=>setMode('marks')}><Target size={22}/><strong>من تحديداتي</strong><small>أسئلة عن النص الذي ظللته، حسب التصنيف.</small></button>
    <button type="button" className="exam-source" aria-pressed={mode==='chapter'} onClick={()=>setMode('chapter')}><Shuffle size={22}/><strong>عشوائي من المنهج</strong><small>أسئلة موزعة على مواضيع المنهج كاملًا.</small></button></div></fieldset>
   {mode==='marks'&&<>
    <fieldset className="exam-field"><legend>التصنيفات</legend><div className="exam-chips"><button type="button" className="exam-chip" aria-pressed={!chosen} onClick={()=>setChosen(null)}>جميع التصنيفات ({pool.length})</button>{Object.entries(categories).filter(([id])=>counts[id]||chosen?.includes(id)).map(([id,name])=><button type="button" key={id} className="exam-chip" aria-pressed={!!chosen?.includes(id)} onClick={()=>toggleCategory(id)}>{name} ({counts[id]||0})</button>)}</div><small>يمكنك اختيار أكثر من تصنيف.</small></fieldset>
    <div className="exam-checks">{allMarks.length>current.length&&<label><input type="checkbox" checked={across} onChange={e=>{setAcross(e.target.checked);setOnlyChecked(false)}}/> أضف تحديدات بقية المناهج</label>}{checked.length>0&&<label><input type="checkbox" checked={onlyChecked} disabled={across} onChange={e=>setOnlyChecked(e.target.checked)}/> التحديدات المؤشرة فقط ({checked.length})</label>}</div>
   </>}
   {choices('عدد الأسئلة',count,setCount,[[5,'5'],[10,'10'],[20,'20'],[Infinity,'كل المتاح']])}
   {choices('المستوى',level,setLevel,[['mixed','متوازن'],['easy','أساسي'],['hard','متقدم']])}
   {choices('الوقت',perQuestion,setPerQuestion,[[0,'بلا وقت'],[60,'دقيقة لكل سؤال'],[30,'30 ثانية لكل سؤال']])}
  </section>
  <aside className="exam-card exam-summary"><h3>اختبارك</h3>
   {available?<><strong className="exam-big">{amount}</strong><p>{countAr(amount,'سؤال','سؤالان','أسئلة','سؤالًا').replace(/^\d+\s*/,'')} من أصل {available} متاح{mode==='marks'?' عن '+countAr(eligible.length-plan.uncovered.length,'تحديد واحد','تحديدين','تحديدات','تحديدًا'):''}، بالإنجليزية.</p><p className="exam-muted">تُقدَّم الأسئلة الجديدة وما أخطأت فيه سابقًا، ويتغير الاختبار كل مرة.</p></>
    :<p>{mode==='marks'?(pool.length?'لا تكفي هذه التحديدات لتكوين سؤال.':'لا توجد تحديدات بعد. ظلّل نصًا من المنهج واختر له تصنيفًا، أو ابدأ اختبارًا عشوائيًا.'):'لا يوجد نص كافٍ في هذا المنهج لتكوين أسئلة.'}</p>}
   {plan.uncovered.length>0&&<details className="exam-uncovered"><summary>تحديدات بلا سؤال ({plan.uncovered.length})</summary><p>ظلّل جملة كاملة بدل كلمة أو رقم.</p>{plan.uncovered.slice(0,8).map((m,i)=><p key={m.id||i} dir="auto">{m.spans.map(r=>r.text).join(' ').slice(0,90)}</p>)}</details>}
   <button className="primary-btn" disabled={!available} onClick={generate}>توليد اختبار</button>
   {mistakes.length>0&&<button className="outline-btn" onClick={()=>launch(mistakes)}>بنك الأخطاء ({mistakes.length})</button>}
   {bookmarks.length>0&&<button className="outline-btn" onClick={()=>launch(bookmarks)}>الأسئلة المحفوظة ({bookmarks.length})</button>}
   {history.length>0&&<details><summary>النتائج السابقة ({history.length})</summary>{history.slice(0,20).map((h,i)=><p key={i}>{new Date(h.date).toLocaleDateString('ar-SA')} · {h.correct}/{h.total} ({h.score}%)</p>)}</details>}
  </aside></main>}
 {screen==='test'&&q&&<main className="exam-test">
  <aside className="exam-card exam-map" dir={t.dir}><header><strong><MapIcon size={16}/> {t.map}</strong><small>{t.total}: {questions.length}</small></header><div className="exam-grid" dir={t.dir}>{questions.map((r,i)=><button key={r.id} aria-label={t.question+' '+(i+1)+(answers[r.id]?' · '+t.answered:'')} aria-current={i===index?'step':undefined} className={answers[r.id]?'is-answered':''} onClick={()=>setIndex(i)}>{i+1}</button>)}</div><ul><li><i className="is-current"/>{t.current}</li><li><i className="is-answered"/>{t.answered}</li><li><i/>{t.open}</li></ul></aside>
  <div className="exam-main" dir={t.dir}>
   <div className="exam-progress" role="progressbar" aria-label={t.answered} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={Object.keys(answers).length}><span style={{width:100*Object.keys(answers).length/questions.length+'%'}}/></div>
   <div className="exam-card exam-info"><div><span className="exam-tag">{q.types?.map(categoryName).join(lang==='en'?', ':'، ')||t.levels[q.level-1]||t.page+' '+q.page}</span><strong dir="auto">{topicName(q.topic)||q.documentTitle||lesson?.title}</strong></div>
    <div className="exam-info-actions">{remaining!==null&&<span className={'exam-time'+(remaining<30?' is-low':'')} aria-label={t.time}><Clock size={16}/> {clock(remaining)}</span>}<button className="outline-btn exam-pill" aria-pressed={speaking} onClick={listen}>{speaking?<Square size={16}/>:<Volume2 size={16}/>} {speaking?t.stop:t.listen}</button>{translatable&&<button className="outline-btn exam-pill" onClick={()=>setLang(lang==='en'?'ar':'en')}><Languages size={16}/> {t.swap}</button>}<button className="outline-btn exam-pill" aria-pressed={bookmarks.some(x=>x.id===q.id)} onClick={toggleSaved}><Star size={16} fill={bookmarks.some(x=>x.id===q.id)?'currentColor':'none'}/> {bookmarks.some(x=>x.id===q.id)?t.saved:t.save}</button><span className="exam-count"><small>{t.question}</small><b dir="ltr">{index+1} / {questions.length}</b></span></div></div>
   {translatorNote}
   <section className="exam-card exam-question" aria-busy={!!translating(q)}>{translating(q)&&<small className="exam-muted" role="status">جارٍ ترجمة السؤال…</small>}<h3 dir={dirOf(stem(q))}>{stem(q)}</h3><div className="exam-options" role="radiogroup" aria-label={t.question+' '+(index+1)}>{q.options.map((option,i)=><button key={option} role="radio" aria-checked={answers[q.id]===option} dir={dirOf(shown(q,option))} onClick={()=>choose(option)}><span>{String.fromCharCode(65+i)}</span><span>{shown(q,option)}</span></button>)}</div></section>
   <nav className="exam-nav"><button className="outline-btn" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{lang==='en'?<ArrowLeft size={17}/>:<ArrowRight size={17}/>} {t.prev}</button><div><button className={index===questions.length-1?'primary-btn':'outline-btn'} onClick={askFinish}>{t.finish}</button>{index<questions.length-1&&<button className="primary-btn" onClick={()=>setIndex(i=>i+1)}>{t.next} {lang==='en'?<ArrowRight size={17}/>:<ArrowLeft size={17}/>}</button>}</div></nav>
  </div></main>}
 {screen==='result'&&result&&<main className="exam-result" dir={t.dir}>
  <section className="exam-card exam-score"><div><h3>{t.result}</h3><strong className="exam-big">{result.percent}%</strong><p>{t.score(result.correct,result.total)}</p></div>
   {(()=>{const byType=result.results.some(r=>r.types),groups=breakdown(result.results,r=>byType?r.types||[]:[r.topic||'page:'+r.page]);return <div className="exam-bars"><h4>{byType?t.byCategory:t.byTopic}</h4>{groups.map(g=><div key={g.key}><span>{byType?categoryName(g.key):topicName(g.key)}</span><b dir="ltr">{g.correct}/{g.total}</b><i><em style={{width:g.percent+'%'}}/></i></div>)}</div>;})()}</section>
  <div className="exam-nav exam-result-actions"><button className="primary-btn" disabled={!available} onClick={generate}><RotateCcw size={16}/> {t.again}</button>{result.correct<result.total&&<button className="outline-btn" onClick={()=>launch(result.results.filter(r=>!r.correct))}>{t.wrong} ({result.total-result.correct})</button>}<button className="outline-btn" onClick={()=>setScreen('setup')}>{t.setup}</button>{translatable&&<button className="outline-btn" onClick={()=>setLang(lang==='en'?'ar':'en')}><Languages size={16}/> {t.swap}</button>}</div>
  {translatorNote}
  <h3 className="exam-review-title"><ClipboardList size={18}/> {t.review}</h3>
  {[...result.results].sort((a,b)=>a.correct-b.correct).map(r=><article key={r.id} className={'exam-card exam-review '+(r.correct?'is-correct':'is-wrong')}><strong className="exam-verdict">{r.correct?<Check size={17}/>:<X size={17}/>} {r.correct?t.ok:t.bad}</strong><h4 dir={dirOf(stem(r))}>{stem(r)}</h4>{!r.correct&&<p><small>{t.yours}</small><span dir="auto">{r.selected?shown(r,r.selected):t.none}</span></p>}<p className="exam-right"><small>{t.right}</small><span dir="auto">{shown(r,r.answer)}</span></p><details open={!r.correct}><summary>{t.source} · {t.page} {r.page}</summary><blockquote dir="auto">{r.source}</blockquote></details></article>)}
 </main>}
 </div>,document.fullscreenElement||document.body);
}
