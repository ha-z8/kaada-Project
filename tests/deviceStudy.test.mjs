import test from 'node:test';
import assert from 'node:assert/strict';
import {translationWarnings,localTranslationResult,docKey} from '../src/lib/deviceStudy.js';
import {OFFLINE_VOICE_PACKS,findOfflineVoice} from '../src/lib/voiceManifest.js';
import {offlineSpeechChunks,fixedVoiceId,compatibleVoiceGroups} from '../src/lib/speech.js';
import {translateDocumentSelection} from '../src/lib/selectionTranslation.js';
test('four light voices and four high-quality voices sharing one model',()=>{
 const light=OFFLINE_VOICE_PACKS.filter(v=>v.quality!=='studio'),studio=OFFLINE_VOICE_PACKS.filter(v=>v.quality==='studio');
 assert.equal(light.length,4);assert.equal(studio.length,4);
 assert.equal(new Set(OFFLINE_VOICE_PACKS.map(v=>v.id)).size,8);
 assert.equal(new Set(light.map(v=>v.modelKey)).size,4);
 assert.equal(new Set(studio.map(v=>v.modelKey)).size,1);
 for(const lang of ['ar','en']){const groups=compatibleVoiceGroups({},lang);assert.equal(groups.male.length,2);assert.equal(groups.female.length,2);assert.equal(groups.other.length,0);assert.equal(findOfflineVoice(fixedVoiceId(lang,groups.female[0].id)).gender,'female');}
});
test('translation review detects altered scientific values and symbols',()=>{
 assert.deepEqual(translationWarnings('x = 25','س = ٢٥'),[]);
 assert.equal(translationWarnings('x = 25','س ٢٦').length,2);
 const result=localTranslationResult({index:2,source:'The value is 7.'},'القيمة ٨.');
 assert.equal(result.reviewed,false);assert.equal(result.status,'machine');assert.ok(result.warnings.length);
 assert.notEqual(docKey('one'),docKey('two'));
});
test('speech keeps mixed language script runs assigned to the right model',()=>{
 assert.deepEqual(offlineSpeechChunks([{lang:'ar-SA',text:'شرح PDF جديد'}]).map(v=>v.lang),['ar-SA','en-US','ar-SA']);
});
test('local selection translation never invokes the cloud or native service',async()=>{
 let network=0;
 const result=await translateDocumentSelection({source:'A short example for testing',native:'en',sectionId:'a'},{localOnly:true,isAdmin:true,online:true,translateAdmin:async()=>{network++;throw Error('network')},translator:{availability:async()=>{network++;return 'available'}},translateLocal:async()=> 'مثال قصير للاختبار'});
 assert.equal(result.method,'local');assert.equal(network,0);
});
