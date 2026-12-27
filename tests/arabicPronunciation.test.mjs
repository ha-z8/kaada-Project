import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as ort from 'onnxruntime-web';
import {addTashkeel} from '../src/lib/arabicTashkeel.js';
import {supertonicTextIds} from '../src/lib/supertonicEngine.js';
import {isOnDeviceVoice,OFFLINE_VOICE_PACKS,SUPERTONIC_FILES} from '../src/lib/voiceManifest.js';

ort.env.wasm.numThreads=1;
const bytes=readFileSync(new URL('../public/tts-runtime/tashkeel-nano.onnx',import.meta.url));
const session=await ort.InferenceSession.create(bytes);
const predict=async ids=>(await session.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length])})).logits.data;
const bare=text=>text.normalize('NFC').replace(/[\u064b-\u0652]/g,'');

test('the shipped vowel model is the reviewed file',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'11d12149f57b7abf0cf168fa9ba08edfff1840e2512b737821dd4174353469ff');
});
test('vowels are added without changing any letter, number or Latin word',async()=>{
 const source='(3) المخرجات: وهي النتائج النهائية الناتجة عن معالجة المدخلات، مثل CPU و 25 منتجًا خارجًا من المصنع أو الخريجين من الكلية.';
 const spoken=await addTashkeel(source,predict);
 assert.equal(bare(spoken),bare(source));
 assert.match(spoken,/الْمُخْرَجَاتُ/);
});
test('English text and vowels written by the author stay as they are',async()=>{
 assert.equal(await addTashkeel('Linear programming',predict),'Linear programming');
 assert.match((await addTashkeel('عِلْمٌ',predict)).normalize('NFC'),/^عِلْمٌ$/);
});
test('high-quality text keeps known symbols, language tag and final stop',()=>{
 const indexer=Array(0x700).fill(-1);
 for(const ch of ' abcdefghijklmnopqrstuvwxyz<>/.،ابتمن')indexer[ch.codePointAt(0)]=ch.codePointAt(0);
 const text=ids=>String.fromCodePoint(...ids);
 assert.equal(text(supertonicTextIds('باب؛ من ☆',"ar",indexer)),'<ar>باب، من.</ar>');
 assert.throws(()=>supertonicTextIds('☆',"ar",indexer),/فارغ/);
});
test('high-quality voices are pinned to one revision and verified by hash',()=>{
 for(const file of SUPERTONIC_FILES){assert.match(file.url,/\/resolve\/[0-9a-f]{40}\//);assert.match(file.sha256,/^[0-9a-f]{64}$/);assert.ok(file.size>0);}
 assert.ok(OFFLINE_VOICE_PACKS.every(v=>isOnDeviceVoice(v.id)));
 assert.equal(isOnDeviceVoice('compat:ar'),false);
});
