// Turns highlights (or a whole chapter) into an exam, entirely on the device.
// 1. Curated questions whose evidence overlaps the highlight are preferred.
// 2. Text without curated questions goes through a cautious rule-based generator.
import {CHAPTER_QUIZZES,QUIZ_TOPICS} from '../data/chapterQuizzes.js';
import {shuffle,validateQuestion} from './quizEngine.js';
const clean=v=>String(v||'').normalize('NFKC').replace(/\u00ad/g,'').replace(/\s+/g,' ').trim();
/** Letters and digits only, so PDF line breaks, hyphenation and spacing never matter. */
export const compact=v=>clean(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
export const markText=m=>clean(m?.spans?.map(r=>r.text).join(' ')||m?.text);
export const isArabic=v=>/\p{Script=Arabic}/u.test(v);
const GRAM=14,grams=text=>{const out=[];for(let i=0;i+GRAM<=text.length;i+=3)out.push(text.slice(i,i+GRAM));return out;};
const share=(list,text)=>list.length?list.filter(g=>text.includes(g)).length/list.length:0;
const evidence=new Map();
const evidenceOf=q=>{if(!evidence.has(q.id)){const text=compact(q.source);evidence.set(q.id,{text,grams:grams(text)});}return evidence.get(q.id);};
/** Curated questions about a highlight, each with a 0–1 relevance score. Words and
 *  headings are ambiguous, so they only match questions of the same curriculum (`own`). */
export function matchBank(mark,bank,own=[]){
 const raw=markText(mark),text=compact(raw);if(text.length<4)return [];
 const list=grams(text),short=raw.split(' ').length<=4,found=[];
 const escaped=raw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),word=short?new RegExp('(?<![\\p{L}\\p{N}])'+escaped+'(?![\\p{L}\\p{N}])','iu'):null;
 const heading=Object.keys(QUIZ_TOPICS).find(id=>{const h=compact(QUIZ_TOPICS[id].heading);return text.length<h.length+22&&text.includes(h);});
 for(const q of bank){const e=evidenceOf(q);let score=0;
  if((heading||short)&&!own.includes(q))continue;
  if(heading)score=q.topic===heading?.7:0;
  else if(short)score=mark.page===q.page&&word.test(clean(q.source))?(clean(q.answer).toLowerCase().includes(raw.toLowerCase())?1:.7):0;
  else score=Math.max(share(e.grams,text)>=.5?share(e.grams,text):0,share(list,e.text)>=.5?share(list,e.text):0);
  if(score)found.push({q,score});}
 return found;
}

