import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installationGuide} from '../src/lib/pwaInstall.js';
test('the browser install prompt is captured, so the site itself must offer it',async()=>{
 const read=path=>readFile(new URL('../src/'+path,import.meta.url),'utf8');
 assert.match(await read('main.jsx'),/<InstallOffer\/>/);assert.match(await read('components/OfflineSyncCenter.jsx'),/<InstallStudyApp\/>/);
});
test('each device gets its own install steps',()=>{
 const guide=(userAgent,maxTouchPoints=0)=>installationGuide({userAgent,maxTouchPoints});
 assert.match(guide('iPhone Safari'),/الشاشة الرئيسية/);assert.match(guide('Android Chrome'),/تثبيت التطبيق/);assert.match(guide('Macintosh Safari'),/Dock/);assert.match(guide('Windows Chrome'),/Chrome أو Edge/);
});
