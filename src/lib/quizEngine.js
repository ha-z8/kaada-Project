export const customId=/^custom:[0-9a-f-]{36}$/i;
export function shuffle(list,random=Math.random){const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
const normalize=v=>String(v||'').normalize('NFKC').replace(/\s+/g,' ').trim();
const tokens=v=>normalize(v).match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)||[];
const stop=new Set('the and for with from that this are was were have has when which into their about than then these those بين إلى الى على من في هو هي التي الذي هذا هذه ذلك يتم كما أو عن عند مع'.split(' '));
const term=v=>tokens(v).filter(w=>w.length>=3&&!stop.has(w.toLowerCase()));
function extract(mark){return normalize(mark.spans?.map(r=>r.text).join(' ')||mark.text);}
export function createQuizDraft(marks){const sources=marks.map(m=>({id:m.id||m.page+':'+extract(m),page:m.page,source:extract(m)}));
 const pool=[...new Set(sources.flatMap(m=>term(m.source)))];
 return sources.map(m=>{const source=m.source;const parts=source.match(/[^.!?؟。\n]+[.!?؟。]?/gu)||[source];const sentence=parts.find(x=>term(x).length>=3)||source;
 const words=term(sentence).filter(w=>sentence.toLowerCase().split(w.toLowerCase()).length===2);
 const correct=words.sort((a,b)=>b.length-a.length)[0]||'';
 const at=sentence.indexOf(correct);
 const wordPattern=correct?new RegExp('(?<![\\p{L}\\p{N}])'+correct.replace(/[.*+?^{}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','u'):null;
 const distractors=correct?shuffle(pool.filter(x=>x.toLowerCase()!==correct.toLowerCase()&&!sentence.toLowerCase().includes(x.toLowerCase())&&/\p{Script=Arabic}/u.test(x)===/\p{Script=Arabic}/u.test(correct)&&/^[0-9]+$/.test(x)===/^[0-9]+$/.test(correct))).slice(0,3):[];
 const valid=!!(correct&&at>=0&&wordPattern?.test(sentence)&&tokens(sentence).length>=5&&distractors.length>=2);
 return {id:m.id,page:m.page,source,question:correct&&wordPattern?.test(sentence)&&tokens(sentence).length>=5?'أكمل العبارة وفق النص المحدد:\n'+sentence.replace(wordPattern,'____'):'',answer:correct,options:[correct,...distractors].filter(Boolean),requiresReview:!valid,type:valid?'choice':'manual'};});
}
export function validateQuestion(q){const answer=normalize(q.answer),options=q.options.map(normalize).filter(Boolean),unique=new Set(options.map(x=>x.toLowerCase()));return !!(normalize(q.question)&&answer&&q.source&&q.source.toLowerCase().includes(answer.toLowerCase())&&unique.size===options.length&&options.length>=2&&options.includes(answer));}
export function startQuiz(draft,random=Math.random){if(!draft.length||draft.some(q=>!validateQuestion(q)))throw Error('راجع جميع الأسئلة وأكمل خياراتها قبل بدء الاختبار.');return shuffle(draft,random).map(q=>({...q,options:shuffle(q.options.map(normalize).filter(Boolean),random),answer:normalize(q.answer)}));}
export function gradeQuiz(questions,answers){const results=questions.map(q=>({...q,selected:answers[q.id]??null,correct:answers[q.id]===q.answer}));const correct=results.filter(r=>r.correct).length;return {results,correct,total:results.length,percent:results.length?Math.round(100*correct/results.length):0};}
export function updateMistakes(previous,results){const map=new Map(previous.map(q=>[q.id,q]));for(const r of results){if(r.correct)map.delete(r.id);else map.set(r.id,r);}return [...map.values()];}
