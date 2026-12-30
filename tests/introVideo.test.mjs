import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {INTRO_VIDEO,formatVideoTime} from '../src/lib/introVideo.js';
const read=path=>readFile(new URL('../'+path,import.meta.url));
test('the introduction video is served untouched and can start before it is fully downloaded',async()=>{
 const video=await read(new URL(INTRO_VIDEO.src).pathname.split('/main/')[1]);
 assert.equal(video.length,INTRO_VIDEO.bytes);
 assert.equal(createHash('sha256').update(video).digest('hex'),'c539836c34c107d2adda345a7890a76cf8900f082335c36dcde08a3d21464e9f');
 assert.ok(video.indexOf('moov')<video.indexOf('mdat'));
 await read('public'+INTRO_VIDEO.poster);
});
test('the site may load the video from GitHub and never ships it itself',async()=>{
 const policy=String(await read('netlify.toml')).match(/Content-Security-Policy = "([^"]+)"/)[1];
 for(const rule of ['media-src','connect-src'])assert.ok(policy.split(';').find(x=>x.trim().startsWith(rule)).includes(new URL(INTRO_VIDEO.src).origin),rule);
 await assert.rejects(read('public/media/hsa-intro-v1.mp4'));
});
test('video time reads as minutes and seconds',()=>{assert.deepEqual([0,9.9,60,123.47,NaN].map(formatVideoTime),['0:00','0:09','1:00','2:03','0:00'])});
