import test from 'node:test';
import assert from 'node:assert/strict';
import {compatibleNativeVoices,compatibleVoiceGroups,INDEPENDENT_VOICE_IDS,speakAdaptiveParts,retryOnlineVoices} from '../src/lib/speech.js';
test('automatic speech uses only the requested language even with OS voices',()=>{
 const voices=[{name:'English system',lang:'en-US',localService:true},{name:'Arabic system',lang:'ar-SA',localService:true},{name:'Arabic Natural',lang:'ar-SA',localService:false}];
 assert.deepEqual(compatibleNativeVoices(voices,'ar').map(x=>x.name),['Arabic Natural','Arabic system']);
 assert.equal(compatibleVoiceGroups({female:[],male:[]},'ar').other[0].id,'compat:ar');
 assert.notEqual(INDEPENDENT_VOICE_IDS.ar,INDEPENDENT_VOICE_IDS.en);
});
test('mixed playback falls back from unavailable Arabic online voice to Arabic system voice, then English',async()=>{
 const oldWindow=globalThis.window,oldUtterance=globalThis.SpeechSynthesisUtterance,oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 const voices=[{name:'broken ar',lang:'ar-SA',voiceURI:'broken-test',localService:false},{name:'system ar',lang:'ar-SA',voiceURI:'local-test',localService:true},{name:'English',lang:'en-GB',voiceURI:'en-test',localService:false}];
 const actual=[];globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 globalThis.window={speechSynthesis:{getVoices:()=>voices,cancel(){},speak(u){queueMicrotask(()=>{if(u.voice.name==='broken ar'){u.onerror?.({error:'voice-unavailable'});return;}actual.push([u.voice.name,u.text]);u.onstart?.();u.onend?.();})}},addEventListener(){},removeEventListener(){},dispatchEvent(){}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
 try{await new Promise((resolve,reject)=>speakAdaptiveParts([{lang:'ar-SA',text:'مرحبا'},{lang:'en-US',text:'Hello'}],1,()=>{},resolve,e=>reject(Error(e)),{ar:'broken ar',en:'English'}));assert.deepEqual(actual,[['system ar','مرحبا'],['English','Hello']]);}
 finally{retryOnlineVoices();if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;if(oldUtterance===undefined)delete globalThis.SpeechSynthesisUtterance;else globalThis.SpeechSynthesisUtterance=oldUtterance;if(oldNav)Object.defineProperty(globalThis,'navigator',oldNav);else delete globalThis.navigator}
});

test('one independent speaker per prepared language, with the retired Arabic model replaced',()=>{const ar=compatibleVoiceGroups({female:[],male:[]},'ar',{ar:true,en:true});assert.deepEqual(ar.other.filter(v=>v.independent).map(v=>v.id),['compat:ar:independent']);assert.equal(INDEPENDENT_VOICE_IDS.ar,'piper:ar_JO-kareem-medium');const en=compatibleVoiceGroups({female:[],male:[]},'en',{en:true});assert.deepEqual(en.other.filter(v=>v.independent).map(v=>v.id),['compat:en:independent']);assert.ok(!compatibleVoiceGroups({female:[],male:[]},'ar',{ar:false}).other.some(v=>v.independent));});

import {languageRuns,modelPhonemeIds,cleanVoiceText} from '../src/lib/voiceText.js';
test('phonemes follow the actual trained model mapping, not generic IDs',()=>{assert.deepEqual(modelPhonemeIds(['a','b'],{phoneme_id_map:{'^':[1],'_':[0],'$':[2],a:[74],b:[53]}}),[1n,0n,74n,0n,53n,0n,2n]);assert.equal(cleanVoiceText('ع\u200fربي'), 'عربي');});
test('Arabic and English words are not sent to the wrong language',()=>{assert.deepEqual(languageRuns('شرح PDF باللغة العربية','ar-SA').map(x=>[x.lang,x.text.trim()]),[['ar-SA','شرح'],['en-US','PDF'],['ar-SA','باللغة العربية']]);});

import {validateVoiceWaveform} from '../src/lib/voiceText.js';
test('Arabic diacritics remain in the same language run',()=>{const runs=languageRuns('تُساعِدُ البُحوثُ PDF في الفَهْمِ','ar-SA');assert.deepEqual(runs.map(r=>r.lang),['ar-SA','en-US','ar-SA']);assert.equal(runs.map(r=>r.text).join(''),'تُساعِدُ البُحوثُ PDF في الفَهْمِ');});
test('neural output rejects silent or nonfinite waveforms',()=>{assert.throws(()=>validateVoiceWaveform(new Float32Array(22050),22050),/صامت/);assert.throws(()=>validateVoiceWaveform(new Float32Array(22050).fill(NaN),22050),/غير صالح/);const sound=Float32Array.from({length:22050},(_,i)=>.15*Math.sin(i*.1));assert.ok(validateVoiceWaveform(sound,22050).rms>.01);});
test('provider fallback preserves exact voice URI even for duplicate names',async()=>{
 const old=globalThis.window,oldU=globalThis.SpeechSynthesisUtterance;
 const voices=[{name:'Arabic',lang:'ar-SA',voiceURI:'one',localService:false},{name:'Arabic',lang:'ar-AE',voiceURI:'two',localService:false}];const seen=[];
 globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 globalThis.window={speechSynthesis:{getVoices:()=>voices,cancel(){},speak(u){seen.push(u.voice.voiceURI);queueMicrotask(()=>{if(u.voice.voiceURI==='one')u.onerror?.({error:'synthesis-failed'});else{u.onstart?.();u.onend?.();}});}},addEventListener(){},removeEventListener(){},dispatchEvent(){}};
 try{await new Promise((resolve,reject)=>speakAdaptiveParts([{lang:'ar-SA',text:'مرحبا'}],1,()=>{},resolve,e=>reject(Error(e))));assert.deepEqual(seen,['one','two']);}finally{retryOnlineVoices();if(old===undefined)delete globalThis.window;else globalThis.window=old;if(oldU===undefined)delete globalThis.SpeechSynthesisUtterance;else globalThis.SpeechSynthesisUtterance=oldU;}
});

import {voiceTextWithOffsets} from '../src/lib/voiceText.js';
test('speech normalization maps stripped bidi marks back to original selection',()=>{const result=voiceTextWithOffsets('ع\u200fربي');assert.equal(result.text,'عربي');assert.deepEqual(result.offsets,[0,2,3,4]);});

import {compactVoiceGroups,speakerFamily} from '../src/lib/systemVoices.js';
test('shortlist keeps one real male and female per language and never repeats a provider family',()=>{
 const a={id:'Hamed Natural',providerName:'Microsoft Hamed Online Natural (Arabic Saudi Arabia)',voiceURI:'a',quality:100};
 const b={id:'Hamed enhanced',providerName:'Microsoft Hamed Enhanced (Arabic Saudi Arabia)',voiceURI:'b',quality:80};
 assert.equal(speakerFamily(a),speakerFamily(b));
 const other={id:'Salma',providerName:'Microsoft Salma',voiceURI:'c',quality:90};
 const g=compactVoiceGroups({male:[a,b],female:[other],other:[a]});assert.deepEqual(g.male,[a]);assert.deepEqual(g.female,[other]);assert.deepEqual(g.other,[]);
 const mixed=compatibleVoiceGroups({male:[a,b],female:[other]},'en',{en:true});assert.equal(mixed.other.filter(v=>v.compatibility).length,1);assert.ok(!mixed.other.some(v=>v.id==='compat:en'));
});
