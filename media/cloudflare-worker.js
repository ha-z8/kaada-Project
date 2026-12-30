// Runs in the Cloudflare Pages project "hsa-study-video", which serves /hsa-intro-v1.mp4.
// Pages ignores Range requests, which Safari needs to play video and players need to seek.
// The Cache API answers them from a stored full copy.
export default {
 async fetch(request,env){
  if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405});
  const headers=response=>{const r=new Response(response.body,response);r.headers.set('Access-Control-Allow-Origin','*');r.headers.set('Accept-Ranges','bytes');r.headers.set('Cache-Control','public, max-age=31536000, immutable');return r};
  if(request.method==='HEAD'||!request.headers.has('Range'))return headers(await env.ASSETS.fetch(request));
  const url=new URL(request.url);url.search='';
  const full=new Request(url),part=new Request(url,{headers:{Range:request.headers.get('Range')}}),cache=caches.default;
  let hit=await cache.match(part);
  if(!hit){
   const asset=await env.ASSETS.fetch(full);
   if(asset.status!==200)return asset;
   const stored=headers(asset);stored.headers.set('Content-Length','25055781');
   await cache.put(full,stored);
   hit=await cache.match(part);
  }
  return headers(hit||await env.ASSETS.fetch(full));
 }
};
