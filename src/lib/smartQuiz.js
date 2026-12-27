// Turns highlights (or a whole chapter) into an exam, entirely on the device.
// 1. Curated questions whose evidence overlaps the highlight are preferred.
// 2. Text without curated questions goes through a cautious rule-based generator.
import {CHAPTER_QUIZZES,QUIZ_TOPICS} from '../data/chapterQuizzes.js';
import {shuffle,validateQuestion} from './quizEngine.js';
import {studySections} from './studySections.js';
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
export function sentencesOf(text){return clean(text).split(/(?<!\b[A-Z]\.)(?<!\b(?:e\.g|i\.e|etc|vs|Fig|Dr|Mr|No)\.)(?<=[.!?؟。]["”»)]?)\s+(?=["“«(]?[\p{Lu}\p{N}\p{Script=Arabic}])/u).map(s=>s.replace(/^(?:(?:[A-Z]\.|\d{1,2}\.|\(?\w{1,2}\)|[•·–-])\s*)+(?=\S)/u,'').trim()).filter(Boolean);}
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
 const term=clean(m[1]).replace(/^(?:the|an?)\s+/i,'').replace(/[:،,]$/,''),text=m[2].replace(/[.。](?=["”]?$)/,'').replace(/^["“”]|["“”]$/g,'').trim();
 if(term.split(' ').length>5||/^(?:it|this|that|these|those|they|there|we|he|she|which|what|here|some|many|most|all|both|one|هذا|هذه|ذلك)\b/i.test(term)||/[,:;.()“”"]/.test(term)||compact(text).includes(compact(term)))return null;
 return {term,text};
}
function listOf(sentence){
 const m=sentence.match(/(?:such as|includ(?:e|es|ing)|consists? of|are)\s*:?\s+([^.;:()]+)/i);if(!m)return null;
 const items=m[1].split(/\s*,\s*(?:and\s+|or\s+)?|\s+and\s+|\s+or\s+/).map(clean).filter(x=>x&&x!=='etc');
 return items.length>=3&&items.every(x=>x.split(' ').length<=4&&x.length>2)?items:null;
}
const GENERIC=/^(?:figure|table|example|note|chapter|section|however|for|in|at|on|by|if|when|as|these|this|some|main|primary|examples|also|notes?|step \d+|part \d+)\b/i;
/** "Term : explanation" lines, the most common way textbooks introduce an idea. */
function labelOf(sentence){
 let rest=sentence,term='';
 for(let m;(m=rest.match(/^([\p{Lu}\p{Script=Arabic}][^:.;,“”"]{2,70}?)\s*[:：]\s*(\S.*)$/u));){term=clean(m[1]);rest=m[2];}
 if(!term||term.split(' ').length>8||GENERIC.test(term)||/\b(?:has|have|had|is|are|was|were|includes?|following|follows)\b/i.test(term)||wordsOf(rest).length<6||!/^["“(]?[\p{Lu}\p{Script=Arabic}]/u.test(rest))return null;
 term=term.replace(/\s*\(.*$/,'');
 return compact(rest).includes(compact(term))?null:{term,text:rest.replace(/[.。]$/,'').replace(/^(?:\(?\w{1,2}[.)]\s+)+/,'').trim()};
}
const VERBS='enhance|develop|determine|identify|achieve|minimi[sz]e|maximi[sz]e|reduce|improve|find|provide|ensure|facilitate|guide|modify|formulate|confirm|derive|incorporate|support|prevent|increase|measure|protect|control|produce|reach|analy[sz]e|avoid|maintain|convert|solve|explain|describe|allow|help|make|create|build|study';
/** Splits "statement + reason/purpose", so questions can ask why instead of only which word. */
function clauseOf(sentence){
 for(const [kind,at] of [['reason',/\s(?:because(?: of)?|due to|as a result of)\s/i],['purpose',new RegExp('\\s(?:in order to|so that|with the aim of|to(?= (?:'+VERBS+')\\b))\\s','i')]]){
  const m=sentence.match(at);if(!m)continue;
  const head=sentence.slice(0,m.index+m[0].length).trim(),tail=sentence.slice(m.index+m[0].length).split(/[;:(]|\.\s/)[0].replace(/[.,\s]+$/,'');
  if(wordsOf(head).length>=5&&wordsOf(tail).length>=3&&wordsOf(tail).length<=18)return {kind,head,tail};
 }
 return null;
}
export function buildCorpus(texts){
 const sentences=texts.flatMap(sentencesOf),counts=new Map(),unique=(list,key)=>[...new Map(list.filter(Boolean).map(x=>[compact(x[key]),x])).values()];
 for(const s of sentences)wordsOf(s).forEach((w,i)=>{if(w.length<4||STOP.has(w.toLowerCase()))return;const key=i===0&&!/^\p{Lu}{2}/u.test(w)?w.toLowerCase():w;counts.set(key,(counts.get(key)||0)+1);});
 return {counts,common:Math.max(6,sentences.length*.1),ideas:unique(sentences.map(s=>labelOf(s)||definitionOf(s)),'term'),clauses:unique(sentences.map(clauseOf),'tail'),lists:sentences.map(listOf).filter(Boolean)};
}
// Question wording in both languages; `body` is the part a translator has to handle.
export const LEADS={
 term:['Which term matches this description?','أي مصطلح يطابق هذا الوصف؟'],
 meaning:['Which description matches this term?','أي وصف يطابق هذا المصطلح؟'],
 reason:['Which reason completes the statement?','أي سبب يُكمل العبارة؟'],
 purpose:['Which purpose completes the statement?','أي غرض يُكمل العبارة؟'],
 abbreviation:['Which abbreviation stands for this name?','أي اختصار يرمز إلى هذا الاسم؟'],
 year:['Which year completes the statement?','أي سنة تُكمل العبارة؟'],
 not:['According to the text, which of the following is NOT mentioned in this list?','وفق النص، أي مما يلي ليس مذكورًا في هذه القائمة؟'],
 word:['Which word completes the statement?','أي كلمة تُكمل العبارة؟'],
};
const hash=v=>{let h=5381;for(const c of v)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36);};
export function generateQuestions(source,meta,corpus,random=Math.random){
 const out=[],all=sentencesOf(source);
 for(const s of all){
  const ar=isArabic(s),words=wordsOf(s);if(words.length<(ar?4:5))continue;
  // Page breaks leave half sentences and headings behind; they make poor questions.
  if(all.length>1&&(!/[.!?؟。]["”»)]?$/u.test(s)||/^\p{Ll}|^(?:Figure|Table)\b/u.test(s)))continue;
  let made=0;
  const add=(kind,level,rank,body,answer,wrong)=>{const options=[answer];for(const w of wrong){if(options.length<4&&!options.some(o=>compact(o)===compact(w)))options.push(w);}
   const q={id:'gen:'+hash(compact(s)+'|'+compact(answer)+'|'+kind),page:meta.page,documentTitle:meta.documentTitle,...(meta.topic?{topic:meta.topic.id,topicTitle:meta.topic}:{}),level,rank,lead:kind,body,question:LEADS[kind][0]+'\n'+body,source:s,answer,options,type:'choice',generated:true};
   if(options.length===4&&validateQuestion(q)){out.push(q);made++;}};
  const idea=labelOf(s)||definitionOf(s);
  if(idea){const others=shuffle(corpus.ideas.filter(d=>!near(d.term,idea.term)&&isArabic(d.term)===ar&&!compact(idea.text).includes(compact(d.term))),random);
   add('term',2,1,'“'+idea.text+'”',idea.term,others.map(d=>d.term));
   if(idea.text.length<=170)add('meaning',2,.9,'“'+idea.term+'”',idea.text,others.filter(d=>d.text.length<=170&&!compact(d.text).includes(compact(idea.term))).sort((a,b)=>Math.abs(a.text.length-idea.text.length)-Math.abs(b.text.length-idea.text.length)).map(d=>d.text));}
  const clause=clauseOf(s);
  if(clause)add(clause.kind,3,1,clause.head+' …',clause.tail,shuffle(corpus.clauses.filter(c=>c.kind===clause.kind&&!compact(s).includes(compact(c.tail))),random).slice(0,6).sort((a,b)=>Math.abs(a.tail.length-clause.tail.length)-Math.abs(b.tail.length-clause.tail.length)).map(c=>c.tail));
  const short=s.match(/((?:\p{Lu}[\p{L}-]+\s+){1,5}\p{Lu}[\p{L}-]+)\s+\((\p{Lu}{3,6})\)/u);
  if(short&&new Set(short[2]).size>2){const tries=Array.from({length:24},()=>shuffle([...short[2]],random).join('')).filter(x=>x!==short[2]);add('abbreviation',1,.8,'“'+clean(short[1])+'”',short[2],[...new Set(tries)]);}
  const year=s.match(/(?<!\d)(1[5-9]\d\d|20\d\d)(?![\p{L}\d])/u);
  if(year){const y=+year[1];add('year',1,.8,s.replace(year[1],'____'),year[1],shuffle([-21,-12,-6,5,9,17],random).map(d=>String(y+d)).filter(v=>!s.includes(v)));}
  const list=listOf(s);
  if(list){const outside=shuffle(corpus.lists.flat().filter(x=>!compact(s).includes(compact(x))&&!list.some(i=>near(i,x))),random)[0];
   if(outside)add('not',2,.9,s.slice(0,s.indexOf(list[0])).trim()+' …',outside,shuffle(list,random));}
  // Last resort: hide the most informative word; distractors share its form so grammar gives nothing away.
  const limit=made?0:2,vague=all.length>1&&/^(?:this|these|it|they|such|those|that|he|she|its|we|you)\b/i.test(s);
  const keys=[...new Set(words)].filter(w=>w.length>=(ar?4:5)&&!STOP.has(w.toLowerCase())&&(corpus.counts.get(w)||0)<corpus.common&&shape(w)!=='ly'&&s.split(new RegExp('(?<![\\p{L}\\p{N}])'+w+'(?![\\p{L}\\p{N}])','iu')).length===2)
   .map(w=>({w,score:Math.min(3,corpus.counts.get(w)||corpus.counts.get(w.toLowerCase())||0)+w.length/6+(/(?:tion|sion|ment|ity|ism|ology|esis)s?$/i.test(w)?2:0)-(/(?:ed|ing|al|ive|able|ous)$/i.test(w)?1.5:0)})).sort((a,b)=>b.score-a.score);
  for(const {w} of keys){if(made>=limit)break;
   const first=s.startsWith(w),upper=/^\p{Lu}/u.test(w)&&!first;
   const pool=shuffle([...corpus.counts.keys()].filter(x=>isArabic(x)===ar&&!near(x,w)&&!compact(s).includes(compact(x))&&(ar||/^\p{Lu}/u.test(x)===upper)),random);
   const same=pool.filter(x=>shape(x)===shape(w)),rest=pool.filter(x=>shape(x)!==shape(w)&&shape(x)!=='ly'),wrong=[...same,...rest,...(ar||upper?[]:shuffle(PLAIN.filter(x=>!s.toLowerCase().includes(x)),random))];
   add('word',1,vague?.1:.35,s.replace(w,'____'),w,wrong.map(x=>first&&!ar?x[0].toUpperCase()+x.slice(1):x));
  }
 }
 return out;
}
/** Arabic wording for a generated question. Whatever cannot be translated stays in
 *  English; `onStep` receives the wording as it grows because the model is slow. */
export async function translateQuestion(q,translate,onStep){
 if(q.ar||!q.lead)return q.ar||null;
 const plain=text=>isArabic(text)||!/[a-z]{2}/i.test(text)||/^\p{Lu}{2,6}$/u.test(text);
 const attempt=async text=>{const value=clean(await translate(text)).replace(/^\([\p{L}\p{N}]{1,2}\)\s*/u,'').trim();if(!isArabic(value))throw Error('untranslated');return value;};
 // Models sometimes drop the gap; a bracketed letter survives where underscores do not.
 const gap=async text=>{for(const mark of ['____','(X)']){const value=(await attempt(text.replace('____',mark))).replace(mark==='(X)'?/\(?\s*[X×]\s*\)?/iu:/(?:ال)?\s*_{2,}/gu,' ____ ').replace(/\s+/g,' ').replace(/ ([.،])/g,'$1').trim();if(value.split('____').length===2)return value;}throw Error('gap');};
 const word=async text=>{try{return await attempt(text);}catch(e){if(text.split(' ').length>3)throw e;return (await attempt('The '+text.toLowerCase()+' is here.')).replace(/\s*(?:موجودة?|هنا|هو|هي|ها)(?=[\s.]|$)/g,'').replace(/[.\s]+$/,'').trim();}};
 const tr=async text=>{if(plain(text))return text;const bare=text.replace(/^“|”$/g,''),gapped=bare.includes('____');let value=gapped?await gap(bare):await word(bare);
  // A machine is least reliable on lone terms, so the English term stays beside them.
  if(!gapped&&bare.split(' ').length<=4)value=compact(value).length<3?bare:value+' ('+bare+')';
  return text===bare?value:'“'+value+'”';};
 const options={},result=()=>({question:LEADS[q.lead][1]+'\n'+body,options:{...options}});let body=q.body,failed=0;
 try{body=await tr(q.body);}catch{failed++;}onStep?.(result());
 for(const o of q.options){options[o]=o;try{options[o]=await tr(o);}catch{failed++;}onStep?.(result());}
 if(failed===5)throw Error('untranslated');
 // Two choices must never collapse into the same Arabic text.
 const same=q.options.filter(o=>q.options.some(x=>x!==o&&compact(options[x])===compact(options[o])));for(const o of same)if(!options[o].includes(o))options[o]+=' ('+o+')';
 return result();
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
  // Highlighting a heading means "ask me about this whole part".
  const head=compact(markText(mark)),part=!items.length&&same(mark)&&docs.filter(d=>d.topic&&head.includes(compact(d.topic.en))&&head.length<compact(d.topic.en).length+22);
  if(part?.length)items=part.flatMap(d=>generateQuestions(d.text,{...mark,page:d.page,topic:d.topic},corpus,random)).map(q=>({q,score:q.rank}));
  if(!items.length)items=generateQuestions(texts[i],{...mark,topic:docs.find(d=>d.page===mark.page&&same(mark)&&compact(d.text).includes(compact(texts[i]).slice(0,40)))?.topic},corpus,random).map(q=>({q,score:q.rank}));
  if(!items.length){uncovered.push(mark);return;}
  const type=mark.type||'normal';
  groups.push({key:mark.id||String(i),type,weight:PRIORITY[type]||2,items:items.map(({q,score})=>{const old=questions.get(q.id);if(old){if(!old.types.includes(type))old.types.push(type);}else questions.set(q.id,{...q,types:[type]});return {id:q.id,score};})});
 });
 return {questions,groups,uncovered};
}
/** Whole-chapter exam, balanced across its topics (or pages when nothing is curated). */
export function analyseChapter(lessonId,{docs=[],random=Math.random}={}){
 const bank=CHAPTER_QUIZZES[lessonId],corpus=bank?null:buildCorpus(docs.map(d=>d.text));
 const all=bank||docs.filter(d=>/[.!?؟]/.test(d.text)&&wordsOf(d.text).length>7).flatMap(d=>generateQuestions(d.text,d,corpus,random)),questions=new Map(all.map(q=>[q.id,q])),groups=new Map();
 for(const q of questions.values()){const key=q.topic||'page:'+q.page;if(!groups.has(key))groups.set(key,{key,weight:1,items:[]});groups.get(key).items.push({id:q.id,score:q.rank??.5});}
 return {questions,groups:[...groups.values()],uncovered:[]};
}
/** One question per group in turn, so every highlight is covered before any repeats. */
export function pickExam({questions,groups},{count=Infinity,level='mixed',stats={},random=Math.random}={}){
 const picked=new Set(),sources=new Set(),limit=Math.min(count,questions.size);
 const score=(item,type)=>{const q=questions.get(item.id),past=stats[item.id];
  return item.score*2+(past?past.streak<0?4:-Math.min(3,past.streak):2.5)+(level==='easy'?(2-q.level)*2.5:level==='hard'?(q.level-1)*2.5:FAVOUR[type]===q.level?1.5:0)+random()*2;};
 const order=groups.map(g=>({rank:g.weight+random(),list:g.items.map(i=>({id:i.id,src:compact(questions.get(i.id).source),s:score(i,g.type)})).sort((a,b)=>b.s-a.s)})).sort((a,b)=>b.rank-a.rank);
 // A question shared by several highlights already covers all of them in the first round.
 // Two questions about one sentence can answer each other, so they come last.
 let spare=false;
 for(let round=0;picked.size<limit;round++){let moved=false;
  for(const g of order){if(picked.size>=limit)break;if(round===0&&g.list.some(i=>picked.has(i.id))){moved=true;continue;}
   const open=g.list.filter(i=>!picked.has(i.id)),next=open.find(i=>!sources.has(i.src))||(spare?open[0]:null);if(next){picked.add(next.id);sources.add(next.src);moved=true;}}
  if(!moved){if(spare)break;spare=true;}}
 return [...picked].map(id=>questions.get(id));
}
const HEADING=/^(?:\d{1,2}(?:\.\d{1,2})*[.)]?|[IVX]{1,4}\.)\s+(\p{Lu}[^.!]{3,80}?)\s*[:?]?$/u;
/** Page text split by numbered headings, so any chapter gets its own topics. */
export function docsOf(sections=[]){
 const rows=studySections([...sections].sort((a,b)=>(a.position??0)-(b.position??0))),docs=[],titles=new Map();let topic=null;
 // Text imports keep a heading and its paragraph in one part; separate them again.
 const lines=rows.flatMap(s=>{const [first,...rest]=String(s.content_en||'').split('\n');return rest.length&&HEADING.test(clean(first))?[{...s,content_en:first,content_ar:String(s.content_ar||'').split('\n')[0]},{...s,content_en:rest.join('\n')}]:[s];});
 for(const s of lines){const text=clean(s.content_en),page=s.source_page??null,own=text.match(HEADING);let title=false;
  if(own&&/\p{L}{3}/u.test(own[1])){const en=own[1].trim(),id='h:'+compact(en);if(!titles.has(id))titles.set(id,{id,en,ar:clean(s.content_ar).replace(/^[\d٠-٩.)\s]+|[:؟?]$/gu,'')||en});topic=titles.get(id);title=true;}
  else if(text.length<170){const tail=[...titles.values()].find(t=>compact(text).endsWith(compact(t.en)));if(tail){topic=tail;title=true;}}
  if(title)continue;
  const last=docs.at(-1);if(last&&last.page===page&&last.topic===topic)last.text+=' '+text;else docs.push({page,topic,text});}
 return docs;
}
