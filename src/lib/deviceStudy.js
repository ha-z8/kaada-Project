import {readOfflineSnapshot,saveOfflineSnapshot,removeOfflineSnapshot,listOfflineSnapshots} from './offlineStore.js';
import {LOCAL_TRANSLATION_REVISION} from './localTranslationConfig.js';
const ROOT='device-study:v1:';
export const docKey=id=>ROOT+'doc:'+id;
const partPrefix=id=>ROOT+'part:'+id+':';
const partKey=(id,i)=>partPrefix(id)+String(i).padStart(6,'0');
const fileKey=id=>ROOT+'file:'+id;
export const MAX_LOCAL_PARTS=5000;
export async function createDeviceCourse(title,parts,file=null){
 if(!title?.trim()||!parts.length||parts.length>MAX_LOCAL_PARTS)throw Error('المنهج فارغ أو يتجاوز 5000 مقطع. قسّمه إلى فصول.');
 const id=crypto.randomUUID(),doc={id,title:title.trim(),count:parts.length,createdAt:Date.now(),fileName:file?.name||'',fileType:file?.type||'',fileSize:file?.size||0};
 try{
  if(file)await saveOfflineSnapshot(fileKey(id),await file.arrayBuffer());
  for(const [i,p] of parts.entries()){
   const source=String(p.source||'').trim();
   if(!source)throw Error('يوجد مقطع فارغ.');
   await saveOfflineSnapshot(partKey(id,i),{index:i,source,translation:String(p.translation||''),reviewed:Boolean(p.reviewed),status:p.translation?'saved':'pending',page:p.page||null});
  }
  await saveOfflineSnapshot(docKey(id),doc);return doc;
 }catch(e){await removeDeviceCourse(id).catch(()=>{});throw e;}
}
export async function listDeviceCourses(){return (await listOfflineSnapshots(ROOT+'doc:')).map(r=>r.value).sort((a,b)=>b.createdAt-a.createdAt);}
export async function readDeviceParts(id){return (await listOfflineSnapshots(partPrefix(id))).map(r=>r.value).sort((a,b)=>a.index-b.index);}
export async function saveDevicePart(id,p){return saveOfflineSnapshot(partKey(id,p.index),p);}
export async function readDeviceFile(id){return readOfflineSnapshot(fileKey(id));}
export async function removeDeviceCourse(id){for(const row of await listOfflineSnapshots(partPrefix(id)))await removeOfflineSnapshot(row.key);await removeOfflineSnapshot(fileKey(id));await removeOfflineSnapshot(docKey(id));}
const numberTokens=text=>(String(text).replace(/[٠-٩۰-۹]/g,x=>String(x.charCodeAt(0)-(x.charCodeAt(0)>=1776?1776:1632))).replace(/٫/g,'.').match(/\d+(?:\.\d+)?/g)||[]).sort();
export function translationWarnings(source,translation){
 const warnings=[];
 if(JSON.stringify(numberTokens(source))!==JSON.stringify(numberTokens(translation)))warnings.push('راجع الأرقام والقيم.');
 const symbols=t=>(String(t).match(/[=≤≥≠±×÷√∑∞<>]/g)||[]).sort().join('');
 if(symbols(source)!==symbols(translation))warnings.push('راجع الرموز والمعادلات.');
 if(/[a-z]/i.test(source)&&!/[\p{Script=Arabic}]/u.test(translation))warnings.push('لا يظهر نص عربي في النتيجة.');
 return warnings;
}
export function localTranslationResult(part,translation){return {...part,translation,revision:LOCAL_TRANSLATION_REVISION,reviewed:false,status:'machine',warnings:translationWarnings(part.source,translation)};}
