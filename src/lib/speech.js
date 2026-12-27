import {OFFLINE_VOICE_PACKS,findOfflineVoice} from './voiceManifest.js';
import {onlineSpeechVoices,voiceQualityScore,compactVoiceGroups,groupedSystemVoices} from './systemVoices.js';
import {languageRuns,cleanVoiceText,voiceTextWithOffsets} from './voiceText.js';
/** Script-aware reading helpers. No automatic translation is implied. */
export function sourceLanguage(text = '') {
  const arabic = (String(text).match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (String(text).match(/[a-zA-Z]/g) || []).length;
  return arabic > latin ? 'ar' : 'en';
}
const filled = text => typeof text === 'string' && text.trim().length > 0;
const part = (lang,text) => filled(text) ? [{lang,text:text.trim()}] : [];

export function speechParts(section, track, purpose = 'read') {
  if (!section) return [];
  const language = sourceLanguage(section.content_en);
  const originalEnglish = language === 'en' ? section.content_en : '';
  const originalArabic = language === 'ar' ? section.content_en : '';
  // NEVER use explanation scripts to read the original document: the two modes are independent.
  const english = purpose === 'explain'
    ? section.explanation_en
    : originalEnglish;
  const arabic = purpose === 'explain'
    ? section.explanation_ar
    : (section.content_ar || originalArabic);
  if (track === 'en') return part('en-US', english);
  if (track === 'ar') return part('ar-SA', arabic);
  if (purpose === 'explain') {
    // Bilingual listening is the ENGLISH explanation followed by the
    // ARABIC explanation of the SAME section; not a mixed-language paraphrase.
    return filled(english) && filled(arabic)
      ? [...part('en-US', english), ...part('ar-SA', arabic)] : [];
  }
  return filled(originalEnglish) && filled(arabic)
    ? [...part('en-US', originalEnglish), ...part('ar-SA', arabic)] : [];
}

/** Split mixed-script sentences so English terminology is pronounced by an English voice. */
export function splitMixedSpeech(text) {
  if (!filled(text)) return [];
  const tokens=String(text).match(/\S+\s*/gu)||[];
  const parts=[];
  let lang='',buffer='';
  const emit=()=>{if(buffer.trim())parts.push({lang,text:buffer.trim()});};
  for(const token of tokens) {
    // Symbols/numbers inherit the preceding language. Pure text selects its language.
    const a=(token.match(/[\u0600-\u06FF]/gu)||[]).length;
    const e=(token.match(/[a-zA-Z]/g)||[]).length;
    const next=a>e?'ar-SA':e>a?'en-US':(lang||'ar-SA');
    if(lang && next!==lang){emit();buffer='';}
    lang=next;buffer+=token;
  }
  emit();
  return parts;
}

export function chunkText(text, limit = 190) {
  const plain=String(text||'').replace(/\s+/g,' ').trim();
  if(!plain)return [];
  const result=[];
  const sentences=plain.split(/(?<=[.!?؟؛،])\s+/u);
  let buffer='';
  const flush=()=>{if(buffer){result.push(buffer);buffer=''}};
  for(const sentence of sentences){
    if(!sentence)continue;
    if((buffer+' '+sentence).trim().length <= limit){ buffer=(buffer+' '+sentence).trim();continue; }
    flush();
    if(sentence.length<=limit){buffer=sentence;continue;}
    for(const word of sentence.split(/\s+/)){
      if((buffer+' '+word).trim().length<=limit){buffer=(buffer+' '+word).trim();continue;}
      flush();
      if(word.length<=limit){buffer=word;continue;}
      for(let i=0;i<word.length;i+=limit)result.push(word.slice(i,i+limit));
    }
  }
  flush();
  return result;
}

let adaptivePlayback=null;
export function stopSpeech() {
  const active=adaptivePlayback;adaptivePlayback=null;active?.cancel();
  if(typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
export function pauseSpeech(){
 if(adaptivePlayback){adaptivePlayback.pause();return;}
 if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.pause();
}
export function resumeSpeech(){
 if(adaptivePlayback){adaptivePlayback.resume();return;}
 if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.resume();
}

export const ONLINE_VOICE_UNAVAILABLE_EVENT='hsa:online-voice-unavailable';
const failedOnlineSpeakers=new Set();
export function retryOnlineVoices(){failedOnlineSpeakers.clear();blockedIndependent.clear()}
const blockedIndependent=new Set();
export function reportUnsuitableVoice(language,id){
 if(id==='compat:'+language+':independent'){blockedIndependent.add(language);return true;}
 if(!id||id.startsWith('compat:'))return false;
 const voices=globalThis.window?.speechSynthesis?.getVoices?.()||[];
 const matches=voices.filter(v=>v.name===id&&v.lang?.toLowerCase().startsWith(language));
 for(const v of matches)markFailedVoice(v);
 return matches.length>0;
}
export function voiceTestText(language){return language==='ar'?'تُساعِدُ بُحوثُ العَمَلِيّاتِ على اتِّخاذِ القَراراتِ. النَّموذجُ الرِّياضِيُّ يُحَدِّدُ الحَلَّ الأَمْثَلَ. النَّتيجةُ خمسةٌ وعشرون.':'Operations research helps us make informed decisions. The objective function identifies the optimal solution. The result is twenty-five.';}
const realVoiceId=v=>String(v?.voiceURI||'').trim().toLowerCase()
 ||(String(v?.name||'').trim().toLowerCase()+'|'+String(v?.lang||'').toLowerCase());
function markFailedVoice(voice){
 if(!voice)return;
 failedOnlineSpeakers.add(realVoiceId(voice));
 try{
  if(typeof window!=='undefined'&&typeof Event!=='undefined')
   window.dispatchEvent?.(new Event(ONLINE_VOICE_UNAVAILABLE_EVENT));
 }catch{/* Older browser: next voice enumeration will reflect the failure. */}
}
export function getAvailableVoices() {
 if(typeof window==='undefined'||!('speechSynthesis' in window))return [];
 return onlineSpeechVoices(window.speechSynthesis.getVoices())
  .filter(v=>!failedOnlineSpeakers.has(realVoiceId(v)))
  .map(v=>({name:v.name,lang:v.lang,voiceURI:v.voiceURI||'',
   gender:v.gender||'',default:Boolean(v.default),localService:false}));
}
/** Kept for compatibility with old read-only tests; never offered for playback. */
export function isOfflineVoice(voice){return voice?.localService===true}
const offlineNow=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
const OFFLINE_VOICE_MESSAGE='القراءة الصوتية تستخدم أصوات الإنترنت فقط حسب اختيارك. اتصل بالإنترنت ثم اختر أحد الأصوات السحابية المتاحة في المتصفح.';
function selectVoice(synth, lang, preferred={},allowLocal=false) {
  const wanted=lang.toLowerCase();
  const code=wanted.slice(0,2);
  // Match the catalogue's ranking: when provider names are repeated across
  // locales, the selected browser voice must be the same preferred variant.
  const voices=(allowLocal?compatibleNativeVoices(synth.getVoices(),code):onlineSpeechVoices(synth.getVoices()))
   .filter(v=>!failedOnlineSpeakers.has(realVoiceId(v)))
   .sort((a,b)=>voiceQualityScore(b,code)-voiceQualityScore(a,code));
  const name=preferred[code];
  if(name){
    const match=voices.find(v=>v.name===name&&v.lang.toLowerCase().startsWith(code));
    // A saved speaker must NEVER silently fall back to a different speaker.
    return match||null;
  }
  const matches=voices.filter(v=>v.lang.toLowerCase().startsWith(code));
  const natural=matches.find(v=>/natural|neural|enhanced|high.?quality/i.test(v.name));
  return natural||matches.find(v=>v.lang.toLowerCase()===wanted)||matches[0]||null;
}

/** A controlled queue of short utterances avoids silent failure on long imported paragraphs. */
export function speakParts(parts, speed = 1, onStart, onDone, onError, preferredVoices={}, onChunk, volume=1, onBoundary, options={}) {
  if(typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined'){
    onError?.('القراءة الصوتية غير مدعومة في هذا المتصفح. جرّب متصفحًا حديثًا يدعم الأصوات.');
    return ()=>{};
  }
  const synth=window.speechSynthesis;
  const queue=(parts||[]).flatMap(({text,lang})=>chunkText(text).map(chunk=>({text:chunk,lang})));
  if(offlineNow()&&!options.allowLocal){
   onError?.(OFFLINE_VOICE_MESSAGE);
   return ()=>{};
  }
  if(!queue.length) {
    onError?.('لا يوجد نص لهذا المسار. أضف الترجمة أو الشرح أولًا.');
    return ()=>{};
  }
  const allowLocal=options.allowLocal===true;
  const pick=lang=>{const exact=options.exactVoice;if(!exact)return selectVoice(synth,lang,preferredVoices,allowLocal);return synth.getVoices().find(v=>realVoiceId(v)===realVoiceId(exact)&&v.lang?.toLowerCase().startsWith(lang.slice(0,2))&&!failedOnlineSpeakers.has(realVoiceId(v))&&(allowLocal||v.localService===false))||null;};
  const missing = [...new Set(queue.map(p=>p.lang))].filter(lang=>!pick(lang));
  // Never claim success while the browser has not provided its voice catalogue.
  if(!allowLocal&&getAvailableVoices().length===0){
    onError?.('لا توجد أصوات سحابية متاحة حاليًا في هذا المتصفح. تأكد من اتصال الإنترنت أو استخدم متصفحًا يتيح أصواتًا متصلة.');
    return ()=>{};
  }
  if(missing.length > 0) {
    onError?.(missing.some(lang=>lang.startsWith('ar'))
      ? 'الصوت العربي المختار غير متوفر حاليًا. اختر صوتًا عربيًا متاحًا أو أعد تثبيته.'
      : 'الصوت الإنجليزي المختار غير متوفر حاليًا. اختر صوتًا إنجليزيًا متاحًا.');
    return ()=>{};
  }
  const languages=[...new Set(queue.map(item=>item.lang))];
  const speakers=languages.map(pick);
  // All permitted speakers have localService === false: no OS/offline fallback.
  const networkVoice=speakers.some(voice=>voice?.localService!==true);
  if(!options.skipCancel)synth.cancel();
  let index=0, cancelled=false, started=false, completed=false;
  const lostConnection=()=>{if(networkVoice)fail(OFFLINE_VOICE_MESSAGE)};
  let currentUtterance=null,startTimer=null,endTimer=null;
  const cleanup=()=>{window.removeEventListener?.('offline',lostConnection);if(startTimer!==null){clearTimeout(startTimer);startTimer=null;}if(endTimer!==null){clearInterval(endTimer);endTimer=null;}if(currentUtterance){currentUtterance.onstart=null;currentUtterance.onend=null;currentUtterance.onerror=null;currentUtterance.onboundary=null;}currentUtterance=null;};
  const fail=msg=>{
    if(cancelled||completed)return;
    completed=true;cancelled=true;cleanup();synth.cancel();onError?.(msg);
  };
  // Network speakers must stop when the connection drops instead of degrading
  // silently to an unrelated low-quality browser/OS fallback.
  if(networkVoice)window.addEventListener?.('offline',lostConnection);
  const run=()=>{
    if(cancelled||completed)return;
    if(index>=queue.length){completed=true;cleanup();onDone?.();return;}
    const chunkIndex=index;
    const {text,lang}=queue[index++];
    const prepared=voiceTextWithOffsets(text);
    const u=new SpeechSynthesisUtterance(prepared.text);currentUtterance=u;
    u.lang=lang;u.rate=Number(speed)||1;u.pitch=1;u.volume=Math.min(1,Math.max(0,Number(volume)||0));
    const voice=pick(lang);
    if(!voice){
      fail('الصوت السحابي المختار لم يعد متاحًا. اختر صوتًا آخر من القائمة.');
      return;
    }
    if(offlineNow()&&voice.localService!==true){fail(OFFLINE_VOICE_MESSAGE);return;}
    u.voice=voice;
    // For example, a selected en-GB speaker should not be instructed to
    // synthesize in en-US solely because the study track is English.
    u.lang=voice.lang||lang;
    let utteranceStarted=false;
    // Some browsers silently leave unavailable network voices queued forever.
    const startTimeout=startTimer=setTimeout(()=>{
      if(cancelled||utteranceStarted)return;
      markFailedVoice(voice);
      fail('لم يبدأ هذا الصوت السحابي في الوقت المتوقع. أزلناه من قائمة الأصوات لهذه الجلسة؛ جرّب صوتًا آخر.');
    },18000);
    const clearStartTimeout=()=>{clearTimeout(startTimeout);if(startTimer===startTimeout)startTimer=null;};
    const clearEndTimer=()=>{if(endTimer!==null){clearInterval(endTimer);endTimer=null;}};
    let elapsed=0,lastTick=Date.now(),lastBoundary=-1;
    const timeoutMs=Math.max(30000,text.length*220/Math.max(.6,Number(speed)||1)+12000);
    const watchEnd=()=>{lastTick=Date.now();endTimer=setInterval(()=>{const now=Date.now();if(!synth.paused)elapsed+=now-lastTick;lastTick=now;if(elapsed>=timeoutMs){markFailedVoice(voice);fail('توقف الصوت دون إكمال المقطع. جرّب صوتًا آخر؛ لم تُتخطَّ الكلمات المتبقية.');}},1000);};
    u.onstart=()=>{
      clearStartTimeout();if(utteranceStarted)return;utteranceStarted=true;watchEnd();
      if(cancelled)return;
      if(offlineNow()&&voice.localService!==true){fail(OFFLINE_VOICE_MESSAGE);return;}
      onChunk?.({lang,text,index:chunkIndex,total:queue.length});
      if(!started){started=true;onStart?.()}
    };
    u.onboundary=e=>{if(!cancelled&&utteranceStarted&&Number.isInteger(e.charIndex)&&e.charIndex>=0&&e.charIndex<=prepared.text.length){if(e.charIndex>lastBoundary){lastBoundary=e.charIndex;elapsed=0;lastTick=Date.now();}onBoundary?.({index:chunkIndex,charIndex:prepared.offsets[e.charIndex]??text.length,charLength:e.charLength?Math.max(0,(prepared.offsets[e.charIndex+e.charLength]??text.length)-(prepared.offsets[e.charIndex]??text.length)):0,name:e.name});}};
    u.onend=()=>{
      clearStartTimeout();clearEndTimer();
      if(cancelled)return;
      if(!utteranceStarted){
       markFailedVoice(voice);
       fail('لم يؤكد المتصفح بدء الصوت المختار؛ استُبعد من القائمة لهذه الجلسة.');
       return;
      }
      run();
    };
    u.onerror=e=>{
      clearStartTimeout();clearEndTimer();
      if(cancelled||completed)return;
      if(['canceled','interrupted'].includes(e.error)){fail('توقف الصوت قبل اكتمال القراءة. اضغط تشغيل للمتابعة.');return;}
      if(['voice-unavailable','language-unavailable','synthesis-failed','synthesis-unavailable','audio-busy','audio-hardware','network'].includes(e.error))
       markFailedVoice(voice);
      fail(offlineNow()?OFFLINE_VOICE_MESSAGE:
       ['voice-unavailable','language-unavailable','synthesis-failed'].includes(e.error)
        ?'فشل الصوت السحابي المحدد؛ استُبعد من القائمة لهذه الجلسة. اختر صوتًا آخر.'
        :e.error==='not-allowed'?'اسمح للموقع بتشغيل الصوت ثم أعد المحاولة.'
        :'تعذر تشغيل الصوت السحابي. تحقق من اتصال الإنترنت والصوت ثم أعد المحاولة.');
    };
    try{if(synth.paused)synth.resume();synth.speak(u)}catch{
      clearStartTimeout();markFailedVoice(voice);
      fail('تعذّر بدء الصوت السحابي؛ جرّب صوتًا آخر من القائمة.');
    }
  };
  run();
  return ()=>{cancelled=true;completed=true;cleanup();synth.cancel()};
}

export const COMPATIBILITY_VOICES=Object.freeze({ar:{id:'compat:ar',label:'صوت عربي تلقائي',lang:'ar-SA',compatibility:true},en:{id:'compat:en',label:'Automatic English',lang:'en-GB',compatibility:true}});
export const INDEPENDENT_VOICE_IDS=Object.freeze({ar:'piper:ar_JO-kareem-medium',en:'piper:en_US-joe-medium'});
export function fixedVoiceId(language,id){const pack=findOfflineVoice(id);return pack?.lang===language?id:INDEPENDENT_VOICE_IDS[language];}
export function compatibleNativeVoices(voices,language,preferred=''){
 const seen=new Set(),list=(Array.isArray(voices)?voices:[]).filter(v=>{
  if(!v?.name||!String(v.lang||'').toLowerCase().startsWith(language)||failedOnlineSpeakers.has(realVoiceId(v)))return false;
  if(/(?:^|\W)(?:saba|sabah|سبا|صبا)(?:$|\W)/i.test(v.name))return false;
  const id=realVoiceId(v);if(seen.has(id))return false;seen.add(id);return true;
 });
 const rank=v=>(v.name===preferred?10000:0)+(v.localService===false?500:0)+(/natural|neural|enhanced|premium/i.test(v.name)?200:0)+((language==='ar'?/^ar-SA/i:/^en-GB/i).test(v.lang)?30:0)+(v.default?5:0)-(/robot|espeak|legacy/i.test(v.name)?200:0);
 return list.sort((a,b)=>rank(b)-rank(a));
}
export const PREPARED_VOICE_EVENT='hsa:prepared-voice-change';
const PREPARED_KEY='hsa-four-neural-voices-v1';
export function readPreparedVoiceFlags(){try{return JSON.parse(globalThis.localStorage?.getItem(PREPARED_KEY)||'{}')||{}}catch{return {}}}
function setPrepared(id,ready){try{localStorage.setItem(PREPARED_KEY,JSON.stringify({...readPreparedVoiceFlags(),[id]:ready}));}catch{}try{window.dispatchEvent(new Event(PREPARED_VOICE_EVENT))}catch{}}
export function compatibleVoiceGroups(_groups,language,prepared={}){
 const voices=OFFLINE_VOICE_PACKS.filter(v=>v.lang===language).map(v=>({...v,lang:language==='ar'?'ar-SA':'en-US',independent:true,compatibility:true,localService:true,ready:Boolean(prepared[v.id])}));
 return {female:voices.filter(v=>v.gender==='female'),male:voices.filter(v=>v.gender==='male'),other:[]};
}
export async function refreshPreparedVoices(){
 const engine=await import('./offlineVoice.js');const installed=await engine.storedOfflineVoiceIds();
 for(const pack of OFFLINE_VOICE_PACKS)if(readPreparedVoiceFlags()[pack.id]&&!installed.includes(pack.id))setPrepared(pack.id,false);
 return readPreparedVoiceFlags();
}
export async function prepareIndependentVoice(id){
 const pack=findOfflineVoice(id)||findOfflineVoice(INDEPENDENT_VOICE_IDS[id]);if(!pack)throw Error('الصوت غير مدعوم.');
 const engine=await import('./offlineVoice.js');if(!engine.canUseOfflineModels())throw Error('هذا الجهاز لا يتيح تجهيز الصوت العصبي المحلي.');
 setPrepared(pack.id,false);
 try{await engine.installOfflineVoice(pack.id);if(!await engine.storedIndependentVoiceReady(pack.id))throw Error('لم يكتمل تجهيز الصوت.');const sample=await engine.synthesizeOfflineVoice(pack.lang==='ar'?'تساعد بحوث العمليات على اتخاذ القرارات.':'The objective function identifies the optimal solution.',pack.id);if(!(sample instanceof Blob)||sample.size<5000)throw Error('الصوت الناتج غير مكتمل.');for(const voice of OFFLINE_VOICE_PACKS)if(voice.modelKey===pack.modelKey)setPrepared(voice.id,true);return pack.id;}finally{engine.releaseIndependentInference();}
}
let sharedAudioContext=null;
/** Unlock during a real play gesture before asynchronous document loading. */
export function unlockSpeechAudio(){
 try{
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  if(!sharedAudioContext||sharedAudioContext.state==='closed')sharedAudioContext=new C();
  if(sharedAudioContext.state!=='running')void sharedAudioContext.resume().catch(()=>{});
  return sharedAudioContext;
 }catch{return null;}
}

export const VOICE_FALLBACK_EVENT='hsa:voice-compatibility';
function fallbackNotice(language,method){
 try{window.dispatchEvent(new CustomEvent(VOICE_FALLBACK_EVENT,{detail:{language,method}}));}catch{}
}
/** A single ordered playback controller. Try the requested real voice, then
 * another actual voice of the same language, then an explicitly prepared
 * independent neural model. Never use an English voice for Arabic text.
 * Heavy models are loaded only when the user asks to prepare them. */
export function offlineSpeechChunks(parts){
 const queue=(parts||[]).flatMap(({lang,text},partIndex)=>languageRuns(text,lang).flatMap(run=>{let pos=0;return chunkText(run.text,95).map(chunk=>{const at=run.text.indexOf(chunk,pos);pos=Math.max(pos,at+chunk.length);return {lang:run.lang,text:chunk,partIndex,offset:run.offset+Math.max(0,at),originalLang:lang,originalText:text}})}));
 return queue;
}
export function speakAdaptiveParts(parts,speed=1,onStart,onDone,onError,preferred={},onChunk,volume=1,onBoundary,options={}){
 stopSpeech();
 const queue=offlineSpeechChunks(parts);
 if(!queue.length){onError?.('لا يوجد نص جاهز للاستماع.');return ()=>{};}
 if(typeof window==='undefined'){onError?.('الاستماع غير متاح في هذا الجهاز.');return ()=>{};}
 let cancelled=false,paused=false,started=false,release=null,waitResume=null,child=null,engine=null,context=sharedAudioContext,source=null,audioElement=null;

 // Open Web Audio synchronously during the actual play gesture when it may
 // be needed. No model download or inference occurs here.
 if(globalThis.navigator?.userActivation?.isActive!==false)context=unlockSpeechAudio()||context;
 const close=()=>{engine?.releaseIndependentInference?.();context=null;};
 const controller={cancel(){cancelled=true;child?.();try{source?.stop()}catch{}release?.();waitResume?.();close();},pause(){paused=true;if(source&&context)void context.suspend().catch(()=>{});else if(audioElement)audioElement.pause();else window.speechSynthesis?.pause?.();},resume(){paused=false;if(context&&source)void context.resume().catch(()=>{});else if(audioElement)void audioElement.play().catch(()=>{});else window.speechSynthesis?.resume?.();waitResume?.();}};
 adaptivePlayback=controller;
 const done=()=>{if(adaptivePlayback===controller)adaptivePlayback=null;close();};
 let lastPart=-1;
 const begin=(item,index)=>{if(cancelled)return;if(lastPart!==item.partIndex){lastPart=item.partIndex;onChunk?.({lang:item.originalLang,text:item.originalText,index:item.partIndex,total:parts.length});}if(!started){started=true;onStart?.();}};
 const wait=async()=>{if(paused&&!cancelled)await new Promise(resolve=>{waitResume=resolve});waitResume=null;};
 // Generate the next chunk while the current one plays, so reading has no gaps.
 const ahead=new Map();
 const audioFor=(index,id)=>{
  if(!ahead.has(index)){const work=engine.synthesizeOfflineVoice(cleanVoiceText(queue[index].text),id,{offlineOnly:true,cacheScope:options.cacheScope});work.catch(()=>{});ahead.set(index,work);}
  return ahead.get(index);
 };
 const playIndependent=async(item,index,language)=>{
  const id=fixedVoiceId(language,preferred[language]);
  const pack=findOfflineVoice(id);const missing=()=>Error('جهّز صوت '+pack.label+' من إعدادات الأصوات مرة واحدة قبل الاستماع.');
  engine=await import('./offlineVoice.js');
  if(!await engine.storedIndependentVoiceReady(id)){setPrepared(id,false);throw missing();}
  if(cancelled)return;
  const blob=await audioFor(index,id);ahead.delete(index);
  if(cancelled)return;
  const next=queue[index+1],nextLanguage=next?.lang.slice(0,2);
  if(INDEPENDENT_VOICE_IDS[nextLanguage])audioFor(index+1,fixedVoiceId(nextLanguage,preferred[nextLanguage]));
  await wait();if(cancelled)return;
  if(!context||context.state==='closed')context=unlockSpeechAudio();
  if(context){
   if(context.state!=='running'){let timer;try{await Promise.race([context.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('اضغط تشغيل للسماح بالصوت.')),5000)})]);}finally{clearTimeout(timer)}}
   const buffer=await context.decodeAudioData(await blob.arrayBuffer());
   if(cancelled)return;await wait();if(cancelled)return;
   if(context.state!=='running')throw Error('لم يسمح المتصفح بتشغيل الصوت. اضغط زر تجربة الصوت المحلي أو الاستماع مرة أخرى.');
   if(!buffer.length||buffer.duration<=0)throw Error('لم يصل مقطع صوتي صالح للتشغيل.');
   const node=context.createBufferSource(),gain=context.createGain();source=node;
   node.buffer=buffer;node.playbackRate.value=Math.max(.6,Math.min(2,Number(speed)||1));gain.gain.value=Math.min(1,Math.max(0,Number(volume)||0));node.connect(gain);gain.connect(context.destination);
   await new Promise((resolve,reject)=>{let ended=false;const finish=()=>{if(ended)return;ended=true;release=null;node.onended=null;try{node.disconnect();gain.disconnect()}catch{}source=null;resolve()};release=finish;node.onended=finish;try{node.start();begin(item,index)}catch(e){if(!ended){ended=true;release=null;node.onended=null;try{node.disconnect();gain.disconnect()}catch{}source=null;reject(e)}}});
  }else{
   const url=URL.createObjectURL(blob),audio=new Audio(url);audioElement=audio;audio.playbackRate=Number(speed)||1;audio.volume=Number(volume)||0;
   const previousChild=child;child=()=>{audio.pause();previousChild?.();};
   await new Promise((resolve,reject)=>{let ended=false;const finish=e=>{if(ended)return;ended=true;release=null;audio.pause();audioElement=null;URL.revokeObjectURL(url);e?reject(e):resolve()};release=()=>finish();audio.onended=()=>finish();audio.onerror=()=>finish(Error('تعذّر تشغيل الصوت المستقل.'));audio.play().then(()=>{if(!cancelled)begin(item,index)}).catch(()=>finish(Error('اضغط تشغيل للسماح بالصوت.')))});
  }
 };
 const run=async()=>{
  for(let index=0;index<queue.length;index++){
   if(paused)await wait();if(cancelled)return;
   const item=queue[index],language=item.lang.slice(0,2);
   if(!INDEPENDENT_VOICE_IDS[language])throw Error('لغة القراءة غير مدعومة.');
   await playIndependent(item,index,language);
  }
  if(!cancelled){done();onDone?.();}
 };
 void run().catch(e=>{if(cancelled)return;done();onError?.(String(e?.message||'تعذّر تشغيل الصوت.'))});
 return ()=>{if(adaptivePlayback===controller)adaptivePlayback=null;controller.cancel()};
}
