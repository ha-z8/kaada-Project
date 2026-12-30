/* HSA 4 Study service worker.
 * Only first-party static assets and explicitly public team pictures are cached.
 * Local records and files are stored in IndexedDB, not the HTTP cache.
 * The production build replaces the placeholder tokens with the exact asset manifest.
 */
const VERSION=__HSA_BUILD_VERSION__;
const SHELL_CACHE='hsa-shell-'+VERSION;
const PUBLIC_IMAGES_CACHE='hsa-public-images-v1';
const PRECACHE=__HSA_PRECACHE_LIST__;
const MAX_PUBLIC_IMAGES=100;
const isPublicImage=()=>false;

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(SHELL_CACHE);
  await cache.addAll(PRECACHE);
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('hsa-shell-')&&key!==SHELL_CACHE)
   .map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
async function trimPublicPictures(cache){
 const keys=await cache.keys();
 if(keys.length<=MAX_PUBLIC_IMAGES)return;
 await Promise.all(keys.slice(0,keys.length-MAX_PUBLIC_IMAGES).map(key=>cache.delete(key)));
}
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin===self.location.origin){
  if(url.pathname.startsWith('/.netlify/')||url.pathname.startsWith('/api/'))return;
  if(url.pathname.startsWith('/local-models/')){event.respondWith(new Response('',{status:404}));return;}
  if(request.mode==='navigate'){
   event.respondWith((async()=>{
    const shell=await caches.open(SHELL_CACHE);
    const installed=await shell.match('/')||await shell.match('/index.html');
    if(installed)return installed;
    try{
     const controller=new AbortController();
     const timeout=setTimeout(()=>controller.abort(),3500);
     try{
      const response=await fetch(request,{signal:controller.signal});
      if(response.ok){
       await shell.put('/',response.clone());
      }
      if(!response.ok)throw Error('Navigation unavailable');
      return response;
     }finally{clearTimeout(timeout)}
    }catch{
     return await caches.match('/')||await caches.match('/index.html')
      ||new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>لا يوجد اتصال | HSA 4 Study</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f6f8f6;color:#21342d"><main style="max-width:480px;padding:24px;line-height:1.9"><p dir="ltr" style="text-align:right;font-weight:700;color:#00804a">HSA-OFFLINE</p><h1 style="font-size:24px">لا يوجد اتصال بالإنترنت</h1><p>الموقع غير محفوظ على هذا الجهاز بعد.</p><ol><li>تأكد من اتصالك بالإنترنت.</li><li>افتح الموقع مرة واحدة ليُحفظ، وبعدها يعمل دون إنترنت.</li></ol><p><a href="/" style="color:#00804a;font-weight:700">إعادة المحاولة</a></p></main></body></html>',{
       status:503,headers:{'Content-Type':'text/html; charset=utf-8'}
      });
    }
   })());
   return;
  }
  event.respondWith((async()=>{
   // Always look up first-party versioned static assets in this SW version's
   // known shell cache by canonical pathname. Navigation fetch failures and
   // browser offline emulation can make request objects differ from cached keys.
   const shell=await caches.open(SHELL_CACHE);
   const cached=(PRECACHE.includes(url.pathname)?await shell.match(url.pathname):null)
    ||await caches.match(request,{ignoreSearch:true});
   if(cached)return cached;
   try{
    const response=await fetch(request);
    if(response.ok&&PRECACHE.includes(url.pathname)){
     await shell.put(url.pathname,response.clone());
    }
    return response;
   }catch{
    // A race between service-worker control and network state should never
    // make a previously installed hashed JavaScript bundle disappear.
    return await shell.match(url.pathname)||Response.error();
   }
  })());
  return;
 }
 // Public pictures are deliberately reusable and non-sensitive; private assets are not.
 if(isPublicImage(url)){
  event.respondWith((async()=>{
   const cache=await caches.open(PUBLIC_IMAGES_CACHE);
   const cached=await cache.match(request);
   if(cached)return cached;
   try{
    const response=await fetch(request);
    if(response.ok||response.type==='opaque'){
     await cache.put(request,response.clone()).catch(()=>{});
     await trimPublicPictures(cache).catch(()=>{});
    }
    return response;
   }catch{return Response.error()}
  })());
 }
});
self.addEventListener('message',event=>{
 if(event.data?.type==='HSA_OFFLINE_VERSION'){
  event.source?.postMessage({type:'HSA_OFFLINE_VERSION',version:VERSION,precache:PRECACHE.length});
 }
});
