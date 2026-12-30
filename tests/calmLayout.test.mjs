import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mergePublicSeed,PUBLIC_SEED_VERSION} from '../src/lib/publicSeed.js';
import {groupedLibrary} from '../src/lib/libraryManagement.js';
import {requestPersistentStorage,storageStatus} from '../src/lib/persistentStorage.js';
const seed=JSON.parse(await readFile(new URL('../public/initial-data/catalog.json',import.meta.url),'utf8'));
const old=updated_at=>({publicSeedVersion:'public-catalog-2026-12-27-v2',tables:{sections:[],site_settings:[{id:1,updated_at,content:{homePage:'reader'}}]}});
test('the site opens on the library, and settings saved in this browser are kept',()=>{
 const untouched=old(seed.tables.site_settings[0].updated_at),edited=old('2027-01-01T00:00:00Z');
 mergePublicSeed(untouched,seed);mergePublicSeed(edited,seed);
 assert.equal(untouched.tables.site_settings[0].content.homePage,'about');assert.equal(untouched.publicSeedVersion,PUBLIC_SEED_VERSION);
 assert.equal(edited.tables.site_settings[0].content.homePage,'reader');
 assert.doesNotMatch(JSON.stringify(seed.tables.site_settings),/الدراسة بدون حساب|الشرح المبسط/);
});
test('persistent storage reports what the browser really granted',async()=>{
 const s=ok=>({persist:async()=>ok,persisted:async()=>ok,estimate:async()=>({usage:5})});
 assert.deepEqual(await storageStatus(s(true)),{supported:true,persisted:true,used:5});
 assert.equal(await requestPersistentStorage(s(false)),false);
 assert.deepEqual(await storageStatus({}),{supported:false,persisted:false,used:0});
});
test('every subject keeps its own chapters, in order, and search reaches both',()=>{
 const library={subjects:[{id:'a',title:'بحوث العمليات'},{id:'b',title:'إدارة المشاريع'},{id:'c',title:'مادة فارغة'}],lessons:[
  {id:'b2',subject_id:'b',title:'Scheduling',position:2,is_published:false},{id:'a1',subject_id:'a',title:'Introduction',position:0,is_published:true},{id:'b1',subject_id:'b',title:'Planning',position:1,is_published:true}]};
 const ids=options=>groupedLibrary(library,options).map(g=>[g.subject.id,...g.rows.map(l=>l.id)].join());
 assert.deepEqual(ids(),['a,a1','b,b1,b2','c']);
 assert.deepEqual(ids({query:'sched'}),['b,b2']);
 assert.deepEqual(ids({query:'المشاريع'}),['b,b1,b2']);
 assert.deepEqual(ids({visibility:'hidden'}),['b,b2']);
 assert.deepEqual(ids({query:'nothing'}),[]);
});
