import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineEverythingState,offlineSteps,prepareEverything} from '../src/lib/offlineEverything.js';
import {OFFLINE_VOICE_PACKS} from '../src/lib/voiceManifest.js';
test('one button covers the video, the translator and every voice; phones skip only the heavy ones',()=>{
 const light=OFFLINE_VOICE_PACKS.filter(p=>p.quality!=='studio').map(p=>p.id);
 assert.deepEqual(offlineSteps(false).map(s=>s.id),['video','translator',...light,'studio']);
 assert.deepEqual(offlineSteps(true).map(s=>s.id),['video','translator',...light]);
});
test('saved items are skipped and a repeated failure does not stop the rest',async()=>{
 const ran=[],step=(label,ready,fail)=>({label,ready:async()=>ready,run:async()=>{ran.push(label);if(fail)throw Error('no space')}});
 const failed=await prepareEverything([step('a',true),step('b',false,true),step('c',false)],0);
 assert.deepEqual(ran,['b','b','c']);assert.deepEqual(failed,[{label:'b',message:'no space'}]);assert.equal(offlineEverythingState().running,false);
});
