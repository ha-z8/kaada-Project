import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {documentProblem,errorDetails,isKnownPath,notFoundDetails} from '../src/lib/errorDetails.js';
test('unknown addresses are named exactly and answered as missing by the host',async()=>{
 assert.ok(isKnownPath('/')&&isKnownPath('/index.html')&&!isKnownPath('/lessons'));
 assert.equal(notFoundDetails('/%D8%AF%D8%B1%D8%B3').address,'/درس');
 assert.equal(notFoundDetails('/%').address,'/%');
 assert.match(await readFile(new URL('../netlify.toml',import.meta.url),'utf8'),/from = "\/\*"\n  to = "\/index\.html"\n(?:  #.*\n)?  status = 404/);
});
test('each kind of failure gets its own code and solution',()=>{
 const chunk=TypeError('Failed to fetch dynamically imported module: /assets/a.js');
 const codes=[errorDetails(chunk),errorDetails(chunk,{online:false}),errorDetails({name:'QuotaExceededError',message:''},{storage:true}),errorDetails({name:'SecurityError',message:'x'},{storage:true}),errorDetails(Error('boom'))];
 assert.deepEqual(codes.map(d=>d.code),['HSA-UPDATE','HSA-OFFLINE','HSA-SPACE','HSA-STORAGE','HSA-APP']);
 assert.ok(codes.every(d=>d.title&&d.steps.length));assert.equal(codes[4].technical,'Error: boom');
});
test('the reader names the real cause of a document problem',()=>{
 assert.match(documentProblem({name:'PasswordException'}),/PDF-PASSWORD/);assert.match(documentProblem({name:'InvalidPDFException'}),/PDF-INVALID/);
 assert.match(documentProblem(TypeError('error loading dynamically imported module')),/أعد تحميل الصفحة.*HSA-UPDATE/);assert.match(documentProblem(Error('x')),/PDF-VIEW: Error/);
});
