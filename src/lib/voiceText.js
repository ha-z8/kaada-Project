export function cleanVoiceText(text){return String(text||'').normalize('NFKC').replace(/[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').replace(/ـ/gu,'').replace(/\s+/gu,' ').trim();}
export function modelPhonemeIds(phonemes,config){
 const map=config?.phoneme_id_map;
 if(!map||!Array.isArray(phonemes))throw Error('خريطة نطق النموذج غير صالحة.');
 const ids=[...(map['^']||[1]),...(map['_']||[0])];let mapped=0;
 for(const p of phonemes){
  const symbols=config.phoneme_map?.[p]||[p];
  for(const symbol of symbols){const values=map[symbol];if(!Array.isArray(values))continue;ids.push(...values,...(map['_']||[0]));mapped++;}
 }
 if(!mapped)throw Error('تعذّر تحويل النص إلى نطق النموذج.');
 ids.push(...(map['$']||[2]));return ids.map(BigInt);
}
export function languageRuns(text,defaultLang='en-US'){
 const source=String(text||''),out=[];let current='',lang='',start=0;
 for(const match of source.matchAll(/(?:\p{Script=Arabic}\p{M}*)+|(?:\p{Script=Latin}\p{M}*)+|[^\p{Script=Arabic}\p{Script=Latin}\p{M}]+|\p{M}+/gu)){
  const word=match[0];const next=/\p{Script=Arabic}/u.test(word)?'ar-SA':/\p{Script=Latin}/u.test(word)?'en-US':lang||defaultLang;
  if(lang&&lang!==next){out.push({lang,text:current,offset:start});current='';start=match.index;}
  if(!current)start=match.index;
  lang=next;current+=word;
 }
 if(current)out.push({lang,text:current,offset:start});
 return out.filter(r=>r.text.trim());
}

export function validateVoiceWaveform(pcm,sampleRate){
 const data=pcm instanceof Float32Array?pcm:Float32Array.from(pcm||[]);
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>96000||data.length<sampleRate*.08)throw Error('المقطع الصوتي ناقص.');
 let power=0,peak=0,clipped=0;
 for(const v of data){if(!Number.isFinite(v))throw Error('المقطع الصوتي غير صالح.');power+=v*v;peak=Math.max(peak,Math.abs(v));if(Math.abs(v)>=1)clipped++;}
 const rms=Math.sqrt(power/data.length);
 if(peak<.001||rms<.0001)throw Error('الصوت الناتج صامت.');
 if(clipped/data.length>.08)throw Error('الصوت الناتج مشوّه بسبب ارتفاع الإشارة.');
 return {rms,peak,duration:data.length/sampleRate};
}

/** Normalize only the spoken copy and retain original UTF-16 offsets for PDF highlights. */
export function voiceTextWithOffsets(input){
 const raw=String(input||'');let text='',offsets=[],space=false;
 for(let i=0;i<raw.length;){
  const c=String.fromCodePoint(raw.codePointAt(i));
  const normalized=c.normalize('NFKC').replace(/[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069ـ]/gu,'');
  for(const value of normalized){if(/\s/u.test(value)){if(!text||space)continue;text+=' ';offsets.push(i);space=true;}else{text+=value;for(let k=0;k<value.length;k++)offsets.push(i);space=false;}}
  i+=c.length;
 }
 if(space){text=text.trimEnd();offsets=offsets.slice(0,text.length);}
 return {text,offsets};
}
