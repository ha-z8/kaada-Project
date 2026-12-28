import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
const store=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=store();globalThis.localStorage=store();
const {localDb:db}=await import('../src/lib/localDb.js');
const people={owner1:{id:'id-owner',role:'admin',owner:true},teach1:{id:'id-teach',role:'teacher'},plain1:{id:'id-plain',role:'user'}};
let calls=0,mode='online';
const reply=(status,body)=>({ok:status<400,status,json:async()=>body});
globalThis.fetch=async(url,{body,headers})=>{calls++;
 if(mode==='offline')throw TypeError('Failed to fetch');if(mode==='down')return reply(503,{});
 if(url.includes('/token')){const {email,password}=JSON.parse(body),name=email.split('@')[0];return people[name]&&password==='Original-pass-1'?reply(200,{access_token:name,user:{id:people[name].id}}):reply(400,{});}
 const name=headers.Authorization.slice(7),p=people[name];
 if(url.includes('user_profiles'))return reply(200,[{username:name,display_name:name,avatar_path:'staff/x.webp',created_at:'2026-11-22'}]);
 return reply(200,url.includes('app_roles')?[{role:p.role}]:p.owner===true);
};
const login=(name,password='Original-pass-1')=>db.auth.signInWithPassword({email:name+'@accounts.kaada.invalid',password});
test('original accounts sign in once online, then without internet, with their original role',async()=>{
 await db.ready();
 assert.match((await login('owner1','wrong-pass-1')).error.message,/غير صحيحة/);assert.equal(await db.hasAccounts(),false);
 mode='offline';assert.match((await login('owner1')).error.message,/يحتاج اتصال/);
 mode='down';assert.match((await login('owner1')).error.message,/تعذّر التحقق/);
 mode='online';assert.ifError((await login('owner1')).error);
 assert.equal((await db.rpc('is_site_owner')).data,true);
 const saved=JSON.stringify((await db.snapshot()).state.users);assert.ok(!saved.includes('Original-pass-1'));
 await db.auth.signOut();mode='offline';calls=0;assert.ifError((await login('owner1')).error);assert.equal(calls,0);
 await db.auth.signOut();mode='online';assert.ifError((await login('teach1')).error);
 assert.equal((await db.rpc('is_site_owner')).data,false);assert.equal(await db.canBackup(),false);
 await db.auth.signOut();assert.ok((await login('plain1')).error);
});
test('a password changed on this device replaces the original one',async()=>{
 assert.ifError((await login('owner1')).error);assert.ifError((await db.auth.updateUser({password:'Changed-pass-2'})).error);await db.auth.signOut();calls=0;
 assert.ok((await login('owner1')).error);assert.equal(calls,0);assert.ifError((await login('owner1','Changed-pass-2')).error);
 await db.auth.signOut();
});
test('an owner created here earlier under the same name takes over the original password, keeping its data',async()=>{
 await db.auth.signOut();assert.ifError((await login('owner1','Changed-pass-2')).error);
 people.local1={id:'id-other',role:'admin'};await db.account('create',{username:'local1',display_name:'L',role:'teacher',password:'Local-only-123'});await db.auth.signOut();
 const signed=await login('local1');assert.ifError(signed.error);assert.notEqual(signed.data.user.id,'id-other');
 assert.equal((await db.from('user_profiles').select('*')).data.filter(p=>p.username==='local1').length,1);
});
