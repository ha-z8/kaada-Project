import test from 'node:test';
import assert from 'node:assert/strict';
import {compatibleNativeVoices,compatibleVoiceGroups,INDEPENDENT_VOICE_IDS,speakAdaptiveParts,retryOnlineVoices} from '../src/lib/speech.js';
test('automatic speech uses only the requested language even with OS voices',()=>{
 const voices=[{name:'English system',lang:'en-US',localService:true},{name:'Arabic system',lang:'ar-SA',localService:true},{name:'Arabic Natural',lang:'ar-SA',localService:false}];
 assert.deepEqual(compatibleNativeVoices(voices,'ar').map(x=>x.name),['Arabic Natural','Arabic system']);
 assert.equal(compatibleVoiceGroups({female:[],male:[]},'ar').other.length,0);
 assert.notEqual(INDEPENDENT_VOICE_IDS.ar,INDEPENDENT_VOICE_IDS.en);
});
test('missing neural voice reports preparation and never invokes a browser voice',async()=>{
 const oldWindow=globalThis.window;let called=false;globalThis.window={speechSynthesis:{cancel(){},getVoices:()=>[],speak(){called=true}}};
 try{const message=await new Promise(resolve=>speakAdaptiveParts([{lang:'ar-SA',text:'مرحبا'}],1,()=>{},()=>resolve('unexpected success'),resolve,{ar:INDEPENDENT_VOICE_IDS.ar}));assert.match(message,/جهّز صوت/);assert.equal(called,false);}
 finally{if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});
test('one light and one high-quality voice is exposed per gender and language',()=>{
 for(const lang of ['ar','en']){
  const groups=compatibleVoiceGroups({},lang,{[INDEPENDENT_VOICE_IDS[lang]]:true});
  for(const group of [groups.male,groups.female])assert.deepEqual(group.map(v=>v.quality==='studio'),[false,true]);assert.equal(groups.other.length,0);
  assert.notEqual(groups.male[0].id,groups.female[0].id);assert.equal(groups.male[0].ready,true);
 }
});

import {languageRuns,modelPhonemeIds,cleanVoiceText} from '../src/lib/voiceText.js';
test('phonemes follow the actual trained model mapping, not generic IDs',()=>{assert.deepEqual(modelPhonemeIds(['a','b'],{phoneme_id_map:{'^':[1],'_':[0],'$':[2],a:[74],b:[53]}}),[1n,0n,74n,0n,53n,0n,2n]);assert.equal(cleanVoiceText('ع\u200fربي'), 'عربي');});
test('Arabic and English words are not sent to the wrong language',()=>{assert.deepEqual(languageRuns('شرح PDF باللغة العربية','ar-SA').map(x=>[x.lang,x.text.trim()]),[['ar-SA','شرح'],['en-US','PDF'],['ar-SA','باللغة العربية']]);});

import {validateVoiceWaveform} from '../src/lib/voiceText.js';
test('Arabic diacritics remain in the same language run',()=>{const runs=languageRuns('تُساعِدُ البُحوثُ PDF في الفَهْمِ','ar-SA');assert.deepEqual(runs.map(r=>r.lang),['ar-SA','en-US','ar-SA']);assert.equal(runs.map(r=>r.text).join(''),'تُساعِدُ البُحوثُ PDF في الفَهْمِ');});
test('neural output rejects silent or nonfinite waveforms',()=>{assert.throws(()=>validateVoiceWaveform(new Float32Array(22050),22050),/صامت/);assert.throws(()=>validateVoiceWaveform(new Float32Array(22050).fill(NaN),22050),/غير صالح/);const sound=Float32Array.from({length:22050},(_,i)=>.15*Math.sin(i*.1));assert.ok(validateVoiceWaveform(sound,22050).rms>.01);});

import {voiceTextWithOffsets} from '../src/lib/voiceText.js';
test('speech normalization maps stripped bidi marks back to original selection',()=>{const result=voiceTextWithOffsets('ع\u200fربي');assert.equal(result.text,'عربي');assert.deepEqual(result.offsets,[0,2,3,4]);});

import {compactVoiceGroups,speakerFamily} from '../src/lib/systemVoices.js';
test('shortlist keeps one real male and female per language and never repeats a provider family',()=>{
 const a={id:'Hamed Natural',providerName:'Microsoft Hamed Online Natural (Arabic Saudi Arabia)',voiceURI:'a',quality:100};
 const b={id:'Hamed enhanced',providerName:'Microsoft Hamed Enhanced (Arabic Saudi Arabia)',voiceURI:'b',quality:80};
 assert.equal(speakerFamily(a),speakerFamily(b));
 const other={id:'Salma',providerName:'Microsoft Salma',voiceURI:'c',quality:90};
 const g=compactVoiceGroups({male:[a,b],female:[other],other:[a]});assert.deepEqual(g.male,[a]);assert.deepEqual(g.female,[other]);assert.deepEqual(g.other,[]);
 const mixed=compatibleVoiceGroups({male:[a,b],female:[other]},'en',{en:true});assert.equal(mixed.other.length,0);assert.ok(!mixed.other.some(v=>v.id==='compat:en'));
});