/* ---------- fallback generator ---------- */
export function sentencesOf(text){return clean(text).split(/(?<!\b[A-Z]\.)(?<!\b(?:e\.g|i\.e|etc|vs|Fig|Dr|Mr|No)\.)(?<=[.!?؟。]["”»)]?)\s+(?=["“«(]?[\p{Lu}\p{N}\p{Script=Arabic}])/u).map(s=>s.replace(/^(?:[A-Z]\.|\(?\w{1,2}\)|[•·–-])\s+/u,'').trim()).filter(Boolean);}
/** A half-sentence highlight is widened to the full sentence(s) it was taken from. */
export function expandMark(mark,docs=[]){
 const raw=markText(mark),needle=compact(raw);if(needle.length<4)return raw;
 const pages=docs.filter(d=>d.page==null||d.page===mark.page).map(d=>d.text);
 for(const text of [mark.context,...pages]){if(!text)continue;
  const parts=sentencesOf(text),packed=parts.map(compact),at=packed.join('').indexOf(needle);if(at<0)continue;
  let start=0;const end=at+needle.length;
  return parts.filter((_,i)=>{const from=start;start+=packed[i].length;return from<end&&start>at;}).join(' ');
 }
 return raw;
}
const STOP=new Set('about above according across after again against almost along already also although always among another around because become becomes been before began begin behind being below between beyond both cannot could different during each either enough every example finally first following follows from further generally given gives have having hence here however include included includes including instead into itself just known large least less like made main mainly make makes many more most mostly much must near need never next often once only other others otherwise over part particular particularly possible produced rather same second several should show shows similar since small some still such than that their them then there therefore these they third this those three through throughout thus together under until upon used uses using usually various very well were what when where whether which while whose will with within without would your'.split(' '));
const PLAIN=['structure','process','measurement','temperature','pressure','movement','material','function','resource','reaction'];
const wordsOf=v=>v.match(/[\p{L}][\p{L}'’-]*[\p{L}]/gu)||[];
const shape=w=>{const s=w.toLowerCase();return (s.match(/(?:tion|sion|ment|ness|ity|ism|ology|ing|ed|ly|al|ive|ous|ic|able|ible|es|s)$/)||[''])[0];};
const near=(a,b)=>{const x=a.toLowerCase(),y=b.toLowerCase();return x.slice(0,5)===y.slice(0,5)||x.includes(y)||y.includes(x);};
function definitionOf(sentence){
 const m=sentence.match(/^(.{2,70}?)\s+(?:is defined as|are defined as|refers? to|is known as|is the term for|means|is an?|is the (?=process|study|science|ability|measure|amount|rate|number|force)|يُقصد به|يقصد به|هو|هي|يعني|تعني)\s+(.{15,})$/iu);
 if(!m)return null;
 const term=clean(m[1]).replace(/^(?:the|an?)\s+/i,'').replace(/[:،,]$/,''),text=m[2].replace(/[.。]$/,'').trim();
 if(term.split(' ').length>5||/^(?:it|this|that|these|those|they|there|we|he|she|which|what|here|some|many|most|all|both|one|هذا|هذه|ذلك)\b/i.test(term)||/[,:;.()“”"]/.test(term)||compact(text).includes(compact(term)))return null;
 return {term,text};
}
function listOf(sentence){
 const m=sentence.match(/(?:such as|includ(?:e|es|ing)|consists? of|are)\s*:?\s+([^.;:()]+)/i);if(!m)return null;
 const items=m[1].split(/\s*,\s*(?:and\s+|or\s+)?|\s+and\s+|\s+or\s+/).map(clean).filter(x=>x&&x!=='etc');
 return items.length>=3&&items.every(x=>x.split(' ').length<=4&&x.length>2)?items:null;
}
export function buildCorpus(texts){
 const sentences=texts.flatMap(sentencesOf),counts=new Map();
 for(const s of sentences)wordsOf(s).forEach((w,i)=>{if(w.length<4||STOP.has(w.toLowerCase()))return;const key=i===0&&!/^\p{Lu}{2}/u.test(w)?w.toLowerCase():w;counts.set(key,(counts.get(key)||0)+1);});
 return {counts,terms:[...new Set(sentences.map(definitionOf).filter(Boolean).map(d=>d.term))],lists:sentences.map(listOf).filter(Boolean)};
}
const hash=v=>{let h=5381;for(const c of v)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36);};
export function generateQuestions(source,meta,corpus,random=Math.random){
 const out=[];
 const add=(level,question,sentence,answer,wrong)=>{const options=[answer];for(const w of wrong){if(options.length<4&&!options.some(o=>o.toLowerCase()===w.toLowerCase()))options.push(w);}
  const q={id:'gen:'+hash(compact(sentence)+'|'+compact(answer)+'|'+level),page:meta.page,documentTitle:meta.documentTitle,level,question,source:sentence,answer,options,type:'choice',generated:true};
  if(options.length===4&&validateQuestion(q))out.push(q);};
 for(const s of sentencesOf(source)){
  const ar=isArabic(s),words=wordsOf(s);if(words.length<(ar?4:5))continue;
  const def=definitionOf(s);
  if(def)add(2,'Which term matches this description?\n“'+def.text+'”',s,def.term,shuffle(corpus.terms.filter(t=>!near(t,def.term)&&isArabic(t)===ar&&!compact(def.text).includes(compact(t))),random));
  const short=s.match(/((?:\p{Lu}[\p{L}-]+\s+){1,5}\p{Lu}[\p{L}-]+)\s+\((\p{Lu}{3,6})\)/u);
  if(short&&new Set(short[2]).size>2){const full=clean(short[1]),tries=Array.from({length:24},()=>shuffle([...short[2]],random).join('')).filter(x=>x!==short[2]);add(1,'Which abbreviation stands for “'+full+'”?',s,short[2],[...new Set(tries)]);}
  const year=s.match(/(?<!\d)(1[5-9]\d\d|20\d\d)(?![\p{L}\d])/u);
  if(year){const y=+year[1];add(1,'Which year completes the statement?\n'+s.replace(year[1],'____'),s,year[1],shuffle([-21,-12,-6,5,9,17],random).map(d=>String(y+d)).filter(v=>!s.includes(v)));}
  const list=listOf(s);
  if(list){const outside=shuffle(corpus.lists.flat().filter(x=>!compact(s).includes(compact(x))&&!list.some(i=>near(i,x))),random)[0];
   if(outside)add(2,'According to the text, which of the following is NOT mentioned in this list?\n'+s.slice(0,s.indexOf(list[0])).trim()+' …',s,outside,shuffle(list,random));}
  // Hide the most informative word; distractors share its form so grammar gives nothing away.
  const keys=[...new Set(words)].filter(w=>w.length>=(ar?4:5)&&!STOP.has(w.toLowerCase())&&shape(w)!=='ly'&&s.split(new RegExp('(?<![\\p{L}\\p{N}])'+w+'(?![\\p{L}\\p{N}])','iu')).length===2)
   .map(w=>({w,score:Math.min(3,corpus.counts.get(w)||corpus.counts.get(w.toLowerCase())||0)+w.length/6+(/(?:tion|sion|ment|ity|ism|ology|esis)s?$/i.test(w)?2:0)-(/(?:ed|ing|al|ive|able|ous)$/i.test(w)?1.5:0)})).sort((a,b)=>b.score-a.score);
  let made=0;
  for(const {w} of keys){if(made===2)break;
   const first=s.startsWith(w),upper=/^\p{Lu}/u.test(w)&&!first;
   const pool=shuffle([...corpus.counts.keys()].filter(x=>isArabic(x)===ar&&!near(x,w)&&!compact(s).includes(compact(x))&&(ar||/^\p{Lu}/u.test(x)===upper)),random);
   const same=pool.filter(x=>shape(x)===shape(w)),rest=pool.filter(x=>shape(x)!==shape(w)&&shape(x)!=='ly'),wrong=[...same,...rest,...(ar||upper?[]:shuffle(PLAIN.filter(x=>!s.toLowerCase().includes(x)),random))];
   const fit=x=>first&&!ar?x[0].toUpperCase()+x.slice(1):x,before=out.length;
   add(1,'Which word completes the statement?\n'+s.replace(w,'____'),s,w,wrong.map(fit));if(out.length>before)made++;
  }
 }
 return out;
}

/* ---------- exam planning ---------- */
const PRIORITY={unclear:3,difficult:3,important:2.5,review:2,definition:2,normal:1};
const FAVOUR={unclear:2,difficult:2,important:3,definition:1};
/** What can be asked about each highlight. Highlights with nothing to ask are reported, never hidden. */
export function analyseMarks(marks,{lesson=null,docs=[],bank=Object.values(CHAPTER_QUIZZES).flat(),random=Math.random}={}){
 const same=m=>!m.documentTitle||!lesson||m.documentTitle===lesson.title,own=CHAPTER_QUIZZES[lesson?.id]||[];
 const texts=marks.map(m=>expandMark(m,same(m)?docs:[])),corpus=buildCorpus([...new Set([...docs.map(d=>d.text),...marks.map(m=>m.context).filter(Boolean),...texts])]);
 const questions=new Map(),groups=[],uncovered=[];
 marks.forEach((mark,i)=>{
  let items=matchBank(mark,bank,same(mark)?own:[]);
  if(!items.length)items=generateQuestions(texts[i],mark,corpus,random).map(q=>({q,score:.5}));
  if(!items.length){uncovered.push(mark);return;}
  const type=mark.type||'normal';
  groups.push({key:mark.id||String(i),type,weight:PRIORITY[type]||2,items:items.map(({q,score})=>{const old=questions.get(q.id);if(old){if(!old.types.includes(type))old.types.push(type);}else questions.set(q.id,{...q,types:[type]});return {id:q.id,score};})});
 });
 return {questions,groups,uncovered};
}
/** Whole-chapter exam, balanced across its topics (or pages when nothing is curated). */
export function analyseChapter(lessonId,{docs=[],random=Math.random}={}){
 const bank=CHAPTER_QUIZZES[lessonId],corpus=bank?null:buildCorpus(docs.map(d=>d.text));
 const all=bank||docs.flatMap(d=>generateQuestions(d.text,d,corpus,random)),questions=new Map(all.map(q=>[q.id,q])),groups=new Map();
 for(const q of questions.values()){const key=q.topic||'page:'+q.page;if(!groups.has(key))groups.set(key,{key,weight:1,items:[]});groups.get(key).items.push({id:q.id,score:.5});}
 return {questions,groups:[...groups.values()],uncovered:[]};
}
/** One question per group in turn, so every highlight is covered before any repeats. */
export function pickExam({questions,groups},{count=Infinity,level='mixed',stats={},random=Math.random}={}){
 const picked=new Set(),limit=Math.min(count,questions.size);
 const score=(item,type)=>{const q=questions.get(item.id),past=stats[item.id];
  return item.score*2+(past?past.streak<0?4:-Math.min(3,past.streak):2.5)+(level==='easy'?(2-q.level)*2.5:level==='hard'?(q.level-1)*2.5:FAVOUR[type]===q.level?1.5:0)+random()*2;};
 const order=groups.map(g=>({rank:g.weight+random(),list:g.items.map(i=>({id:i.id,s:score(i,g.type)})).sort((a,b)=>b.s-a.s)})).sort((a,b)=>b.rank-a.rank);
 // A question shared by several highlights already covers all of them in the first round.
 for(let round=0;picked.size<limit;round++){let moved=false;
  for(const g of order){if(picked.size>=limit)break;if(round===0&&g.list.some(i=>picked.has(i.id))){moved=true;continue;}
   const next=g.list.find(i=>!picked.has(i.id));if(next){picked.add(next.id);moved=true;}}
  if(!moved)break;}
 return [...picked].map(id=>questions.get(id));
}
export function docsOf(sections=[]){const pages=new Map();for(const s of [...sections].sort((a,b)=>(a.position??0)-(b.position??0))){const p=s.source_page??null;pages.set(p,(pages.get(p)||'')+' '+(s.content_en||''));}return [...pages].map(([page,text])=>({page,text:clean(text)}));}
