import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readLastPage,saveLastPage} from '../src/lib/lastPage.js';
import {requestPersistentStorage,storageStatus} from '../src/lib/persistentStorage.js';
import {normalizeSiteSettings} from '../src/lib/siteSettings.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('last page is kept per chapter and survives bad values',()=>{
 const s=memory();assert.equal(readLastPage('a',s),1);saveLastPage('a',7,s);assert.equal(readLastPage('a',s),7);assert.equal(readLastPage('b',s),1);
 s.setItem('hsa-last-page:a','x');assert.equal(readLastPage('a',s),1);
 assert.equal(readLastPage('a',{getItem(){throw Error('blocked')}}),1);
});
test('persistent storage reports what the browser really granted',async()=>{
 const s=ok=>({persist:async()=>ok,persisted:async()=>ok,estimate:async()=>({usage:5})});
 assert.deepEqual(await storageStatus(s(true)),{supported:true,persisted:true,used:5});
 assert.equal(await requestPersistentStorage(s(false)),false);
 assert.deepEqual(await storageStatus({}),{supported:false,persisted:false,used:0});
});
test('retired About items stay out of old saved settings and the published catalog',async()=>{
 const text=JSON.stringify(normalizeSiteSettings({features:[{id:'explain',icon:'BookText',title:'الشرح المبسط',text:'x'},{id:'read',icon:'BookOpen',title:'قراءة',text:'y'}]}));
 assert.doesNotMatch(text,/الشرح المبسط/);assert.match(text,/قراءة/);
 assert.doesNotMatch(await readFile('public/initial-data/catalog.json','utf8'),/الدراسة بدون حساب|"title":\s*"الشرح المبسط/);
});
