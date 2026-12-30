// The untouched file lives in /media of the public repository and streams from GitHub, so it
// uses none of the site's hosting traffic. It stops working if the repository becomes private.
export const INTRO_VIDEO=Object.freeze({
 src:'https://raw.githubusercontent.com/ha-z8/kaada-Project/main/media/hsa-intro-v1.mp4',
 poster:'/media/hsa-intro-poster-v1.webp',
 width:1280,height:720,duration:'2:03',bytes:25055781,
});
const VIDEO_CACHE='hsa-video-v1';
export const VIDEO_SAVED_EVENT='hsa-video-saved';
// GitHub sends no video type, which Safari refuses to play, so the saved copy is labelled here.
const labelled=blob=>new Blob([blob],{type:'video/mp4'});
export async function savedIntroVideo(){
 try{
  const blob=await (await (await caches.open(VIDEO_CACHE)).match(INTRO_VIDEO.src))?.blob();
  return blob?.size===INTRO_VIDEO.bytes?labelled(blob):null;
 }catch{return null}
}
/** The whole video, from this device when it is saved, otherwise downloaded once and kept for offline use. */
export async function downloadIntroVideo(signal,onProgress=()=>{}){
 const saved=await savedIntroVideo();
 if(saved)return saved;
 const response=await fetch(INTRO_VIDEO.src,{signal});
 if(!response.ok)throw Error('تعذّر تنزيل الفيديو.');
 const parts=[];let received=0;
 for(let reader=response.body.getReader(),chunk;!(chunk=await reader.read()).done;){
  parts.push(chunk.value);received+=chunk.value.length;
  onProgress(Math.min(100,received/INTRO_VIDEO.bytes*100));
 }
 if(received!==INTRO_VIDEO.bytes)throw Error('لم يكتمل تنزيل الفيديو.');
 const blob=labelled(new Blob(parts));
 // A full disk must not stop someone from watching what was just downloaded.
 try{
  const cache=await caches.open(VIDEO_CACHE);
  await Promise.all((await cache.keys()).map(old=>cache.delete(old)));
  await cache.put(INTRO_VIDEO.src,new Response(blob));
  globalThis.dispatchEvent?.(new Event(VIDEO_SAVED_EVENT));
 }catch{/* Plays now, and is saved on a later visit. */}
 return blob;
}
/** Keeps the video on the device in the background, unless the visitor asked the browser to save data. */
export function saveIntroVideoLater(delay=8000){
 if(navigator.connection?.saveData)return;
 setTimeout(()=>{if(navigator.onLine!==false)downloadIntroVideo().catch(()=>{})},delay);
}
export const formatVideoTime=seconds=>{const s=Math.max(0,Math.floor(seconds||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
