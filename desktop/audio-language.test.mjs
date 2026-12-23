import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineSpeechChunks} from '../src/lib/speech.js';
import {OFFLINE_VOICE_PACKS} from '../src/lib/voiceManifest.js';
import {localVoiceForChunk} from '../src/desktop/modelChoice.js';
test('regional language tags select the correct four on-device voices',()=>{
 const ar=OFFLINE_VOICE_PACKS.find(v=>v.lang==='ar'&&v.gender==='female');
 const en=OFFLINE_VOICE_PACKS.find(v=>v.lang==='en'&&v.gender==='female');
 const chunks=offlineSpeechChunks([{lang:'ar',text:'يقرأ الطالب كتابا.'},{lang:'en',text:'The student reads a book.'}]);
 assert.equal(localVoiceForChunk(ar,chunks[0].lang,OFFLINE_VOICE_PACKS),ar.id);
 assert.equal(localVoiceForChunk(ar,chunks[1].lang,OFFLINE_VOICE_PACKS),en.id);
 assert.equal(localVoiceForChunk(en,chunks[1].lang,OFFLINE_VOICE_PACKS),en.id);
 assert.equal(localVoiceForChunk(en,chunks[0].lang,OFFLINE_VOICE_PACKS),ar.id);
});
